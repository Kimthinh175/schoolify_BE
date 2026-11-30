import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../database/prisma.service';
import { ReviewsController } from './reviews.controller';
import { isDiagnosticSubmission, ReviewsService } from './reviews.service';

describe('ReviewsModule (Unit Tests)', () => {
  let controller: ReviewsController;
  let service: ReviewsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      studentProfile: {
        findUnique: jest.fn().mockResolvedValue({ id: 'sp-1' }),
      },
      studentSubjectDiagnostic: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      examSubmission: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      userReview: {
        aggregate: jest.fn().mockResolvedValue({
          _avg: { rating: 4.8 },
          _count: { id: 2 },
        }),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn(),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u-1',
          fullname: 'Nguyễn Minh Anh',
          avatar_url: null,
          student_profile: {
            grade_level: 'Lớp 12',
            school_name: 'THPT Chu Văn An',
          },
        }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReviewsController],
      providers: [
        ReviewsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    controller = module.get<ReviewsController>(ReviewsController);
    service = module.get<ReviewsService>(ReviewsService);
  });

  it('marks diagnostic submissions as ineligible even when submitted', () => {
    const diagSet = new Set<string>(['sub-linked-diag']);
    expect(
      isDiagnosticSubmission(
        { id: 'sub-linked-diag', exam_title: 'Đề Toán 12', snapshot_data: {} },
        diagSet,
      ),
    ).toBe(true);
    expect(
      isDiagnosticSubmission(
        {
          id: 'sub-assess',
          exam_title: 'Đánh giá năng lực Toán 12',
          snapshot_data: { level: 'ASSESSMENT', practiceMode: 'ASSESSMENT' },
        },
        diagSet,
      ),
    ).toBe(true);
    expect(
      isDiagnosticSubmission(
        {
          id: 'sub-real',
          exam_title: 'Đề thi thử THPT Quốc gia 2025',
          exam_type: 'STANDARD',
          snapshot_data: { level: 'MEDIUM', practiceMode: 'MOCK_EXAM' },
        },
        diagSet,
      ),
    ).toBe(false);
  });

  it('rejects review eligibility when student has only completed a diagnostic exam', async () => {
    prisma.studentSubjectDiagnostic.findMany.mockResolvedValue([
      { submission_id: 'sub-diag-1' },
    ]);
    prisma.examSubmission.findMany.mockResolvedValue([
      {
        id: 'sub-diag-1',
        exam_title: 'Đánh giá năng lực Toán 12',
        exam_type: 'STANDARD',
        score: 7.5,
        submitted_at: new Date(),
        snapshot_data: { level: 'ASSESSMENT', practiceMode: 'ASSESSMENT' },
      },
    ]);

    const res = await controller.checkEligibility({ id: 'u-1' });
    expect(res.data.eligible).toBe(false);
    expect(res.data.diagnosticOnly).toBe(true);
    expect(res.data.reason).toBe('REQUIRES_NON_DIAGNOSTIC_EXAM');

    await expect(
      service.upsertMyReview('u-1', {
        rating: 5,
        content: 'Rất thích trải nghiệm ôn thi trên nền tảng!',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows verified student with >= 1 non-diagnostic exam to submit and update review', async () => {
    prisma.studentSubjectDiagnostic.findMany.mockResolvedValue([
      { submission_id: 'sub-diag-1' },
    ]);
    prisma.examSubmission.findMany.mockResolvedValue([
      {
        id: 'sub-real-1',
        exam_title: 'Đề kiểm tra Chương 1 Toán 12',
        exam_type: 'STANDARD',
        score: 9.25,
        submitted_at: new Date('2026-11-30T10:00:00Z'),
        snapshot_data: { level: 'MEDIUM', practiceMode: 'TOPIC' },
      },
      {
        id: 'sub-diag-1',
        exam_title: 'Kiểm tra đánh giá năng lực',
        exam_type: 'STANDARD',
        score: 6.5,
        submitted_at: new Date('2026-11-29T10:00:00Z'),
        snapshot_data: { level: 'ASSESSMENT' },
      },
    ]);

    const createdRow = {
      id: 'rev-1',
      user_id: 'u-1',
      author_name: 'Nguyễn Minh Anh',
      author_avatar: null,
      grade_level: 'Lớp 12',
      school_name: 'THPT Chu Văn An',
      rating: 5,
      content: 'Đề bám sát ma trận 2025, lời giải AI rõ từng bước.',
      verified_submission_id: 'sub-real-1',
      verified_exam_title: 'Đề kiểm tra Chương 1 Toán 12',
      verified_exam_score: 9.25,
      completed_exam_count: 1,
      is_published: true,
      created_at: new Date(),
      updated_at: new Date(),
    };
    prisma.userReview.upsert.mockResolvedValue(createdRow);
    prisma.userReview.findUnique.mockResolvedValue(createdRow);

    const out = await controller.submitReview(
      { id: 'u-1' },
      { rating: 5, content: '  Đề bám sát ma trận 2025, lời giải AI rõ từng bước.  ' },
    );

    expect(out.success).toBe(true);
    expect(prisma.userReview.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'u-1' },
        create: expect.objectContaining({
          verified_submission_id: 'sub-real-1',
          verified_exam_title: 'Đề kiểm tra Chương 1 Toán 12',
          verified_exam_score: 9.25,
          completed_exam_count: 1,
          rating: 5,
        }),
      }),
    );
    expect(out.data.eligibility.eligible).toBe(true);
    expect(out.data.review.completedExamCount).toBe(1);
  });

  it('rejects whitespace-only review content even if eligible', async () => {
    await expect(
      service.upsertMyReview('u-1', { rating: 5, content: '           ' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows graduation 12 exams for reviews while continuing to exclude DGNL / diagnostic tests', () => {
    const emptyDiagSet = new Set<string>();
    expect(
      isDiagnosticSubmission(
        {
          id: 'sub-grad-1',
          exam_title: 'Đề luyện thi Tốt nghiệp THPT 12 (Chuẩn 2025) — Toán Học',
          exam_type: 'GRADUATION_EXAM',
          snapshot_data: { examTrack: 'GRADUATION_EXAM', level: 'GRADUATION_EXAM' },
        },
        emptyDiagSet,
      ),
    ).toBe(false);

    expect(
      isDiagnosticSubmission(
        {
          id: 'sub-dgnl-test-1',
          exam_title: 'Bài test Đánh giá năng lực 12 — Toán Học',
          exam_type: 'DGNL_TEST',
          snapshot_data: { examTrack: 'DGNL_TEST', level: 'DGNL_TEST' },
        },
        emptyDiagSet,
      ),
    ).toBe(true);
  });
});
