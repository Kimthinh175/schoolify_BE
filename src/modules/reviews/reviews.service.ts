import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateOrUpdateReviewDto } from './reviews.dto';

export interface EligibleExamSummary {
  id: string;
  examTitle: string;
  score: number | null;
  submittedAt: Date | null;
}

export interface ReviewEligibilityResult {
  eligible: boolean;
  reason: 'REQUIRES_NON_DIAGNOSTIC_EXAM' | null;
  diagnosticOnly: boolean;
  completedExamCount: number;
  latestExam: EligibleExamSummary | null;
  existingReview: PublicReviewItem | null;
}

export interface PublicReviewItem {
  id: string;
  userId: string;
  authorName: string;
  authorAvatar: string | null;
  gradeLevel: string | null;
  schoolName: string | null;
  rating: number;
  content: string;
  verifiedExamTitle: string | null;
  verifiedExamScore: number | null;
  completedExamCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const DIAGNOSTIC_KEYWORD_REGEX =
  /(ASSESSMENT|DIAGNOSTIC|DANH_GIA|DANH GIA NANG LUC|ĐÁNH GIÁ NĂNG LỰC|DGNL|ĐGNL)/i;
const OFFICIAL_GRADUATION_TRACK_REGEX = /(GRADUATION_EXAM|GRADUATION_REVIEW|TOT_NGHIEP|TỐT NGHIỆP)/i;

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFC')
    .trim();
}

/**
 * Xác định một bài nộp có phải là bài Đánh giá năng lực (chẩn đoán đầu vào hoặc ĐGNL) hay không.
 * Điều kiện gửi review chấp nhận các bài thi chính thức/luyện đề/thi Tốt nghiệp THPT, không tính bài Đánh giá năng lực.
 */
export function isDiagnosticSubmission(
  submission: {
    id: string;
    exam_title?: string | null;
    exam_type?: string | null;
    snapshot_data?: any;
  },
  diagnosticSubmissionIds: Set<string>,
): boolean {
  const snap =
    submission.snapshot_data && typeof submission.snapshot_data === 'object'
      ? submission.snapshot_data
      : {};
  const examTrack = normalizeText(snap.examTrack ?? snap.originalExam?.examTrack);
  const level = normalizeText(snap.level ?? snap.originalExam?.level);
  const practiceMode = normalizeText(snap.practiceMode ?? snap.originalExam?.practiceMode);
  const examType = normalizeText(submission.exam_type);
  const title = normalizeText(submission.exam_title ?? snap.examTitle);

  if (
    OFFICIAL_GRADUATION_TRACK_REGEX.test(examTrack) ||
    OFFICIAL_GRADUATION_TRACK_REGEX.test(examType)
  ) {
    return false;
  }

  if (diagnosticSubmissionIds.has(submission.id)) return true;

  return (
    DIAGNOSTIC_KEYWORD_REGEX.test(examTrack) ||
    DIAGNOSTIC_KEYWORD_REGEX.test(level) ||
    DIAGNOSTIC_KEYWORD_REGEX.test(practiceMode) ||
    DIAGNOSTIC_KEYWORD_REGEX.test(examType) ||
    DIAGNOSTIC_KEYWORD_REGEX.test(title)
  );
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  private toPublicReview(row: {
    id: string;
    user_id: string;
    author_name: string;
    author_avatar: string | null;
    grade_level: string | null;
    school_name: string | null;
    rating: number;
    content: string;
    verified_exam_title: string | null;
    verified_exam_score: number | null;
    completed_exam_count: number;
    created_at: Date;
    updated_at: Date;
  }): PublicReviewItem {
    return {
      id: row.id,
      userId: row.user_id,
      authorName: row.author_name,
      authorAvatar: row.author_avatar,
      gradeLevel: row.grade_level,
      schoolName: row.school_name,
      rating: row.rating,
      content: row.content,
      verifiedExamTitle: row.verified_exam_title,
      verifiedExamScore: row.verified_exam_score,
      completedExamCount: row.completed_exam_count,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private async findEligibleCompletedExams(userId: string): Promise<{
    eligible: boolean;
    diagnosticOnly: boolean;
    completedExamCount: number;
    latestExam: EligibleExamSummary | null;
  }> {
    const profile = await this.prisma.studentProfile.findUnique({
      where: { user_id: userId },
      select: { id: true },
    });

    if (!profile) {
      return {
        eligible: false,
        diagnosticOnly: false,
        completedExamCount: 0,
        latestExam: null,
      };
    }

    const [diagRows, submissions] = await Promise.all([
      this.prisma.studentSubjectDiagnostic.findMany({
        where: { student_id: profile.id, submission_id: { not: null } },
        select: { submission_id: true },
      }),
      this.prisma.examSubmission.findMany({
        where: {
          student_id: profile.id,
          status: { in: ['SUBMITTED', 'GRADED', 'RETURNED'] },
        },
        orderBy: [{ submitted_at: 'desc' }, { started_at: 'desc' }],
        select: {
          id: true,
          exam_title: true,
          exam_type: true,
          score: true,
          submitted_at: true,
          snapshot_data: true,
        },
      }),
    ]);

    const diagIds = new Set<string>(
      diagRows.map((d) => d.submission_id).filter((id): id is string => Boolean(id)),
    );

    const eligibleSubs = submissions.filter((sub) => !isDiagnosticSubmission(sub, diagIds));
    const latest = eligibleSubs[0] || null;

    return {
      eligible: eligibleSubs.length > 0,
      diagnosticOnly: eligibleSubs.length === 0 && (submissions.length > 0 || diagRows.length > 0),
      completedExamCount: eligibleSubs.length,
      latestExam: latest
        ? {
            id: latest.id,
            examTitle: latest.exam_title || 'Bài thi hoàn thành trên Schoolify',
            score: latest.score !== null && latest.score !== undefined ? Number(latest.score) : null,
            submittedAt: latest.submitted_at,
          }
        : null,
    };
  }

  async getMyEligibility(userId: string): Promise<ReviewEligibilityResult> {
    const [examCheck, existing] = await Promise.all([
      this.findEligibleCompletedExams(userId),
      this.prisma.userReview.findUnique({ where: { user_id: userId } }),
    ]);

    return {
      eligible: examCheck.eligible,
      reason: examCheck.eligible ? null : 'REQUIRES_NON_DIAGNOSTIC_EXAM',
      diagnosticOnly: examCheck.diagnosticOnly,
      completedExamCount: examCheck.completedExamCount,
      latestExam: examCheck.latestExam,
      existingReview: existing ? this.toPublicReview(existing) : null,
    };
  }

  async listPublicReviews(userId?: string | null, limitInput = 12) {
    const limit = Math.min(24, Math.max(1, Number(limitInput) || 12));

    const [aggregate, rows, myEligibility] = await Promise.all([
      this.prisma.userReview.aggregate({
        where: { is_published: true },
        _avg: { rating: true },
        _count: { id: true },
      }),
      this.prisma.userReview.findMany({
        where: { is_published: true },
        orderBy: [{ rating: 'desc' }, { updated_at: 'desc' }],
        take: limit,
      }),
      userId ? this.getMyEligibility(userId) : Promise.resolve(null),
    ]);

    const totalReviews = aggregate._count?.id || 0;
    const rawAvg = aggregate._avg?.rating;
    const averageRating =
      totalReviews > 0 && typeof rawAvg === 'number' ? Math.round(rawAvg * 10) / 10 : 0;

    return {
      summary: {
        totalReviews,
        averageRating,
      },
      items: rows.map((row) => this.toPublicReview(row)),
      myEligibility,
    };
  }

  async upsertMyReview(userId: string, dto: CreateOrUpdateReviewDto) {
    const cleanContent = String(dto.content || '').trim();
    if (cleanContent.length < 10) {
      throw new BadRequestException('Nội dung đánh giá cần ít nhất 10 ký tự hợp lệ.');
    }

    const examCheck = await this.findEligibleCompletedExams(userId);
    if (!examCheck.eligible || !examCheck.latestExam) {
      throw new ForbiddenException(
        'Bạn cần hoàn thành ít nhất 1 bài thi chính thức (không tính bài Đánh giá năng lực) để gửi đánh giá.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullname: true,
        avatar_url: true,
        student_profile: {
          select: {
            grade_level: true,
            school_name: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    const rating = Math.min(5, Math.max(1, Math.round(Number(dto.rating) || 5)));

    const saved = await this.prisma.userReview.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        author_name: user.fullname || 'Học viên Schoolify',
        author_avatar: user.avatar_url || null,
        grade_level: user.student_profile?.grade_level || null,
        school_name: user.student_profile?.school_name || null,
        rating,
        content: cleanContent,
        verified_submission_id: examCheck.latestExam.id,
        verified_exam_title: examCheck.latestExam.examTitle,
        verified_exam_score: examCheck.latestExam.score,
        completed_exam_count: examCheck.completedExamCount,
        is_published: true,
      },
      update: {
        author_name: user.fullname || 'Học viên Schoolify',
        author_avatar: user.avatar_url || null,
        grade_level: user.student_profile?.grade_level || null,
        school_name: user.student_profile?.school_name || null,
        rating,
        content: cleanContent,
        verified_submission_id: examCheck.latestExam.id,
        verified_exam_title: examCheck.latestExam.examTitle,
        verified_exam_score: examCheck.latestExam.score,
        completed_exam_count: examCheck.completedExamCount,
        is_published: true,
      },
    });

    return {
      review: this.toPublicReview(saved),
      eligibility: await this.getMyEligibility(userId),
    };
  }
}
