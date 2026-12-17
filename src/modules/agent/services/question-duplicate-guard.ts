export type DuplicateCheckStatus =
  | 'UNIQUE'
  | 'EXACT_DUPLICATE'
  | 'NEAR_DUPLICATE'
  | 'CONFLICT_ANSWER';

export type DuplicateMatchSource = 'DB' | 'BATCH' | 'BOTH' | null;

export type DuplicateResolutionAction = 'SKIP' | 'OVERWRITE' | 'KEEP_BOTH';

export interface DuplicateResolutionInput {
  action: DuplicateResolutionAction;
  existingQuestionId?: string;
}

export interface AnswerProfile {
  fingerprint: string;
  summary: string;
  hasCorrectAnswer: boolean;
}

export interface ExistingQuestionCandidate {
  id: string;
  title?: string | null;
  question: string;
  subject?: string | null;
  grade?: number | null;
  question_format?: string | null;
  answer?: string | null;
  explanation?: string | null;
  answers?: Array<{
    sub_label?: string | null;
    content: string;
    is_answer: boolean;
  }>;
}

export interface DuplicateMatchInfo {
  id?: string;
  title?: string;
  subject?: string;
  grade?: number;
  questionFormat?: string;
  existingContent?: string;
  similarityScore?: number;
  answerSummary: string;
  answerFingerprint: string;
  explanation?: string | null;
  batchIndex?: number;
}

export interface QuestionDuplicateCheckItem {
  index: number;
  clientId: string;
  status: DuplicateCheckStatus;
  source: DuplicateMatchSource;
  stemKey: string;
  similarityScore?: number;
  incomingAnswerSummary: string;
  incomingAnswerFingerprint: string;
  existingMatch?: DuplicateMatchInfo;
}

export interface QuestionDuplicateCheckSummary {
  totalChecked: number;
  uniqueCount: number;
  exactDuplicateCount: number;
  nearDuplicateCount: number;
  conflictCount: number;
  results: QuestionDuplicateCheckItem[];
}

const NEAR_DUPLICATE_THRESHOLD = 0.85;
const MIN_FUZZY_STEM_LENGTH = 18;

/**
 * Chuẩn hóa sâu biểu thức LaTeX để so sánh tương đồng giữa các đề PDF / Word có cách gõ công thức khác nhau.
 * Ví dụ: \dfrac{1}{2} == \frac{1}{2} == 1/2, x^{2} - 1 == x^2-1.
 */
export function normalizeMathExpression(raw: string): string {
  return raw
    .replace(/\\(?:d|t)?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)')
    .replace(/\\(?:left|right|displaystyle|limits|mathrm|mathbf|text|operatorname)\b/g, ' ')
    .replace(/\^\s*\{([^{}]+)\}/g, '^$1')
    .replace(/_\s*\{([^{}]+)\}/g, '_$1')
    .replace(/\\le(?:q)?\b/g, '<=')
    .replace(/\\ge(?:q)?\b/g, '>=')
    .replace(/\\ne(?:q)?\b/g, '!=')
    .replace(/\\times\b|\\cdot\b/g, '*')
    .replace(/\\to\b/g, '->')
    .replace(/\s*([=+\-*/^<>(),])\s*/g, '$1');
}

/**
 * Chuẩn hóa nội dung câu hỏi để so sánh trùng lặp ổn định giữa nhiều định dạng nhập (.pdf / .docx / .xlsx / AI).
 */
export function normalizeQuestionStem(raw?: string | null): string {
  if (!raw) return '';
  let text = String(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/^\s*(?:Câu|Bài|Question)\s+\d+\s*[\.:\]\-]*\s*/i, '')
    .replace(/\[(VDC|VẬN DỤNG CAO|VD|VẬN DỤNG|NB|NHẬN BIẾT|TH|THÔNG HIỂU)\]/gi, ' ')
    .replace(/\$\$?|\\\(|\\\)|\\\[|\\\]/g, ' ');

  text = normalizeMathExpression(text)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  text = text.replace(/[.,:;!?]+$/g, '').trim();
  return text;
}

/**
 * Chuẩn hóa nội dung một phương án trả lời hoặc đáp số ngắn.
 */
export function normalizeAnswerText(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = String(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/^[A-Da-d][\.\)]\s*/i, '')
    .replace(/\$\$?|\\\(|\\\)|\\\[|\\\]/g, ' ');

  return normalizeMathExpression(cleaned).replace(/\s+/g, ' ').trim().toLowerCase();
}

function buildTrigrams(text: string): Map<string, number> {
  const padded = `  ${text}  `;
  const counts = new Map<string, number>();
  for (let i = 0; i <= padded.length - 3; i++) {
    const gram = padded.slice(i, i + 3);
    counts.set(gram, (counts.get(gram) || 0) + 1);
  }
  return counts;
}

function buildTokens(text: string): Set<string> {
  const tokens = text
    .split(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+/i)
    .filter((t) => t.length >= 2);
  return new Set(tokens);
}

/**
 * Tính độ tương đồng kết hợp Dice (character trigram) + Jaccard (token) nằm trong khoảng [0, 1].
 */
export function computeStemSimilarity(
  a: string,
  b: string,
  precomputedA?: { grams: Map<string, number>; gramTotal: number; tokens: Set<string> },
  precomputedB?: { grams: Map<string, number>; gramTotal: number; tokens: Set<string> },
): number {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const lenRatio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
  if (lenRatio < 0.55) return 0;

  const gA = precomputedA?.grams ?? buildTrigrams(a);
  const gB = precomputedB?.grams ?? buildTrigrams(b);
  const totalA = precomputedA?.gramTotal ?? Math.max(0, a.length + 2);
  const totalB = precomputedB?.gramTotal ?? Math.max(0, b.length + 2);

  let overlap = 0;
  for (const [gram, countA] of gA.entries()) {
    const countB = gB.get(gram);
    if (countB) {
      overlap += Math.min(countA, countB);
    }
  }
  const dice = totalA + totalB > 0 ? (2 * overlap) / (totalA + totalB) : 0;

  const tA = precomputedA?.tokens ?? buildTokens(a);
  const tB = precomputedB?.tokens ?? buildTokens(b);
  let tokenInter = 0;
  for (const tok of tA) {
    if (tB.has(tok)) tokenInter++;
  }
  const tokenUnion = tA.size + tB.size - tokenInter;
  const jaccard = tokenUnion > 0 ? tokenInter / tokenUnion : dice;

  return 0.6 * dice + 0.4 * jaccard;
}

function resolveCanonicalFormat(rawFormat?: string | null): string {
  const upper = String(rawFormat || 'SINGLE_CHOICE').toUpperCase().trim();
  if (upper === 'FILL_BLANK' || upper === 'SHORT_ANSWER') return 'SHORT_ANSWER';
  if (upper === 'TRUE_FALSE') return 'TRUE_FALSE';
  if (upper === 'MULTIPLE_CHOICE' || upper === 'MULTI_CHOICE') return 'MULTI_CHOICE';
  return 'SINGLE_CHOICE';
}

/**
 * Trích xuất dấu vân tay (fingerprint) và chuỗi mô tả ngắn của đáp án đúng để phát hiện xung đột đáp án.
 */
export function extractAnswerProfile(input: {
  questionFormat?: string | null;
  type?: string | null;
  answer?: string | null;
  shortAnswer?: string | null;
  shortAnswerCorrect?: string | null;
  answers?: any[];
  choices?: any[];
  correctChoice?: string | null;
}): AnswerProfile {
  const format = resolveCanonicalFormat(input.questionFormat || input.type);

  const normalizedAnswers: Array<{ label: string; content: string; isAnswer: boolean }> = Array.isArray(
    input.answers,
  )
    ? input.answers.map((a, idx) => ({
        label: String(a.label || a.sub_label || String.fromCharCode(65 + idx)).trim(),
        content: String(a.content || '').trim(),
        isAnswer: Boolean(a.isAnswer ?? a.is_answer ?? a.isCorrect),
      }))
    : Array.isArray(input.choices)
      ? input.choices.map((c, idx) => {
          const lbl = String(c.key || String.fromCharCode(65 + idx)).trim();
          return {
            label: lbl,
            content: String(c.content || '').trim(),
            isAnswer: Boolean(input.correctChoice && lbl.toUpperCase() === String(input.correctChoice).toUpperCase()),
          };
        })
      : [];

  if (format === 'SHORT_ANSWER') {
    const rawShort =
      input.shortAnswer ||
      input.shortAnswerCorrect ||
      input.answer ||
      normalizedAnswers.find((a) => a.isAnswer)?.content ||
      '';
    const cleaned = String(rawShort).trim();
    const norm = normalizeAnswerText(cleaned);
    if (!norm || norm === '(điền đáp số)') {
      return {
        fingerprint: 'NONE',
        summary: '(Chưa có đáp số)',
        hasCorrectAnswer: false,
      };
    }
    return {
      fingerprint: `SHORT:${norm}`,
      summary: cleaned,
      hasCorrectAnswer: true,
    };
  }

  if (format === 'TRUE_FALSE') {
    if (normalizedAnswers.length === 0) {
      return {
        fingerprint: 'NONE',
        summary: '(Chưa có mệnh đề Đúng/Sai)',
        hasCorrectAnswer: false,
      };
    }
    const items = normalizedAnswers.map((a, idx) => ({
      label: a.label || String.fromCharCode(97 + idx),
      normContent: normalizeAnswerText(a.content),
      flag: a.isAnswer ? 'Đ' : 'S',
    }));
    const fingerprintParts = [...items]
      .sort((x, y) => x.normContent.localeCompare(y.normContent))
      .map((x) => `${x.normContent}=>${x.flag}`);
    const summary = items.map((x) => `${x.label.toLowerCase()}-${x.flag}`).join(', ');
    return {
      fingerprint: `TF:${fingerprintParts.join('||')}`,
      summary,
      hasCorrectAnswer: true,
    };
  }

  // SINGLE_CHOICE / MULTI_CHOICE
  const correctOptions = normalizedAnswers.filter((a) => a.isAnswer);
  if (correctOptions.length === 0) {
    return {
      fingerprint: 'NONE',
      summary: '(Chưa chọn đáp án đúng)',
      hasCorrectAnswer: false,
    };
  }

  const normalizedCorrectContents = correctOptions
    .map((a) => normalizeAnswerText(a.content))
    .filter(Boolean)
    .sort();

  const summary = correctOptions
    .map((a) => (a.content ? `${a.label}. ${a.content}` : a.label))
    .join(' | ');

  return {
    fingerprint: `MC:${normalizedCorrectContents.join('||')}`,
    summary,
    hasCorrectAnswer: true,
  };
}

interface IndexedFuzzyCandidate {
  stemKey: string;
  grams: Map<string, number>;
  gramTotal: number;
  tokens: Set<string>;
  info: DuplicateMatchInfo;
  source: 'DB' | 'BATCH';
}

/**
 * So sánh toàn bộ câu hỏi trong lô nhập 2 tầng:
 * - Tầng 1: Trùng tuyệt đối (EXACT_DUPLICATE) hoặc Xung đột đáp án (CONFLICT_ANSWER)
 * - Tầng 2: Gần trùng (NEAR_DUPLICATE, độ tương đồng >= 85%) với kho PostgreSQL & trong cùng file
 */
export function evaluateQuestionDuplicates(
  incomingQuestions: any[],
  existingDbQuestions: ExistingQuestionCandidate[],
): QuestionDuplicateCheckSummary {
  const dbStemMap = new Map<string, DuplicateMatchInfo[]>();
  const dbFuzzyIndex: IndexedFuzzyCandidate[] = [];

  for (const dbQ of existingDbQuestions) {
    const stemKey = normalizeQuestionStem(dbQ.question);
    if (!stemKey) continue;
    const profile = extractAnswerProfile({
      questionFormat: dbQ.question_format,
      answer: dbQ.answer,
      answers: dbQ.answers,
    });
    const info: DuplicateMatchInfo = {
      id: dbQ.id,
      title: dbQ.title || undefined,
      subject: dbQ.subject || undefined,
      grade: dbQ.grade ?? undefined,
      questionFormat: dbQ.question_format || undefined,
      existingContent: dbQ.question,
      similarityScore: 100,
      answerSummary: profile.summary,
      answerFingerprint: profile.fingerprint,
      explanation: dbQ.explanation,
    };

    const list = dbStemMap.get(stemKey) || [];
    list.push(info);
    dbStemMap.set(stemKey, list);

    if (stemKey.length >= MIN_FUZZY_STEM_LENGTH) {
      dbFuzzyIndex.push({
        stemKey,
        grams: buildTrigrams(stemKey),
        gramTotal: Math.max(0, stemKey.length + 2),
        tokens: buildTokens(stemKey),
        info,
        source: 'DB',
      });
    }
  }

  const batchStemMap = new Map<string, DuplicateMatchInfo[]>();
  const batchFuzzyIndex: IndexedFuzzyCandidate[] = [];
  const results: QuestionDuplicateCheckItem[] = [];
  let uniqueCount = 0;
  let exactDuplicateCount = 0;
  let nearDuplicateCount = 0;
  let conflictCount = 0;

  for (let i = 0; i < incomingQuestions.length; i++) {
    const q = incomingQuestions[i] || {};
    const clientId = String(q.id || `row_${i}`);
    const rawContent = String(q.content || q.question || '');
    const stemKey = normalizeQuestionStem(rawContent);
    const incomingProfile = extractAnswerProfile(q);

    if (!stemKey) {
      uniqueCount++;
      results.push({
        index: i,
        clientId,
        status: 'UNIQUE',
        source: null,
        stemKey: '',
        incomingAnswerSummary: incomingProfile.summary,
        incomingAnswerFingerprint: incomingProfile.fingerprint,
      });
      continue;
    }

    const dbMatches = dbStemMap.get(stemKey) || [];
    const batchMatches = batchStemMap.get(stemKey) || [];

    const hasDb = dbMatches.length > 0;
    const hasBatch = batchMatches.length > 0;
    const allMatches = [...dbMatches, ...batchMatches];

    let status: DuplicateCheckStatus = 'UNIQUE';
    let source: DuplicateMatchSource = null;
    let chosenMatch: DuplicateMatchInfo | undefined;
    let similarityScore: number | undefined;

    if (allMatches.length > 0) {
      source = hasDb && hasBatch ? 'BOTH' : hasDb ? 'DB' : 'BATCH';
      similarityScore = 100;

      const conflictingMatch = allMatches.find(
        (m) =>
          m.answerFingerprint !== incomingProfile.fingerprint ||
          (m.answerFingerprint !== 'NONE' && incomingProfile.fingerprint === 'NONE'),
      );

      if (conflictingMatch) {
        status = 'CONFLICT_ANSWER';
        chosenMatch = { ...conflictingMatch, similarityScore: 100 };
        conflictCount++;
      } else {
        status = 'EXACT_DUPLICATE';
        chosenMatch = { ...(dbMatches[0] || batchMatches[0]), similarityScore: 100 };
        exactDuplicateCount++;
      }
    } else if (stemKey.length >= MIN_FUZZY_STEM_LENGTH) {
      // Tầng 2: Tìm câu gần trùng trong DB và trong chính lô nhập
      const incomingPre = {
        grams: buildTrigrams(stemKey),
        gramTotal: Math.max(0, stemKey.length + 2),
        tokens: buildTokens(stemKey),
      };

      let bestSim = 0;
      let bestCandidate: IndexedFuzzyCandidate | null = null;
      let hasNearDb = false;
      let hasNearBatch = false;

      for (const cand of dbFuzzyIndex) {
        const sim = computeStemSimilarity(stemKey, cand.stemKey, incomingPre, cand);
        if (sim >= NEAR_DUPLICATE_THRESHOLD) {
          hasNearDb = true;
          if (sim > bestSim) {
            bestSim = sim;
            bestCandidate = cand;
          }
        }
      }

      for (const cand of batchFuzzyIndex) {
        const sim = computeStemSimilarity(stemKey, cand.stemKey, incomingPre, cand);
        if (sim >= NEAR_DUPLICATE_THRESHOLD) {
          hasNearBatch = true;
          if (sim > bestSim) {
            bestSim = sim;
            bestCandidate = cand;
          }
        }
      }

      if (bestCandidate) {
        const pct = Math.min(99, Math.round(bestSim * 100));
        status = 'NEAR_DUPLICATE';
        source = hasNearDb && hasNearBatch ? 'BOTH' : hasNearDb ? 'DB' : 'BATCH';
        similarityScore = pct;
        chosenMatch = {
          ...bestCandidate.info,
          similarityScore: pct,
        };
        nearDuplicateCount++;
      } else {
        uniqueCount++;
      }
    } else {
      uniqueCount++;
    }

    const batchInfo: DuplicateMatchInfo = {
      title: q.title || `Câu ${q.originalIndex || i + 1}`,
      batchIndex: Number(q.originalIndex) || i + 1,
      questionFormat: resolveCanonicalFormat(q.questionFormat || q.type),
      existingContent: rawContent,
      similarityScore: 100,
      answerSummary: incomingProfile.summary,
      answerFingerprint: incomingProfile.fingerprint,
      explanation: q.explain || q.explanation || null,
    };

    const batchList = batchStemMap.get(stemKey) || [];
    batchList.push(batchInfo);
    batchStemMap.set(stemKey, batchList);

    if (stemKey.length >= MIN_FUZZY_STEM_LENGTH) {
      batchFuzzyIndex.push({
        stemKey,
        grams: buildTrigrams(stemKey),
        gramTotal: Math.max(0, stemKey.length + 2),
        tokens: buildTokens(stemKey),
        info: batchInfo,
        source: 'BATCH',
      });
    }

    results.push({
      index: i,
      clientId,
      status,
      source,
      stemKey,
      similarityScore,
      incomingAnswerSummary: incomingProfile.summary,
      incomingAnswerFingerprint: incomingProfile.fingerprint,
      existingMatch: chosenMatch,
    });
  }

  return {
    totalChecked: incomingQuestions.length,
    uniqueCount,
    exactDuplicateCount,
    nearDuplicateCount,
    conflictCount,
    results,
  };
}
