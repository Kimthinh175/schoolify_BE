import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac } from 'crypto';
import { Reflector } from '@nestjs/core';
import { BloomLevel, QuestionFormat, SystemRole } from '@prisma/client';
import { ExamsController } from './exams.controller';
import { ExamsService } from './exams.service';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { KnowledgeRoadmapService } from './knowledge-roadmap.service';
import { PrismaService } from '../../database/prisma.service';
import {
  ensureGrade1011BloomBankSeeded,
  GRADE10_11_BLOOM_SEED_ITEMS,
} from './grade10-11-bloom-seed.constant';
import { getCurriculumChapters } from './curriculum-chapters.constant';
import { getJwtSecret } from '../auth/jwt-secret.util';

function signTestJwt(payload: Record<string, any>): string {
  const secret = getJwtSecret();
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');
  return `${headerB64}.${payloadB64}.${sig}`;
}

describe('ExamsModule Security & Grading (Unit Tests)', () => {
  let service: ExamsService;
  let prisma: any;
  let roadmapService: any;

  const todayVn = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
      },
      studentProfile: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn().mockImplementation(async ({ where, data }: any) => ({
          id: where.id || 'sp-1',
          user_id: 'student-1',
          exam_points: 9,
          points: 0,
          last_daily_grant_date: todayVn,
          ...data,
        })),
      },
      question: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      examSubmission: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      examPointLog: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      studentPoolCursor: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      studentChapterProgress: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      studentSubjectDiagnostic: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    roadmapService = {
      extractOutcomesFromSubmission: jest.fn().mockReturnValue([]),
      recordQuestionOutcomes: jest.fn().mockResolvedValue({ topicDeltas: [], nextRecommendedStep: null }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExamsService,
        { provide: PrismaService, useValue: prisma },
        { provide: KnowledgeRoadmapService, useValue: roadmapService },
      ],
    }).compile();

    service = module.get<ExamsService>(ExamsService);
  });

  describe('Auth & Header Spoofing Prevention', () => {
    it('ignores spoofed x-user-role / x-user-id when JWT is absent', async () => {
      const req = {
        headers: {
          'x-user-id': 'victim-user',
          'x-user-role': 'SUPER_ADMIN',
        },
        cookies: {},
      };
      await expect(service.resolveAuthenticatedUser(req, false)).resolves.toBeNull();
      await expect(service.resolveAuthenticatedUser(req, true)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('uses authoritative DB role from verified JWT and rejects x-user-role escalation', async () => {
      const jwt = signTestJwt({
        sub: 'student-1',
        role: 'USER',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'student-1',
        email: 'hs1@schoolify.top',
        fullname: 'Hoc Sinh 1',
        role: 'USER',
        student_profile: { id: 'sp-1' },
      });

      const resolved = await service.resolveAuthenticatedUser(
        {
          headers: {
            authorization: `Bearer ${jwt}`,
            'x-user-id': 'admin-victim',
            'x-user-role': 'SUPER_ADMIN',
          },
        },
        true,
      );

      expect(resolved?.id).toBe('student-1');
      expect(resolved?.role).toBe('USER');
    });
  });

  describe('Exam Points & Anti-Cheat Enforcement', () => {
    it('does NOT allow regular student to bypass point check with skipPointCheck=true', async () => {
      prisma.studentProfile.findUnique.mockResolvedValueOnce({
        id: 'sp-zero',
        user_id: 'student-zero',
        exam_points: 0,
        points: 0,
        active_package: 'FREE',
        grade_level: 'Lớp 12',
        last_daily_grant_date: todayVn,
      });

      await expect(
        service.generateMatrixExam(
          'student-zero',
          {
            subject: 'toan-hoc',
            grade: 12,
            totalQuestions: 10,
            level: 'BASIC',
            skipPointCheck: true,
          } as any,
          'USER',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('GDPT 2018 Multi-Format Grading & Anti-Cheat', () => {
    it('grades SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE (partial points), and SHORT_ANSWER accurately', async () => {
      prisma.studentProfile.findUnique.mockResolvedValue({
        id: 'sp-1',
        user_id: 'student-1',
        exam_points: 9,
        points: 5,
        grade_level: 'Lớp 12',
        last_daily_grant_date: todayVn,
      });
      prisma.examSubmission.findUnique.mockResolvedValue(null);
      prisma.examSubmission.create.mockImplementation(async ({ data }: any) => ({
        id: 'sub-1',
        attempt_token: data.attempt_token,
        score: data.score,
        total_points: data.total_points,
        submitted_at: new Date(),
      }));

      prisma.question.findUnique.mockImplementation(async ({ where }: any) => {
        if (where.id === 'q-mcq') {
          return {
            id: 'q-mcq',
            question_format: QuestionFormat.SINGLE_CHOICE,
            default_points: 1,
            answers: [
              { id: 'a1', sub_label: 'A', is_answer: true },
              { id: 'a2', sub_label: 'B', is_answer: false },
            ],
          };
        }
        if (where.id === 'q-multi') {
          return {
            id: 'q-multi',
            question_format: QuestionFormat.MULTI_CHOICE,
            default_points: 1,
            answers: [
              { id: 'm1', sub_label: 'A', is_answer: true },
              { id: 'm2', sub_label: 'B', is_answer: false },
              { id: 'm3', sub_label: 'C', is_answer: true },
            ],
          };
        }
        if (where.id === 'q-tf') {
          return {
            id: 'q-tf',
            question_format: QuestionFormat.TRUE_FALSE,
            default_points: 1,
            answers: [
              { id: 'tf1', sub_label: 'a', is_answer: true },
              { id: 'tf2', sub_label: 'b', is_answer: false },
              { id: 'tf3', sub_label: 'c', is_answer: true },
              { id: 'tf4', sub_label: 'd', is_answer: false },
            ],
          };
        }
        if (where.id === 'q-sa') {
          return {
            id: 'q-sa',
            question_format: QuestionFormat.SHORT_ANSWER,
            default_points: 1,
            answer: '42',
            answers: [],
          };
        }
        return null;
      });

      const result = await service.submitExam(
        'student-1',
        {
          examTitle: 'Đề kiểm tra hỗn hợp',
          subjectSlug: 'toan-hoc',
          grade: 12,
          timeSpentSeconds: 120,
          scoreOverride: 10, // Attempt cheat override by student
          answers: {
            multipleChoices: {
              'q-mcq': 'A', // +1.0
              'q-multi': 'A,C', // +1.0 (both correct)
            },
            trueFalseAnswers: {
              'q-tf': { a: true, b: false, c: true, d: true }, // 3/4 correct -> 0.5 pts
            },
            shortAnswers: {
              'q-sa': ' 42 ', // +1.0
            },
          },
          snapshotData: { totalQuestions: 4 },
        } as any,
        'USER',
      );

      // Total earned = 1 + 1 + 0.5 + 1 = 3.5 / 4.0 -> 8.75/10 (ignores student scoreOverride=10)
      expect(result.score).toBe(8.75);
    });

    it('does not auto-award 100% score or points for non-existent DB question IDs', async () => {
      prisma.studentProfile.findUnique.mockResolvedValue({
        id: 'sp-1',
        user_id: 'student-1',
        exam_points: 9,
        points: 0,
        grade_level: 'Lớp 12',
        last_daily_grant_date: todayVn,
      });
      prisma.question.findUnique.mockResolvedValue(null);
      prisma.examSubmission.findUnique.mockResolvedValue(null);
      prisma.examSubmission.create.mockImplementation(async ({ data }: any) => ({
        id: 'sub-fake',
        attempt_token: data.attempt_token,
        score: data.score,
        total_points: 10,
        submitted_at: new Date(),
      }));

      const result = await service.submitExam(
        'student-1',
        {
          examTitle: 'Fake exam',
          answers: { multipleChoices: { 'fake-id-1': 'A', 'fake-id-2': 'B' } },
          scoreOverride: 10,
        } as any,
        'USER',
      );

      expect(result.score).toBe(0);
      expect(result.pointSettlement).toBeNull();
    });
  });

  describe('IDOR & History Access Control', () => {
    it('blocks non-owner student from reading another student snapshot (403 Forbidden)', async () => {
      prisma.examSubmission.findFirst.mockResolvedValueOnce({
        id: 'sub-victim',
        attempt_token: 'att_abc123',
        student_id: 'sp-victim',
        exam_title: 'Đề Toán 12',
        score: 9.5,
        total_points: 10,
        time_spent_seconds: 300,
        submitted_at: new Date(),
        snapshot_data: {},
        student: { user_id: 'user-victim', user: { fullname: 'Victim' } },
      });

      await expect(
        service.getSnapshotById('sub-victim', {
          id: 'user-attacker',
          role: 'USER',
          schoolRoles: ['USER'],
          isTeacher: false,
          isParent: false,
          linkedStudentIds: [],
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns empty list from getPracticeHistory when unauthenticated instead of querying all users', async () => {
      const res = await service.getPracticeHistory(null, 1, 10);
      expect(res.items).toEqual([]);
      expect(res.pagination.totalItems).toBe(0);
      expect(prisma.examSubmission.findMany).not.toHaveBeenCalled();
    });
  });

  describe('unlockChapterJump (same unlocked level + BASIC/MEDIUM only)', () => {
    it('blocks jumping at ADVANCED level unconditionally', async () => {
      prisma.studentProfile.findUnique.mockResolvedValue({
        id: 'sp-jump',
        user_id: 'u-jump',
        grade_level: '12',
      });
      await expect(
        service.unlockChapterJump('u-jump', {
          subject: 'toan-hoc',
          grade: 12,
          chapterId: 2,
          level: 'ADVANCED',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks jumping to MEDIUM chapter 2 when MEDIUM is not unlocked yet on that track', async () => {
      prisma.studentProfile.findUnique.mockResolvedValue({
        id: 'sp-jump',
        user_id: 'u-jump',
        grade_level: '12',
      });
      prisma.studentChapterProgress = {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn(),
      };

      await expect(
        service.unlockChapterJump('u-jump', {
          subject: 'toan-hoc',
          grade: 12,
          chapterId: 2,
          level: 'MEDIUM',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.studentChapterProgress.upsert).not.toHaveBeenCalled();
    });

    it('allows jumping to MEDIUM chapter on same track only after scoring > 5.0 on that chapter, and blocks <= 5.0 or other track', async () => {
      prisma.studentProfile.findUnique.mockResolvedValue({
        id: 'sp-jump',
        user_id: 'u-jump',
        grade_level: '12',
      });
      prisma.studentChapterProgress = {
        findMany: jest.fn().mockResolvedValue([
          {
            chapter_id: 1, // TOAN_SO Chương 1 completed BASIC -> opens TOAN_SO MEDIUM
            basic_completed: true,
            medium_completed: false,
            medium_unlocked_manually: false,
            basic_best_score: 8.0,
            medium_best_score: 0,
          },
          {
            chapter_id: 3, // TOAN_SO Chương 3 đạt 6.5đ (> 5.0)
            basic_completed: false,
            medium_completed: false,
            medium_unlocked_manually: false,
            basic_best_score: 0,
            medium_best_score: 6.5,
          },
          {
            chapter_id: 2, // TOAN_SO Chương 2 chỉ đạt đúng 5.0đ (không > 5.0) -> phải chặn!
            basic_completed: false,
            medium_completed: false,
            medium_unlocked_manually: false,
            basic_best_score: 0,
            medium_best_score: 5.0,
          },
        ]),
        upsert: jest.fn().mockResolvedValue({ chapter_id: 3 }),
      };

      // Score = 5.0 (not > 5.0): blocked
      await expect(
        service.unlockChapterJump('u-jump', {
          subject: 'toan-hoc',
          grade: 12,
          chapterId: 2,
          level: 'MEDIUM',
        }),
      ).rejects.toThrow(ForbiddenException);

      // Same track (TOAN_SO ch3) with score 6.5 (> 5.0): allowed
      const res = await service.unlockChapterJump('u-jump', {
        subject: 'toan-hoc',
        grade: 12,
        chapterId: 3,
        level: 'MEDIUM',
      });
      expect(res.unlocked).toBe(true);
      expect(res.level).toBe('MEDIUM');
      expect(prisma.studentChapterProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ medium_unlocked_manually: true }),
          update: { medium_unlocked_manually: true },
        }),
      );

      // Different track (TOAN_HINH ch7): still blocked because TOAN_HINH MEDIUM is locked
      await expect(
        service.unlockChapterJump('u-jump', {
          subject: 'toan-hoc',
          grade: 12,
          chapterId: 7,
          level: 'MEDIUM',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('requires strictly > 5.0 score on the target chapter before allowing BASIC jump unlock', async () => {
      prisma.studentProfile.findUnique.mockResolvedValue({
        id: 'sp-jump',
        user_id: 'u-jump',
        grade_level: '12',
      });
      prisma.studentChapterProgress = {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([]) // chưa thi chương 3 -> chặn
          .mockResolvedValueOnce([{ chapter_id: 3, basic_best_score: 5.0 }]) // đúng 5.0 -> chặn
          .mockResolvedValueOnce([{ chapter_id: 3, basic_best_score: 6.0 }]), // > 5.0 -> cho mở
        upsert: jest.fn().mockResolvedValue({ chapter_id: 3 }),
      };

      await expect(
        service.unlockChapterJump('u-jump', {
          subject: 'toan-hoc',
          grade: 12,
          chapterId: 3,
          level: 'BASIC',
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.unlockChapterJump('u-jump', {
          subject: 'toan-hoc',
          grade: 12,
          chapterId: 3,
          level: 'BASIC',
        }),
      ).rejects.toThrow(ForbiddenException);

      const res = await service.unlockChapterJump('u-jump', {
        subject: 'toan-hoc',
        grade: 12,
        chapterId: 3,
        level: 'BASIC',
      });
      expect(res.unlocked).toBe(true);
      expect(res.level).toBe('BASIC');
      expect(prisma.studentChapterProgress.upsert).toHaveBeenCalled();
    });

    it('unlocks jumped chapter on exam submission only when score > 5.0 (blocks 5.0 and below)', async () => {
      prisma.studentChapterProgress = {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn().mockImplementation(async ({ create }: any) => create),
      };

      // Score = 5.0 on locked chapter 3 -> NOT unlocked
      const failRes = await (service as any).upsertChapterProgressAfterExam({
        studentProfileId: 'sp-jump',
        subjectSlug: 'toan-hoc',
        grade: 12,
        chapterId: 3,
        levelCode: 'BASIC',
        score: 5.0,
        isChapterJump: true,
      });
      expect(failRes.passed).toBe(false);
      expect(failRes.jumpUnlocked).toBe(false);
      expect(failRes.basicCompleted).toBe(false);

      // Score = 6.0 (> 5.0) on locked chapter 3 -> unlocked + completed
      const passRes = await (service as any).upsertChapterProgressAfterExam({
        studentProfileId: 'sp-jump',
        subjectSlug: 'toan-hoc',
        grade: 12,
        chapterId: 3,
        levelCode: 'BASIC',
        score: 6.0,
        isChapterJump: true,
      });
      expect(passRes.passed).toBe(true);
      expect(passRes.jumpUnlocked).toBe(true);
      expect(passRes.basicCompleted).toBe(true);
      expect(prisma.studentChapterProgress.upsert).toHaveBeenLastCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            basic_unlocked_manually: true,
            basic_completed: true,
          }),
        }),
      );
    });
  });

  describe('getOrInitStudentProfile', () => {
    it('initializes new student profile with 0 Ngọc Tri Thức and 9 Tia Sáng', async () => {
      prisma.studentProfile.findUnique.mockResolvedValueOnce(null);
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'u-fresh',
        role: 'USER',
      });
      prisma.studentProfile.create.mockImplementationOnce(async ({ data }: any) => ({
        id: 'sp-fresh',
        ...data,
      }));

      const profile = await service.getOrInitStudentProfile('u-fresh', 12);

      expect(prisma.studentProfile.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: 'u-fresh',
          grade_level: 'Lớp 12',
          points: 0,
          exam_points: 9,
          active_package: 'FREE',
        }),
      });
      expect(profile.points).toBe(0);
    });
  });

  describe('Grade 12 Independent Tracks (DGNL 12 & Graduation 2025)', () => {
    it('generates structured 3-part 2025 Graduation exam (12 SINGLE_CHOICE + 4 TRUE_FALSE + 6 SHORT_ANSWER) for Toán 12', async () => {
      prisma.studentProfile.findUnique.mockResolvedValue({
        id: 'sp-grad-12',
        user_id: 'u-grad-12',
        exam_points: 9,
        points: 0,
        last_daily_grant_date: todayVn,
      });

      const metaPool: any[] = [];
      for (let i = 1; i <= 15; i++) {
        metaPool.push({
          id: `mc-${i}`,
          chapter_id: ((i - 1) % 8) + 1,
          bloom_level: 'THONG_HIEU',
          topic_tag: 'Giải tích 12',
          question_format: QuestionFormat.SINGLE_CHOICE,
          default_points: 0.25,
        });
      }
      for (let i = 1; i <= 6; i++) {
        metaPool.push({
          id: `tf-${i}`,
          chapter_id: i,
          bloom_level: 'VAN_DUNG',
          topic_tag: 'Đúng Sai 12',
          question_format: QuestionFormat.TRUE_FALSE,
          default_points: 1.0,
        });
      }
      for (let i = 1; i <= 8; i++) {
        metaPool.push({
          id: `sa-${i}`,
          chapter_id: i,
          bloom_level: 'VAN_DUNG',
          topic_tag: 'Trả lời ngắn 12',
          question_format: QuestionFormat.SHORT_ANSWER,
          default_points: 0.5,
        });
      }

      prisma.question.findMany.mockImplementation(async ({ where }: any) => {
        if (where?.id?.in) {
          return (where.id.in as string[]).map((id) => {
            const meta = metaPool.find((m) => m.id === id)!;
            return {
              ...meta,
              subject: 'toan-hoc',
              grade: 12,
              title: `Câu ${id}`,
              question: `Nội dung ${id}`,
              explanation: `Giải thích ${id}`,
              answer: meta.question_format === QuestionFormat.SHORT_ANSWER ? '42' : 'A',
              answers:
                meta.question_format === QuestionFormat.TRUE_FALSE
                  ? [
                      { id: `${id}-a`, sub_label: 'a', content: 'Ý a', is_answer: true },
                      { id: `${id}-b`, sub_label: 'b', content: 'Ý b', is_answer: false },
                      { id: `${id}-c`, sub_label: 'c', content: 'Ý c', is_answer: true },
                      { id: `${id}-d`, sub_label: 'd', content: 'Ý d', is_answer: false },
                    ]
                  : meta.question_format === QuestionFormat.SINGLE_CHOICE
                    ? [
                        { id: `${id}-A`, sub_label: 'A', content: '1', is_answer: true },
                        { id: `${id}-B`, sub_label: 'B', content: '2', is_answer: false },
                        { id: `${id}-C`, sub_label: 'C', content: '3', is_answer: false },
                        { id: `${id}-D`, sub_label: 'D', content: '4', is_answer: false },
                      ]
                    : [],
            };
          });
        }
        return metaPool;
      });

      const generated = await service.generateMatrixExam('u-grad-12', {
        subject: 'toan-hoc',
        grade: 12,
        totalQuestions: 22,
        examTrack: 'GRADUATION_EXAM',
      });

      expect(generated.examTrack).toBe('GRADUATION_EXAM');
      expect(generated.durationMinutes).toBe(90);
      expect(generated.totalQuestions).toBe(22);
      expect(generated.sections).toHaveLength(3);

      const formats = generated.questions.map((q: any) => q.questionFormat);
      expect(formats.slice(0, 12).every((f: any) => f === QuestionFormat.SINGLE_CHOICE)).toBe(true);
      expect(formats.slice(12, 16).every((f: any) => f === QuestionFormat.TRUE_FALSE)).toBe(true);
      expect(formats.slice(16, 22).every((f: any) => f === QuestionFormat.SHORT_ANSWER)).toBe(true);

      const totalWeight = generated.questions.reduce((s: number, q: any) => s + q.points, 0);
      expect(totalWeight).toBeCloseTo(10, 5);
    });

    it('keeps DGNL_TEST independent of SGK diagnostic & chapter progression on submitExam', async () => {
      prisma.studentProfile.findUnique.mockResolvedValue({
        id: 'sp-dgnl',
        user_id: 'u-dgnl',
        exam_points: 9,
        points: 0,
        last_daily_grant_date: todayVn,
      });
      prisma.question.findUnique.mockResolvedValue({
        id: 'q-dgnl-1',
        question_format: QuestionFormat.SINGLE_CHOICE,
        bloom_level: 'VAN_DUNG',
        chapter_id: 2,
        subject: 'toan-hoc',
        default_points: 1,
        explanation: 'Ok',
        answers: [{ id: 'a-1', sub_label: 'A', is_answer: true }],
      });
      prisma.examSubmission.create.mockResolvedValue({
        id: 'sub-dgnl-1',
        submitted_at: new Date(),
      });
      prisma.studentSubjectDiagnostic.upsert = jest.fn();

      const out = await service.submitExam('u-dgnl', {
        subjectSlug: 'toan-hoc',
        grade: 12,
        chapterId: 2,
        practiceMode: 'MOCK_EXAM',
        examTrack: 'DGNL_TEST',
        level: 'DGNL_TEST',
        answers: {
          multipleChoices: { 'q-dgnl-1': 'a-1' },
        },
        snapshotData: {
          examTrack: 'DGNL_TEST',
          originalExam: { totalQuestions: 1 },
        },
      } as any);

      expect(out.score).toBe(10);
      expect(prisma.examSubmission.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            exam_type: 'DGNL_TEST',
          }),
        }),
      );
      expect(prisma.studentSubjectDiagnostic.upsert).not.toHaveBeenCalled();
      expect(prisma.studentChapterProgress.upsert).not.toHaveBeenCalled();
    });
  });

  describe('Package Daily Ngọc Tri Thức Upper Cap & +9 Tia Sáng Daily Accumulation', () => {
    const yesterdayVn = '2026-01-01';

    it('STUDENT_50K: caps daily +5 grant to +3 when balance is 47 so total rounds to 50 without resetting Tia Sang', async () => {
      const existing = {
        id: 'sp-50k-47',
        user_id: 'u-50k-47',
        exam_points: 2,
        points: 47,
        active_package: 'STUDENT_50K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: yesterdayVn,
      };
      prisma.studentProfile.findUnique.mockResolvedValueOnce(existing);
      prisma.examPointLog.findFirst.mockResolvedValueOnce(null);
      prisma.studentProfile.update.mockImplementationOnce(async ({ data }: any) => ({
        ...existing,
        ...data,
      }));

      const profile = await service.getOrInitStudentProfile('u-50k-47');

      expect(profile.exam_points).toBe(2);
      expect(profile.points).toBe(50);
      expect(prisma.examPointLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action_type: 'DAILY_GRANT_XIN',
          points_before: 47,
          points_delta: 3,
          points_after: 50,
        }),
      });
    });

    it('STUDENT_50K: grants 0 daily package gems and preserves existing 52 Ngọc & existing Tia Sang when already above cap 50', async () => {
      prisma.studentProfile.findUnique.mockResolvedValueOnce({
        id: 'sp-50k-52',
        user_id: 'u-50k-52',
        exam_points: 5,
        points: 52,
        active_package: 'STUDENT_50K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: yesterdayVn,
      });

      const profile = await service.getOrInitStudentProfile('u-50k-52');

      expect(profile.exam_points).toBe(5);
      expect(profile.points).toBe(52);
      const xinLogs = prisma.examPointLog.create.mock.calls.filter(
        (c: any) => c[0]?.data?.action_type === 'DAILY_GRANT_XIN',
      );
      expect(xinLogs).toHaveLength(0);
    });

    it('STUDENT_50K: grants full +5 when balance is 30 and caps fractional 47.5 -> +2.5 to 50', async () => {
      const existing1 = {
        id: 'sp-50k-30',
        user_id: 'u-50k-30',
        exam_points: 0,
        points: 30,
        active_package: 'STUDENT_50K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: yesterdayVn,
      };
      prisma.studentProfile.findUnique.mockResolvedValueOnce(existing1);
      prisma.examPointLog.findFirst.mockResolvedValueOnce(null);
      prisma.studentProfile.update.mockImplementationOnce(async ({ data }: any) => ({
        ...existing1,
        ...data,
      }));
      const p1 = await service.getOrInitStudentProfile('u-50k-30');
      expect(p1.points).toBe(35);

      const existing2 = {
        id: 'sp-50k-frac',
        user_id: 'u-50k-frac',
        exam_points: 0,
        points: 47.5,
        active_package: 'STUDENT_50K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: yesterdayVn,
      };
      prisma.studentProfile.findUnique.mockResolvedValueOnce(existing2);
      prisma.examPointLog.findFirst.mockResolvedValueOnce(null);
      prisma.studentProfile.update.mockImplementationOnce(async ({ data }: any) => ({
        ...existing2,
        ...data,
      }));
      const p2 = await service.getOrInitStudentProfile('u-50k-frac');
      expect(p2.points).toBe(50);
    });

    it('STUDENT_100K: caps daily +10 grant to +6 when balance is 94 and preserves 105 when above cap 100', async () => {
      const existing1 = {
        id: 'sp-100k-94',
        user_id: 'u-100k-94',
        exam_points: 4,
        points: 94,
        active_package: 'STUDENT_100K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: yesterdayVn,
      };
      prisma.studentProfile.findUnique.mockResolvedValueOnce(existing1);
      prisma.examPointLog.findFirst.mockResolvedValueOnce(null);
      prisma.studentProfile.update.mockImplementationOnce(async ({ data }: any) => ({
        ...existing1,
        ...data,
      }));
      const p1 = await service.getOrInitStudentProfile('u-100k-94');
      expect(p1.exam_points).toBe(4);
      expect(p1.points).toBe(100);
      expect(prisma.examPointLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action_type: 'DAILY_GRANT_XIN',
          points_before: 94,
          points_delta: 6,
          points_after: 100,
        }),
      });

      const existing2 = {
        id: 'sp-100k-105',
        user_id: 'u-100k-105',
        exam_points: 4,
        points: 105,
        active_package: 'STUDENT_100K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: yesterdayVn,
      };
      prisma.studentProfile.findUnique.mockResolvedValueOnce(existing2);
      const p2 = await service.getOrInitStudentProfile('u-100k-105');
      expect(p2.exam_points).toBe(4);
      expect(p2.points).toBe(105);
    });

    it('dailyCheckIn accumulates +9 Tia Sang without resetting accumulated balance and logs DAILY_CHECKIN', async () => {
      const existing = {
        id: 'sp-checkin-1',
        user_id: 'u-checkin-1',
        exam_points: 12,
        points: 20,
        active_package: 'FREE',
        last_daily_grant_date: yesterdayVn,
      };
      prisma.studentProfile.findUnique.mockResolvedValueOnce(existing);
      prisma.examPointLog.findFirst.mockResolvedValueOnce(null);
      prisma.studentProfile.update.mockResolvedValueOnce({
        ...existing,
        exam_points: 21,
        last_daily_grant_date: todayVn,
      });

      const res = await service.claimDailyExamPoints('u-checkin-1', {} as any);
      expect(res.claimed).toBe(true);
      expect(res.pointsDelta).toBe(9);
      expect(res.currentPoints).toBe(21);
      expect(prisma.examPointLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action_type: 'DAILY_CHECKIN',
          exam_level: 'TIA_SANG',
          points_before: 12,
          points_delta: 9,
          points_after: 21,
        }),
      });
    });

    it('allows HARD exam score rewards to exceed package daily cap (50 -> 52 on 10-point ADVANCED exam) and rewards Tia Sang on BASIC', async () => {
      prisma.studentProfile.findUnique.mockResolvedValueOnce({
        id: 'sp-50k-exam',
        user_id: 'u-50k-exam',
        exam_points: 15,
        points: 50,
        active_package: 'STUDENT_50K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: todayVn,
      });
      prisma.examPointLog.findFirst.mockResolvedValueOnce(null);
      prisma.studentProfile.update.mockImplementationOnce(async ({ data }: any) => ({
        id: 'sp-50k-exam',
        ...data,
      }));

      const settledHard = await service.settleExamSubmissionPoints('u-50k-exam', {
        level: 'ADVANCED',
        score: 10,
        examTitle: 'Đề luyện Toán 12 Nâng cao',
      } as any);

      expect(settledHard.rewardXinPoints).toBe(2);
      expect(settledHard.diamonds).toBe(52);
      expect(settledHard.scorePointDelta).toBe(0);

      // BASIC 10/10 awards +2 Tia Sang (0 diamonds)
      prisma.studentProfile.findUnique.mockResolvedValueOnce({
        id: 'sp-50k-exam',
        user_id: 'u-50k-exam',
        exam_points: 15,
        points: 52,
        active_package: 'STUDENT_50K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: todayVn,
      });
      prisma.examPointLog.findFirst.mockResolvedValueOnce(null);
      prisma.studentProfile.update.mockImplementationOnce(async ({ data }: any) => ({
        id: 'sp-50k-exam',
        ...data,
      }));

      const settledBasic = await service.settleExamSubmissionPoints('u-50k-exam', {
        level: 'BASIC',
        score: 10,
        examTitle: 'Đề luyện Toán 12 Cơ bản',
      } as any);

      expect(settledBasic.scorePointDelta).toBe(2);
      expect(settledBasic.rewardXinPoints).toBe(0);
      expect(settledBasic.currentPoints).toBe(17);
      expect(settledBasic.diamonds).toBe(52);

      // Remediation < 5.0 does NOT deduct Tia Sang
      prisma.studentProfile.findUnique.mockResolvedValueOnce({
        id: 'sp-50k-exam',
        user_id: 'u-50k-exam',
        exam_points: 10,
        points: 52,
        active_package: 'STUDENT_50K',
        package_expires_at: new Date(Date.now() + 86400000 * 10),
        last_daily_grant_date: todayVn,
      });
      prisma.examPointLog.findFirst.mockResolvedValueOnce(null);
      prisma.studentProfile.update.mockImplementationOnce(async ({ data }: any) => ({
        id: 'sp-50k-exam',
        ...data,
      }));

      const settledRemediation = await service.settleExamSubmissionPoints('u-50k-exam', {
        level: 'BASIC',
        score: 3.5,
        isRemediation: true,
        examTitle: 'Bài luyện bù chuyên đề',
      } as any);

      expect(settledRemediation.scorePointDelta).toBe(0);
      expect(settledRemediation.currentPoints).toBe(10);
    });
  });

  describe('Diagnostic Assessment Redesign (20q/25m & Cross-Grade Inheritance)', () => {
    it('inherits Grade 12 diagnostic when switching down to Grade 11 and does not require Gate', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'student-12',
        role: 'USER',
        student_profile: { id: 'sp-12', grade_level: 'Lớp 12' },
      });
      prisma.studentSubjectDiagnostic.findUnique.mockResolvedValueOnce(null);
      prisma.studentSubjectDiagnostic.findMany.mockResolvedValueOnce([
        {
          id: 'diag-12',
          student_id: 'sp-12',
          subject: 'toan-hoc',
          grade: 12,
          assigned_level: 'ADVANCED',
          overall_score: 8.5,
          track_scores: { TOAN_SO: 9.0, TOAN_HINH: 8.0 },
          bloom_breakdown: {
            NHAN_BIET: { correct: 4, total: 4 },
            THONG_HIEU: { correct: 5, total: 6 },
            VAN_DUNG: { correct: 5, total: 6 },
            VAN_DUNG_CAO: { correct: 3, total: 4 },
          },
          completed_at: new Date('2026-12-06T10:00:00Z'),
        },
      ]);

      const status = await service.getDiagnosticStatus('student-12', 'toan-hoc', 11, 'USER');

      expect(status.diagnosticRequired).toBe(false);
      expect(status.diagnosticCompleted).toBe(true);
      expect(status.inheritedFromGrade).toBe(12);
      expect(status.diagnosticResult?.assignedLevel).toBe('ADVANCED');
      expect(prisma.studentChapterProgress.upsert).toHaveBeenCalled();
    });

    it('does not force Gate when Grade 10 student previews Grade 12 (keeps optional)', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'student-10',
        role: 'USER',
        student_profile: { id: 'sp-10', grade_level: 'Lớp 10' },
      });
      prisma.studentSubjectDiagnostic.findUnique.mockResolvedValueOnce(null);
      prisma.studentSubjectDiagnostic.findMany.mockResolvedValueOnce([
        {
          id: 'diag-10',
          student_id: 'sp-10',
          subject: 'toan-hoc',
          grade: 10,
          assigned_level: 'MEDIUM',
          overall_score: 6.5,
          track_scores: { TOAN_SO: 7.0, TOAN_HINH: 6.0 },
          bloom_breakdown: {},
          completed_at: new Date('2026-12-06T10:00:00Z'),
        },
      ]);

      const status = await service.getDiagnosticStatus('student-10', 'toan-hoc', 12, 'USER');

      expect(status.diagnosticRequired).toBe(false);
      expect(status.diagnosticCompleted).toBe(false);
      expect(status.inheritedFromGrade).toBe(10);
      expect(prisma.studentChapterProgress.upsert).not.toHaveBeenCalled();
    });

    it('still requires diagnostic on first entry when user has zero records for the subject', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'student-new',
        role: 'USER',
        student_profile: { id: 'sp-new', grade_level: 'Lớp 12' },
      });
      prisma.studentSubjectDiagnostic.findUnique.mockResolvedValueOnce(null);
      prisma.studentSubjectDiagnostic.findMany.mockResolvedValueOnce([]);

      const status = await service.getDiagnosticStatus('student-new', 'toan-hoc', 12, 'USER');

      expect(status.diagnosticRequired).toBe(true);
      expect(status.diagnosticCompleted).toBe(false);
      expect(status.inheritedFromGrade).toBeNull();
    });

    it('generates 20-question 25-minute diagnostic with 4 Bloom levels and 3 GDPT 2018 formats', async () => {
      const mockPool: any[] = [];
      let seq = 1;
      const addBatch = (
        chapterId: number,
        bloom: string,
        format: QuestionFormat,
        count: number,
      ) => {
        for (let i = 0; i < count; i++) {
          mockPool.push({
            id: `q-${seq++}`,
            subject: 'toan-hoc',
            grade_level: 'Lớp 12',
            chapter_id: chapterId,
            bloom_level: bloom,
            topic_tag: `topic-${chapterId}`,
            question_format: format,
            content: `Câu hỏi ${seq}`,
            explanation: 'Lời giải',
            answers: [
              { id: `a-${seq}-1`, content: 'A', is_correct: true },
              { id: `a-${seq}-2`, content: 'B', is_correct: false },
              { id: `a-${seq}-3`, content: 'C', is_correct: false },
              { id: `a-${seq}-4`, content: 'D', is_correct: false },
            ],
          });
        }
      };

      // Chapter 1 (TOAN_SO, HK1) & Chapter 2 (TOAN_HINH, HK1) in Toán 12
      for (const chId of [1, 2]) {
        addBatch(chId, 'NHAN_BIET', QuestionFormat.SINGLE_CHOICE, 4);
        addBatch(chId, 'THONG_HIEU', QuestionFormat.SINGLE_CHOICE, 4);
        addBatch(chId, 'THONG_HIEU', QuestionFormat.TRUE_FALSE, 2);
        addBatch(chId, 'VAN_DUNG', QuestionFormat.SINGLE_CHOICE, 3);
        addBatch(chId, 'VAN_DUNG', QuestionFormat.TRUE_FALSE, 2);
        addBatch(chId, 'VAN_DUNG', QuestionFormat.SHORT_ANSWER, 2);
        addBatch(chId, 'VAN_DUNG_CAO', QuestionFormat.SINGLE_CHOICE, 2);
        addBatch(chId, 'VAN_DUNG_CAO', QuestionFormat.SHORT_ANSWER, 2);
      }

      prisma.question.findMany.mockImplementation(async ({ where }: any) => {
        if (where?.id?.in) {
          const set = new Set(where.id.in);
          return mockPool.filter((q) => set.has(q.id));
        }
        return mockPool;
      });

      const exam = await service.generateMatrixExam(null, {
        subject: 'toan-hoc',
        grade: 12,
        level: 'ASSESSMENT',
        practiceMode: 'ASSESSMENT',
        totalQuestions: 20,
        durationMinutes: 25,
      } as any);

      expect(exam.totalQuestions).toBe(20);
      expect(exam.durationMinutes).toBe(25);
      expect(exam.sections).toHaveLength(3);
      expect(exam.sections?.[0].format).toBe(QuestionFormat.SINGLE_CHOICE);
      expect(exam.sections?.[0].count).toBe(12);
      expect(exam.sections?.[1].format).toBe(QuestionFormat.TRUE_FALSE);
      expect(exam.sections?.[1].count).toBe(4);
      expect(exam.sections?.[2].format).toBe(QuestionFormat.SHORT_ANSWER);
      expect(exam.sections?.[2].count).toBe(4);

      const bloomCounts: Record<string, number> = {};
      for (const q of exam.questions) {
        const b = String((q as any).bloomLevel || '');
        bloomCounts[b] = (bloomCounts[b] || 0) + 1;
      }
      expect(bloomCounts.NHAN_BIET).toBe(4);
      expect(bloomCounts.THONG_HIEU).toBe(6);
      expect(bloomCounts.VAN_DUNG).toBe(6);
      expect(bloomCounts.VAN_DUNG_CAO).toBe(4);

      const totalMaxPts = (exam.sections || []).reduce(
        (sum, s) => sum + s.count * s.pointsPerQuestion,
        0,
      );
      expect(totalMaxPts).toBeCloseTo(10, 2);
    });
  });

  describe('Grade 10 & 11 Bloom Question Bank Seed (256 Questions)', () => {
    it('contains exactly 256 unique questions evenly split across subjects, grades, 4 Bloom levels, and 3 GDPT formats', () => {
      expect(GRADE10_11_BLOOM_SEED_ITEMS).toHaveLength(256);

      const idSet = new Set(GRADE10_11_BLOOM_SEED_ITEMS.map((q) => q.id));
      expect(idSet.size).toBe(256);

      const combos: Array<{ subject: 'toan-hoc' | 'tin-hoc'; grade: 10 | 11 }> = [
        { subject: 'toan-hoc', grade: 10 },
        { subject: 'toan-hoc', grade: 11 },
        { subject: 'tin-hoc', grade: 10 },
        { subject: 'tin-hoc', grade: 11 },
      ];

      for (const { subject, grade } of combos) {
        const items = GRADE10_11_BLOOM_SEED_ITEMS.filter(
          (q) => q.subject === subject && q.grade === grade,
        );
        expect(items).toHaveLength(64);

        const chapters = getCurriculumChapters(subject, grade);
        const chapterById = new Map(chapters.map((c) => [c.id, c]));

        const bloomCounts: Record<string, number> = {};
        const formatCounts: Record<string, number> = {};
        const chapterCounts: Record<number, number> = {};
        const trackBloomCounts: Record<string, Record<string, number>> = {};

        for (const q of items) {
          const ch = chapterById.get(q.chapterId);
          expect(ch).toBeDefined();

          bloomCounts[q.bloomLevel] = (bloomCounts[q.bloomLevel] || 0) + 1;
          formatCounts[q.questionFormat] = (formatCounts[q.questionFormat] || 0) + 1;
          chapterCounts[q.chapterId] = (chapterCounts[q.chapterId] || 0) + 1;

          const trackKey = ch!.track;
          trackBloomCounts[trackKey] = trackBloomCounts[trackKey] || {};
          trackBloomCounts[trackKey][q.bloomLevel] =
            (trackBloomCounts[trackKey][q.bloomLevel] || 0) + 1;

          expect(q.title.trim().length).toBeGreaterThan(0);
          expect(q.question.trim().length).toBeGreaterThan(0);
          expect(q.explanation.trim().length).toBeGreaterThan(0);

          if (q.questionFormat === QuestionFormat.SINGLE_CHOICE) {
            expect(q.defaultPoints).toBe(0.25);
            expect(q.choices).toHaveLength(4);
            expect(q.choices?.map((c) => c.key)).toEqual(['A', 'B', 'C', 'D']);
            expect(['A', 'B', 'C', 'D']).toContain(q.correctChoice);
          } else if (q.questionFormat === QuestionFormat.TRUE_FALSE) {
            expect(q.defaultPoints).toBe(1.0);
            expect(q.statements).toHaveLength(4);
            expect(q.statements?.map((s) => s.subId)).toEqual(['a', 'b', 'c', 'd']);
            for (const st of q.statements || []) {
              expect(st.statement.trim().length).toBeGreaterThan(0);
              expect(st.explain.trim().length).toBeGreaterThan(0);
            }
          } else if (q.questionFormat === QuestionFormat.SHORT_ANSWER) {
            expect(q.defaultPoints).toBe(0.5);
            expect((q.shortAnswerCorrect || '').trim().length).toBeGreaterThan(0);
          }
        }

        // Exact 16 per Bloom level
        expect(bloomCounts[BloomLevel.NHAN_BIET]).toBe(16);
        expect(bloomCounts[BloomLevel.THONG_HIEU]).toBe(16);
        expect(bloomCounts[BloomLevel.VAN_DUNG]).toBe(16);
        expect(bloomCounts[BloomLevel.VAN_DUNG_CAO]).toBe(16);

        // Exact 36 SC / 14 TF / 14 SA
        expect(formatCounts[QuestionFormat.SINGLE_CHOICE]).toBe(36);
        expect(formatCounts[QuestionFormat.TRUE_FALSE]).toBe(14);
        expect(formatCounts[QuestionFormat.SHORT_ANSWER]).toBe(14);

        // Every curriculum chapter covered
        for (const ch of chapters) {
          expect(chapterCounts[ch.id]).toBeGreaterThanOrEqual(1);
        }

        // For Toán, exact 32 TOAN_SO (8/8/8/8) + 32 TOAN_HINH (8/8/8/8)
        if (subject === 'toan-hoc') {
          for (const track of ['TOAN_SO', 'TOAN_HINH']) {
            expect(trackBloomCounts[track][BloomLevel.NHAN_BIET]).toBe(8);
            expect(trackBloomCounts[track][BloomLevel.THONG_HIEU]).toBe(8);
            expect(trackBloomCounts[track][BloomLevel.VAN_DUNG]).toBe(8);
            expect(trackBloomCounts[track][BloomLevel.VAN_DUNG_CAO]).toBe(8);
          }
        }
      }
    });

    it('ensureGrade1011BloomBankSeeded skips fast when all 256 IDs exist and only upserts missing ones', async () => {
      const mockPrisma: any = {
        question: {
          findMany: jest.fn(),
          upsert: jest.fn().mockResolvedValue({}),
        },
        answer: {
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
          createMany: jest.fn().mockResolvedValue({ count: 4 }),
        },
      };

      // Case 1: all 256 already exist -> 0 upserts
      mockPrisma.question.findMany.mockResolvedValueOnce(
        GRADE10_11_BLOOM_SEED_ITEMS.map((q) => ({ id: q.id })),
      );
      const skippedCount = await ensureGrade1011BloomBankSeeded(mockPrisma);
      expect(skippedCount).toBe(0);
      expect(mockPrisma.question.upsert).not.toHaveBeenCalled();

      // Case 2: 253 exist, 3 missing -> only upserts the 3 missing items
      mockPrisma.question.findMany.mockResolvedValueOnce(
        GRADE10_11_BLOOM_SEED_ITEMS.slice(3).map((q) => ({ id: q.id })),
      );
      const resumedCount = await ensureGrade1011BloomBankSeeded(mockPrisma);
      expect(resumedCount).toBe(3);
      expect(mockPrisma.question.upsert).toHaveBeenCalledTimes(3);
    });

    it('generates exact 20q/25m 4-Bloom 3-format diagnostic exams from seeded Grade 10 & 11 pools', async () => {
      const combos: Array<{ subject: 'toan-hoc' | 'tin-hoc'; grade: 10 | 11 }> = [
        { subject: 'toan-hoc', grade: 10 },
        { subject: 'toan-hoc', grade: 11 },
        { subject: 'tin-hoc', grade: 10 },
        { subject: 'tin-hoc', grade: 11 },
      ];

      for (const { subject, grade } of combos) {
        const pool = GRADE10_11_BLOOM_SEED_ITEMS.filter(
          (q) => q.subject === subject && q.grade === grade,
        ).map((q) => ({
          id: q.id,
          subject: q.subject,
          grade: q.grade,
          chapter_id: q.chapterId,
          bloom_level: q.bloomLevel,
          topic_tag: q.topicTag,
          question_format: q.questionFormat,
          default_points: q.defaultPoints,
          title: q.title,
          question: q.question,
          answer: q.shortAnswerCorrect ?? q.correctChoice ?? null,
          explanation: q.explanation,
          answers:
            q.questionFormat === QuestionFormat.SINGLE_CHOICE
              ? (q.choices || []).map((c, idx) => ({
                  id: `${q.id}-c-${idx}`,
                  sub_label: c.key,
                  content: c.content,
                  is_answer: c.key === q.correctChoice,
                }))
              : q.questionFormat === QuestionFormat.TRUE_FALSE
                ? (q.statements || []).map((st, idx) => ({
                    id: `${q.id}-s-${idx}`,
                    sub_label: st.subId,
                    content: st.statement,
                    is_answer: st.isCorrect,
                    explain: st.explain,
                  }))
                : [],
        }));

        prisma.question.findMany.mockImplementation(async ({ where }: any) => {
          if (where?.id?.in) {
            const set = new Set(where.id.in);
            return pool.filter((q) => set.has(q.id));
          }
          return pool;
        });

        const exam = await service.generateMatrixExam(null, {
          subject,
          grade,
          level: 'ASSESSMENT',
          practiceMode: 'ASSESSMENT',
          totalQuestions: 20,
          durationMinutes: 25,
        } as any);

        expect(exam.totalQuestions).toBe(20);
        expect(exam.durationMinutes).toBe(25);
        expect(exam.sections).toHaveLength(3);
        expect(exam.sections?.[0].count).toBe(12);
        expect(exam.sections?.[1].count).toBe(4);
        expect(exam.sections?.[2].count).toBe(4);

        const bloomCounts: Record<string, number> = {};
        for (const q of exam.questions) {
          const b = String((q as any).bloomLevel || '');
          bloomCounts[b] = (bloomCounts[b] || 0) + 1;
        }
        expect(bloomCounts.NHAN_BIET).toBe(4);
        expect(bloomCounts.THONG_HIEU).toBe(6);
        expect(bloomCounts.VAN_DUNG).toBe(6);
        expect(bloomCounts.VAN_DUNG_CAO).toBe(4);
      }
    });
  });

  describe('Zero Pre-Submit Answer Exposure & Post-Submit Grading', () => {
    it('never exposes correctChoice, shortAnswerCorrect, explanation, isAnswer, or isCorrect before submission across any mode', async () => {
      const sampleRows = [
        {
          id: 'q-mcq-1',
          chapter_id: 1,
          bloom_level: BloomLevel.NHAN_BIET,
          topic_tag: 'Hàm số',
          question_format: QuestionFormat.SINGLE_CHOICE,
          default_points: 0.25,
          question: 'Câu MCQ?',
          explanation: 'Lời giải bí mật',
          answer: 'A',
          answers: [
            { id: 'ans-1', sub_label: 'A', content: 'Opt A', is_answer: true },
            { id: 'ans-2', sub_label: 'B', content: 'Opt B', is_answer: false },
          ],
        },
        {
          id: 'q-tf-1',
          chapter_id: 1,
          bloom_level: BloomLevel.THONG_HIEU,
          topic_tag: 'Hàm số',
          question_format: QuestionFormat.TRUE_FALSE,
          default_points: 1.0,
          question: 'Câu Đúng/Sai?',
          explanation: 'Giải thích TF bí mật',
          answer: null,
          answers: [
            { id: 'tf-a', sub_label: 'a', content: 'Ý a', is_answer: true },
            { id: 'tf-b', sub_label: 'b', content: 'Ý b', is_answer: false },
            { id: 'tf-c', sub_label: 'c', content: 'Ý c', is_answer: true },
            { id: 'tf-d', sub_label: 'd', content: 'Ý d', is_answer: false },
          ],
        },
        {
          id: 'q-sa-1',
          chapter_id: 1,
          bloom_level: BloomLevel.VAN_DUNG,
          topic_tag: 'Hàm số',
          question_format: QuestionFormat.SHORT_ANSWER,
          default_points: 0.5,
          question: 'Câu trả lời ngắn?',
          explanation: 'Giải thích SA bí mật',
          answer: '42',
          answers: [],
        },
      ];

      prisma.question.findMany.mockImplementation(async ({ where }: any) => {
        if (where?.id?.in) {
          const set = new Set(where.id.in);
          return sampleRows.filter((q) => set.has(q.id));
        }
        return sampleRows;
      });

      for (const track of ['STANDARD', 'DGNL_PRACTICE', 'GRADUATION_REVIEW'] as const) {
        const generated = await service.generateMatrixExam(null, {
          subject: 'toan-hoc',
          grade: 12,
          totalQuestions: 3,
          examTrack: track,
        });

        for (const q of generated.questions as any[]) {
          expect(q.correctChoice).toBeUndefined();
          expect(q.shortAnswerCorrect).toBeUndefined();
          expect(q.explanation).toBeUndefined();
          for (const a of q.answers || []) {
            expect(a.isAnswer).toBeUndefined();
            expect(a.is_answer).toBeUndefined();
          }
          for (const st of q.statements || []) {
            expect(st.isCorrect).toBeUndefined();
          }
        }
      }

      const byIds = await service.getQuestionsByIds(['q-mcq-1', 'q-tf-1', 'q-sa-1']);
      for (const row of byIds as any[]) {
        expect(row.correctChoice).toBeUndefined();
        expect(row.shortAnswerCorrect).toBeUndefined();
        expect(row.explanation).toBeUndefined();
        for (const st of row.statements || []) {
          expect(st.isCorrect).toBeUndefined();
        }
      }
    });

    it('restricts GET /exams/questions to SUPER_ADMIN', () => {
      const reflector = new Reflector();
      const rolesGuard = new RolesGuard(reflector);
      const handler = ExamsController.prototype.listQuestions;
      const roles = reflector.getAllAndOverride(ROLES_KEY, [handler, ExamsController]);
      expect(roles).toEqual([SystemRole.SUPER_ADMIN]);

      const mockStudentCtx: any = {
        getHandler: () => handler,
        getClass: () => ExamsController,
        switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1', role: SystemRole.USER } }) }),
      };
      expect(() => rolesGuard.canActivate(mockStudentCtx)).toThrow(ForbiddenException);
    });

    it('grades shuffled MCQ via multipleChoiceIds and hydrates post-submit answers including skipped questions', async () => {
      const dbQuestions: Record<string, any> = {
        'q-shuf': {
          id: 'q-shuf',
          question_format: QuestionFormat.SINGLE_CHOICE,
          default_points: 1,
          explanation: 'Giải thích câu đã đảo',
          answers: [
            { id: 'orig-A', sub_label: 'A', content: 'Sai', is_answer: false },
            { id: 'orig-B', sub_label: 'B', content: 'Đúng', is_answer: true },
          ],
        },
        'q-skip': {
          id: 'q-skip',
          question_format: QuestionFormat.SHORT_ANSWER,
          default_points: 1,
          answer: '99',
          explanation: 'Lời giải câu bỏ trống',
          answers: [],
        },
      };
      prisma.question.findUnique.mockImplementation(async ({ where }: any) => dbQuestions[where.id] || null);
      prisma.question.findMany.mockResolvedValueOnce([dbQuestions['q-skip']]);

      const preview = await service.gradeExamPreview({
        questionIds: ['q-shuf', 'q-skip'],
        answers: {
          multipleChoices: { 'q-shuf': 'A' }, // Sau khi đảo, đáp án đúng orig-B đang nằm ở vị trí A
          multipleChoiceIds: { 'q-shuf': 'orig-B' },
        },
        snapshotData: {
          originalExam: {
            totalQuestions: 2,
            questions: [
              {
                id: 'q-shuf',
                choices: [
                  { id: 'orig-B', key: 'A', content: 'Đúng' },
                  { id: 'orig-A', key: 'B', content: 'Sai' },
                ],
              },
              { id: 'q-skip' },
            ],
          },
        },
      } as any);

      expect(preview.gradedFromDb).toBe(true);
      expect(preview.score).toBe(5); // 1/2 câu đúng = 5.0đ
      const shufDetail = preview.details.find((d: any) => d.questionId === 'q-shuf');
      expect(shufDetail.isCorrect).toBe(true);
      expect(shufDetail.correctChoice).toBe('A'); // Khớp đúng chữ cái sau khi đảo
      expect(shufDetail.explanation).toBe('Giải thích câu đã đảo');

      const skipDetail = preview.details.find((d: any) => d.questionId === 'q-skip');
      expect(skipDetail.isUnanswered).toBe(true);
      expect(skipDetail.shortAnswerCorrect).toBe('99');
      expect(skipDetail.explanation).toBe('Lời giải câu bỏ trống');
    });
  });
});
