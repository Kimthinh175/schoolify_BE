import { BadRequestException } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import {
  normalizeLatexText,
  normalizeQuestionLatexFields,
} from './latex-normalizer.util';
import { PdfExamImportService } from './pdf-exam-import.service';

describe('LaTeX Normalizer & PdfExamImportService', () => {
  describe('normalizeLatexText', () => {
    it('normalizes delimiters, double-escaped commands, and Unicode math symbols cleanly', () => {
      const res = normalizeLatexText(
        'Giải bất phương trình \\( \\\\frac{x^2 - 1}{x + 1} ≤ 0 \\) trên ℝ',
      );
      expect(res.text).toContain('$\\frac{x^2 - 1}{x + 1} \\le 0$');
      expect(res.text).toContain('$\\mathbb{R}$');
      expect(res.warnings).toHaveLength(0);
    });

    it('reports unbalanced dollar delimiters and unbalanced curly braces', () => {
      const oddDollar = normalizeLatexText('Tính tích phân $x^2 + 1');
      expect(oddDollar.warnings.some((w) => w.includes('$'))).toBe(true);

      const badBrace = normalizeLatexText('Tính $\\frac{1}{2$');
      expect(badBrace.warnings.some((w) => w.includes('{ }'))).toBe(true);
    });

    it('normalizes all question fields and collects warnings per field', () => {
      const { normalized, latexWarnings } = normalizeQuestionLatexFields({
        content: 'Tìm đạo hàm của \\(y = x^2\\)',
        explanation: 'Ta có \\(y\' = 2x\\)',
        answers: [
          { label: 'A', content: '$2x$', is_answer: true },
          { label: 'B', content: '$x^2', is_answer: false },
        ],
      });
      expect(normalized.content).toBe('Tìm đạo hàm của $y = x^2$');
      expect(latexWarnings).toHaveLength(1);
      expect(latexWarnings[0]).toContain('Đáp án B');
    });
  });

  describe('PdfExamImportService', () => {
    let service: PdfExamImportService;
    const origKey = process.env.GEMINI_API_KEY;
    const origFetch = global.fetch;

    beforeEach(() => {
      service = new PdfExamImportService();
      process.env.GEMINI_API_KEY = 'test-pdf-gemini-key';
    });

    afterEach(() => {
      process.env.GEMINI_API_KEY = origKey;
      global.fetch = origFetch;
      jest.restoreAllMocks();
    });

    it('rejects non-PDF files that fail %PDF- magic byte validation', async () => {
      const fakePdf = Buffer.from('NOT A REAL PDF FILE CONTENT');
      await expect(
        service.importQuestionsFromPdf(fakePdf, 'fake.pdf'),
      ).rejects.toThrow(BadRequestException);
    });

    it('extracts questions with normalized LaTeX and summary metrics from a valid PDF', async () => {
      const doc = await PDFDocument.create();
      doc.addPage([595, 842]);
      const pdfBytes = await doc.save();

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      detectedSubject: 'toan-hoc',
                      detectedGrade: 12,
                      examSummary: 'Đề ôn tập khảo sát hàm số Toán 12',
                      questions: [
                        {
                          questionNumber: 1,
                          type: 'SINGLE_CHOICE',
                          content: 'Tìm đạo hàm của hàm số \\(y = \\\\frac{x^2}{2}\\)',
                          answers: [
                            { label: 'A', content: '$x$', isCorrect: true },
                            { label: 'B', content: '$2x$', isCorrect: false },
                            { label: 'C', content: '$x^2$', isCorrect: false },
                            { label: 'D', content: '$1$', isCorrect: false },
                          ],
                          explanation: 'Ta có $y\' = x$.',
                          bloomLevel: 'NHAN_BIET',
                          chapterId: 1,
                          topic: 'Đạo hàm và ứng dụng',
                          answerSource: 'FROM_PDF',
                          needsImageReview: false,
                        },
                        {
                          questionNumber: 2,
                          type: 'SHORT_ANSWER',
                          content: 'Cho đồ thị hàm số như hình vẽ. Tìm cực đại.',
                          answers: [],
                          shortAnswer: '3',
                          explanation: 'Nhìn đồ thị có cực đại bằng $3$.',
                          bloomLevel: 'THONG_HIEU',
                          chapterId: 1,
                          topic: 'Đọc đồ thị',
                          answerSource: 'AI_SOLVED',
                          needsImageReview: true,
                          imageNote: 'Có đồ thị hàm bậc 3',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }) as any;

      const { report, questions } = await service.importQuestionsFromPdf(
        Buffer.from(pdfBytes),
        'de-toan-12.pdf',
      );

      expect(report.totalPages).toBe(1);
      expect(report.detectedSubjectSlug).toBe('toan-hoc');
      expect(report.extractedCount).toBe(2);
      expect(report.aiSolvedCount).toBe(1);
      expect(report.needsImageReviewCount).toBe(1);
      expect(questions[0].content).toBe('Tìm đạo hàm của hàm số $y = \\frac{x^2}{2}$');
      expect(questions[0].latexWarnings).toHaveLength(0);
      expect(questions[1].type).toBe('FILL_BLANK');
      expect(questions[1].shortAnswerCorrect).toBe('3');
    });
  });
});
