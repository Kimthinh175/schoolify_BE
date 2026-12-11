/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Idempotent post-push backfill:
 * Populates `student_behavior_histories.total_tokens` from historical `chat_sessions.messages`
 * (`pointUsage.tokensUsed`) for authenticated students if `#AI_SOCRATIC_CHAT` rows do not exist yet.
 */
const { Pool } = require('pg');
const crypto = require('crypto');

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes('dummy')) {
    console.log('[backfill-behavior-tokens] Skipping: no real DATABASE_URL configured.');
    return;
  }

  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const existingCheck = await client.query(`
      SELECT COUNT(*)::int AS cnt
      FROM "student_behavior_histories"
      WHERE "special_tag" = '#AI_SOCRATIC_CHAT'
         OR COALESCE("total_tokens", 0) > 0;
    `);

    if ((existingCheck.rows[0]?.cnt || 0) > 0) {
      console.log('[backfill-behavior-tokens] Already backfilled/populated; skipping.');
      await client.query('COMMIT');
      return;
    }

    const profilesRes = await client.query(`
      SELECT "id" AS student_id, "user_id"
      FROM "student_profile";
    `);
    const studentByUserId = new Map();
    for (const row of profilesRes.rows) {
      studentByUserId.set(row.user_id, row.student_id);
    }

    const sessionsRes = await client.query(`
      SELECT "user_id", "messages"
      FROM "chat_sessions"
      WHERE "user_id" IS NOT NULL;
    `);

    const tokensByStudent = new Map();
    for (const row of sessionsRes.rows) {
      const studentId = studentByUserId.get(row.user_id);
      if (!studentId || !Array.isArray(row.messages)) continue;

      let sessionTokens = 0;
      for (const msg of row.messages) {
        const used = Number(msg?.pointUsage?.tokensUsed || 0);
        if (Number.isFinite(used) && used > 0) {
          sessionTokens += Math.round(used);
        }
      }
      if (sessionTokens > 0) {
        tokensByStudent.set(studentId, (tokensByStudent.get(studentId) || 0) + sessionTokens);
      }
    }

    let inserted = 0;
    for (const [studentId, totalTokens] of tokensByStudent.entries()) {
      await client.query(
        `
          INSERT INTO "student_behavior_histories" (
            "id", "student_id", "subject", "grade", "chapter_id", "chapter_name",
            "topic_tag", "bloom_level", "special_tag", "is_scored",
            "total_turns", "completed_turns", "skipped_turns", "correct_turns", "wrong_turns",
            "used_ai_example", "total_tokens", "total_time_seconds",
            "learning_spirit_tag", "learning_spirit_label", "learning_spirit_score",
            "intelligence_tag", "intelligence_label", "intelligence_score",
            "roadmap_strategy_tag", "roadmap_adaptation_note", "created_at"
          ) VALUES (
            $1, $2, 'toan-hoc', 12, 1, 'Gia sư AI Socratic',
            'Gia sư AI Socratic', 'THONG_HIEU', '#AI_SOCRATIC_CHAT', false,
            0, 0, 0, 0, 0,
            false, $3, 0,
            'MODERATE_INITIATIVE', '💬 Chủ động hỏi đáp Gia sư AI Socratic', 70,
            'DEVELOPING_PATTERN_LOGIC', '🤖 Tổng hợp token tương tác AI Socratic', 70,
            'CONSOLIDATE_VARIATIONS', 'Tổng hợp mức tiêu thụ token AI của học sinh.', NOW()
          );
        `,
        [crypto.randomUUID(), studentId, totalTokens],
      );
      inserted += 1;
    }

    console.log(
      `[backfill-behavior-tokens] Backfilled ${inserted} student AI token summary rows into student_behavior_histories.`,
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[backfill-behavior-tokens] Backfill failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

void main();
