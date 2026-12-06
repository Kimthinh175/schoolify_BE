import {
  BloomLevel,
  PrismaClient,
  QuestionFormat,
  QuestionType,
} from '@prisma/client';
import { ExamBankSeedItem } from './seeds/grade-seed.types';
import { GRADE10_TOAN_SEED_ITEMS } from './seeds/grade10-toan.seed';
import { GRADE11_TOAN_SEED_ITEMS } from './seeds/grade11-toan.seed';
import { GRADE10_TIN_SEED_ITEMS } from './seeds/grade10-tin.seed';
import { GRADE11_TIN_SEED_ITEMS } from './seeds/grade11-tin.seed';

export {
  GRADE10_TOAN_SEED_ITEMS,
  GRADE11_TOAN_SEED_ITEMS,
  GRADE10_TIN_SEED_ITEMS,
  GRADE11_TIN_SEED_ITEMS,
};

export const GRADE10_11_BLOOM_SEED_ITEMS: ExamBankSeedItem[] = [
  ...GRADE10_TOAN_SEED_ITEMS,
  ...GRADE11_TOAN_SEED_ITEMS,
  ...GRADE10_TIN_SEED_ITEMS,
  ...GRADE11_TIN_SEED_ITEMS,
];

function mapQuestionType(format: QuestionFormat): QuestionType {
  if (format === QuestionFormat.TRUE_FALSE) {
    return QuestionType.TRUE_FALSE;
  }
  if (format === QuestionFormat.SHORT_ANSWER) {
    return QuestionType.SINGLE_CHOICE;
  }
  return QuestionType.MULTIPLE_CHOICE;
}

function mapCognitiveTag(bloom: BloomLevel): string {
  switch (bloom) {
    case BloomLevel.NHAN_BIET:
      return 'Nhận biết';
    case BloomLevel.THONG_HIEU:
      return 'Thông hiểu';
    case BloomLevel.VAN_DUNG:
      return 'Vận dụng';
    case BloomLevel.VAN_DUNG_CAO:
      return 'Vận dụng cao';
    default:
      return 'Thông hiểu';
  }
}

async function upsertSingleSeedQuestion(
  prisma: PrismaClient,
  item: ExamBankSeedItem,
): Promise<void> {
  const qType = mapQuestionType(item.questionFormat);
  const cognitiveTag = mapCognitiveTag(item.bloomLevel);

  await prisma.question.upsert({
    where: { id: item.id },
    update: {
      subject: item.subject,
      grade: item.grade,
      chapter_id: item.chapterId,
      bloom_level: item.bloomLevel,
      question_format: item.questionFormat,
      type: qType,
      topic_tag: item.topicTag,
      cognitive_tag: cognitiveTag,
      trap_tag: item.trapTag,
      title: item.title,
      question: item.question,
      default_points: item.defaultPoints,
      answer: item.shortAnswerCorrect ?? item.correctChoice ?? null,
      explanation: item.explanation,
    },
    create: {
      id: item.id,
      subject: item.subject,
      grade: item.grade,
      chapter_id: item.chapterId,
      bloom_level: item.bloomLevel,
      question_format: item.questionFormat,
      type: qType,
      topic_tag: item.topicTag,
      cognitive_tag: cognitiveTag,
      trap_tag: item.trapTag,
      title: item.title,
      question: item.question,
      default_points: item.defaultPoints,
      answer: item.shortAnswerCorrect ?? item.correctChoice ?? null,
      explanation: item.explanation,
    },
  });

  await prisma.answer.deleteMany({ where: { question_id: item.id } });

  if (item.questionFormat === QuestionFormat.SINGLE_CHOICE && item.choices) {
    const rows = item.choices.map((c) => ({
      question_id: item.id,
      sub_label: c.key,
      content: c.content,
      is_answer: c.key === item.correctChoice,
    }));
    if (typeof prisma.answer.createMany === 'function') {
      await prisma.answer.createMany({ data: rows });
    } else {
      for (const row of rows) {
        await prisma.answer.create({ data: row });
      }
    }
  } else if (
    item.questionFormat === QuestionFormat.TRUE_FALSE &&
    item.statements
  ) {
    const rows = item.statements.map((st) => ({
      question_id: item.id,
      sub_label: st.subId,
      content: st.statement,
      is_answer: st.isCorrect,
      explain: st.explain,
    }));
    if (typeof prisma.answer.createMany === 'function') {
      await prisma.answer.createMany({ data: rows });
    } else {
      for (const row of rows) {
        await prisma.answer.create({ data: row });
      }
    }
  }
}

/**
 * Đảm bảo ngân hàng câu hỏi Lớp 10 & Lớp 11 cho 2 môn Toán học & Tin học
 * (256 câu chia đều 4 mức Bloom: 64 câu/môn-khối, 16 câu/mức Bloom, đủ 3 định dạng GDPT 2018)
 * luôn hiện diện trong PostgreSQL trên mọi môi trường (local/CI/production).
 *
 * Chạy idempotent với đường nhanh O(1) query theo danh sách ID cố định;
 * nếu từng bị ngắt giữa chừng vẫn tự động bù đủ các câu còn thiếu.
 */
export async function ensureGrade1011BloomBankSeeded(
  prisma: PrismaClient,
  options?: { forceUpsert?: boolean },
): Promise<number> {
  if (
    !prisma?.question ||
    typeof prisma.question.upsert !== 'function' ||
    typeof prisma.question.findMany !== 'function'
  ) {
    return 0;
  }

  const allIds = GRADE10_11_BLOOM_SEED_ITEMS.map((item) => item.id);
  let itemsToSeed = GRADE10_11_BLOOM_SEED_ITEMS;

  if (!options?.forceUpsert) {
    const existingRows = await prisma.question.findMany({
      where: { id: { in: allIds } },
      select: { id: true },
    });
    const existingSet = new Set(existingRows.map((r) => r.id));
    if (existingSet.size >= GRADE10_11_BLOOM_SEED_ITEMS.length) {
      return 0;
    }
    itemsToSeed = GRADE10_11_BLOOM_SEED_ITEMS.filter(
      (item) => !existingSet.has(item.id),
    );
  }

  let upserted = 0;
  const BATCH_SIZE = 8;
  for (let i = 0; i < itemsToSeed.length; i += BATCH_SIZE) {
    const batch = itemsToSeed.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map((item) => upsertSingleSeedQuestion(prisma, item)),
    );
    upserted += batch.length;
  }

  return upserted;
}
