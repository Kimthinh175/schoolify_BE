import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import { normalizeQuestionLatexFields } from './latex-normalizer.util';
import { normalizeQuestionStem } from './question-duplicate-guard';

export interface PdfImportOptions {
  subject?: string;
  grade?: number;
  autoSolveMissingAnswers?: boolean;
  excludeImageQuestions?: boolean;
}

export interface PdfImportedQuestion {
  id: string;
  originalIndex: number;
  title: string;
  type: 'SINGLE_CHOICE' | 'TRUE_FALSE' | 'FILL_BLANK';
  questionFormat: 'SINGLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  content: string;
  answers: Array<{
    id: string;
    question_id: string;
    label: string;
    content: string;
    is_answer: boolean;
    explain?: string;
  }>;
  shortAnswer?: string;
  shortAnswerCorrect?: string;
  explain: string;
  explanation: string;
  difficulty: 'RECOGNITION' | 'UNDERSTANDING' | 'APPLICATION' | 'ADVANCED_APPLICATION';
  bloomLevel: 'NHAN_BIET' | 'THONG_HIEU' | 'VAN_DUNG' | 'VAN_DUNG_CAO';
  subject: string;
  subjectSlug: string;
  grade: number;
  grade_level: number;
  chapterId: number;
  chapter: string;
  topic: string;
  points: number;
  hasError: boolean;
  errorReason?: string;
  answerSource: 'FROM_PDF' | 'AI_SOLVED' | 'MISSING';
  needsImageReview: boolean;
  imageNote?: string;
  latexWarnings: string[];
  generationMethod: string;
  created_at: string;
}

export interface PdfImportSummaryReport {
  fileName: string;
  totalPages: number;
  chunksProcessed: number;
  detectedSubjectSlug: string;
  detectedSubjectName: string;
  detectedGrade: number;
  extractedCount: number;
  singleChoiceCount: number;
  trueFalseCount: number;
  shortAnswerCount: number;
  aiSolvedCount: number;
  needsImageReviewCount: number;
  latexWarningCount: number;
  filteredOutImageCount: number;
  modelUsed: string;
  summary: string;
}

const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_PDF_PAGES = 25;
const PAGES_PER_CHUNK = 5;

const SUBJECT_NAMES: Record<string, string> = {
  'toan-hoc': 'Toán Học',
  'tin-hoc': 'Tin Học',
};

@Injectable()
export class PdfExamImportService {
  private readonly logger = new Logger(PdfExamImportService.name);

  private getApiKey(): string {
    return (process.env.GEMINI_API_KEY || '').trim();
  }

  private getModelChain(): string[] {
    const primary = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
    const fallbacks = (
      process.env.GEMINI_FALLBACK_MODELS || 'gemini-2.5-flash-lite,gemini-flash-latest'
    )
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    return Array.from(new Set([primary, ...fallbacks]));
  }

  private hasPdfMagicBytes(buffer: Buffer): boolean {
    if (!buffer || buffer.length < 5) return false;
    const head = buffer.subarray(0, Math.min(1024, buffer.length)).toString('latin1');
    return head.includes('%PDF-');
  }

  private normalizeSubjectSlug(raw?: string | null): string {
    const s = String(raw || '')
      .trim()
      .toLowerCase();
    if (s.includes('tin') || s.includes('python') || s.includes('sql') || s.includes('informatics')) {
      return 'tin-hoc';
    }
    return 'toan-hoc';
  }

  private mapBloomToDifficulty(
    bloom?: string | null,
  ): {
    bloomLevel: 'NHAN_BIET' | 'THONG_HIEU' | 'VAN_DUNG' | 'VAN_DUNG_CAO';
    difficulty: 'RECOGNITION' | 'UNDERSTANDING' | 'APPLICATION' | 'ADVANCED_APPLICATION';
  } {
    const upper = String(bloom || 'THONG_HIEU').toUpperCase().trim();
    if (upper === 'NHAN_BIET' || upper === 'RECOGNITION' || upper === 'NB') {
      return { bloomLevel: 'NHAN_BIET', difficulty: 'RECOGNITION' };
    }
    if (upper === 'VAN_DUNG' || upper === 'APPLICATION' || upper === 'VD') {
      return { bloomLevel: 'VAN_DUNG', difficulty: 'APPLICATION' };
    }
    if (upper === 'VAN_DUNG_CAO' || upper === 'ADVANCED_APPLICATION' || upper === 'VDC') {
      return { bloomLevel: 'VAN_DUNG_CAO', difficulty: 'ADVANCED_APPLICATION' };
    }
    return { bloomLevel: 'THONG_HIEU', difficulty: 'UNDERSTANDING' };
  }

  private buildExtractionPrompt(params: {
    pageRangeLabel: string;
    totalPages: number;
    hasAnswerKeyTail: boolean;
    subjectHint?: string;
    gradeHint?: number;
    autoSolveMissingAnswers: boolean;
  }): string {
    const subjectLine = params.subjectHint
      ? `Môn học do Admin chỉ định: "${params.subjectHint}" (slug: ${this.normalizeSubjectSlug(params.subjectHint)}).`
      : 'Tự nhận diện môn học: "toan-hoc" (Toán Học) hoặc "tin-hoc" (Tin Học).';

    const gradeLine = params.gradeHint
      ? `Khối lớp do Admin chỉ định: Lớp ${params.gradeHint}.`
      : 'Tự nhận diện khối lớp THPT: 10, 11 hoặc 12 (mặc định 12 nếu đề thi tốt nghiệp THPT).';

    const solveRule = params.autoSolveMissingAnswers
      ? `- Nếu đề PDF KHÔNG đánh dấu đáp án đúng hoặc không có lời giải, HÃY TỰ GIẢI CHÍNH XÁC để chọn đúng đáp án, viết lời giải ngắn gọn chuẩn LaTeX, và đặt "answerSource": "AI_SOLVED".`
      : `- Nếu đề PDF KHÔNG có đáp án rõ ràng, KHÔNG đoán mò: giữ isCorrect=false ở tất cả lựa chọn (hoặc shortAnswer="") và đặt "answerSource": "MISSING".`;

    const tailHint = params.hasAnswerKeyTail
      ? `\nLƯU Ý QUAN TRỌNG: File PDF thứ 2 đi kèm là các trang cuối của đề thi — có thể chứa BẢNG ĐÁP ÁN TỔNG HỢP (VD: 1A 2C 3B...) hoặc lời giải chi tiết. Hãy CHỈ trích xuất các câu hỏi thuộc ${params.pageRangeLabel} (file PDF thứ 1), nhưng ĐỐI CHIẾU đáp án từ file PDF thứ 2 để điền đúng đáp án cho từng câu!`
      : '';

    return `Bạn là chuyên gia số hóa đề thi THPT Việt Nam (chuẩn GDPT 2018) với độ chính xác tuyệt đối về toán học và LaTeX.

NHIỆM VỤ: Trích xuất NGUYÊN VĂN tất cả câu hỏi nằm trong ${params.pageRangeLabel} (tổng đề ${params.totalPages} trang).${tailHint}

THÔNG TIN NGỮ CẢNH:
- ${subjectLine}
- ${gradeLine}

QUY TẮC BÓC TÁCH BẮT BUỘC:
1. CHÉP CHÍNH XÁC NGUYÊN VĂN nội dung câu hỏi và các phương án từ PDF, KHÔNG bịa thêm câu hỏi mới, KHÔNG bỏ sót câu nào trong phạm vi trang được giao.
2. CHUẨN HÓA LATEX (Tương thích KaTeX 100%):
   - Bọc mọi biểu thức toán học, số mũ, phân số, tích phân, căn thức, vectơ, ma trận, phương trình bằng \`$...$\` (inline) hoặc \`$$...$$\` (công thức riêng dòng).
   - Dùng lệnh chuẩn KaTeX: \`\\frac{a}{b}\`, \`\\sqrt{x}\`, \`\\int_{a}^{b}\`, \`\\le\`, \`\\ge\`, \`\\ne\`, \`\\infty\`, \`\\in\`, \`\\mathbb{R}\`, \`\\overrightarrow{AB}\`, \`\\begin{cases}...\\end{cases}\`.
   - TUYỆT ĐỐI cân bằng dấu \`$\` và ngoặc nhọn \`{}\`. KHÔNG dùng ký tự Unicode toán học trần như ≤, ≥, ≠, ∞, ⇒, ℝ.
   - Với môn Tin học, giữ nguyên khối mã Python/SQL/HTML rõ ràng trong backticks \`...\`.
3. PHÂN DẠNG CÂU HỎI:
   - "SINGLE_CHOICE": Trắc nghiệm 4 lựa chọn A, B, C, D (mảng "answers" gồm 4 phần tử với label "A","B","C","D", chỉ 1 phần tử "isCorrect": true).
   - "TRUE_FALSE": Trắc nghiệm Đúng/Sai gồm 4 mệnh đề a, b, c, d (mảng "answers" gồm 4 phần tử với label "a","b","c","d", mỗi mệnh đề có "isCorrect": true nếu Đúng hoặc false nếu Sai).
   - "SHORT_ANSWER": Trả lời ngắn / điền số (điền đáp án chuẩn vào "shortAnswer", mảng "answers" để rỗng []).
4. BẮT ĐÁP ÁN CHÍNH XÁC:
   - Quan sát kỹ định dạng thị giác trong PDF: đáp án tô màu đỏ/xanh, gạch chân, in đậm, khoanh tròn, đánh dấu *, hoặc bảng đáp án cuối đề. Nếu lấy từ PDF thì đặt "answerSource": "FROM_PDF".
   ${solveRule}
5. CẢNH BÁO HÌNH VẼ / ĐỒ THỊ:
   - Nếu câu hỏi có đồ thị, hình vẽ hình học không gian, bảng biến thiên dạng ảnh hoặc sơ đồ mạng cần ảnh kèm theo thì đặt "needsImageReview": true và mô tả ngắn vào "imageNote" (VD: "Câu hỏi tham chiếu đồ thị hàm bậc 3 trong PDF"). Nếu chỉ là chữ và công thức thì "needsImageReview": false.

TRẢ VỀ DUY NHẤT JSON HỢP LỆ theo đúng schema sau (không bọc markdown, không giải thích ngoài JSON):
{
  "detectedSubject": "toan-hoc",
  "detectedGrade": 12,
  "examSummary": "Tóm tắt ngắn 1 câu về phạm vi đề thi",
  "questions": [
    {
      "questionNumber": 1,
      "type": "SINGLE_CHOICE",
      "content": "Cho hàm số $y = x^3 - 3x + 1$. Giá trị cực đại của hàm số bằng",
      "answers": [
        { "label": "A", "content": "$3$", "isCorrect": true },
        { "label": "B", "content": "$-1$", "isCorrect": false },
        { "label": "C", "content": "$1$", "isCorrect": false },
        { "label": "D", "content": "$-3$", "isCorrect": false }
      ],
      "shortAnswer": "",
      "explanation": "Ta có $y' = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$. Tại $x = -1$ hàm số đạt cực đại $y_{CĐ} = 3$.",
      "bloomLevel": "NHAN_BIET",
      "chapterId": 1,
      "topic": "Cực trị của hàm số",
      "answerSource": "FROM_PDF",
      "needsImageReview": false,
      "imageNote": ""
    }
  ]
}`;
  }

  private async slicePdfPages(
    sourceDoc: PDFDocument,
    pageIndices: number[],
  ): Promise<Buffer> {
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(sourceDoc, pageIndices);
    for (const p of copied) {
      outDoc.addPage(p);
    }
    const bytes = await outDoc.save();
    return Buffer.from(bytes);
  }

  private parseJsonSafely(rawText: string): any {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return null;

    const tryParse = (s: string) => {
      try {
        return JSON.parse(s);
      } catch {
        return null;
      }
    };

    const direct = tryParse(trimmed);
    if (direct) return direct;

    const fenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const fromFenced = tryParse(fenced);
    if (fromFenced) return fromFenced;

    const firstBrace = fenced.indexOf('{');
    const lastBrace = fenced.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return tryParse(fenced.slice(firstBrace, lastBrace + 1));
    }

    return null;
  }

  private async callGeminiWithPdfBuffers(
    prompt: string,
    pdfBuffers: Buffer[],
  ): Promise<{ parsed: any; modelUsed: string }> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new BadRequestException(
        'Hệ thống chưa cấu hình GEMINI_API_KEY để phân tích file PDF.',
      );
    }

    const models = this.getModelChain();
    const parts: any[] = [];
    for (const buf of pdfBuffers) {
      parts.push({
        inline_data: {
          mime_type: 'application/pdf',
          data: buf.toString('base64'),
        },
      });
    }
    parts.push({ text: prompt });

    const payload = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 16384,
        responseMimeType: 'application/json',
      },
    };

    let lastError = 'Không thể kết nối AI Gemini';

    for (const modelName of models) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 110_000);

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal,
          },
        );
        clearTimeout(timer);

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          lastError = `Gemini ${modelName} HTTP ${res.status}: ${errText.slice(0, 180)}`;
          this.logger.warn(lastError);
          if ([404, 429, 500, 502, 503, 504].includes(res.status)) {
            continue;
          }
          break;
        }

        const json: any = await res.json();
        const candidateText =
          json?.candidates?.[0]?.content?.parts
            ?.map((p: any) => p?.text || '')
            .join('\n') || '';

        const parsed = this.parseJsonSafely(candidateText);
        if (parsed && Array.isArray(parsed.questions)) {
          return { parsed, modelUsed: modelName };
        }

        lastError = `Gemini ${modelName} trả về JSON không hợp lệ`;
        this.logger.warn(lastError);
      } catch (err: any) {
        lastError = `Gemini ${modelName} lỗi: ${err?.message || 'Unknown error'}`;
        this.logger.warn(lastError);
      }
    }

    throw new BadRequestException(
      `Không thể bóc tách đề PDF lúc này (${lastError}). Vui lòng thử lại sau ít giây hoặc tách nhỏ file PDF.`,
    );
  }

  /**
   * Bóc tách câu hỏi & đáp án chuẩn LaTeX trực tiếp từ đề thi PDF.
   */
  async importQuestionsFromPdf(
    fileBuffer: Buffer,
    fileName: string,
    options: PdfImportOptions = {},
  ): Promise<{ report: PdfImportSummaryReport; questions: PdfImportedQuestion[] }> {
    if (!fileBuffer || fileBuffer.length === 0) {
      throw new BadRequestException('File PDF trống hoặc không đọc được.');
    }
    if (fileBuffer.length > MAX_PDF_BYTES) {
      throw new BadRequestException('File PDF vượt quá giới hạn 15MB.');
    }
    if (!this.hasPdfMagicBytes(fileBuffer)) {
      throw new BadRequestException(
        'Định dạng tệp không hợp lệ — chỉ chấp nhận file PDF thật (%PDF-).',
      );
    }

    let pdfDoc: PDFDocument;
    try {
      pdfDoc = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
    } catch (err: any) {
      throw new BadRequestException(
        `Không thể đọc cấu trúc file PDF (${err?.message || 'file bị mã hóa hoặc hỏng'}).`,
      );
    }

    const totalPages = pdfDoc.getPageCount();
    if (totalPages === 0) {
      throw new BadRequestException('File PDF không có trang nào.');
    }
    if (totalPages > MAX_PDF_PAGES) {
      throw new BadRequestException(
        `Đề PDF hiện có ${totalPages} trang (vượt giới hạn ${MAX_PDF_PAGES} trang/lần). Vui lòng tách nhỏ PDF để đảm bảo độ chính xác cao nhất.`,
      );
    }

    const autoSolve = options.autoSolveMissingAnswers !== false;
    const excludeImages = Boolean(options.excludeImageQuestions);

    // Chia lô trang (5 trang/lô); nếu nhiều hơn 1 lô thì đính kèm trang cuối làm tham chiếu bảng đáp án
    const pageRanges: number[][] = [];
    for (let start = 0; start < totalPages; start += PAGES_PER_CHUNK) {
      const end = Math.min(totalPages, start + PAGES_PER_CHUNK);
      const indices: number[] = [];
      for (let p = start; p < end; p++) indices.push(p);
      pageRanges.push(indices);
    }

    const lastPageBuffer =
      pageRanges.length > 1
        ? await this.slicePdfPages(
            pdfDoc,
            totalPages >= 10 ? [totalPages - 2, totalPages - 1] : [totalPages - 1],
          )
        : null;

    let detectedSubjectSlug = options.subject
      ? this.normalizeSubjectSlug(options.subject)
      : 'toan-hoc';
    let detectedGrade = Number(options.grade) || 12;
    let modelUsed = this.getModelChain()[0];
    const examSummaries: string[] = [];
    const rawExtracted: any[] = [];

    for (let cIdx = 0; cIdx < pageRanges.length; cIdx++) {
      const range = pageRanges[cIdx];
      const firstPage = range[0] + 1;
      const lastPage = range[range.length - 1] + 1;
      const pageRangeLabel = `trang ${firstPage}–${lastPage}`;

      const chunkBuf =
        pageRanges.length === 1
          ? fileBuffer
          : await this.slicePdfPages(pdfDoc, range);

      const isLastChunk = cIdx === pageRanges.length - 1;
      const buffersToSend =
        !isLastChunk && lastPageBuffer ? [chunkBuf, lastPageBuffer] : [chunkBuf];

      const prompt = this.buildExtractionPrompt({
        pageRangeLabel,
        totalPages,
        hasAnswerKeyTail: !isLastChunk && Boolean(lastPageBuffer),
        subjectHint: options.subject,
        gradeHint: options.grade,
        autoSolveMissingAnswers: autoSolve,
      });

      this.logger.log(
        `📄 Đang bóc tách PDF "${fileName}" — lô ${cIdx + 1}/${pageRanges.length} (${pageRangeLabel})...`,
      );

      const { parsed, modelUsed: chunkModel } = await this.callGeminiWithPdfBuffers(
        prompt,
        buffersToSend,
      );
      modelUsed = chunkModel;

      if (cIdx === 0) {
        if (!options.subject && parsed.detectedSubject) {
          detectedSubjectSlug = this.normalizeSubjectSlug(parsed.detectedSubject);
        }
        if (!options.grade && parsed.detectedGrade) {
          const g = Number(parsed.detectedGrade);
          if ([10, 11, 12].includes(g)) detectedGrade = g;
        }
      }
      if (parsed.examSummary) {
        examSummaries.push(String(parsed.examSummary).trim());
      }
      if (Array.isArray(parsed.questions)) {
        rawExtracted.push(...parsed.questions);
      }
    }

    const detectedSubjectName = SUBJECT_NAMES[detectedSubjectSlug] || 'Toán Học';
    const seenChunkStems = new Set<string>();
    const questions: PdfImportedQuestion[] = [];
    let filteredOutImageCount = 0;
    const nowIso = new Date().toISOString();
    const batchTs = Date.now();

    for (let i = 0; i < rawExtracted.length; i++) {
      const raw = rawExtracted[i] || {};
      const rawContent = String(raw.content || raw.question || '').trim();
      if (!rawContent) continue;

      // Chống trùng lặp do overlap với trang bảng đáp án cuối
      const chunkStem = normalizeQuestionStem(rawContent);
      if (chunkStem && seenChunkStems.has(chunkStem)) {
        continue;
      }
      if (chunkStem) seenChunkStems.add(chunkStem);

      const needsImageReview = Boolean(raw.needsImageReview);
      if (excludeImages && needsImageReview) {
        filteredOutImageCount++;
        continue;
      }

      const rawType = String(raw.type || 'SINGLE_CHOICE').toUpperCase().trim();
      const isTrueFalse = rawType === 'TRUE_FALSE';
      const isShort = rawType === 'SHORT_ANSWER' || rawType === 'FILL_BLANK';
      const uiType: 'SINGLE_CHOICE' | 'TRUE_FALSE' | 'FILL_BLANK' = isTrueFalse
        ? 'TRUE_FALSE'
        : isShort
          ? 'FILL_BLANK'
          : 'SINGLE_CHOICE';
      const prismaFormat: 'SINGLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER' = isTrueFalse
        ? 'TRUE_FALSE'
        : isShort
          ? 'SHORT_ANSWER'
          : 'SINGLE_CHOICE';

      const qIndex = questions.length + 1;
      const qId = `pdf_q_${batchTs}_${qIndex}`;
      const { bloomLevel, difficulty } = this.mapBloomToDifficulty(raw.bloomLevel);
      const chapterId = Math.max(1, Number(raw.chapterId) || 1);
      const topic = String(raw.topic || `Chuyên đề Chương ${chapterId}`).trim();

      let answers: PdfImportedQuestion['answers'] = [];
      let shortAnswerText = String(raw.shortAnswer || '').trim();

      if (isShort) {
        answers = shortAnswerText
          ? [
              {
                id: `${qId}_ans_0`,
                question_id: qId,
                label: 'Đáp số',
                content: shortAnswerText,
                is_answer: true,
              },
            ]
          : [];
      } else {
        const defaultLabels = isTrueFalse ? ['a', 'b', 'c', 'd'] : ['A', 'B', 'C', 'D'];
        const rawAnsList: any[] = Array.isArray(raw.answers) ? raw.answers : [];
        answers = rawAnsList.map((a, aIdx) => ({
          id: `${qId}_ans_${aIdx}`,
          question_id: qId,
          label: String(a.label || defaultLabels[aIdx] || String.fromCharCode(65 + aIdx)).trim(),
          content: String(a.content || '').trim(),
          is_answer: Boolean(a.isCorrect ?? a.is_answer ?? a.isAnswer),
          explain: a.explain ? String(a.explain).trim() : undefined,
        }));
      }

      // Chuẩn hóa & kiểm tra cú pháp LaTeX (KaTeX)
      const { normalized, latexWarnings } = normalizeQuestionLatexFields({
        content: rawContent,
        explanation: String(raw.explanation || '').trim(),
        shortAnswer: shortAnswerText,
        answers,
      });

      shortAnswerText = normalized.shortAnswer || '';
      const normalizedAnswers = (normalized.answers || []) as PdfImportedQuestion['answers'];

      // Kiểm tra lỗi định dạng cơ bản
      const errorReasons: string[] = [];
      if (!normalized.content || normalized.content.length < 4) {
        errorReasons.push('Nội dung câu hỏi quá ngắn');
      }
      if (isShort) {
        if (!shortAnswerText) {
          errorReasons.push('Chưa có đáp số trả lời ngắn');
        }
      } else if (isTrueFalse) {
        if (normalizedAnswers.length < 2) {
          errorReasons.push('Thiếu mệnh đề Đúng/Sai');
        }
      } else {
        if (normalizedAnswers.length < 2) {
          errorReasons.push('Thiếu phương án trả lời');
        } else if (!normalizedAnswers.some((a) => a.is_answer)) {
          errorReasons.push('Chưa xác định đáp án đúng');
        }
      }

      const rawSource = String(raw.answerSource || 'FROM_PDF').toUpperCase();
      const answerSource: 'FROM_PDF' | 'AI_SOLVED' | 'MISSING' =
        rawSource === 'AI_SOLVED'
          ? 'AI_SOLVED'
          : rawSource === 'MISSING' || errorReasons.some((r) => r.includes('đáp án') || r.includes('đáp số'))
            ? 'MISSING'
            : 'FROM_PDF';

      const defaultPoints = isTrueFalse ? 1.0 : isShort ? 0.5 : 0.25;

      questions.push({
        id: qId,
        originalIndex: qIndex,
        title: `Câu ${Number(raw.questionNumber) || qIndex}`,
        type: uiType,
        questionFormat: prismaFormat,
        content: normalized.content || rawContent,
        answers: normalizedAnswers,
        shortAnswer: isShort ? shortAnswerText : undefined,
        shortAnswerCorrect: isShort ? shortAnswerText : undefined,
        explain: normalized.explanation || '',
        explanation: normalized.explanation || '',
        difficulty,
        bloomLevel,
        subject: detectedSubjectName,
        subjectSlug: detectedSubjectSlug,
        grade: detectedGrade,
        grade_level: detectedGrade,
        chapterId,
        chapter: `Chương ${chapterId}: ${topic}`,
        topic,
        points: defaultPoints,
        hasError: errorReasons.length > 0,
        errorReason: errorReasons.length > 0 ? errorReasons.join(' • ') : undefined,
        answerSource,
        needsImageReview,
        imageNote: raw.imageNote ? String(raw.imageNote).trim() : undefined,
        latexWarnings,
        generationMethod: 'PDF_AI_IMPORT',
        created_at: nowIso,
      });
    }

    const singleChoiceCount = questions.filter((q) => q.type === 'SINGLE_CHOICE').length;
    const trueFalseCount = questions.filter((q) => q.type === 'TRUE_FALSE').length;
    const shortAnswerCount = questions.filter((q) => q.type === 'FILL_BLANK').length;
    const aiSolvedCount = questions.filter((q) => q.answerSource === 'AI_SOLVED').length;
    const needsImageReviewCount = questions.filter((q) => q.needsImageReview).length;
    const latexWarningCount = questions.filter((q) => q.latexWarnings.length > 0).length;

    const report: PdfImportSummaryReport = {
      fileName,
      totalPages,
      chunksProcessed: pageRanges.length,
      detectedSubjectSlug,
      detectedSubjectName,
      detectedGrade,
      extractedCount: questions.length,
      singleChoiceCount,
      trueFalseCount,
      shortAnswerCount,
      aiSolvedCount,
      needsImageReviewCount,
      latexWarningCount,
      filteredOutImageCount,
      modelUsed,
      summary:
        examSummaries[0] ||
        `Đã trích xuất ${questions.length} câu hỏi từ đề "${fileName}" (${totalPages} trang).`,
    };

    return { report, questions };
  }
}
