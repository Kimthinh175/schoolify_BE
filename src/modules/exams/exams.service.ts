import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes, createHmac } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { AchievementsService } from '../achievements/achievements.service';
import { getJwtSecret } from '../auth/jwt-secret.util';
import {
  getPackageDisplayName,
  reconcileSubscriptionWithHighestPriority,
} from '../../common/utils/subscription-queue.util';
import {
  AdminAdjustPointsDto,
  CreateQuestionBugReportDto,
  DailyClaimPointsDto,
  GenerateMatrixExamDto,
  RecordQuickDrillBehaviorDto,
  SettleExamPointsDto,
  StartExamWithPointsDto,
  SubmitExamDto,
  SubmitRemediationDto,
  SyncGuestOnboardingDto,
  SyncOfflineSubmissionsDto,
  UnlockChapterJumpDto,
  UpdateQuestionBugReportStatusDto,
} from './dto/exam.dto';
import {
  BloomLevel,
  QuestionBugReportStatus,
  QuestionFormat,
  QuestionIssueType,
} from '@prisma/client';
import { OnModuleInit } from '@nestjs/common';
import { ensureGrade12DgnlThptBankSeeded } from './grade12-dgnl-thpt-seed.constant';
import { ensureGrade1011BloomBankSeeded } from './grade10-11-bloom-seed.constant';
import { KnowledgeRoadmapService } from './knowledge-roadmap.service';
import {
  CurriculumChapterDef,
  CurriculumTrackCode,
  getCurrentRealTimeSemester,
  getCurriculumChapters,
  getNextCurriculumChapterInTrack,
  parseStudentGradeNumber,
} from './curriculum-chapters.constant';

export const DAILY_EXAM_POINT_ALLOWANCE = 9;
export const PACKAGE_DAILY_XIN_CAP = {
  FREE: 0,
  STUDENT_50K: 50,
  STUDENT_100K: 100,
} as const;
export const EXAM_LEVEL_COSTS = {
  BASIC: 3,    // Cơ bản: 3đ/bài -> 9đ làm được 3 bài
  MEDIUM: 4,   // Trung bình: 4đ/bài -> 9đ làm được 2 bài
  ADVANCED: 9, // Giỏi: 9đ/bài -> 9đ làm được 1 bài
} as const;

export type ExamTrackType =
  | 'STANDARD'
  | 'DGNL_PRACTICE'
  | 'DGNL_TEST'
  | 'GRADUATION_REVIEW'
  | 'GRADUATION_EXAM';

interface StructuredPartSpec {
  format: QuestionFormat;
  count: number;
  pointsPerQuestion: number;
  partTitle: string;
}

export interface AuthenticatedExamUser {
  id: string;
  email?: string;
  fullname?: string;
  role: string; // 'USER' | 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT' | 'PRINCIPAL'
  schoolRoles: string[];
  isTeacher: boolean;
  isParent: boolean;
  linkedStudentIds: string[];
}

/**
 * Sinh mã attemptToken ngẫu nhiên bảo mật cao (CSPRNG) dạng att_[a-f0-9]{32}
 */
export function generateSecureAttemptToken(): string {
  return `att_${randomBytes(16).toString('hex')}`;
}

interface CachedQuestionPoolMeta {
  id: string;
  chapter_id: number | null;
  bloom_level: BloomLevel | null;
  topic_tag: string | null;
  question_format?: QuestionFormat | null;
}

@Injectable()
export class ExamsService implements OnModuleInit {
  private static seededCurriculumBanks = false;

  private readonly questionPoolCache = new Map<
    string,
    {
      expiresAt: number;
      items: CachedQuestionPoolMeta[];
    }
  >();

  private readonly guestCursorCache = new Map<
    string,
    {
      cursorPos: number;
      epoch: number;
      lastBoundaryIds: string[];
      updatedAt: number;
    }
  >();

  private readonly offlineDailyClaimDates = new Map<string, Set<string>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly knowledgeRoadmapService: KnowledgeRoadmapService,
    @Optional() private readonly achievementsService?: AchievementsService,
  ) {}

  async onModuleInit() {
    if (ExamsService.seededCurriculumBanks) return;
    ExamsService.seededCurriculumBanks = true;
    let totalInserted = 0;
    try {
      totalInserted += await ensureGrade12DgnlThptBankSeeded(this.prisma as any);
    } catch {
      // Bỏ qua trong môi trường unit test hoặc khi DB chưa khởi động
    }
    try {
      const inserted1011 = await ensureGrade1011BloomBankSeeded(this.prisma as any);
      if (inserted1011 > 0) {
        console.log(
          `[ExamsService] Auto-seeded ${inserted1011} Grade 10 & 11 Bloom questions (Toán & Tin).`,
        );
      }
      totalInserted += inserted1011;
    } catch {
      // Bỏ qua trong môi trường unit test hoặc khi DB chưa khởi động
    }
    if (totalInserted > 0) {
      this.invalidateQuestionPoolCache();
    }
  }

  /**
   * Băm chuỗi thành số nguyên 32-bit không dấu (FNV-1a + Murmur3 avalanche)
   */
  private hashStringToUint32(input: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }

  private gcd(a: number, b: number): number {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  /**
   * Sinh bộ tham số đồng dư tuyến tính (step, offset) với gcd(step, poolSize) = 1
   * Đảm bảo đi qua đúng 100% câu hỏi trong bể kích thước M mà KHÔNG BAO GIỜ trùng lặp trong cùng 1 chu kỳ (Epoch).
   */
  private buildCoprimeStrideParams(
    seedStr: string,
    poolSize: number,
  ): { step: number; offset: number } {
    if (poolSize <= 1) {
      return { step: 1, offset: 0 };
    }
    const rawStep = (this.hashStringToUint32(`${seedStr}:step`) % (poolSize - 1)) + 1;
    let step = rawStep;
    for (let delta = 0; delta < poolSize; delta++) {
      const candidate = ((rawStep - 1 + delta) % (poolSize - 1)) + 1;
      if (this.gcd(candidate, poolSize) === 1) {
        step = candidate;
        break;
      }
    }
    const offset = this.hashStringToUint32(`${seedStr}:offset`) % poolSize;
    return { step, offset };
  }

  /**
   * Lấy danh sách metadata (id, chapter_id, bloom_level, topic_tag) của toàn bộ bể câu hỏi theo môn + khối lớp.
   * Đọc từ Covering Index (Index-Only Scan) và cache trên RAM 5 phút để chịu tải >100,000 users với ~0ms latency.
   */
  private async getCachedSubjectGradePoolMeta(
    subject: string,
    grade: number,
  ): Promise<CachedQuestionPoolMeta[]> {
    const cacheKey = `${subject}:g${grade}`;
    const now = Date.now();
    const cached = this.questionPoolCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.items;
    }

    const rows = await this.prisma.question.findMany({
      where: {
        subject,
        grade,
        question_format: {
          not: QuestionFormat.ESSAY,
        },
      },
      select: {
        id: true,
        chapter_id: true,
        bloom_level: true,
        topic_tag: true,
        question_format: true,
      },
      orderBy: {
        id: 'asc',
      },
    });

    const normalized: CachedQuestionPoolMeta[] = rows.map((r) => ({
      id: r.id,
      chapter_id: r.chapter_id,
      bloom_level: r.bloom_level,
      topic_tag: r.topic_tag,
      question_format: r.question_format ?? QuestionFormat.SINGLE_CHOICE,
    }));

    this.questionPoolCache.set(cacheKey, {
      expiresAt: now + 5 * 60 * 1000,
      items: normalized,
    });
    return normalized;
  }

  /**
   * Xóa cache RAM bể câu hỏi khi có thay đổi (thêm/sửa/xóa/import câu hỏi mới)
   */
  public invalidateQuestionPoolCache(subject?: string, grade?: number) {
    if (subject && grade) {
      this.questionPoolCache.delete(`${subject}:g${grade}`);
      return;
    }
    this.questionPoolCache.clear();
  }

  /**
   * Tạo hoán vị cho 1 chu kỳ (Epoch):
   * - Dùng phép nhảy đồng dư nguyên tố cùng nhau (step * i + offset) mod M.
   * - Khi sang vòng lặp mới (epoch >= 1, đã gặp hết sạch bể):
   *   1. Ưu tiên đưa các câu từng làm SAI (wrongQuestionIdSet) lên đầu chu kỳ mới.
   *   2. Đẩy các câu vừa xuất hiện ở đề giáp ranh cuối vòng trước (boundaryCooldownSet) xuống cuối chu kỳ
   *      để không bao giờ lặp lại câu vừa mới thi ở đề liền trước.
   */
  private buildEpochPermutation<
    T extends { id: string; topic_tag: string | null },
  >(params: {
    pool: T[];
    seedStr: string;
    epoch: number;
    wrongQuestionIdSet: Set<string>;
    weakTopicSet: Set<string>;
    boundaryCooldownSet: Set<string>;
  }): T[] {
    const {
      pool,
      seedStr,
      epoch,
      wrongQuestionIdSet,
      weakTopicSet,
      boundaryCooldownSet,
    } = params;
    const m = pool.length;
    if (m <= 1) return [...pool];

    const { step, offset } = this.buildCoprimeStrideParams(seedStr, m);
    const permuted: T[] = new Array(m);
    for (let i = 0; i < m; i++) {
      const idx = (step * i + offset) % m;
      permuted[i] = pool[idx];
    }

    if (epoch === 0) {
      return permuted;
    }

    // Ở Epoch >= 1 (khi đã làm hết toàn bộ bể câu hỏi và bắt đầu quay vòng):
    // Ưu tiên: Câu từng làm SAI -> Câu thuộc Topic yếu -> Câu bình thường -> Câu giáp ranh cuối vòng trước (Cooldown)
    const wrongBucket: T[] = [];
    const weakTopicBucket: T[] = [];
    const normalBucket: T[] = [];
    const cooldownBucket: T[] = [];

    for (const item of permuted) {
      if (boundaryCooldownSet.has(item.id)) {
        cooldownBucket.push(item);
      } else if (wrongQuestionIdSet.has(item.id)) {
        wrongBucket.push(item);
      } else if (item.topic_tag && weakTopicSet.has(item.topic_tag.toLowerCase())) {
        weakTopicBucket.push(item);
      } else {
        normalBucket.push(item);
      }
    }

    return [...wrongBucket, ...weakTopicBucket, ...normalBucket, ...cooldownBucket];
  }

  /**
   * Bốc K câu hỏi từ bể theo con trỏ chu kỳ (StudentPoolCursor trong PostgreSQL):
   * - Chưa hết bể (epoch = 0): Bốc tuần tự trên hoán vị đồng dư -> 0% trùng lặp.
   * - Chạm đáy bể (cursorPos >= M): Tự động tăng epoch + 1, reseed hoán vị mới, ưu tiên câu từng sai,
   *   chặn trùng giáp ranh (boundaryCooldown) và đánh dấu servedEpoch >= 1 để tự động đảo đáp án A/B/C/D.
   */
  private async sampleAdaptivePoolWithCursor<
    T extends { id: string; topic_tag: string | null },
  >(params: {
    pool: T[];
    targetCount: number;
    studentProfileId: string | null;
    identitySeed: string;
    poolKey: string;
    wrongQuestionIdSet: Set<string>;
    weakTopicSet: Set<string>;
  }): Promise<Array<T & { servedEpoch: number }>> {
    const {
      pool,
      targetCount,
      studentProfileId,
      identitySeed,
      poolKey,
      wrongQuestionIdSet,
      weakTopicSet,
    } = params;

    const m = pool.length;
    if (m === 0) return [];

    let cursorPos = 0;
    let epoch = 0;
    let epochBoundaryIds: string[] = [];

    const guestCacheKey = `${identitySeed}::${poolKey}`;

    if (studentProfileId) {
      try {
        const existingCursor = await this.prisma.studentPoolCursor.findUnique({
          where: {
            student_id_pool_key: {
              student_id: studentProfileId,
              pool_key: poolKey,
            },
          },
        });
        if (existingCursor) {
          cursorPos = Math.max(0, existingCursor.cursor_pos % m);
          epoch = Math.max(0, existingCursor.epoch);
          if (Array.isArray(existingCursor.last_boundary_ids)) {
            epochBoundaryIds = (existingCursor.last_boundary_ids as unknown[]).filter(
              (x): x is string => typeof x === 'string',
            );
          }
        }
      } catch {}
    } else {
      const guestCursor = this.guestCursorCache.get(guestCacheKey);
      if (guestCursor) {
        cursorPos = Math.max(0, guestCursor.cursorPos % m);
        epoch = Math.max(0, guestCursor.epoch);
        epochBoundaryIds = guestCursor.lastBoundaryIds || [];
      }
    }

    const desiredCount = Math.min(targetCount, m);
    const cooldownWindow = Math.min(desiredCount, Math.max(1, Math.floor(m / 2)));

    const picked: Array<T & { servedEpoch: number }> = [];
    const pickedIdsSet = new Set<string>();
    let activeBoundaryIds = [...epochBoundaryIds];

    let currentEpoch = epoch;
    let currentCursor = cursorPos;
    let currentPermutation = this.buildEpochPermutation({
      pool,
      seedStr: `${identitySeed}:${poolKey}:ep:${currentEpoch}`,
      epoch: currentEpoch,
      wrongQuestionIdSet,
      weakTopicSet,
      boundaryCooldownSet: new Set<string>(activeBoundaryIds),
    });

    let safetySteps = 0;
    const maxSafetySteps = m * 3 + desiredCount;

    while (picked.length < desiredCount && safetySteps < maxSafetySteps) {
      safetySteps++;
      if (currentCursor >= m) {
        // Đã vét cạn 100% câu hỏi của chu kỳ hiện tại -> chốt các câu cuối chu kỳ vào Boundary Cooldown và sang Epoch mới!
        const tailOfFinishedEpoch = currentPermutation
          .slice(Math.max(0, m - cooldownWindow))
          .map((item) => item.id);
        activeBoundaryIds = Array.from(
          new Set([...tailOfFinishedEpoch, ...picked.map((p) => p.id)]),
        ).slice(0, cooldownWindow);

        currentEpoch += 1;
        currentCursor = 0;
        currentPermutation = this.buildEpochPermutation({
          pool,
          seedStr: `${identitySeed}:${poolKey}:ep:${currentEpoch}`,
          epoch: currentEpoch,
          wrongQuestionIdSet,
          weakTopicSet,
          boundaryCooldownSet: new Set<string>(activeBoundaryIds),
        });
      }

      const candidate = currentPermutation[currentCursor];
      currentCursor += 1;

      if (candidate && !pickedIdsSet.has(candidate.id)) {
        pickedIdsSet.add(candidate.id);
        picked.push({
          ...candidate,
          servedEpoch: currentEpoch,
        });
      }
    }

    // Nếu sau khi lấy xong đề này mà con trỏ chạm đúng đáy bể M -> chốt Boundary Cooldown và sang sẵn Epoch kế tiếp
    let nextEpoch = currentEpoch;
    let nextCursorPos = currentCursor;
    if (nextCursorPos >= m) {
      const tailOfFinishedEpoch = currentPermutation
        .slice(Math.max(0, m - cooldownWindow))
        .map((item) => item.id);
      activeBoundaryIds = tailOfFinishedEpoch;
      nextEpoch += 1;
      nextCursorPos = nextCursorPos % m;
    }

    if (studentProfileId) {
      try {
        await this.prisma.studentPoolCursor.upsert({
          where: {
            student_id_pool_key: {
              student_id: studentProfileId,
              pool_key: poolKey,
            },
          },
          create: {
            student_id: studentProfileId,
            pool_key: poolKey,
            cursor_pos: nextCursorPos,
            epoch: nextEpoch,
            last_boundary_ids: activeBoundaryIds,
          },
          update: {
            cursor_pos: nextCursorPos,
            epoch: nextEpoch,
            last_boundary_ids: activeBoundaryIds,
          },
        });
      } catch {}
    } else {
      if (this.guestCursorCache.size > 5000) {
        const oldestKey = this.guestCursorCache.keys().next().value;
        if (oldestKey) this.guestCursorCache.delete(oldestKey);
      }
      this.guestCursorCache.set(guestCacheKey, {
        cursorPos: nextCursorPos,
        epoch: nextEpoch,
        lastBoundaryIds: activeBoundaryIds,
        updatedAt: Date.now(),
      });
    }

    return picked;
  }

  /**
   * Kiểm tra xem các phương án trả lời có chứa cụm từ phụ thuộc vào vị trí chữ cái A/B/C/D hay không
   * (Ví dụ: "Cả A và B đều đúng", "Tất cả các đáp án trên", "A, B, C đều sai")
   */
  private hasPositionDependentAnswerText(contents: string[]): boolean {
    const positionalRegex =
      /(cả\s+[abc]\b|tất\s+cả\s+(đều|các|ý|phương\s+án)|không\s+có\s+(đáp\s+án|phương\s+án)|đáp\s+án\s+khác|[abc]\s+và\s+[bcd]\s+đều|[abc]\s*,\s*[bcd]\s+(đều|đúng|sai))/i;
    return contents.some((text) => positionalRegex.test(String(text || '')));
  }

  /**
   * Đảo vị trí 4 phương án A, B, C, D với cam kết dịch chuyển khác vị trí gốc (Derangement / Non-Identity Shift)
   * sao cho đáp án đúng chắc chắn đổi sang chữ cái khác khi học sinh làm lại đề hoặc sang vòng lặp mới (Epoch >= 1).
   */
  private permuteAnswerChoicesGuaranteedShift<T>(choices: T[], seedStr: string): T[] {
    const n = choices.length;
    if (n <= 1) return [...choices];

    const h1 = this.hashStringToUint32(`${seedStr}:shift`);
    const shift = (h1 % (n - 1)) + 1; // 1 .. n-1 (cam kết không bao giờ dịch 0!)
    const shifted: T[] = new Array(n);
    for (let i = 0; i < n; i++) {
      shifted[(i + shift) % n] = choices[i];
    }

    // Hoán vị thêm giữa các phần tử để không bị đoán quy luật dịch vòng tròn
    if (n >= 4) {
      const h2 = this.hashStringToUint32(`${seedStr}:swap`);
      if (h2 % 2 === 1) {
        const tmp = shifted[1];
        shifted[1] = shifted[3];
        shifted[3] = tmp;
      }
    }
    return shifted;
  }

  /**
   * Trích xuất và xác thực người dùng từ Authorization Bearer Token hoặc Cookie access_token.
   * Phục vụ kiểm tra phân quyền RBAC & Chống IDOR (401 Unauthorized nếu thiếu/hết hạn token).
   */
  async resolveAuthenticatedUser(req: any, requireStrictAuth = true): Promise<AuthenticatedExamUser | null> {
    if (req?.user?.id) {
      return this.enrichAuthenticatedUser(req.user.id, req.user.role);
    }

    const authHeader: string | undefined =
      req?.headers?.authorization || req?.headers?.Authorization;
    let token: string | null = null;

    if (typeof authHeader === 'string' && authHeader.trim().length > 0) {
      if (authHeader.toLowerCase().startsWith('bearer ')) {
        token = authHeader.slice(7).trim();
      } else {
        token = authHeader.trim();
      }
    }

    if (!token && req?.cookies?.access_token) {
      token = req.cookies.access_token;
    }

    if (!token) {
      if (requireStrictAuth) {
        throw new UnauthorizedException(
          'Chưa đăng nhập hoặc thiếu mã xác thực Bearer access_token (401 Unauthorized).',
        );
      }
      return null;
    }

    // 1. Chỉ hỗ trợ mock token trong môi trường Automated Test (tuyệt đối khóa trên dev/production)
    const mockTokenRoleMap: Record<string, { defaultId: string; role: string }> =
      process.env.NODE_ENV === 'test'
        ? {
            'mock-student-token': { defaultId: 'usr-student-01', role: 'STUDENT' },
            'mock-super-admin-token-2026': { defaultId: 'usr-admin-01', role: 'SUPER_ADMIN' },
          }
        : {};

    if (mockTokenRoleMap[token]) {
      const mapped = mockTokenRoleMap[token];
      return this.enrichAuthenticatedUser(mapped.defaultId, mapped.role);
    }

    // 2. Xác thực chuẩn JWT (HS256)
    const payload = this.verifyJwtToken(token);
    if (!payload) {
      if (requireStrictAuth) {
        throw new UnauthorizedException(
          'Access token không hợp lệ hoặc phiên đăng nhập đã hết hạn (401 Unauthorized).',
        );
      }
      return null;
    }

    const userId = String(payload.sub || payload.id || '');
    if (!userId) {
      if (requireStrictAuth) {
        throw new UnauthorizedException('Token không chứa định danh người dùng hợp lệ (401 Unauthorized).');
      }
      return null;
    }

    const roleFromJwt = String(payload.role || 'USER').toUpperCase();
    return this.enrichAuthenticatedUser(userId, roleFromJwt, payload.linkedStudentIds);
  }

  /**
   * Kiểm tra chữ ký và thời hạn (exp) của JWT Token (HS256)
   */
  private verifyJwtToken(token: string): Record<string, any> | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;

      const [headerB64, payloadB64, signatureB64] = parts;
      const secret = getJwtSecret();

      const expectedSig = createHmac('sha256', secret)
        .update(`${headerB64}.${payloadB64}`)
        .digest('base64url');

      if (signatureB64 !== expectedSig) {
        return null;
      }

      const payloadJson = Buffer.from(payloadB64, 'base64url').toString('utf8');
      const payload = JSON.parse(payloadJson);

      if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) {
        return null; // Token đã hết hạn
      }

      return payload;
    } catch {
      return null;
    }
  }

  /**
   * Bổ sung thông tin Role, TeacherProfile, ParentProfile từ DB cho user đã xác thực
   */
  private async enrichAuthenticatedUser(
    userId: string,
    fallbackRole = 'STUDENT',
    jwtLinkedStudentIds?: string[],
  ): Promise<AuthenticatedExamUser> {
    let dbUser: any = null;
    try {
      dbUser = await this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          student_profile: true,
        },
      });
    } catch {
      dbUser = null;
    }

    if (!dbUser) {
      const normalizedRole = fallbackRole.toUpperCase();
      return {
        id: userId,
        role: normalizedRole,
        schoolRoles: [normalizedRole],
        isTeacher: normalizedRole === 'TEACHER',
        isParent: normalizedRole === 'PARENT',
        linkedStudentIds: Array.isArray(jwtLinkedStudentIds) ? jwtLinkedStudentIds : [],
      };
    }

    const resolvedRole = String(dbUser.role || 'USER').toUpperCase();

    return {
      id: dbUser.id,
      email: dbUser.email,
      fullname: dbUser.fullname,
      role: resolvedRole,
      schoolRoles: [resolvedRole],
      isTeacher: false,
      isParent: false,
      linkedStudentIds: Array.isArray(jwtLinkedStudentIds) ? jwtLinkedStudentIds : [],
    };
  }

  /**
   * Đảm bảo sinh attemptToken duy nhất theo chuẩn CSPRNG att_[a-f0-9]{32}
   */
  private async ensureUniqueAttemptToken(preferredToken?: string): Promise<string> {
    const isValidFormat =
      typeof preferredToken === 'string' && /^att_[a-f0-9]{32}$/i.test(preferredToken.trim());

    try {
      if (isValidFormat) {
        const candidate = preferredToken!.trim().toLowerCase();
        const exists = await this.prisma.examSubmission.findUnique({
          where: { attempt_token: candidate },
          select: { id: true },
        });
        if (!exists) {
          return candidate;
        }
      }

      for (let attempt = 0; attempt < 5; attempt++) {
        const token = generateSecureAttemptToken();
        const exists = await this.prisma.examSubmission.findUnique({
          where: { attempt_token: token },
          select: { id: true },
        });
        if (!exists) {
          return token;
        }
      }
    } catch {
      if (isValidFormat) {
        return preferredToken!.trim().toLowerCase();
      }
      return generateSecureAttemptToken();
    }

    return generateSecureAttemptToken();
  }

  mapBloomToCognitive(bloom: any): string {
    switch (bloom) {
      case 'NHAN_BIET':
        return 'Nhận biết';
      case 'THONG_HIEU':
        return 'Thông hiểu';
      case 'VAN_DUNG':
        return 'Vận dụng';
      case 'VAN_DUNG_CAO':
        return 'Vận dụng cao';
      default:
        return 'Thông hiểu';
    }
  }

  mapChapterToTopic(chapterId: number | null | undefined, subject: string | null | undefined): string {
    const s = (subject || 'toan-hoc').toLowerCase();
    const c = chapterId || 1;
    if (s.includes('toan')) {
      const mathTopics: Record<number, string> = {
        1: 'Ứng dụng đạo hàm khảo sát đồ thị',
        2: 'Tọa độ vectơ trong không gian',
        3: 'Mức độ phân tán mẫu số liệu',
        4: 'Nguyên hàm & Tích phân',
        5: 'Phương pháp tọa độ không gian',
        6: 'Xác suất có điều kiện',
      };
      return mathTopics[c] || 'Khảo sát hàm số & Đồ thị';
    }
    if (s.includes('tin')) {
      const itTopics: Record<number, string> = {
        1: 'Mạng máy tính & Internet',
        2: 'Cơ sở dữ liệu & SQL',
        3: 'Giải thuật & Cấu trúc dữ liệu',
        4: 'An toàn thông tin & Đạo đức AI',
      };
      return itTopics[c] || 'Cơ sở dữ liệu & SQL';
    }
    return `Chuyên đề Chương ${c}`;
  }

  getTrapTagByContext(bloom: any, subject: string | null | undefined): string {
    const s = (subject || '').toLowerCase();
    if (s.includes('toan')) {
      if (bloom === 'VAN_DUNG_CAO') return 'Bẫy cực trị chứa tham số m & điều kiện tồn tại';
      if (bloom === 'VAN_DUNG') return 'Quên điều kiện xác định mẫu số & căn thức';
      if (bloom === 'THONG_HIEU') return 'Nhầm dấu đạo hàm y\' tại điểm cực trị';
      return 'Quên tập xác định D của hàm số';
    }
    if (s.includes('tin')) {
      if (bloom === 'VAN_DUNG' || bloom === 'VAN_DUNG_CAO') return 'Lỗi cú pháp SQL JOIN & điều kiện WHERE';
      return 'Nhầm lẫn khóa chính và khóa ngoại quan hệ';
    }
    return 'Nhầm lẫn giả thiết hoặc tính toán';
  }

  /**
   * Sinh đề thi theo ma trận Bloom & Chương (Có kiểm tra điểm năng lượng tại Backend)
   */
  async generateMatrixExam(
    userId: string | null,
    dto: GenerateMatrixExamDto,
    userRole?: string,
  ) {
    const {
      subject,
      grade,
      totalQuestions,
      durationMinutes,
      topicTag,
      targetDifficulty,
      chapterId,
      level,
    } = dto;

    const rawExamTrack = String(dto.examTrack || '')
      .trim()
      .toUpperCase();
    const normalizedExamTrack: ExamTrackType =
      rawExamTrack === 'DGNL_PRACTICE' ||
      rawExamTrack === 'DGNL_TEST' ||
      rawExamTrack === 'GRADUATION_REVIEW' ||
      rawExamTrack === 'GRADUATION_EXAM'
        ? (rawExamTrack as ExamTrackType)
        : 'STANDARD';
    const isIndependentGrade12Track = normalizedExamTrack !== 'STANDARD';

    // 0. BẢO MẬT & KIỂM TRA ĐIỂM NĂNG LƯỢNG TẠI BACKEND (SERVER-SIDE POINT ENFORCEMENT)
    // Chỉ SUPER_ADMIN / ADMIN từ JWT đã xác thực mới được miễn kiểm tra điểm; không tin dto.skipPointCheck từ client.
    const normRole = String(userRole || '').trim().toUpperCase();
    const isPrivileged = normRole === 'ADMIN' || normRole === 'SUPER_ADMIN';
    const effectiveLevelRaw = isIndependentGrade12Track
      ? normalizedExamTrack
      : level || 'BASIC';

    if (!isPrivileged) {
      const effectiveUserId = userId || null;
      const profile = await this.getOrInitStudentProfile(
        effectiveUserId,
        isIndependentGrade12Track ? 12 : grade ? Number(grade) : 12,
      );
      const levelInfo = this.normalizeExamLevel(effectiveLevelRaw);
      const currentPoints = Number(profile.exam_points ?? 0);
      const currentDiamonds = Number(profile.points ?? 0);

      const canPayWithExamPoints = currentPoints >= levelInfo.costPoints && !dto.useDiamonds;
      const canPayWithDiamonds = currentDiamonds >= levelInfo.costPoints;

      if (levelInfo.costPoints > 0 && !canPayWithExamPoints && !canPayWithDiamonds) {
        throw new BadRequestException({
          success: false,
          errorCode: 'INSUFFICIENT_EXAM_POINTS',
          message: `Không đủ điểm làm đề! Đề cấp độ ${levelInfo.label} cần ${levelInfo.costPoints} Tia Sáng (✨) hoặc ${levelInfo.costPoints} Ngọc Tri Thức (💎), nhưng bạn hiện chỉ còn ${currentPoints} ✨ và ${currentDiamonds} 💎.`,
          data: {
            level: levelInfo.code,
            levelLabel: levelInfo.label,
            requiredPoints: levelInfo.costPoints,
            currentPoints,
            currentDiamonds,
            shortfallPoints: Math.max(0, levelInfo.costPoints - currentPoints),
            shortfallDiamonds: Math.max(0, levelInfo.costPoints - currentDiamonds),
            quotaByLevel: this.computeQuotaByLevel(currentPoints, currentDiamonds),
          },
        });
      }

      // Nếu client yêu cầu trừ điểm luôn khi sinh đề (chỉ ghi DB khi đã đăng nhập thực)
      if (dto.deductPoints && levelInfo.costPoints > 0 && !(profile as any).isVirtual) {
        if (canPayWithExamPoints) {
          const pointsAfter = currentPoints - levelInfo.costPoints;
          await this.prisma.studentProfile.update({
            where: { id: profile.id },
            data: { exam_points: pointsAfter },
          });

          await this.prisma.examPointLog.create({
            data: {
              student_id: profile.id,
              action_type: 'START_EXAM',
              exam_level: levelInfo.code,
              exam_title: `Đề thi ${dto.subject || 'Toán học'} - ${levelInfo.label}`,
              points_before: currentPoints,
              points_delta: -levelInfo.costPoints,
              points_after: pointsAfter,
              note: `Trừ ${levelInfo.costPoints} Tia Sáng (✨) khi tạo đề thi ${levelInfo.label}`,
            },
          });
        } else if (canPayWithDiamonds) {
          const diamondsAfter = Math.max(0, Number((currentDiamonds - levelInfo.costPoints).toFixed(2)));
          await this.prisma.studentProfile.update({
            where: { id: profile.id },
            data: { points: diamondsAfter },
          });

          await this.prisma.examPointLog.create({
            data: {
              student_id: profile.id,
              action_type: 'START_EXAM_DIAMONDS',
              exam_level: levelInfo.code,
              exam_title: `Đề thi ${dto.subject || 'Toán học'} - ${levelInfo.label}`,
              points_before: Math.round(currentDiamonds),
              points_delta: -levelInfo.costPoints,
              points_after: Math.round(diamondsAfter),
              note: `Trừ ${levelInfo.costPoints} Ngọc Tri Thức (💎) khi tạo đề thi ${levelInfo.label}`,
            },
          });
        }
      }
    }

    const resolvedSubject = subject || 'toan-hoc';
    const resolvedGrade = isIndependentGrade12Track ? 12 : grade ? Number(grade) : 12;
    const structuredPartSpecs = this.resolveStructuredPartSpecs(
      normalizedExamTrack,
      resolvedSubject,
      dto.partMix,
    );
    const targetCount = structuredPartSpecs
      ? structuredPartSpecs.reduce((sum, p) => sum + p.count, 0)
      : Math.max(1, Number(totalQuestions || 10));
    const normalizedLevelCode = this.normalizeExamLevel(effectiveLevelRaw).code;
    const preferredBloomSet = new Set<BloomLevel>(
      normalizedLevelCode === 'DGNL_TEST'
        ? [BloomLevel.NHAN_BIET, BloomLevel.THONG_HIEU, BloomLevel.VAN_DUNG, BloomLevel.VAN_DUNG_CAO]
        : normalizedLevelCode === 'DGNL_PRACTICE' || normalizedLevelCode === 'GRADUATION_EXAM'
          ? [BloomLevel.THONG_HIEU, BloomLevel.VAN_DUNG, BloomLevel.VAN_DUNG_CAO]
          : normalizedLevelCode === 'ADVANCED'
            ? [BloomLevel.VAN_DUNG, BloomLevel.VAN_DUNG_CAO]
            : normalizedLevelCode === 'MEDIUM'
              ? [BloomLevel.THONG_HIEU, BloomLevel.VAN_DUNG]
              : [BloomLevel.NHAN_BIET, BloomLevel.THONG_HIEU],
    );

    const diffToBloomMap: Record<string, BloomLevel> = {
      EASY: BloomLevel.NHAN_BIET,
      MEDIUM: BloomLevel.THONG_HIEU,
      HARD: BloomLevel.VAN_DUNG,
      VERY_HARD: BloomLevel.VAN_DUNG_CAO,
    };
    const explicitBloom =
      targetDifficulty && targetDifficulty !== 'ALL'
        ? diffToBloomMap[targetDifficulty]
        : undefined;

    // =========================================================================
    // PHA 1: LẤY BỂ ID CÂU HỎI TỪ COVERING INDEX + IN-MEMORY CACHE (0 TRUNCATION)
    // =========================================================================
    const subjectGradePool = await this.getCachedSubjectGradePoolMeta(
      resolvedSubject,
      resolvedGrade,
    );

    const normalizedTopicFilter =
      topicTag && topicTag !== 'ALL' ? topicTag.trim().toLowerCase() : null;
    const isFullSyllabusTrack =
      normalizedExamTrack === 'DGNL_TEST' || normalizedExamTrack === 'GRADUATION_EXAM';
    const targetChapterNum = isFullSyllabusTrack
      ? null
      : chapterId && Number(chapterId) > 0
        ? Number(chapterId)
        : null;
    const rawFormatFilter = String(dto.questionFormatFilter || 'ALL')
      .trim()
      .toUpperCase();
    const explicitFormatFilter: QuestionFormat | null =
      rawFormatFilter === 'SINGLE_CHOICE' || rawFormatFilter === 'MULTIPLE_CHOICE'
        ? QuestionFormat.SINGLE_CHOICE
        : rawFormatFilter === 'TRUE_FALSE'
          ? QuestionFormat.TRUE_FALSE
          : rawFormatFilter === 'SHORT_ANSWER'
            ? QuestionFormat.SHORT_ANSWER
            : null;

    const formatFilteredSubjectPool = explicitFormatFilter
      ? (() => {
          const matched = subjectGradePool.filter(
            (q) => (q.question_format || QuestionFormat.SINGLE_CHOICE) === explicitFormatFilter,
          );
          return matched.length > 0 ? matched : subjectGradePool;
        })()
      : subjectGradePool;

    // Phân tầng bể câu hỏi:
    // Tier 1: Đúng chương + đúng topicTag (nếu có) + đúng Bloom mục tiêu
    // Tier 2: Đúng chương + đúng topicTag (nếu có) + mọi Bloom trong chương
    // Tier 3: Đúng chương + mọi topicTag trong chương
    // Tier 4: Cùng môn + cùng khối lớp (fallback cuối cùng nếu chương chưa đủ câu)
    const tier1Pool: CachedQuestionPoolMeta[] = [];
    const tier2Pool: CachedQuestionPoolMeta[] = [];
    const tier3Pool: CachedQuestionPoolMeta[] = [];
    const tier4Pool: CachedQuestionPoolMeta[] = [];

    for (const item of formatFilteredSubjectPool) {
      const matchChapter =
        targetChapterNum === null || Number(item.chapter_id) === targetChapterNum;
      const matchTopic =
        !normalizedTopicFilter ||
        Boolean(item.topic_tag && item.topic_tag.toLowerCase().includes(normalizedTopicFilter));
      const matchBloom = explicitBloom
        ? item.bloom_level === explicitBloom
        : Boolean(item.bloom_level && preferredBloomSet.has(item.bloom_level));

      if (matchChapter && matchTopic && matchBloom) {
        tier1Pool.push(item);
      } else if (matchChapter && matchTopic) {
        tier2Pool.push(item);
      } else if (matchChapter) {
        tier3Pool.push(item);
      } else {
        tier4Pool.push(item);
      }
    }

    // Định danh học sinh hoặc khách để neo Cursor & Seed đồng dư
    const effectiveUid = userId || dto.userId || null;
    let studentProfileId: string | null = null;
    const wrongQuestionIdSet = new Set<string>();
    const weakTopicSet = new Set<string>();

    if (effectiveUid) {
      try {
        const stProfile = await this.prisma.studentProfile.findUnique({
          where: { user_id: effectiveUid },
          select: { id: true },
        });
        if (stProfile) {
          studentProfileId = stProfile.id;
          const [weakMasteries, recentSubmissions] = await Promise.all([
            this.prisma.studentTopicMastery.findMany({
              where: {
                student_id: stProfile.id,
                subject: resolvedSubject,
                mastery_status: { in: ['WEAK', 'REVIEW'] },
              },
              select: { topic_tag: true },
            }),
            this.prisma.examSubmission.findMany({
              where: { student_id: stProfile.id },
              orderBy: { submitted_at: 'desc' },
              take: 8,
              select: { snapshot_data: true },
            }),
          ]);
          for (const wm of weakMasteries) {
            if (wm.topic_tag) weakTopicSet.add(wm.topic_tag.toLowerCase());
          }
          for (const sub of recentSubmissions) {
            const snap: any = sub.snapshot_data;
            const wrongIds: unknown =
              snap?.originalExam?.wrongQuestionIds || snap?.wrongQuestionIds;
            if (Array.isArray(wrongIds)) {
              for (const wid of wrongIds) {
                if (typeof wid === 'string' && wid) wrongQuestionIdSet.add(wid);
              }
            }
          }
        }
      } catch {}
    }

    const poolKey = [
      resolvedSubject,
      `g${resolvedGrade}`,
      normalizedExamTrack !== 'STANDARD' ? normalizedExamTrack : null,
      `ch${targetChapterNum ?? 'all'}`,
      normalizedLevelCode,
      explicitBloom || 'ALL',
      explicitFormatFilter || 'ALL',
      normalizedTopicFilter || 'ALL',
    ]
      .filter(Boolean)
      .join(':')
      .slice(0, 180);

    const identitySeed = studentProfileId || effectiveUid || dto.clientSeed || 'guest-default';
    const isAssessmentMode =
      !isIndependentGrade12Track &&
      (normalizedLevelCode === 'ASSESSMENT' ||
        String(dto.practiceMode || '').toUpperCase() === 'ASSESSMENT');

    // =========================================================================
    // PHA 2: BỐC MẪU ĐA CHU KỲ (MULTI-EPOCH COPRIME LCG STRIDE + BOUNDARY COOLDOWN)
    // =========================================================================
    let primaryCandidatePool: CachedQuestionPoolMeta[];
    let sampledMeta: Array<{ id: string; servedEpoch: number }>;
    const sectionMetaByQuestionId = new Map<
      string,
      { partIndex: number; partTitle: string; pointsPerQuestion: number }
    >();

    let diagnosticSections: StructuredPartSpec[] | null = null;

    if (isAssessmentMode) {
      const diagSample = await this.sampleDiagnosticAssessmentPool({
        subjectGradePool,
        resolvedSubject,
        resolvedGrade,
        studentProfileId,
        identitySeed,
        wrongQuestionIdSet,
        weakTopicSet,
      });
      primaryCandidatePool = diagSample.eligiblePool;
      sampledMeta = diagSample.sampledMeta;
      diagnosticSections = diagSample.sections;
      for (const [qid, secMeta] of diagSample.sectionMetaByQuestionId.entries()) {
        sectionMetaByQuestionId.set(qid, secMeta);
      }
    } else if (structuredPartSpecs && structuredPartSpecs.length > 0) {
      const structured = await this.sampleStructuredExamParts({
        subjectGradePool: formatFilteredSubjectPool,
        parts: structuredPartSpecs,
        targetChapterNum,
        normalizedTopicFilter,
        studentProfileId,
        identitySeed,
        basePoolKey: poolKey,
        wrongQuestionIdSet,
        weakTopicSet,
      });
      primaryCandidatePool = formatFilteredSubjectPool;
      sampledMeta = structured.sampledMeta;
      for (const [qid, secMeta] of structured.sectionMetaByQuestionId.entries()) {
        sectionMetaByQuestionId.set(qid, secMeta);
      }
    } else {
      primaryCandidatePool =
        tier1Pool.length >= targetCount
          ? tier1Pool
          : [...tier1Pool, ...tier2Pool].length >= targetCount
            ? [...tier1Pool, ...tier2Pool]
            : [...tier1Pool, ...tier2Pool, ...tier3Pool].length >= targetCount
              ? [...tier1Pool, ...tier2Pool, ...tier3Pool]
              : [...tier1Pool, ...tier2Pool, ...tier3Pool, ...tier4Pool];

      sampledMeta = await this.sampleAdaptivePoolWithCursor({
        pool: primaryCandidatePool,
        targetCount,
        studentProfileId,
        identitySeed,
        poolKey,
        wrongQuestionIdSet,
        weakTopicSet,
      });
    }

    const selectedIds = sampledMeta.map((m) => m.id);
    const epochByQuestionId = new Map<string, number>(
      sampledMeta.map((m) => [m.id, m.servedEpoch]),
    );

    // =========================================================================
    // PHA 3: HYDRATE ĐÚNG K CÂU HỎI ĐÃ CHỌN QUA PRIMARY KEY INDEX (< 1ms)
    // =========================================================================
    const hydratedRows =
      selectedIds.length > 0
        ? await this.prisma.question.findMany({
            where: { id: { in: selectedIds } },
            include: { answers: true },
          })
        : [];

    const rowMap = new Map(hydratedRows.map((r) => [r.id, r]));
    const selectedQuestions = selectedIds
      .map((id) => rowMap.get(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    const allSubjectChapters = getCurriculumChapters(resolvedSubject, resolvedGrade);
    const chapterMetaById = new Map(allSubjectChapters.map((c) => [c.id, c]));
    const chapterDef = chapterId
      ? chapterMetaById.get(Number(chapterId))
      : undefined;

    const semesterInfo = getCurrentRealTimeSemester();
    const subjectLabelMap: Record<string, string> = {
      'toan-hoc': 'Toán Học',
      'tin-hoc': 'Tin Học',
      'vat-ly': 'Vật Lý',
      'hoa-hoc': 'Hóa Học',
    };
    const subjectTitle = subjectLabelMap[resolvedSubject] || resolvedSubject.toUpperCase();

    const sessionId = `SES-${Date.now()}`;
    const resolvedDuration = isAssessmentMode
      ? 25
      : durationMinutes !== undefined
        ? Number(durationMinutes)
        : normalizedExamTrack === 'GRADUATION_EXAM'
          ? resolvedSubject === 'tin-hoc'
            ? 50
            : 90
          : normalizedExamTrack === 'DGNL_TEST'
            ? resolvedSubject === 'tin-hoc'
              ? 45
              : 60
            : 45;

    const examTitle = isAssessmentMode
      ? `Đánh giá năng lực ${subjectTitle} Lớp ${resolvedGrade} (${semesterInfo.shortLabel})`
      : normalizedExamTrack === 'DGNL_PRACTICE'
        ? `Ôn luyện Đánh giá năng lực 12 — ${subjectTitle}${chapterDef ? ` · ${chapterDef.shortName}` : ''}`
        : normalizedExamTrack === 'DGNL_TEST'
          ? `Bài test Đánh giá năng lực 12 — ${subjectTitle}`
          : normalizedExamTrack === 'GRADUATION_REVIEW'
            ? `Bài ôn tập Thi tốt nghiệp 12 — ${subjectTitle}${chapterDef ? ` · ${chapterDef.shortName}` : ''}`
            : normalizedExamTrack === 'GRADUATION_EXAM'
              ? `Đề luyện thi Tốt nghiệp THPT 12 (Chuẩn 2025) — ${subjectTitle}`
              : chapterDef
                ? `Luyện Chuyên Đề: ${chapterDef.name} (Lớp ${resolvedGrade})`
                : topicTag && topicTag !== 'ALL'
                  ? `Đề Luyện Chuyên Đề: ${topicTag} - Khối ${resolvedGrade}`
                  : `Đề Luyện Thi Ma Trận ${resolvedSubject.toUpperCase()} - Khối ${resolvedGrade}`;

    return {
      sessionId,
      examTitle,
      examTrack: normalizedExamTrack,
      subjectSlug: subject,
      grade: resolvedGrade,
      durationMinutes: resolvedDuration,
      totalQuestions: selectedQuestions.length,
      sections: (diagnosticSections && diagnosticSections.length > 0
        ? diagnosticSections
        : structuredPartSpecs
      )
        ? (diagnosticSections && diagnosticSections.length > 0
            ? diagnosticSections
            : structuredPartSpecs!
          ).map((part, pIdx) => ({
            partIndex: pIdx + 1,
            partTitle: part.partTitle,
            format: part.format,
            count: part.count,
            pointsPerQuestion: part.pointsPerQuestion,
          }))
        : undefined,
      poolStats: {
        poolKey: isAssessmentMode ? `${resolvedSubject}:g${resolvedGrade}:DIAGNOSTIC` : poolKey,
        poolSize: primaryCandidatePool.length,
        servedEpochs: sampledMeta.map((m) => m.servedEpoch),
      },
      questions: selectedQuestions.map((q, idx) => {
        const cognitiveTag = this.mapBloomToCognitive(q.bloom_level);
        const topic = q.topic_tag || this.mapChapterToTopic(q.chapter_id, q.subject);
        const trapTag = q.trap_tag || this.getTrapTagByContext(q.bloom_level, q.subject);
        const qFormat = q.question_format || QuestionFormat.SINGLE_CHOICE;
        const servedEpoch = epochByQuestionId.get(q.id) ?? 0;
        const secMeta = sectionMetaByQuestionId.get(q.id);

        // =====================================================================
        // PHA 4: TỰ ĐỘNG ĐẢO VỊ TRÍ ĐÁP ÁN A/B/C/D KHI SANG VÒNG LẶP MỚI (EPOCH >= 1)
        // HOẶC KHI HỌC SINH BẤM "LÀM LẠI ĐỀ" (isRetake / shuffleAnswers)
        // =====================================================================
        const shouldPermuteChoices =
          qFormat === QuestionFormat.SINGLE_CHOICE &&
          q.answers.length >= 2 &&
          (servedEpoch >= 1 || Boolean(dto.isRetake) || Boolean(dto.shuffleAnswers)) &&
          !this.hasPositionDependentAnswerText(q.answers.map((a) => a.content));

        const orderedAnswers = shouldPermuteChoices
          ? this.permuteAnswerChoicesGuaranteedShift(
              q.answers,
              `${identitySeed}:${q.id}:ep:${Math.max(1, servedEpoch)}:${dto.clientSeed || ''}`,
            )
          : q.answers;

        // Tuyệt đối KHÔNG trả bất kỳ trường đáp án / lời giải nào xuống client trước khi nộp bài
        const statements =
          qFormat === QuestionFormat.TRUE_FALSE
            ? q.answers.map((a, aIdx) => ({
                subId: ((a.sub_label || ['a', 'b', 'c', 'd'][aIdx] || 'a').toLowerCase() as
                  | 'a'
                  | 'b'
                  | 'c'
                  | 'd'),
                statement: a.content,
              }))
            : undefined;

        return {
          id: q.id,
          orderIndex: idx + 1,
          questionFormat: qFormat,
          bloomLevel: q.bloom_level || BloomLevel.THONG_HIEU,
          topicTag: topic,
          cognitiveTag,
          trapTag,
          chapterId: q.chapter_id || 1,
          track: chapterMetaById.get(Number(q.chapter_id || 1))?.track || 'DEFAULT',
          servedEpoch,
          choicesShuffled: shouldPermuteChoices,
          title: q.title || `Câu ${idx + 1} (${cognitiveTag}): ${topic}`,
          content: q.question,
          points:
            secMeta?.pointsPerQuestion ??
            Number(
              q.default_points ||
                (qFormat === QuestionFormat.TRUE_FALSE
                  ? 1.0
                  : qFormat === QuestionFormat.SHORT_ANSWER
                    ? 0.5
                    : 0.25),
            ),
          partIndex: secMeta?.partIndex,
          partTitle: secMeta?.partTitle,
          statements,
          answers: orderedAnswers.map((a, aIdx) => ({
            id: a.id,
            label: shouldPermuteChoices
              ? String.fromCharCode(65 + aIdx)
              : a.sub_label || String.fromCharCode(65 + aIdx),
            content: a.content,
          })),
        };
      }),
    };
  }

  private resolveStructuredPartSpecs(
    examTrack: ExamTrackType,
    subjectSlug: string,
    customPartMix?: Array<{
      format: string;
      count: number;
      pointsPerQuestion?: number;
      partTitle?: string;
    }>,
  ): StructuredPartSpec[] | null {
    if (Array.isArray(customPartMix) && customPartMix.length > 0) {
      const normalized = customPartMix
        .map((p, idx) => {
          const fmtRaw = String(p.format || 'SINGLE_CHOICE').toUpperCase();
          const format =
            fmtRaw === 'TRUE_FALSE'
              ? QuestionFormat.TRUE_FALSE
              : fmtRaw === 'SHORT_ANSWER'
                ? QuestionFormat.SHORT_ANSWER
                : QuestionFormat.SINGLE_CHOICE;
          const count = Math.max(0, Number(p.count || 0));
          const pointsPerQuestion =
            p.pointsPerQuestion !== undefined
              ? Number(p.pointsPerQuestion)
              : format === QuestionFormat.TRUE_FALSE
                ? 1.0
                : format === QuestionFormat.SHORT_ANSWER
                  ? 0.5
                  : 0.25;
          return {
            format,
            count,
            pointsPerQuestion,
            partTitle: p.partTitle || `Phần ${idx + 1}`,
          };
        })
        .filter((p) => p.count > 0);
      return normalized.length > 0 ? normalized : null;
    }

    if (examTrack === 'GRADUATION_EXAM') {
      if (subjectSlug === 'tin-hoc') {
        return [
          {
            format: QuestionFormat.SINGLE_CHOICE,
            count: 24,
            pointsPerQuestion: 0.25,
            partTitle: 'Phần I. Trắc nghiệm nhiều phương án lựa chọn (24 câu)',
          },
          {
            format: QuestionFormat.TRUE_FALSE,
            count: 4,
            pointsPerQuestion: 1.0,
            partTitle: 'Phần II. Trắc nghiệm Đúng / Sai (Phần chung & CS/ICT)',
          },
        ];
      }
      return [
        {
          format: QuestionFormat.SINGLE_CHOICE,
          count: 12,
          pointsPerQuestion: 0.25,
          partTitle: 'Phần I. Trắc nghiệm nhiều phương án lựa chọn (12 câu)',
        },
        {
          format: QuestionFormat.TRUE_FALSE,
          count: 4,
          pointsPerQuestion: 1.0,
          partTitle: 'Phần II. Trắc nghiệm Đúng / Sai (4 câu · 16 ý)',
        },
        {
          format: QuestionFormat.SHORT_ANSWER,
          count: 6,
          pointsPerQuestion: 0.5,
          partTitle: 'Phần III. Trắc nghiệm trả lời ngắn (6 câu)',
        },
      ];
    }

    if (examTrack === 'DGNL_TEST') {
      if (subjectSlug === 'tin-hoc') {
        return [
          {
            format: QuestionFormat.SINGLE_CHOICE,
            count: 24,
            pointsPerQuestion: 1.0,
            partTitle: 'Phần I. Tư duy logic & Kiến thức cốt lõi Tin học 12',
          },
          {
            format: QuestionFormat.TRUE_FALSE,
            count: 6,
            pointsPerQuestion: 1.0,
            partTitle: 'Phần II. Đánh giá tình huống hệ thống & thuật toán (Đúng / Sai)',
          },
        ];
      }
      return [
        {
          format: QuestionFormat.SINGLE_CHOICE,
          count: 25,
          pointsPerQuestion: 1.0,
          partTitle: 'Phần I. Tư duy định lượng & Xử lý số liệu Toán 12',
        },
        {
          format: QuestionFormat.SHORT_ANSWER,
          count: 8,
          pointsPerQuestion: 1.0,
          partTitle: 'Phần II. Giải quyết vấn đề — Điền đáp án',
        },
        {
          format: QuestionFormat.TRUE_FALSE,
          count: 2,
          pointsPerQuestion: 1.0,
          partTitle: 'Phần III. Kiểm chứng mệnh đề tư duy phản biện',
        },
      ];
    }

    return null;
  }

  private async sampleStructuredExamParts<
    T extends {
      id: string;
      chapter_id: number | null;
      topic_tag: string | null;
      question_format?: QuestionFormat | null;
    },
  >(params: {
    subjectGradePool: T[];
    parts: StructuredPartSpec[];
    targetChapterNum: number | null;
    normalizedTopicFilter: string | null;
    studentProfileId: string | null;
    identitySeed: string;
    basePoolKey: string;
    wrongQuestionIdSet: Set<string>;
    weakTopicSet: Set<string>;
  }): Promise<{
    sampledMeta: Array<{ id: string; servedEpoch: number }>;
    sectionMetaByQuestionId: Map<
      string,
      { partIndex: number; partTitle: string; pointsPerQuestion: number }
    >;
  }> {
    const {
      subjectGradePool,
      parts,
      targetChapterNum,
      normalizedTopicFilter,
      studentProfileId,
      identitySeed,
      basePoolKey,
      wrongQuestionIdSet,
      weakTopicSet,
    } = params;

    const pickedIdSet = new Set<string>();
    const sampledMeta: Array<{ id: string; servedEpoch: number }> = [];
    const sectionMetaByQuestionId = new Map<
      string,
      { partIndex: number; partTitle: string; pointsPerQuestion: number }
    >();

    for (let idx = 0; idx < parts.length; idx++) {
      const part = parts[idx];
      const partIndex = idx + 1;
      const formatPoolAll = subjectGradePool.filter(
        (q) =>
          !pickedIdSet.has(q.id) &&
          (q.question_format || QuestionFormat.SINGLE_CHOICE) === part.format,
      );

      const prioritizedFormatPool = formatPoolAll.filter((q) => {
        const matchChapter =
          targetChapterNum === null || Number(q.chapter_id) === targetChapterNum;
        const matchTopic =
          !normalizedTopicFilter ||
          Boolean(q.topic_tag && q.topic_tag.toLowerCase().includes(normalizedTopicFilter));
        return matchChapter && matchTopic;
      });

      const candidateForFormat =
        prioritizedFormatPool.length >= part.count
          ? prioritizedFormatPool
          : formatPoolAll.length > 0
            ? formatPoolAll
            : subjectGradePool.filter((q) => !pickedIdSet.has(q.id));

      const chosenPrimary = await this.sampleAdaptivePoolWithCursor({
        pool: candidateForFormat,
        targetCount: part.count,
        studentProfileId,
        identitySeed,
        poolKey: `${basePoolKey}:p${partIndex}:${part.format}`,
        wrongQuestionIdSet,
        weakTopicSet,
      });

      for (const picked of chosenPrimary) {
        if (!pickedIdSet.has(picked.id)) {
          pickedIdSet.add(picked.id);
          sampledMeta.push({ id: picked.id, servedEpoch: picked.servedEpoch });
          sectionMetaByQuestionId.set(picked.id, {
            partIndex,
            partTitle: part.partTitle,
            pointsPerQuestion: part.pointsPerQuestion,
          });
        }
      }

      if (chosenPrimary.length < part.count) {
        const deficit = part.count - chosenPrimary.length;
        const remainingUnused = subjectGradePool.filter((q) => !pickedIdSet.has(q.id));
        const chosenFallback = await this.sampleAdaptivePoolWithCursor({
          pool: remainingUnused,
          targetCount: deficit,
          studentProfileId,
          identitySeed,
          poolKey: `${basePoolKey}:p${partIndex}:fb`,
          wrongQuestionIdSet,
          weakTopicSet,
        });
        for (const picked of chosenFallback) {
          if (!pickedIdSet.has(picked.id)) {
            pickedIdSet.add(picked.id);
            sampledMeta.push({ id: picked.id, servedEpoch: picked.servedEpoch });
            sectionMetaByQuestionId.set(picked.id, {
              partIndex,
              partTitle: part.partTitle,
              pointsPerQuestion: part.pointsPerQuestion,
            });
          }
        }
      }
    }

    return { sampledMeta, sectionMetaByQuestionId };
  }

  private normalizeMatrixSubjectSlug(raw?: string): string {
    const s = String(raw || 'toan-hoc')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .trim();
    if (s.includes('toan')) return 'toan-hoc';
    if (s.includes('tin')) return 'tin-hoc';
    if (s.includes('vat') || s.includes('ly')) return 'vat-ly';
    if (s.includes('hoa')) return 'hoa-hoc';
    if (s.includes('sinh')) return 'sinh-hoc';
    if (s.includes('anh')) return 'tieng-anh';
    if (s.includes('van')) return 'ngu-van';
    if (s.includes('su')) return 'lich-su';
    if (s.includes('dia')) return 'dia-ly';
    if (s.includes('gdcd') || s.includes('kinh te') || s.includes('phap luat')) return 'gdcd';
    return s.replace(/\s+/g, '-');
  }

  private extractChapterNumber(raw?: string): number | null {
    if (!raw) return null;
    const m = String(raw).match(/(?:chương|chuong|ch\.?)\s*(\d+)/i);
    if (m) return Number(m[1]);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  private pickByBloomRatio<T extends { bloom_level: BloomLevel | null }>(
    pool: T[],
    targetCount: number,
    bloomRatio: {
      recognition_percentage?: number;
      understanding_percentage?: number;
      application_percentage?: number;
      advanced_application_percentage?: number;
    },
  ): T[] {
    if (pool.length === 0 || targetCount <= 0) return [];
    const rec = Number(bloomRatio?.recognition_percentage ?? 40);
    const und = Number(bloomRatio?.understanding_percentage ?? 30);
    const app = Number(bloomRatio?.application_percentage ?? 20);
    const adv = Number(bloomRatio?.advanced_application_percentage ?? 10);

    const targets: Record<BloomLevel, number> = {
      [BloomLevel.NHAN_BIET]: Math.round((targetCount * rec) / 100),
      [BloomLevel.THONG_HIEU]: Math.round((targetCount * und) / 100),
      [BloomLevel.VAN_DUNG]: Math.round((targetCount * app) / 100),
      [BloomLevel.VAN_DUNG_CAO]: Math.round((targetCount * adv) / 100),
    };
    const sum = Object.values(targets).reduce((a, b) => a + b, 0);
    targets[BloomLevel.THONG_HIEU] = Math.max(0, targets[BloomLevel.THONG_HIEU] + (targetCount - sum));

    const shuffle = <X>(arr: X[]): X[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const selected: T[] = [];
    const pickedIds = new Set<string>();
    for (const lvl of [
      BloomLevel.NHAN_BIET,
      BloomLevel.THONG_HIEU,
      BloomLevel.VAN_DUNG,
      BloomLevel.VAN_DUNG_CAO,
    ]) {
      const needed = Math.max(0, targets[lvl]);
      const bucket = shuffle(pool.filter((q) => (q.bloom_level || BloomLevel.THONG_HIEU) === lvl));
      for (const item of bucket.slice(0, needed)) {
        selected.push(item);
        pickedIds.add((item as any).id);
      }
    }

    if (selected.length < targetCount) {
      const remaining = shuffle(pool.filter((q) => !pickedIds.has((q as any).id)));
      selected.push(...remaining.slice(0, targetCount - selected.length));
    }

    return selected.slice(0, targetCount);
  }

  /**
   * Sinh N mã đề hoàn chỉnh từ PostgreSQL cho Admin ExamMatrixBuilder (Blueprint 3 phần GDPT 2018)
   */
  async generateAdminMatrixBlueprint(payload: any) {
    const examInfo = payload?.exam_info || {};
    const scopeConfig = payload?.scope_config || {};
    const blueprint = payload?.matrix_blueprint || {};
    const variantsCfg = payload?.variants_config || {};

    const subjectSlug = this.normalizeMatrixSubjectSlug(examInfo.subject);
    const gradeNum = Number(examInfo.grade_level) || undefined;
    const totalQuestions = Math.max(1, Number(blueprint.total_questions || 20));
    const variantCount = Math.min(8, Math.max(1, Number(variantsCfg.variant_count || 4)));
    const variantPrefix = String(variantsCfg.variant_prefix || '10');
    const shouldShuffleQuestions = variantsCfg.shuffle_questions !== false;
    const shouldShuffleChoices = variantsCfg.shuffle_choices !== false;

    let dbRows = await this.prisma.question.findMany({
      where: {
        subject: subjectSlug,
        ...(gradeNum ? { grade: gradeNum } : {}),
        question_format: { not: QuestionFormat.ESSAY },
      },
      include: { answers: true },
      orderBy: { id: 'asc' },
    });

    if (dbRows.length < totalQuestions && gradeNum) {
      dbRows = await this.prisma.question.findMany({
        where: {
          subject: subjectSlug,
          question_format: { not: QuestionFormat.ESSAY },
        },
        include: { answers: true },
        orderBy: { id: 'asc' },
      });
    }

    if (dbRows.length === 0) {
      throw new BadRequestException(
        `Ngân hàng câu hỏi PostgreSQL hiện chưa có câu hỏi nào cho môn "${examInfo.subject || subjectSlug}". Vui lòng import hoặc thêm câu hỏi trước khi sinh đề.`,
      );
    }

    const catDist = blueprint.category_distribution || {};
    const mcqTarget = Number(catDist.multiple_choice ?? Math.round(totalQuestions * 0.6));
    const tfTarget = Number(catDist.true_false ?? Math.round(totalQuestions * 0.2));
    const saTarget = Number(catDist.short_answer ?? Math.max(0, totalQuestions - mcqTarget - tfTarget));
    const bloomRatio = blueprint.bloom_ratio || {};

    const scopeMode = String(scopeConfig.scope_mode || 'CHAPTER_FOCUSED');
    const currentChNum = this.extractChapterNumber(scopeConfig.current_chapter);
    const prevChNums = new Set<number>(
      (Array.isArray(scopeConfig.previous_chapters) ? scopeConfig.previous_chapters : [])
        .map((c: string) => this.extractChapterNumber(c))
        .filter((x: number | null): x is number => x !== null),
    );
    const semChNums = new Set<number>(
      (Array.isArray(scopeConfig.selected_chapters) ? scopeConfig.selected_chapters : [])
        .map((c: string) => this.extractChapterNumber(c))
        .filter((x: number | null): x is number => x !== null),
    );

    const pickForCategory = (catPool: typeof dbRows, count: number) => {
      if (count <= 0) return [];
      const effectivePool = catPool.length > 0 ? catPool : dbRows;

      if (scopeMode === 'CHAPTER_FOCUSED' && currentChNum !== null) {
        const curRatio = Number(scopeConfig.scope_ratio?.current_chapter_percentage ?? 70);
        const needCur = Math.round((count * curRatio) / 100);
        const needPrev = count - needCur;
        const curPool = effectivePool.filter((q) => Number(q.chapter_id) === currentChNum);
        const prevPool = effectivePool.filter((q) => prevChNums.has(Number(q.chapter_id)));

        const pickedCur = this.pickByBloomRatio(curPool.length > 0 ? curPool : effectivePool, needCur, bloomRatio);
        const usedIds = new Set(pickedCur.map((x) => x.id));
        const remPrev = (prevPool.length > 0 ? prevPool : effectivePool).filter((x) => !usedIds.has(x.id));
        const pickedPrev = this.pickByBloomRatio(remPrev.length > 0 ? remPrev : effectivePool, needPrev, bloomRatio);
        const combined = [...pickedCur, ...pickedPrev];
        if (combined.length < count) {
          const allUsed = new Set(combined.map((x) => x.id));
          combined.push(
            ...this.pickByBloomRatio(effectivePool.filter((x) => !allUsed.has(x.id)), count - combined.length, bloomRatio),
          );
        }
        return combined.slice(0, count);
      }

      if (scopeMode === 'SEMESTER' && semChNums.size > 0) {
        const semPool = effectivePool.filter((q) => semChNums.has(Number(q.chapter_id)));
        return this.pickByBloomRatio(semPool.length > 0 ? semPool : effectivePool, count, bloomRatio);
      }

      return this.pickByBloomRatio(effectivePool, count, bloomRatio);
    };

    const mcqPool = dbRows.filter(
      (q) => !q.question_format || q.question_format === QuestionFormat.SINGLE_CHOICE || q.question_format === QuestionFormat.MULTI_CHOICE,
    );
    const tfPool = dbRows.filter((q) => q.question_format === QuestionFormat.TRUE_FALSE);
    const saPool = dbRows.filter((q) => q.question_format === QuestionFormat.SHORT_ANSWER);

    const baseMcq = pickForCategory(mcqPool, mcqTarget);
    const baseTf = pickForCategory(tfPool, tfTarget);
    const baseSa = pickForCategory(saPool, saTarget);

    const bloomMap: Record<BloomLevel, string> = {
      [BloomLevel.NHAN_BIET]: 'RECOGNITION',
      [BloomLevel.THONG_HIEU]: 'UNDERSTANDING',
      [BloomLevel.VAN_DUNG]: 'APPLICATION',
      [BloomLevel.VAN_DUNG_CAO]: 'ADVANCED_APPLICATION',
    };

    const shuffleArr = <X>(arr: X[]): X[] => {
      if (!shouldShuffleQuestions) return [...arr];
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const toClientQuestion = (
      q: (typeof dbRows)[number],
      orderNum: number,
      sectionTitle: string,
      variantCode: string,
    ) => {
      const qFormat = q.question_format || QuestionFormat.SINGLE_CHOICE;
      const isMcq = qFormat === QuestionFormat.SINGLE_CHOICE || qFormat === QuestionFormat.MULTI_CHOICE;
      const canShuffle =
        shouldShuffleChoices &&
        isMcq &&
        q.answers.length >= 2 &&
        !this.hasPositionDependentAnswerText(q.answers.map((a) => a.content));

      const orderedAnswers = canShuffle
        ? this.permuteAnswerChoicesGuaranteedShift(q.answers, `${variantCode}:${q.id}:${Date.now()}`)
        : q.answers;

      const mappedAnswers = orderedAnswers.map((a, aIdx) => ({
        id: a.id,
        question_id: q.id,
        content: a.content,
        is_answer: Boolean(a.is_answer),
        label:
          qFormat === QuestionFormat.TRUE_FALSE
            ? String(a.sub_label || ['a', 'b', 'c', 'd'][aIdx] || 'a').toLowerCase()
            : canShuffle
              ? String.fromCharCode(65 + aIdx)
              : String(a.sub_label || String.fromCharCode(65 + aIdx)).toUpperCase(),
        explain: a.explain || undefined,
      }));

      const statements =
        qFormat === QuestionFormat.TRUE_FALSE
          ? mappedAnswers.map((a, aIdx) => ({
              subId: (a.label || ['a', 'b', 'c', 'd'][aIdx] || 'a') as 'a' | 'b' | 'c' | 'd',
              statement: a.content,
              isCorrect: a.is_answer,
            }))
          : undefined;

      const shortAnswerCorrect =
        qFormat === QuestionFormat.SHORT_ANSWER
          ? q.answer || mappedAnswers.find((a) => a.is_answer)?.content || ''
          : undefined;

      const correctLabels = mappedAnswers.filter((a) => a.is_answer).map((a) => a.label);

      const feType =
        qFormat === QuestionFormat.TRUE_FALSE
          ? 'TRUE_FALSE'
          : qFormat === QuestionFormat.SHORT_ANSWER
            ? 'FILL_BLANK'
            : qFormat === QuestionFormat.MULTI_CHOICE
              ? 'MULTIPLE_CHOICE'
              : 'SINGLE_CHOICE';

      return {
        id: q.id,
        type: feType,
        title: `Câu ${orderNum}`,
        content: q.question,
        difficulty: bloomMap[q.bloom_level || BloomLevel.THONG_HIEU] || 'UNDERSTANDING',
        subject: examInfo.subject || subjectSlug,
        grade_level: String(q.grade || gradeNum || 12),
        chapter: `Chương ${q.chapter_id || 1}`,
        points:
          Number(q.default_points) ||
          (qFormat === QuestionFormat.TRUE_FALSE ? 1.0 : qFormat === QuestionFormat.SHORT_ANSWER ? 0.5 : 0.25),
        explain: q.explanation || undefined,
        answers: mappedAnswers,
        statements,
        shortAnswerCorrect,
        correctChoice: correctLabels[0] || 'A',
        section_title: sectionTitle,
      };
    };

    const variants: any[] = [];
    for (let v = 0; v < variantCount; v++) {
      const code = `${variantPrefix}${v + 1}`;
      const sec1 = 'PHẦN I. CÂU HỎI TRẮC NGHIỆM NHIỀU PHƯƠNG ÁN LỰA CHỌN';
      const sec2 = 'PHẦN II. CÂU HỎI TRẮC NGHIỆM ĐÚNG / SAI';
      const sec3 = 'PHẦN III. CÂU HỎI TRẮC NGHIỆM TRẢ LỜI NGẮN';

      const shuffledMcq = shuffleArr(baseMcq);
      const shuffledTf = shuffleArr(baseTf);
      const shuffledSa = shuffleArr(baseSa);

      let cursor = 1;
      const varMcq = shuffledMcq.map((q) => toClientQuestion(q, cursor++, sec1, code));
      const varTf = shuffledTf.map((q) => toClientQuestion(q, cursor++, sec2, code));
      const varSa = shuffledSa.map((q) => toClientQuestion(q, cursor++, sec3, code));
      const allQuestions = [...varMcq, ...varTf, ...varSa];

      const parts: any[] = [];
      if (varMcq.length > 0) {
        parts.push({
          part_number: 1,
          title: sec1,
          description: 'Thí sinh chọn phương án đúng (A, B, C hoặc D).',
          question_type: 'MULTIPLE_CHOICE',
          questions: varMcq,
          points_per_question: 0.25,
          total_points: Number((varMcq.length * 0.25).toFixed(2)),
        });
      }
      if (varTf.length > 0) {
        parts.push({
          part_number: 2,
          title: sec2,
          description: 'Thí sinh trả lời Đúng/Sai cho từng ý a, b, c, d.',
          question_type: 'TRUE_FALSE',
          questions: varTf,
          points_per_question: 1.0,
          total_points: Number((varTf.length * 1.0).toFixed(2)),
        });
      }
      if (varSa.length > 0) {
        parts.push({
          part_number: 3,
          title: sec3,
          description: 'Thí sinh điền đáp số trực tiếp vào ô kết quả.',
          question_type: 'FILL_BLANK',
          questions: varSa,
          points_per_question: 0.5,
          total_points: Number((varSa.length * 0.5).toFixed(2)),
        });
      }

      const answerKey: Record<string, string | string[]> = {};
      allQuestions.forEach((q, idx) => {
        const keyName = `Câu ${idx + 1}`;
        if (q.type === 'TRUE_FALSE') {
          answerKey[keyName] = (q.statements || [])
            .map((st: any) => `${st.subId}-${st.isCorrect ? 'Đ' : 'S'}`)
            .join('; ');
        } else if (q.type === 'FILL_BLANK') {
          answerKey[keyName] = q.shortAnswerCorrect || 'Đáp số';
        } else {
          const corrects = (q.answers || []).filter((a: any) => a.is_answer).map((a: any) => a.label);
          answerKey[keyName] = corrects.length > 0 ? corrects.join(', ') : q.correctChoice || 'A';
        }
      });

      const totalScore = parts.reduce((acc, p) => acc + p.total_points, 0);
      variants.push({
        variant_code: code,
        title: `${examInfo.title || 'Đề Ma Trận'} - Mã đề ${code}`,
        total_questions: allQuestions.length,
        duration_minutes: Number(examInfo.duration_minutes || 45),
        questions: allQuestions,
        answer_key: answerKey,
        parts,
        total_score: totalScore > 0 ? Number(totalScore.toFixed(2)) : 10.0,
      });
    }

    return {
      success: true,
      source: 'POSTGRESQL',
      message: `PostgreSQL đã sinh thành công ${variants.length} mã đề từ ${dbRows.length} câu hỏi thực tế!`,
      server_timestamp: new Date().toISOString(),
      standards: 'GDPT 2018 - MOET 2025',
      variants,
      summary: {
        total_variants: variants.length,
        total_questions: variants[0]?.total_questions || 0,
        pool_size: dbRows.length,
        subject_slug: subjectSlug,
        category_distribution: catDist,
        bloom_ratio: bloomRatio,
        scope_mode: scopeMode,
      },
    };
  }

  /**
   * Chuẩn hóa & chấm điểm danh sách đáp án trực tiếp từ PostgreSQL (Anti-Cheat),
   * đồng thời trả về thông tin đáp án chuẩn + lời giải CHỈ DÙNG SAU KHI NỘP BÀI.
   */
  private async gradeSubmittedAnswersFromDb(params: {
    answers: SubmitExamDto['answers'];
    questionIds?: string[];
    snapshotData?: any;
    callerRole?: string;
    scoreOverride?: number;
  }) {
    const { answers, questionIds, snapshotData, callerRole, scoreOverride } = params;

    const normalizedAnswers: {
      multipleChoices: Record<string, string>;
      multipleChoiceIds: Record<string, string>;
      trueFalseAnswers: Record<string, Record<string, boolean>>;
      shortAnswers: Record<string, string>;
    } = {
      multipleChoices: {},
      multipleChoiceIds: {},
      trueFalseAnswers: {},
      shortAnswers: {},
    };

    if (Array.isArray(answers)) {
      for (const item of answers) {
        if (!item?.questionId) continue;
        if (item.selectedAnswerId) {
          normalizedAnswers.multipleChoices[item.questionId] = item.selectedAnswerId;
        } else if (item.subAnswers && typeof item.subAnswers === 'object') {
          normalizedAnswers.trueFalseAnswers[item.questionId] = item.subAnswers;
        } else if (item.textAnswer !== undefined || item.studentTextAnswer !== undefined) {
          normalizedAnswers.shortAnswers[item.questionId] = String(
            item.textAnswer ?? item.studentTextAnswer ?? '',
          );
        }
      }
    } else if (answers && typeof answers === 'object') {
      normalizedAnswers.multipleChoices = { ...(answers.multipleChoices || {}) };
      normalizedAnswers.multipleChoiceIds = { ...((answers as any).multipleChoiceIds || {}) };
      normalizedAnswers.trueFalseAnswers = { ...(answers.trueFalseAnswers || {}) };
      normalizedAnswers.shortAnswers = { ...(answers.shortAnswers || {}) };
    }

    // Map lựa chọn mà client đã nhìn thấy (hỗ trợ đảo đáp án chính xác khi đã ẩn isAnswer trước lúc nộp)
    const snapshotChoicesByQId = new Map<string, Array<{ id?: string; key: string }>>();
    const snapOrigQuestions: any[] = Array.isArray(snapshotData?.originalExam?.questions)
      ? snapshotData.originalExam.questions
      : [];
    for (const sq of snapOrigQuestions) {
      if (sq?.id && Array.isArray(sq.choices)) {
        snapshotChoicesByQId.set(
          String(sq.id),
          sq.choices.map((c: any) => ({ id: c?.id, key: String(c?.key || '').toUpperCase() })),
        );
      }
    }
    if (snapshotData?.questionChoices && typeof snapshotData.questionChoices === 'object') {
      for (const [qId, list] of Object.entries(snapshotData.questionChoices)) {
        if (Array.isArray(list) && !snapshotChoicesByQId.has(qId)) {
          snapshotChoicesByQId.set(
            qId,
            list.map((c: any) => ({ id: c?.id, key: String(c?.key || '').toUpperCase() })),
          );
        }
      }
    }

    const resolveChoiceKeyForAnswer = (
      qId: string,
      answersList: any[],
      correctAns: any,
      fallbackAnswerText?: string | null,
    ): string => {
      if (!correctAns) {
        return String(fallbackAnswerText || 'A').toUpperCase();
      }
      const snapChoices = snapshotChoicesByQId.get(qId);
      if (snapChoices && snapChoices.length > 0) {
        const matched = snapChoices.find((c) => c.id && c.id === correctAns.id);
        if (matched?.key) return matched.key;
      }
      const idx = answersList.indexOf(correctAns);
      return String(
        correctAns.sub_label || (idx >= 0 ? String.fromCharCode(65 + idx) : fallbackAnswerText || 'A'),
      ).toUpperCase();
    };

    const buildStatementsForPostSubmit = (answersList: any[]) =>
      answersList.map((a, idx) => ({
        subId: ((a.sub_label || ['a', 'b', 'c', 'd'][idx] || 'a').toLowerCase() as
          | 'a'
          | 'b'
          | 'c'
          | 'd'),
        statement: a.content || '',
        isCorrect: Boolean(a.is_answer),
        explanation: a.explain || undefined,
      }));

    let correctCount = 0;
    let wrongCount = 0;
    const details: any[] = [];
    const seenQuestionIds = new Set<string>();

    // 1. Chấm trắc nghiệm 1 đáp án (SINGLE_CHOICE) & Nhiều đáp án (MULTIPLE_CHOICE)
    const allMcqIds = Array.from(
      new Set([
        ...Object.keys(normalizedAnswers.multipleChoices),
        ...Object.keys(normalizedAnswers.multipleChoiceIds),
      ]),
    );
    for (const qId of allMcqIds) {
      const ansKeyOrId = normalizedAnswers.multipleChoices[qId] || '';
      const explicitChoiceId = normalizedAnswers.multipleChoiceIds[qId] || '';
      const question = await this.prisma.question.findUnique({
        where: { id: qId },
        include: { answers: true },
      });

      if (question) {
        seenQuestionIds.add(qId);
        const correctChoices = question.answers.filter((a) => a.is_answer);
        const snapChoices = snapshotChoicesByQId.get(qId);
        let isCorrect = false;
        if (question.question_format === QuestionFormat.MULTI_CHOICE && correctChoices.length > 1) {
          const rawTokens = String(explicitChoiceId || ansKeyOrId || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const resolvedTokens = rawTokens.map((tok) => {
            if (snapChoices) {
              const found = snapChoices.find((c) => c.key === tok.toUpperCase());
              if (found?.id) return found.id;
            }
            return tok;
          });
          const expectedIds = new Set(correctChoices.map((a) => a.id));
          const expectedLabels = new Set(correctChoices.map((a) => a.sub_label).filter(Boolean));
          isCorrect =
            resolvedTokens.length === correctChoices.length &&
            (resolvedTokens.every((t) => expectedIds.has(t)) ||
              rawTokens.every((t) => expectedLabels.has(t)));
        } else {
          const correctAns = correctChoices[0];
          let resolvedSelectedId = explicitChoiceId;
          if (!resolvedSelectedId && snapChoices && ansKeyOrId) {
            const matchedSnap = snapChoices.find(
              (c) => c.key === String(ansKeyOrId).trim().toUpperCase(),
            );
            if (matchedSnap?.id) {
              resolvedSelectedId = matchedSnap.id;
            }
          }
          isCorrect = Boolean(
            correctAns &&
              (correctAns.id === resolvedSelectedId ||
                correctAns.id === ansKeyOrId ||
                (Boolean(correctAns.sub_label) &&
                  !explicitChoiceId &&
                  !snapChoices?.some((c) => c.id) &&
                  correctAns.sub_label === ansKeyOrId)),
          );
        }
        if (isCorrect) correctCount++;
        else wrongCount++;

        const correctChoiceKey = resolveChoiceKeyForAnswer(
          qId,
          question.answers,
          correctChoices[0],
          question.answer,
        );
        const maxWeight = Number(question.default_points || 0.25);
        details.push({
          questionId: qId,
          questionFormat: question.question_format || 'SINGLE_CHOICE',
          bloomLevel: question.bloom_level || 'THONG_HIEU',
          chapterId: question.chapter_id || 1,
          topicTag:
            question.topic_tag ||
            this.mapChapterToTopic(question.chapter_id, question.subject),
          trapTag:
            question.trap_tag ||
            this.getTrapTagByContext(question.bloom_level, question.subject),
          isCorrect,
          pointsEarned: isCorrect ? maxWeight : 0,
          maxPoints: maxWeight,
          selectedAnswerId: explicitChoiceId || ansKeyOrId,
          correctAnswerId: correctChoices.map((a) => a.id).join(',') || null,
          correctChoice: correctChoiceKey,
          explanation: question.explanation || '',
        });
      }
    }

    // 2. Chấm câu hỏi Đúng/Sai 4 ý (TRUE_FALSE)
    for (const [qId, subMap] of Object.entries(normalizedAnswers.trueFalseAnswers)) {
      const question = await this.prisma.question.findUnique({
        where: { id: qId },
        include: { answers: true },
      });

      if (question && subMap && typeof subMap === 'object') {
        seenQuestionIds.add(qId);
        let matchedSubCount = 0;
        for (const ans of question.answers) {
          const key = ans.sub_label || ans.id;
          if (key && subMap[key] !== undefined && Boolean(subMap[key]) === Boolean(ans.is_answer)) {
            matchedSubCount++;
          }
        }
        const isAllCorrect = matchedSubCount === 4 && question.answers.length > 0;
        if (isAllCorrect) correctCount++;
        else wrongCount++;

        const tfPointsMap: Record<number, number> = { 0: 0, 1: 0.1, 2: 0.25, 3: 0.5, 4: 1.0 };
        const earned = tfPointsMap[matchedSubCount] ?? 0;
        details.push({
          questionId: qId,
          questionFormat: 'TRUE_FALSE',
          bloomLevel: question.bloom_level || 'THONG_HIEU',
          chapterId: question.chapter_id || 1,
          topicTag:
            question.topic_tag ||
            this.mapChapterToTopic(question.chapter_id, question.subject),
          trapTag:
            question.trap_tag ||
            this.getTrapTagByContext(question.bloom_level, question.subject),
          isCorrect: isAllCorrect,
          matchedSubCount,
          pointsEarned: earned,
          maxPoints: 1.0,
          subAnswers: subMap,
          statements: buildStatementsForPostSubmit(question.answers),
          explanation: question.explanation || '',
        });
      }
    }

    // 3. Chấm câu hỏi Trả lời ngắn / Điền số (SHORT_ANSWER)
    const normalizeShortValue = (val: unknown) =>
      String(val ?? '')
        .trim()
        .replace(',', '.')
        .toLowerCase();

    const textEntries = Object.entries(normalizedAnswers.shortAnswers);
    for (const [qId, studentText] of textEntries) {
      const question = await this.prisma.question.findUnique({
        where: { id: qId },
        include: { answers: true },
      });

      if (question) {
        seenQuestionIds.add(qId);
        const rawExpected =
          question.answer || question.answers.find((a) => a.is_answer)?.content || '';
        const expected = normalizeShortValue(rawExpected);
        const actual = normalizeShortValue(studentText);
        const isCorrect = expected.length > 0 && actual === expected;
        if (isCorrect) correctCount++;
        else wrongCount++;

        const maxWeight = Number(question.default_points || 0.5);
        details.push({
          questionId: qId,
          questionFormat: question.question_format || 'SHORT_ANSWER',
          bloomLevel: question.bloom_level || 'THONG_HIEU',
          chapterId: question.chapter_id || 1,
          topicTag:
            question.topic_tag ||
            this.mapChapterToTopic(question.chapter_id, question.subject),
          trapTag:
            question.trap_tag ||
            this.getTrapTagByContext(question.bloom_level, question.subject),
          isCorrect,
          pointsEarned: isCorrect ? maxWeight : 0,
          maxPoints: maxWeight,
          studentTextAnswer: studentText,
          expectedAnswer: rawExpected || null,
          shortAnswerCorrect: rawExpected || '',
          explanation: question.explanation || '',
        });
      }
    }

    // 4. Bổ sung đáp án & lời giải SAU KHI NỘP BÀI cho các câu học sinh bỏ trống (không trả lời)
    const declaredQuestionIds = Array.from(
      new Set(
        [
          ...(Array.isArray(questionIds) ? questionIds : []),
          ...snapOrigQuestions.map((sq: any) => String(sq?.id || '')).filter(Boolean),
        ].filter(Boolean),
      ),
    );
    const missingQuestionIds = declaredQuestionIds.filter((id) => !seenQuestionIds.has(id));
    if (missingQuestionIds.length > 0) {
      const missingRows = await this.prisma.question.findMany({
        where: { id: { in: missingQuestionIds } },
        include: { answers: true },
      });
      for (const question of missingRows) {
        seenQuestionIds.add(question.id);
        wrongCount++;
        const qFormat = question.question_format || QuestionFormat.SINGLE_CHOICE;
        const maxWeight = Number(
          question.default_points ||
            (qFormat === QuestionFormat.TRUE_FALSE
              ? 1.0
              : qFormat === QuestionFormat.SHORT_ANSWER
                ? 0.5
                : 0.25),
        );
        const correctChoices = question.answers.filter((a) => a.is_answer);
        const rawExpectedShort =
          question.answer || question.answers.find((a) => a.is_answer)?.content || '';

        details.push({
          questionId: question.id,
          questionFormat: qFormat,
          bloomLevel: question.bloom_level || 'THONG_HIEU',
          chapterId: question.chapter_id || 1,
          topicTag:
            question.topic_tag ||
            this.mapChapterToTopic(question.chapter_id, question.subject),
          trapTag:
            question.trap_tag ||
            this.getTrapTagByContext(question.bloom_level, question.subject),
          isCorrect: false,
          isUnanswered: true,
          pointsEarned: 0,
          maxPoints: maxWeight,
          correctAnswerId: correctChoices.map((a) => a.id).join(',') || null,
          correctChoice:
            qFormat === QuestionFormat.SINGLE_CHOICE || qFormat === QuestionFormat.MULTI_CHOICE
              ? resolveChoiceKeyForAnswer(
                  question.id,
                  question.answers,
                  correctChoices[0],
                  question.answer,
                )
              : undefined,
          statements:
            qFormat === QuestionFormat.TRUE_FALSE
              ? buildStatementsForPostSubmit(question.answers)
              : undefined,
          shortAnswerCorrect:
            qFormat === QuestionFormat.SHORT_ANSWER ? rawExpectedShort : undefined,
          explanation: question.explanation || '',
        });
      }
    }

    // Nếu câu hỏi đến từ đề cục bộ chưa đồng bộ vào bảng questions, KHÔNG tự gán đúng 100% đáp án
    if (correctCount === 0 && wrongCount === 0) {
      const snapOrig = snapshotData?.originalExam || snapshotData;
      if (snapOrig && typeof snapOrig.correctCount === 'number') {
        const declaredTotal = Math.max(1, Number(snapOrig.totalQuestions || 1));
        correctCount = Math.max(0, Math.min(declaredTotal, Number(snapOrig.correctCount)));
        wrongCount = Math.max(0, declaredTotal - correctCount);
      } else {
        const totalSubmittedCount =
          Object.keys(normalizedAnswers.multipleChoices).length +
          Object.keys(normalizedAnswers.trueFalseAnswers).length +
          Object.keys(normalizedAnswers.shortAnswers).length;
        correctCount = 0;
        wrongCount = totalSubmittedCount;
      }
    }

    const totalQuestions = Math.max(
      1,
      Number(
        snapshotData?.originalExam?.totalQuestions ||
          snapshotData?.totalQuestions ||
          declaredQuestionIds.length ||
          0,
      ) || correctCount + wrongCount,
    );

    const normalizedCallerRole = String(callerRole || '').toUpperCase();
    const isAdminCaller = normalizedCallerRole === 'SUPER_ADMIN' || normalizedCallerRole === 'ADMIN';

    // Anti-Cheat: Chấm điểm thực tế từ cơ sở dữ liệu (hỗ trợ cộng điểm thành phần câu Đúng/Sai GDPT 2018)
    const gradedFromDb = details.length > 0;
    let score = 0;

    if (gradedFromDb) {
      const hasTrueFalse = details.some((d) => d.questionFormat === 'TRUE_FALSE');
      const hasMixedWeights =
        hasTrueFalse ||
        details.some(
          (d) =>
            Math.abs(Number(d.maxPoints || 0) - Number(details[0]?.maxPoints || 0)) > 0.001,
        );
      if (hasMixedWeights) {
        const totalEarned = details.reduce((s, d) => s + Number(d.pointsEarned || 0), 0);
        const snapshotSumMax =
          snapOrigQuestions.length === totalQuestions
            ? snapOrigQuestions.reduce(
                (s: number, sq: any) =>
                  s +
                  Number(
                    sq?.score ??
                      sq?.points ??
                      (sq?.type === 'TRUE_FALSE' ? 1.0 : sq?.type === 'SHORT_ANSWER' ? 0.5 : 0.25),
                  ),
                0,
              )
            : 0;
        const avgMax =
          details.reduce((s, d) => s + Number(d.maxPoints || 1), 0) / Math.max(1, details.length);
        const totalMax =
          snapshotSumMax > 0
            ? snapshotSumMax
            : details.reduce((s, d) => s + Number(d.maxPoints || 1), 0) +
              Math.max(0, totalQuestions - details.length) * avgMax;
        score = totalMax > 0 ? Number(Math.min(10, (totalEarned / totalMax) * 10).toFixed(2)) : 0;
      } else {
        score = Number(((correctCount / totalQuestions) * 10).toFixed(2));
      }
      if (
        isAdminCaller &&
        scoreOverride !== undefined &&
        scoreOverride !== null &&
        !Number.isNaN(Number(scoreOverride))
      ) {
        score = Math.max(0, Math.min(10, Number(Number(scoreOverride).toFixed(2))));
      }
    } else {
      if (
        isAdminCaller &&
        scoreOverride !== undefined &&
        scoreOverride !== null &&
        !Number.isNaN(Number(scoreOverride))
      ) {
        score = Math.max(0, Math.min(10, Number(Number(scoreOverride).toFixed(2))));
      } else if (
        snapshotData?.originalExam &&
        typeof snapshotData.originalExam.finalScore === 'number'
      ) {
        score = Math.max(0, Math.min(10, Number(Number(snapshotData.originalExam.finalScore).toFixed(2))));
      } else if (snapshotData && typeof snapshotData.score === 'number') {
        score = Math.max(0, Math.min(10, Number(Number(snapshotData.score).toFixed(2))));
      }
    }

    return {
      normalizedAnswers,
      details,
      correctCount,
      wrongCount,
      totalQuestions,
      gradedFromDb,
      score,
    };
  }

  /**
   * Chấm điểm bài thi sau khi nộp dành cho Khách chưa đăng nhập / Bài test chẩn đoán (read-only, không cộng Ngọc).
   */
  async gradeExamPreview(dto: SubmitExamDto) {
    const answersObj: any = dto?.answers || {};
    const answeredCount = Array.isArray(dto?.answers)
      ? dto.answers.length
      : Object.keys(answersObj.multipleChoices || {}).length +
        Object.keys(answersObj.multipleChoiceIds || {}).length +
        Object.keys(answersObj.trueFalseAnswers || {}).length +
        Object.keys(answersObj.shortAnswers || {}).length;

    const qIdCount = Array.isArray(dto?.questionIds) ? dto.questionIds.length : 0;
    if (answeredCount === 0 && qIdCount <= 1) {
      throw new BadRequestException(
        'Vui lòng hoàn thành và nộp bài thi trước khi xem kết quả & lời giải chi tiết.',
      );
    }

    const graded = await this.gradeSubmittedAnswersFromDb({
      answers: dto?.answers,
      questionIds: dto?.questionIds,
      snapshotData: dto?.snapshotData,
    });

    return {
      gradedFromDb: graded.gradedFromDb,
      score: graded.score,
      maxScore: 10.0,
      correctCount: graded.correctCount,
      wrongCount: graded.wrongCount,
      totalQuestions: graded.totalQuestions,
      details: graded.details,
    };
  }

  /**
   * Nộp bài thi, chấm điểm, sinh mã bảo mật attemptToken (CSPRNG att_[a-f0-9]{32}),
   * lưu ExamSubmission và tự động cộng/trừ điểm làm đề
   * (< 5đ: -1đ | 5 - 8.5đ: 0đ | 8.5 - 9.9đ: +1đ | 10đ: +2đ)
   */
  async submitExam(userId: string | null, dto: SubmitExamDto, callerRole?: string) {
    const {
      sessionId,
      attemptToken: clientAttemptToken,
      examId,
      examTitle,
      subjectSlug,
      grade,
      timeSpentSeconds,
      answers,
      questionIds,
      snapshotData,
      level,
      scoreOverride,
      deductEntryCost,
    } = dto;

    const resolvedSessionId = sessionId || `SES-${Date.now()}`;
    const safeTimeSpent = Math.max(0, Number(timeSpentSeconds ?? 0));
    const effectiveUserId = userId || null;

    let studentProfile: any;
    try {
      studentProfile = await this.getOrInitStudentProfile(effectiveUserId, grade);
    } catch {
      const fallbackScore = Number(
        Math.max(
          0,
          Math.min(10, Number(scoreOverride ?? snapshotData?.score ?? 0)),
        ).toFixed(2),
      );
      const fallbackToken =
        typeof clientAttemptToken === 'string' && clientAttemptToken.trim()
          ? clientAttemptToken.trim()
          : `att_${randomBytes(16).toString('hex')}`;
      let unlockedAchievements: any[] = [];
      if (effectiveUserId && effectiveUserId !== 'guest') {
        const evalRes = await this.achievementsService
          ?.evaluateForUser(effectiveUserId, {
            event: 'EXAM_SUBMIT',
            score: fallbackScore,
          })
          .catch(() => null);
        unlockedAchievements = evalRes?.newlyUnlocked || [];
      }
      const totalQ = Number(snapshotData?.totalQuestions ?? 0);
      const correctQ = Number(snapshotData?.correctCount ?? 0);
      return {
        attemptToken: fallbackToken,
        submissionId: `offline-sub-${Date.now()}`,
        isGuestTrial: !effectiveUserId || effectiveUserId === 'guest',
        examId: examId || `offline-exam-${Date.now()}`,
        examTitle: examTitle || snapshotData?.examTitle || 'Bài luyện thi Schoolify',
        userId: effectiveUserId,
        score: fallbackScore,
        maxScore: 10.0,
        correctCount: correctQ,
        wrongCount: Math.max(0, totalQ - correctQ),
        totalQuestions: totalQ,
        timeSpentSeconds: safeTimeSpent,
        submittedAt: new Date(),
        details: [],
        pointSettlement: null,
        knowledgeUpdate: null,
        chapterProgressUpdate: null,
        diagnosticUpdate: null,
        unlockedAchievements,
      };
    }

    const studentProfileId = studentProfile.id;
    const ownerUserId = studentProfile.user_id;

    // Sinh mã attemptToken ngẫu nhiên bảo mật cao (CSPRNG) dạng att_[a-f0-9]{32}
    const attemptToken = await this.ensureUniqueAttemptToken(
      clientAttemptToken || snapshotData?.attemptToken,
    );

    const {
      normalizedAnswers,
      details,
      correctCount,
      wrongCount,
      totalQuestions,
      gradedFromDb,
      score,
    } = await this.gradeSubmittedAnswersFromDb({
      answers,
      questionIds,
      snapshotData,
      callerRole: callerRole || (studentProfile as any)?.role,
      scoreOverride,
    });

    const resolvedSubjectSlug = (
      subjectSlug ||
      snapshotData?.subjectSlug ||
      snapshotData?.originalExam?.subjectSlug ||
      'toan-hoc'
    )
      .trim()
      .toLowerCase();
    const resolvedGradeNum = Number(
      grade || snapshotData?.grade || snapshotData?.originalExam?.grade || 12,
    );
    const resolvedChapterIdNum = Number(
      dto.chapterId ??
        snapshotData?.chapterId ??
        snapshotData?.originalExam?.chapterId ??
        0,
    );
    const resolvedPracticeMode = String(
      dto.practiceMode ||
        snapshotData?.practiceMode ||
        snapshotData?.originalExam?.practiceMode ||
        (resolvedChapterIdNum > 0 ? 'TOPIC' : 'MOCK_EXAM'),
    )
      .trim()
      .toUpperCase();
    const rawTrackSubmit = String(
      dto.examTrack ||
        snapshotData?.examTrack ||
        snapshotData?.originalExam?.examTrack ||
        '',
    )
      .trim()
      .toUpperCase();
    const resolvedExamTrack: ExamTrackType =
      rawTrackSubmit === 'DGNL_PRACTICE' ||
      rawTrackSubmit === 'DGNL_TEST' ||
      rawTrackSubmit === 'GRADUATION_REVIEW' ||
      rawTrackSubmit === 'GRADUATION_EXAM'
        ? (rawTrackSubmit as ExamTrackType)
        : 'STANDARD';
    const isIndependentGrade12Track = resolvedExamTrack !== 'STANDARD';

    const resolvedLevelCode = this.normalizeExamLevel(
      isIndependentGrade12Track
        ? resolvedExamTrack
        : level || snapshotData?.level || snapshotData?.originalExam?.level || 'BASIC',
    ).code;

    const resolvedTitle =
      examTitle ||
      snapshotData?.examTitle ||
      `Bài thi ${resolvedSubjectSlug} Lớp ${resolvedGradeNum}`;
    const resolvedExamId = examId || snapshotData?.examId || 'exam-practice';
    const isVirtualGuest = Boolean((studentProfile as any)?.isVirtual);

    // Thu thập kết quả từng câu hỏi để cập nhật Hồ sơ Kiến thức & Lộ trình Cá nhân hóa trong PostgreSQL (chỉ khi đã đăng nhập thực)
    let knowledgeUpdate: { topicDeltas: any[]; nextRecommendedStep: any | null } = {
      topicDeltas: [],
      nextRecommendedStep: null,
    };
    if (!isVirtualGuest) {
      try {
        const outcomes = this.knowledgeRoadmapService.extractOutcomesFromSubmission({
          subjectSlug: resolvedSubjectSlug,
          grade: resolvedGradeNum,
          chapterId: resolvedChapterIdNum || 1,
          timeSpentSeconds: safeTimeSpent,
          details,
          snapshotData,
        });
        if (outcomes.length > 0) {
          knowledgeUpdate = await this.knowledgeRoadmapService.recordQuestionOutcomes(
            studentProfileId,
            outcomes,
            true,
          );
        }
      } catch (err) {
        console.error('[ExamsService.submitExam] Knowledge profiling error:', err);
      }
    }

    // Cập nhật tiến độ Lộ trình Chương kiểu Duolingo (StudentChapterProgress) — chỉ cho luyện theo chương SGK
    let chapterProgressUpdate: any = null;
    if (resolvedPracticeMode === 'TOPIC' && resolvedChapterIdNum > 0 && !isIndependentGrade12Track) {
      chapterProgressUpdate = await this.upsertChapterProgressAfterExam({
        studentProfileId: isVirtualGuest ? null : studentProfileId,
        subjectSlug: resolvedSubjectSlug,
        grade: resolvedGradeNum,
        chapterId: resolvedChapterIdNum,
        levelCode: resolvedLevelCode,
        score,
        isChapterJump: Boolean(dto.isChapterJump),
      });
    }

    // Chẩn đoán năng lực đầu vào (ASSESSMENT): chỉ áp dụng cho bài test đầu vào, KHÔNG ghi đè bởi DGNL_TEST / GRADUATION
    const isDiagnosticExam =
      !isIndependentGrade12Track &&
      (resolvedLevelCode === 'ASSESSMENT' || resolvedPracticeMode === 'ASSESSMENT');
    let diagnosticUpdate: any = null;
    if (isDiagnosticExam) {
      diagnosticUpdate = await this.applyDiagnosticResult({
        studentProfileId: isVirtualGuest ? null : studentProfileId,
        subjectSlug: resolvedSubjectSlug,
        grade: resolvedGradeNum,
        overallScore: score,
        details,
        snapshotData,
      });
    }

    const detailsByQuestionId = new Map<string, any>(
      details.map((d) => [String(d.questionId), d]),
    );
    const hydratedOriginalExam =
      snapshotData?.originalExam && typeof snapshotData.originalExam === 'object'
        ? {
            ...snapshotData.originalExam,
            finalScore: gradedFromDb ? score : snapshotData.originalExam.finalScore,
            correctCount: gradedFromDb ? correctCount : snapshotData.originalExam.correctCount,
            wrongCount: gradedFromDb ? wrongCount : snapshotData.originalExam.wrongCount,
            questions: Array.isArray(snapshotData.originalExam.questions)
              ? snapshotData.originalExam.questions.map((q: any) => {
                  const d = detailsByQuestionId.get(String(q?.id));
                  if (!d) return q;
                  return {
                    ...q,
                    ...(d.correctChoice ? { correctChoice: d.correctChoice } : {}),
                    ...(d.statements ? { statements: d.statements } : {}),
                    ...(d.shortAnswerCorrect !== undefined
                      ? { shortAnswerCorrect: d.shortAnswerCorrect }
                      : {}),
                    ...(d.explanation ? { explanation: d.explanation } : {}),
                  };
                })
              : snapshotData.originalExam.questions,
            wrongQuestionIds: gradedFromDb
              ? details.filter((d) => !d.isCorrect).map((d) => d.questionId)
              : snapshotData.originalExam.wrongQuestionIds,
          }
        : snapshotData?.originalExam;

    const enrichedSnapshotData = {
      ...(snapshotData || {}),
      ...(hydratedOriginalExam ? { originalExam: hydratedOriginalExam } : {}),
      attemptToken,
      userId: ownerUserId,
      sessionId: resolvedSessionId,
      examId: resolvedExamId,
      examTitle: resolvedTitle,
      examTrack: resolvedExamTrack,
      subjectSlug: resolvedSubjectSlug,
      grade: resolvedGradeNum,
      chapterId: resolvedChapterIdNum || undefined,
      practiceMode: resolvedPracticeMode,
      level: resolvedLevelCode,
      answers: normalizedAnswers,
      score,
      maxScore: 10.0,
      correctCount,
      wrongCount,
      totalQuestions,
      timeSpentSeconds: safeTimeSpent,
      details,
      knowledgeUpdate,
      chapterProgressUpdate,
      diagnosticUpdate,
    };

    // Khách chưa đăng nhập (Guest Trial) HOẶC user thật khi PostgreSQL đang offline
    if (isVirtualGuest) {
      const isRealOfflineUser = Boolean(effectiveUserId && effectiveUserId !== 'guest');
      let unlockedAchievements: any[] = [];
      if (isRealOfflineUser) {
        const evalRes = await this.achievementsService
          ?.evaluateForUser(effectiveUserId!, { event: 'EXAM_SUBMIT', score })
          .catch(() => null);
        unlockedAchievements = evalRes?.newlyUnlocked || [];
      }
      return {
        attemptToken,
        submissionId: isRealOfflineUser
          ? `offline-sub-${Date.now()}`
          : `guest-trial-${Date.now()}`,
        isGuestTrial: !isRealOfflineUser,
        examId: resolvedExamId,
        examTitle: resolvedTitle,
        userId: isRealOfflineUser ? effectiveUserId : null,
        score,
        maxScore: 10.0,
        correctCount,
        wrongCount,
        totalQuestions,
        timeSpentSeconds: safeTimeSpent,
        submittedAt: new Date(),
        details,
        pointSettlement: null,
        knowledgeUpdate,
        chapterProgressUpdate,
        diagnosticUpdate,
        unlockedAchievements,
      };
    }

    // Lưu vào bảng exam_submissions kèm attempt_token UNIQUE
    const submission = await this.prisma.examSubmission.create({
      data: {
        attempt_token: attemptToken,
        student_id: studentProfileId,
        exam_title: resolvedTitle,
        exam_type: isDiagnosticExam ? 'DIAGNOSTIC' : resolvedExamTrack,
        score: score,
        total_points: 10.0,
        time_spent_seconds: safeTimeSpent,
        submitted_at: new Date(),
        status: 'SUBMITTED',
        snapshot_data: enrichedSnapshotData,
      },
    });

    if (diagnosticUpdate?.diagnosticId) {
      try {
        await this.prisma.studentSubjectDiagnostic.update({
          where: { id: diagnosticUpdate.diagnosticId },
          data: { submission_id: submission.id },
        });
      } catch {}
    }

    // Tự động tính toán thưởng/phạt điểm làm đề sau khi nộp bài (chỉ tính thưởng Ngọc khi chấm xác thực từ DB)
    const pointSettlement = gradedFromDb
      ? await this.settleExamSubmissionPoints(ownerUserId, {
          score,
          level: resolvedLevelCode,
          examTitle: resolvedTitle,
          submissionId: submission.id,
          sessionId: resolvedSessionId,
          deductEntryCost: Boolean(deductEntryCost),
        })
      : null;

    // Đánh giá & tự động mở khóa thành tựu SAU KHI đã lưu bài luyện thi (Toán / Tin) vào DB
    let unlockedAchievements: any[] = [];
    if (ownerUserId && ownerUserId !== 'guest') {
      const evalRes = await this.achievementsService
        ?.evaluateForUser(ownerUserId, { event: 'EXAM_SUBMIT', score })
        .catch(() => null);
      unlockedAchievements = evalRes?.newlyUnlocked || [];
    }

    return {
      attemptToken,
      submissionId: submission.id,
      isGuestTrial: false,
      examId: resolvedExamId,
      examTitle: resolvedTitle,
      userId: ownerUserId,
      score,
      maxScore: 10.0,
      correctCount,
      wrongCount,
      totalQuestions,
      timeSpentSeconds: safeTimeSpent,
      submittedAt: submission.submitted_at,
      details,
      pointSettlement,
      knowledgeUpdate,
      chapterProgressUpdate,
      diagnosticUpdate,
      unlockedAchievements,
    };
  }

  /**
   * Lấy kết quả bài thi theo mã bảo mật attemptToken (Bắt buộc phân quyền RBAC / Ownership chống IDOR):
   * 1. Chưa đăng nhập hoặc token hết hạn -> 401 Unauthorized.
   * 2. Học sinh đăng nhập KHÔNG PHẢI chủ sở hữu bài làm (request.user.id !== submission.userId) -> 403 Forbidden.
   * 3. Đúng chủ sở hữu bài làm HOẶC là Giáo viên phụ trách lớp / Phụ huynh liên kết / Admin -> 200 OK.
   * 4. Token không tồn tại -> 404 Not Found.
   */
  async getResultByAttemptToken(attemptToken: string, currentUser: AuthenticatedExamUser | null) {
    if (!currentUser || !currentUser.id) {
      throw new UnauthorizedException(
        'Vui lòng đăng nhập để xem kết quả bài thi (401 Unauthorized).',
      );
    }

    const cleanToken = (attemptToken || '').trim();
    if (!cleanToken) {
      throw new NotFoundException('Mã phiên bài thi (attemptToken) không tồn tại (404 Not Found).');
    }

    let submission = await this.prisma.examSubmission.findUnique({
      where: { attempt_token: cleanToken },
      include: {
        student: {
          include: {
            user: true,
          },
        },
      },
    });

    // Hỗ trợ tra cứu dự phòng nếu truyền submission ID
    if (!submission && /^[0-9a-f-]{36}$/i.test(cleanToken)) {
      submission = await this.prisma.examSubmission.findUnique({
        where: { id: cleanToken },
        include: {
          student: {
            include: {
              user: true,
            },
          },
        },
      });
    }

    // Rule 4: Token không tồn tại -> 404 Not Found
    if (!submission) {
      throw new NotFoundException(
        `Không tìm thấy kết quả bài thi với attemptToken "${cleanToken}" (404 Not Found).`,
      );
    }

    // Xác định chủ sở hữu bài làm (userId của học sinh đã nộp bài)
    const snap = (submission.snapshot_data || {}) as Record<string, any>;
    const submissionOwnerUserId = submission.student?.user_id || snap.userId || null;

    // Kiểm tra quyền truy cập (RBAC & Ownership - Chống IDOR):
    const isOwner =
      Boolean(submissionOwnerUserId) && currentUser.id === submissionOwnerUserId;

    const isAdminOrSchoolLeader =
      ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'HEAD_OF_DEPARTMENT'].includes(
        currentUser.role,
      ) ||
      currentUser.schoolRoles.some((r) =>
        ['PRINCIPAL', 'VICE_PRINCIPAL', 'HEAD_OF_DEPARTMENT'].includes(r),
      );

    const isTeacher =
      currentUser.isTeacher ||
      currentUser.role === 'TEACHER' ||
      currentUser.schoolRoles.includes('TEACHER');

    const isLinkedParent =
      currentUser.linkedStudentIds.includes(submission.student_id) ||
      (submissionOwnerUserId
        ? currentUser.linkedStudentIds.includes(submissionOwnerUserId)
        : false);

    // Rule 2: Học sinh đang đăng nhập KHÔNG PHẢI chủ sở hữu bài làm -> 403 Forbidden
    if (!isOwner && !isAdminOrSchoolLeader && !isTeacher && !isLinkedParent) {
      throw new ForbiddenException(
        'Truy cập bị từ chối (403 Forbidden): Bạn không phải chủ sở hữu bài thi này và không có quyền xem bài làm hay điểm số của học sinh khác.',
      );
    }

    // Rule 3: Đúng chủ sở hữu hoặc Giáo viên / Phụ huynh liên kết / Admin -> 200 OK
    const score = Number(submission.score ?? snap.score ?? 0);
    const totalPoints = Number(submission.total_points ?? snap.maxScore ?? 10);
    const correctCount = Number(
      snap.correctCount ?? snap.originalExam?.correctCount ?? 0,
    );
    const wrongCount = Number(
      snap.wrongCount ?? snap.originalExam?.wrongCount ?? 0,
    );
    const totalQuestions = Number(
      snap.totalQuestions ??
        snap.originalExam?.totalQuestions ??
        Math.max(1, correctCount + wrongCount),
    );

    return {
      attemptToken: submission.attempt_token || cleanToken,
      submissionId: submission.id,
      id: submission.id,
      userId: submissionOwnerUserId,
      studentId: submission.student_id,
      studentName: submission.student?.user?.fullname || snap.userFullName || 'Học sinh',
      examId: snap.examId || 'exam-practice',
      examTitle: submission.exam_title,
      subjectSlug: snap.subjectSlug || 'toan-hoc',
      grade: snap.grade || 12,
      score,
      maxScore: totalPoints,
      totalPoints,
      correctCount,
      wrongCount,
      totalQuestions,
      timeSpentSeconds: submission.time_spent_seconds ?? snap.timeSpentSeconds ?? 0,
      startedAt: submission.started_at,
      submittedAt: submission.submitted_at,
      status: submission.status,
      answers: snap.answers || snap.originalExam?.studentAnswers || {},
      details: snap.details || [],
      snapshotData: submission.snapshot_data,
    };
  }

  /**
   * Lấy chi tiết bài thi đã làm (Snapshot theo ID hoặc attemptToken) kèm bảo vệ chống IDOR
   */
  async getSnapshotById(idOrToken: string, currentUser?: AuthenticatedExamUser) {
    const submission = await this.prisma.examSubmission.findFirst({
      where: {
        OR: [{ attempt_token: idOrToken }, { id: idOrToken }],
      },
      include: {
        student: {
          include: { user: true },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException(`Không tìm thấy bài thi với mã: ${idOrToken}`);
    }

    const snap = (submission.snapshot_data || {}) as Record<string, any>;
    const submissionOwnerUserId = submission.student?.user_id || snap.userId || null;
    const isAdmin =
      currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'ADMIN';
    const isOwner =
      Boolean(currentUser?.id) &&
      Boolean(submissionOwnerUserId) &&
      currentUser!.id === submissionOwnerUserId;

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException(
        'Truy cập bị từ chối (403 Forbidden): Bạn không phải chủ sở hữu bài thi này.',
      );
    }

    return {
      id: submission.id,
      attemptToken: submission.attempt_token,
      userId: submissionOwnerUserId,
      examTitle: submission.exam_title,
      score: Number(submission.score),
      totalPoints: Number(submission.total_points),
      timeSpentSeconds: submission.time_spent_seconds,
      submittedAt: submission.submitted_at,
      studentName: submission.student?.user?.fullname,
      snapshotData: submission.snapshot_data,
    };
  }

  /**
   * Lấy lịch sử làm bài của học sinh (kèm attemptToken)
   */
  async getPracticeHistory(userId: string | null, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    if (!userId) {
      return {
        items: [],
        pagination: {
          totalItems: 0,
          page,
          limit,
          totalPages: 0,
        },
      };
    }

    const student = await this.prisma.studentProfile.findUnique({
      where: { user_id: userId },
    });
    if (!student?.id) {
      return {
        items: [],
        pagination: {
          totalItems: 0,
          page,
          limit,
          totalPages: 0,
        },
      };
    }

    const where = { student_id: student.id };

    const [total, submissions] = await Promise.all([
      this.prisma.examSubmission.count({ where }),
      this.prisma.examSubmission.findMany({
        where,
        orderBy: { submitted_at: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      items: submissions.map((s) => ({
        id: s.id,
        attemptToken: s.attempt_token,
        examTitle: s.exam_title,
        score: Number(s.score),
        timeSpentSeconds: s.time_spent_seconds,
        submittedAt: s.submitted_at,
        status: s.status,
        totalPoints: Number(s.total_points || 10),
        snapshotData: s.snapshot_data,
      })),
      pagination: {
        totalItems: total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Đồng bộ bài thi offline lên server (gắn chặt userId đã xác thực)
   */
  async syncOfflineSubmissions(userId: string, dto: SyncOfflineSubmissionsDto) {
    const syncedIds: string[] = [];

    for (const item of dto.submissions) {
      try {
        await this.submitExam(userId, {
          sessionId: item.sessionId || `SES-OFFLINE-${Date.now()}`,
          examId: item.examId,
          examTitle: item.examTitle,
          timeSpentSeconds: item.timeSpentSeconds || 0,
          answers: item.answers || {},
          snapshotData: item,
        });
        if (item.id) syncedIds.push(item.id);
      } catch (err) {
        console.error('Lỗi sync submission offline:', err);
      }
    }

    return {
      message: `Đã đồng bộ thành công ${syncedIds.length} bài thi offline`,
      syncedIds,
    };
  }

  /**
   * Danh sách Ngân hàng Câu hỏi (hỗ trợ phân trang, lọc theo Môn, Lớp, Bloom, Tìm kiếm)
   */
  async listQuestions(query: {
    page?: number;
    limit?: number;
    subject?: string;
    grade?: number;
    bloomLevel?: string;
    search?: string;
  }) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(5000, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.bloomLevel) {
      where.bloom_level = query.bloomLevel;
    }
    if (query.search) {
      where.question = { contains: query.search, mode: 'insensitive' };
    }
    if (query.subject) {
      where.subject = { contains: query.subject, mode: 'insensitive' };
    }
    if (query.grade) {
      where.grade = Number(query.grade);
    }

    const [total, items] = await Promise.all([
      this.prisma.question.count({ where }),
      this.prisma.question.findMany({
        where,
        include: {
          answers: true,
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      items,
    };
  }

  /**
   * Tạo câu hỏi mới vào Ngân hàng đề
   */
  async createQuestion(payload: {
    content?: string;
    question?: string;
    explanation?: string;
    subjectName?: string;
    subject?: string;
    gradeLevel?: number;
    grade?: number;
    topicName?: string;
    bloomLevel?: string;
    questionFormat?: string;
    answers?: { content: string; is_correct?: boolean; is_answer?: boolean; explanation?: string }[];
  }) {
    const subject = payload.subject || payload.subjectName || 'toan-hoc';
    const grade = Number(payload.grade || payload.gradeLevel || 12);
    const questionText = payload.question || payload.content || 'Câu hỏi luyện tập mới';

    const created = await this.prisma.question.create({
      data: {
        subject,
        grade,
        chapter_id: 1,
        title: payload.topicName || `Câu hỏi ${subject} Khối ${grade}`,
        question: questionText,
        explanation: payload.explanation || 'Lời giải chi tiết theo chuẩn GDPT 2018.',
        bloom_level: (payload.bloomLevel as any) || 'THONG_HIEU',
        question_format: this.normalizeQuestionFormat(payload.questionFormat),
        answers: {
          create: (
            payload.answers && payload.answers.length > 0
              ? payload.answers
              : [
                  { content: 'Đáp án A', is_correct: true },
                  { content: 'Đáp án B', is_correct: false },
                  { content: 'Đáp án C', is_correct: false },
                  { content: 'Đáp án D', is_correct: false },
                ]
          ).map((a) => ({
            content: a.content,
            is_answer: Boolean(a.is_answer ?? a.is_correct),
            explain: a.explanation || null,
          })),
        },
      },
      include: { answers: true },
    });

    this.invalidateQuestionPoolCache();
    return created;
  }

  /**
   * Lấy danh sách câu hỏi đã được chỉnh sửa/lưu trong PostgreSQL theo mảng ID
   */
  async getQuestionsByIds(ids: string[]) {
    const cleanIds = Array.from(
      new Set((ids || []).map((x) => String(x || '').trim()).filter(Boolean)),
    );
    if (cleanIds.length === 0) return [];

    const rows = await this.prisma.question.findMany({
      where: { id: { in: cleanIds } },
      include: { answers: true },
    });

    return rows.map((q) => {
      const qFormat = q.question_format || QuestionFormat.SINGLE_CHOICE;

      const choices =
        qFormat === QuestionFormat.SINGLE_CHOICE || qFormat === QuestionFormat.MULTI_CHOICE
          ? q.answers.map((a, idx) => ({
              id: a.id,
              key: ((a.sub_label || String.fromCharCode(65 + idx)).toUpperCase() as
                | 'A'
                | 'B'
                | 'C'
                | 'D'),
              content: a.content,
            }))
          : undefined;

      const statements =
        qFormat === QuestionFormat.TRUE_FALSE
          ? q.answers.map((a, idx) => ({
              subId: ((a.sub_label || ['a', 'b', 'c', 'd'][idx] || 'a').toLowerCase() as
                | 'a'
                | 'b'
                | 'c'
                | 'd'),
              statement: a.content,
            }))
          : undefined;

      // Không tiết lộ đáp án/lời giải khi đồng bộ đề đang làm
      return {
        id: q.id,
        title: q.title,
        content: q.question,
        topicTag: q.topic_tag,
        trapTag: q.trap_tag,
        questionFormat: qFormat,
        choices,
        statements,
      };
    });
  }

  /**
   * Cập nhật hoặc Upsert câu hỏi & phương án trả lời trực tiếp vào PostgreSQL
   * (Hỗ trợ cả trang Admin Ngân hàng đề lẫn chỉnh sửa trực tiếp ngay trong Phòng thi cho Admin)
   */
  async updateQuestion(
    id: string,
    payload: {
      title?: string;
      content?: string;
      question?: string;
      explanation?: string;
      topicTag?: string;
      trapTag?: string;
      subject?: string;
      grade?: number;
      chapterId?: number;
      bloomLevel?: string;
      questionFormat?: string;
      type?: string;
      correctChoice?: string;
      choices?: Array<{ key: string; content: string }>;
      statements?: Array<{ subId: string; statement: string; isCorrect: boolean }>;
      shortAnswerCorrect?: string;
      answers?: Array<{
        content: string;
        is_correct?: boolean;
        is_answer?: boolean;
        sub_label?: string;
        label?: string;
        explanation?: string;
        explain?: string;
      }>;
    },
  ) {
    const existing = await this.prisma.question.findUnique({ where: { id } });
    const qText = payload.question ?? payload.content ?? existing?.question ?? '';

    let resolvedFormat: QuestionFormat = existing?.question_format || QuestionFormat.SINGLE_CHOICE;
    if (payload.questionFormat) {
      resolvedFormat = this.normalizeQuestionFormat(payload.questionFormat);
    } else if (payload.type === 'TRUE_FALSE' || Array.isArray(payload.statements)) {
      resolvedFormat = QuestionFormat.TRUE_FALSE;
    } else if (payload.type === 'SHORT_ANSWER' || payload.shortAnswerCorrect !== undefined) {
      resolvedFormat = QuestionFormat.SHORT_ANSWER;
    }

    let resolvedAnswerField = existing?.answer || null;
    if (payload.correctChoice !== undefined) {
      resolvedAnswerField = String(payload.correctChoice).toUpperCase();
    } else if (payload.shortAnswerCorrect !== undefined) {
      resolvedAnswerField = String(payload.shortAnswerCorrect);
    }

    const subjectSlug = payload.subject || existing?.subject || 'toan-hoc';
    const gradeNum = Number(payload.grade || existing?.grade || 12);

    await this.prisma.question.upsert({
      where: { id },
      create: {
        id,
        subject: subjectSlug,
        grade: gradeNum,
        chapter_id: Number(payload.chapterId || 1),
        title: payload.title || `Câu hỏi ${subjectSlug} Khối ${gradeNum}`,
        question: qText,
        answer: resolvedAnswerField,
        explanation: payload.explanation || '',
        topic_tag: payload.topicTag || null,
        trap_tag: payload.trapTag || null,
        bloom_level: ((payload.bloomLevel as any) || 'THONG_HIEU') as BloomLevel,
        question_format: resolvedFormat,
      },
      update: {
        ...(qText ? { question: qText } : {}),
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.explanation !== undefined ? { explanation: payload.explanation } : {}),
        ...(payload.topicTag !== undefined ? { topic_tag: payload.topicTag } : {}),
        ...(payload.trapTag !== undefined ? { trap_tag: payload.trapTag } : {}),
        ...(resolvedAnswerField !== null ? { answer: resolvedAnswerField } : {}),
        ...(payload.bloomLevel !== undefined ? { bloom_level: payload.bloomLevel as any } : {}),
        question_format: resolvedFormat,
      },
    });

    // Cập nhật bảng answers trong PostgreSQL
    if (Array.isArray(payload.choices) && payload.choices.length > 0) {
      const targetRight = String(payload.correctChoice || resolvedAnswerField || 'A').toUpperCase();
      await this.prisma.answer.deleteMany({ where: { question_id: id } });
      await this.prisma.answer.createMany({
        data: payload.choices.map((c, idx) => {
          const key = String(c.key || String.fromCharCode(65 + idx)).toUpperCase();
          return {
            question_id: id,
            sub_label: key,
            content: String(c.content || ''),
            is_answer: key === targetRight,
          };
        }),
      });
    } else if (Array.isArray(payload.statements) && payload.statements.length > 0) {
      await this.prisma.answer.deleteMany({ where: { question_id: id } });
      await this.prisma.answer.createMany({
        data: payload.statements.map((st, idx) => ({
          question_id: id,
          sub_label: String(st.subId || ['a', 'b', 'c', 'd'][idx] || 'a').toLowerCase(),
          content: String(st.statement || ''),
          is_answer: Boolean(st.isCorrect),
        })),
      });
    } else if (payload.shortAnswerCorrect !== undefined) {
      await this.prisma.answer.deleteMany({ where: { question_id: id } });
      await this.prisma.answer.create({
        data: {
          question_id: id,
          sub_label: 'SHORT',
          content: String(payload.shortAnswerCorrect),
          is_answer: true,
        },
      });
    } else if (Array.isArray(payload.answers) && payload.answers.length > 0) {
      await this.prisma.answer.deleteMany({ where: { question_id: id } });
      await this.prisma.answer.createMany({
        data: payload.answers.map((a, idx) => ({
          question_id: id,
          sub_label: a.sub_label || a.label || String.fromCharCode(65 + idx),
          content: String(a.content || ''),
          is_answer: Boolean(a.is_answer ?? a.is_correct),
          explain: a.explanation || a.explain || null,
        })),
      });
    }

    this.invalidateQuestionPoolCache();
    return this.prisma.question.findUnique({
      where: { id },
      include: { answers: true },
    });
  }

  /**
   * Xóa câu hỏi khỏi Ngân hàng đề
   */
  async deleteQuestion(id: string) {
    const existing = await this.prisma.question.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy câu hỏi ID=${id}`);
    }

    await this.prisma.answer.deleteMany({ where: { question_id: id } });
    await this.prisma.question.delete({ where: { id } });

    this.invalidateQuestionPoolCache();
    return { deletedId: id };
  }

  /**
   * Danh sách tổng hợp kho câu hỏi theo môn học (sinh động từ bảng questions)
   */
  async listTemplates() {
    const grouped = await this.prisma.question.groupBy({
      by: ['subject'],
      _count: { id: true },
    });
    return grouped
      .filter((g) => Boolean(g.subject))
      .map((g) => ({
        id: `subject-${g.subject}`,
        title: `Kho đề chuẩn GDPT 2018 - Môn ${String(g.subject).toUpperCase()}`,
        subject: g.subject,
        _count: { questions: g._count.id, exam_submissions: 0 },
      }));
  }

  // ==========================================================================
  // HỆ THỐNG ĐIỂM NĂNG LƯỢNG LÀM ĐỀ THI (EXAM POINTS ENGINE)
  // - Mỗi ngày phát 9 điểm (reset cố định về 9 điểm vào đầu mỗi ngày mới)
  // - Chi phí mở đề: Cơ bản = 3đ (3 bài/ngày), Trung bình = 4đ (2 bài/ngày), Giỏi = 9đ (1 bài/ngày)
  // - Sau khi nộp bài: < 5đ -> -1đ | 5 - 8.5đ -> 0đ | 8.5 - 9.9đ -> +1đ | 10đ -> +2đ
  // ==========================================================================

  private getTodayDateStringVN(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  normalizeExamLevel(rawLevel?: string): {
    code:
      | 'ASSESSMENT'
      | 'BASIC'
      | 'MEDIUM'
      | 'ADVANCED'
      | 'PROVINCIAL'
      | 'NATIONAL'
      | 'DGNL_PRACTICE'
      | 'DGNL_TEST'
      | 'GRADUATION_REVIEW'
      | 'GRADUATION_EXAM';
    label: string;
    costPoints: number;
    rewardPoints: number;
    maxDailyExams: number;
  } {
    const norm = String(rawLevel || 'BASIC')
      .trim()
      .toUpperCase();

    if (norm === 'DGNL_PRACTICE') {
      return {
        code: 'DGNL_PRACTICE',
        label: 'Ôn luyện ĐGNL 12',
        costPoints: EXAM_LEVEL_COSTS.BASIC,
        rewardPoints: 2,
        maxDailyExams: 3,
      };
    }

    if (norm === 'DGNL_TEST') {
      return {
        code: 'DGNL_TEST',
        label: 'Bài test ĐGNL 12',
        costPoints: EXAM_LEVEL_COSTS.MEDIUM,
        rewardPoints: 5,
        maxDailyExams: 2,
      };
    }

    if (norm === 'GRADUATION_REVIEW' || norm === 'ON_TAP_TOT_NGHIEP') {
      return {
        code: 'GRADUATION_REVIEW',
        label: 'Ôn tập Tốt nghiệp 12',
        costPoints: EXAM_LEVEL_COSTS.BASIC,
        rewardPoints: 2,
        maxDailyExams: 3,
      };
    }

    if (
      norm === 'GRADUATION_EXAM' ||
      norm === 'THPT_2025' ||
      norm === 'LUYEN_THI_TOT_NGHIEP'
    ) {
      return {
        code: 'GRADUATION_EXAM',
        label: 'Luyện thi Tốt nghiệp THPT',
        costPoints: EXAM_LEVEL_COSTS.MEDIUM,
        rewardPoints: 5,
        maxDailyExams: 2,
      };
    }

    if (
      norm.includes('ASSESSMENT') ||
      norm.includes('DIAGNOSTIC') ||
      norm.includes('DANH_GIA') ||
      norm.includes('ĐÁNH GIÁ')
    ) {
      return {
        code: 'ASSESSMENT',
        label: 'Đánh giá năng lực',
        costPoints: 0,
        rewardPoints: 1,
        maxDailyExams: 99,
      };
    }

    if (
      norm.includes('NATIONAL') ||
      norm.includes('QUOC_GIA') ||
      norm.includes('QUỐC GIA') ||
      norm.includes('OLYMPIAD') ||
      norm.includes('HSG_QUOC_GIA')
    ) {
      return {
        code: 'NATIONAL',
        label: 'Cấp Quốc Gia / HSG',
        costPoints: EXAM_LEVEL_COSTS.ADVANCED,
        rewardPoints: 20, // +20 mức quốc gia khi > 8.5
        maxDailyExams: 1,
      };
    }

    if (
      norm.includes('PROVINCIAL') ||
      norm.includes('TINH') ||
      norm.includes('TỈNH') ||
      norm.includes('DGNL') ||
      norm.includes('ĐGNL') ||
      norm.includes('DGTD') ||
      norm.includes('ĐGTD') ||
      norm.includes('HSG_TINH')
    ) {
      return {
        code: 'PROVINCIAL',
        label: 'Cấp Tỉnh / ĐGNL',
        costPoints: EXAM_LEVEL_COSTS.ADVANCED,
        rewardPoints: 10, // +10 mức tỉnh khi > 8.5
        maxDailyExams: 1,
      };
    }

    if (
      norm.includes('ADVANCED') ||
      norm.includes('HARD') ||
      norm.includes('VERY_HARD') ||
      norm.includes('GIOI') ||
      norm.includes('GIỎI') ||
      norm.includes('EXCELLENT') ||
      norm.includes('VAN_DUNG') ||
      norm.includes('VAN_DUNG_CAO')
    ) {
      return {
        code: 'ADVANCED',
        label: 'Giỏi',
        costPoints: EXAM_LEVEL_COSTS.ADVANCED, // 9đ -> 1 bài
        rewardPoints: 5, // +5 mức giỏi khi > 8.5
        maxDailyExams: 1,
      };
    }

    if (
      norm.includes('MEDIUM') ||
      norm.includes('INTERMEDIATE') ||
      norm.includes('TRUNG_BINH') ||
      norm.includes('TRUNG BÌNH') ||
      norm.includes('THONG_HIEU')
    ) {
      return {
        code: 'MEDIUM',
        label: 'Trung bình',
        costPoints: EXAM_LEVEL_COSTS.MEDIUM, // 4đ -> 2 bài (8đ, dư 1đ)
        rewardPoints: 3, // +3 mức trung bình khi > 8.5
        maxDailyExams: 2,
      };
    }

    return {
      code: 'BASIC',
      label: 'Cơ bản',
      costPoints: EXAM_LEVEL_COSTS.BASIC, // 3đ -> 3 bài
      rewardPoints: 2, // +2 mức cơ bản khi > 8.5
      maxDailyExams: 3,
    };
  }

  private computeQuotaByLevel(currentPoints: number, currentDiamonds = 0) {
    const basicMax =
      Math.floor(currentPoints / EXAM_LEVEL_COSTS.BASIC) +
      Math.floor(currentDiamonds / EXAM_LEVEL_COSTS.BASIC);
    const mediumMax =
      Math.floor(currentPoints / EXAM_LEVEL_COSTS.MEDIUM) +
      Math.floor(currentDiamonds / EXAM_LEVEL_COSTS.MEDIUM);
    const advancedMax =
      Math.floor(currentPoints / EXAM_LEVEL_COSTS.ADVANCED) +
      Math.floor(currentDiamonds / EXAM_LEVEL_COSTS.ADVANCED);
    return {
      BASIC: {
        code: 'BASIC',
        label: 'Cơ bản',
        costPoints: EXAM_LEVEL_COSTS.BASIC,
        dailyBaseAllowanceExams: 3,
        remainingExamsPossible: basicMax,
        maxExamsAvailable: basicMax,
        canStart:
          currentPoints >= EXAM_LEVEL_COSTS.BASIC ||
          currentDiamonds >= EXAM_LEVEL_COSTS.BASIC,
        canStartWithPoints: currentPoints >= EXAM_LEVEL_COSTS.BASIC,
        canStartWithDiamonds: currentDiamonds >= EXAM_LEVEL_COSTS.BASIC,
      },
      MEDIUM: {
        code: 'MEDIUM',
        label: 'Trung bình',
        costPoints: EXAM_LEVEL_COSTS.MEDIUM,
        dailyBaseAllowanceExams: 2,
        remainingExamsPossible: mediumMax,
        maxExamsAvailable: mediumMax,
        canStart:
          currentPoints >= EXAM_LEVEL_COSTS.MEDIUM ||
          currentDiamonds >= EXAM_LEVEL_COSTS.MEDIUM,
        canStartWithPoints: currentPoints >= EXAM_LEVEL_COSTS.MEDIUM,
        canStartWithDiamonds: currentDiamonds >= EXAM_LEVEL_COSTS.MEDIUM,
      },
      ADVANCED: {
        code: 'ADVANCED',
        label: 'Giỏi',
        costPoints: EXAM_LEVEL_COSTS.ADVANCED,
        dailyBaseAllowanceExams: 1,
        remainingExamsPossible: advancedMax,
        maxExamsAvailable: advancedMax,
        canStart:
          currentPoints >= EXAM_LEVEL_COSTS.ADVANCED ||
          currentDiamonds >= EXAM_LEVEL_COSTS.ADVANCED,
        canStartWithPoints: currentPoints >= EXAM_LEVEL_COSTS.ADVANCED,
        canStartWithDiamonds: currentDiamonds >= EXAM_LEVEL_COSTS.ADVANCED,
      },
    };
  }

  /**
   * Lấy cấu hình quy tắc hệ thống điểm làm đề thi
   */
  getExamPointsRules() {
    return {
      dailyAllowance: DAILY_EXAM_POINT_ALLOWANCE,
      resetPolicy: 'ACCUMULATE_DAILY_CHECKIN_PLUS_9',
      timezone: 'Asia/Ho_Chi_Minh',
      description:
        'Khi sang ngày mới và học sinh truy cập vào hệ thống, Schoolify tự động điểm danh cộng dồn +9 Tia Sáng (không reset tụt điểm tích lũy lúc 00:00). Cơ bản tốn 3 Tia Sáng, Trung bình tốn 4 Tia Sáng (đạt 8.5–9.9đ thưởng +1 Tia Sáng, đạt 10đ thưởng +2 Tia Sáng). Cấp Khó tốn 9 Tia Sáng (đạt 8.5–9.9đ thưởng +1 Ngọc Tri Thức, đạt 10đ thưởng +2 Ngọc Tri Thức).',
      examLevelCosts: {
        BASIC: {
          code: 'BASIC',
          label: 'Cơ bản',
          costPoints: EXAM_LEVEL_COSTS.BASIC,
          maxExamsWithDaily9Points: 3,
          rewardCurrency: 'TIA_SANG',
        },
        MEDIUM: {
          code: 'MEDIUM',
          label: 'Trung bình',
          costPoints: EXAM_LEVEL_COSTS.MEDIUM,
          maxExamsWithDaily9Points: 2,
          rewardCurrency: 'TIA_SANG',
        },
        ADVANCED: {
          code: 'ADVANCED',
          label: 'Khó / Nâng cao',
          costPoints: EXAM_LEVEL_COSTS.ADVANCED,
          maxExamsWithDaily9Points: 1,
          rewardCurrency: 'NGOC_TRI_THUC',
        },
      },
      scoreOutcomeRules: [
        {
          code: 'SCORE_PENALTY_UNDER_5',
          rangeLabel: 'Dưới 5.0 điểm (< 5.0)',
          minScore: 0,
          maxScoreExclusive: 5.0,
          pointDelta: -1,
          description: 'Kết quả dưới 5.0 điểm bị trừ 1 Tia Sáng (-1✨, miễn trừ bài luyện bù)',
        },
        {
          code: 'SCORE_NEUTRAL_5_TO_8_5',
          rangeLabel: 'Từ 5.0 đến dưới 8.5 điểm (5.0 ≤ Điểm < 8.5)',
          minScore: 5.0,
          maxScoreExclusive: 8.5,
          pointDelta: 0,
          description: 'Kết quả từ 5.0 đến dưới 8.5 điểm giữ nguyên không thay đổi (0)',
        },
        {
          code: 'SCORE_REWARD_8_5_TO_9_9',
          rangeLabel: 'Từ 8.5 đến 9.9 điểm (8.5 ≤ Điểm < 10.0)',
          minScore: 8.5,
          maxScoreExclusive: 10.0,
          pointDelta: 1,
          description:
            'Cơ bản/Trung bình thưởng +1 Tia Sáng (✨); Cấp Khó thưởng +1 Ngọc Tri Thức (💎)',
        },
        {
          code: 'SCORE_REWARD_10',
          rangeLabel: 'Đạt 10 điểm tuyệt đối (Điểm = 10)',
          minScore: 10.0,
          maxScoreInclusive: 10.0,
          pointDelta: 2,
          description:
            'Cơ bản/Trung bình thưởng +2 Tia Sáng (✨); Cấp Khó thưởng +2 Ngọc Tri Thức (💎)',
        },
      ],
    };
  }

  /**
   * Xác định hạn mức Tia Sáng (Điểm Free) và Ngọc Tri Thức (Điểm Xịn) hàng ngày dựa trên Gói học sinh
   * - FREE: 9 Tia Sáng / ngày, 0 Ngọc / ngày (không có trần tích lũy gói)
   * - STUDENT_50K: 18 Tia Sáng / ngày (9 free + 9 gói), +5 Ngọc / ngày (tích lũy có giới hạn trên 50 Ngọc)
   * - STUDENT_100K: 29 Tia Sáng / ngày (9 free + 20 gói), +10 Ngọc / ngày (tích lũy có giới hạn trên 100 Ngọc), giảm 50% Điểm AI
   * Lưu ý: Giới hạn trên (maxXinCap) CHỈ áp dụng cho nguồn +Ngọc hàng ngày của gói, KHÔNG ảnh hưởng các nguồn thưởng khác (đề Khó >= 8.5đ, điểm danh, thành tựu, BXH...).
   */
  getPackageQuota(profile: any): {
    dailyFreeAllowance: number;
    dailyXinPoints: number;
    maxXinCap: number;
    activePackage: string;
    hasAi50PercentDiscount: boolean;
  } {
    const reconciled = reconcileSubscriptionWithHighestPriority(profile);
    const pkg = reconciled.active_package;
    if (pkg === 'STUDENT_100K') {
      return {
        dailyFreeAllowance: 29,
        dailyXinPoints: 10,
        maxXinCap: PACKAGE_DAILY_XIN_CAP.STUDENT_100K,
        activePackage: 'STUDENT_100K',
        hasAi50PercentDiscount: true,
      };
    }
    if (pkg === 'STUDENT_50K') {
      return {
        dailyFreeAllowance: 18,
        dailyXinPoints: 5,
        maxXinCap: PACKAGE_DAILY_XIN_CAP.STUDENT_50K,
        activePackage: 'STUDENT_50K',
        hasAi50PercentDiscount: false,
      };
    }
    return {
      dailyFreeAllowance: 9,
      dailyXinPoints: 0,
      maxXinCap: PACKAGE_DAILY_XIN_CAP.FREE,
      activePackage: 'FREE',
      hasAi50PercentDiscount: false,
    };
  }

  /**
   * Lấy hoặc khởi tạo StudentProfile cho user thực tế (không tạo user ảo / guest vào DB)
   */
  async getOrInitStudentProfile(userId: string | null, grade?: number) {
    const today = this.getTodayDateStringVN();
    let profile: any = null;

    if (userId && userId !== 'guest') {
      try {
        profile = await this.prisma.studentProfile.findUnique({
          where: { user_id: userId },
        });

        if (!profile) {
          const userExists = await this.prisma.user.findUnique({
            where: { id: userId },
          });
          // Chỉ tạo student_profile cho tài khoản học sinh thực tế (không tạo cho SUPER_ADMIN hoặc ID ảo)
          if (userExists && userExists.role !== 'SUPER_ADMIN') {
            const pkgInfo = this.getPackageQuota(null);
            profile = await this.prisma.studentProfile.create({
              data: {
                user_id: userId,
                grade_level: grade ? `Lớp ${grade}` : null,
                points: 0,
                exam_points: pkgInfo.dailyFreeAllowance,
                active_package: 'FREE',
                last_daily_grant_date: today,
              },
            });
            await this.prisma.examPointLog.create({
              data: {
                student_id: profile.id,
                action_type: 'DAILY_GRANT_FREE',
                points_before: 0,
                points_delta: pkgInfo.dailyFreeAllowance,
                points_after: pkgInfo.dailyFreeAllowance,
                note: `Phát ${pkgInfo.dailyFreeAllowance} điểm làm đề Free hàng ngày (${today})`,
              },
            });
            return profile;
          }
        }
      } catch {
        // Fallback sang virtual profile khi PostgreSQL offline
        profile = null;
      }
    }

    if (!profile) {
      const pkgInfo = this.getPackageQuota(null);
      return {
        id: 'virtual-guest',
        user_id: userId || 'guest',
        grade_level: null,
        points: 0,
        exam_points: pkgInfo.dailyFreeAllowance,
        active_package: 'FREE',
        last_daily_grant_date: today,
        isVirtual: true,
      };
    }

    // Tự động chuyển tiếp sang gói đang bảo lưu & luôn ưu tiên gói hạng cao nhất đang sở hữu
    if (profile && !profile.isVirtual) {
      const reconciled = reconcileSubscriptionWithHighestPriority(profile);
      if (reconciled.changed) {
        try {
          profile = await this.prisma.studentProfile.update({
            where: { id: profile.id },
            data: {
              active_package: reconciled.active_package,
              package_expires_at: reconciled.package_expires_at,
              queued_packages: reconciled.queued_packages as any,
            },
          });
          if (reconciled.promotedFromQueue && userId) {
            await this.prisma.notification
              .create({
                data: {
                  user_id: userId,
                  title: `${getPackageDisplayName(reconciled.active_package)} đã tự động kích hoạt!`,
                  message:
                    'Gói cao hơn trước đó của bạn đã hết hạn, hệ thống đã tự động chuyển sang sử dụng thời gian bảo lưu còn lại của gói này.',
                },
              })
              .catch(() => undefined);
          }
        } catch {
          // Không chặn luồng đọc nếu DB tạm bận
        }
      }
    }

    // Kiểm tra nếu sang ngày mới: KHÔNG reset tụt Tia Sáng tích lũy lúc 00:00.
    // Chỉ cấp thêm Ngọc Tri Thức hàng ngày từ gói trả phí (nếu hôm nay chưa cấp) — còn +9 Tia Sáng được tự động cộng dồn qua điểm danh hàng ngày (DAILY_CHECKIN) khi học sinh truy cập.
    if (profile && !profile.isVirtual && profile.last_daily_grant_date !== today) {
      const pkgInfo = this.getPackageQuota(profile);
      const xinBefore = Number(profile.points ?? 0);
      const remainingCapRoom =
        pkgInfo.dailyXinPoints > 0 && pkgInfo.maxXinCap > 0
          ? Math.max(0, Number((pkgInfo.maxXinCap - xinBefore).toFixed(2)))
          : 0;
      const grantedXinPoints = Number(
        Math.min(pkgInfo.dailyXinPoints, remainingCapRoom).toFixed(2),
      );

      if (grantedXinPoints > 0) {
        const startOfToday = new Date(`${today}T00:00:00+07:00`);
        const existingXinToday = await this.prisma.examPointLog.findFirst({
          where: {
            student_id: profile.id,
            action_type: 'DAILY_GRANT_XIN',
            created_at: { gte: startOfToday },
          },
          select: { id: true },
        });

        if (!existingXinToday) {
          const newXinPoints = Number((xinBefore + grantedXinPoints).toFixed(2));
          profile = await this.prisma.studentProfile.update({
            where: { id: profile.id },
            data: {
              points: newXinPoints,
            },
          });

          const cappedSuffix =
            grantedXinPoints < pkgInfo.dailyXinPoints
              ? ` (làm tròn chạm giới hạn trên ${pkgInfo.maxXinCap} Ngọc)`
              : ` (giới hạn trên ${pkgInfo.maxXinCap} Ngọc)`;
          await this.prisma.examPointLog.create({
            data: {
              student_id: profile.id,
              action_type: 'DAILY_GRANT_XIN',
              exam_level: 'NGOC_TRI_THUC',
              points_before: xinBefore,
              points_delta: grantedXinPoints,
              points_after: newXinPoints,
              note: `Cấp +${grantedXinPoints} Ngọc Tri Thức mỗi ngày từ gói ${pkgInfo.activePackage}${cappedSuffix} (${today})`,
            },
          });
        }
      }
    }

    return profile;
  }

  /**
   * API 1: Lấy số dư điểm làm đề hiện tại + Hạn mức bài thi theo từng cấp độ + Thống kê hôm nay + Trạng thái gợi ý bài test năng lực (lần đầu / >= 30 ngày không luyện)
   */
  async getExamPointBalance(userId: string | null) {
    const today = this.getTodayDateStringVN();
    const profile = await this.getOrInitStudentProfile(userId);
    const pkgInfo = this.getPackageQuota(profile);
    const offlineBonus = profile.isVirtual
      ? this.achievementsService?.getOfflineRewardBonus(userId) || {
          lightning: 0,
          diamonds: 0,
          highestTitle: null,
          logs: [],
        }
      : { lightning: 0, diamonds: 0, highestTitle: null, logs: [] };
    const offlineClaimDates =
      profile.isVirtual && userId
        ? this.offlineDailyClaimDates.get(userId)
        : undefined;
    const offlineDailyDiamonds = offlineClaimDates ? offlineClaimDates.size : 0;
    const currentPoints =
      Number(profile.exam_points ?? pkgInfo.dailyFreeAllowance) +
      Number(offlineBonus.lightning || 0);
    const currentDiamonds =
      Number(profile.points ?? 0) +
      Number(offlineBonus.diamonds || 0) +
      offlineDailyDiamonds;

    const startOfToday = new Date(`${today}T00:00:00+07:00`);
    const todayLogs = profile.isVirtual
      ? []
      : await this.prisma.examPointLog.findMany({
          where: {
            student_id: profile.id,
            created_at: { gte: startOfToday },
          },
          orderBy: { created_at: 'desc' },
          take: 20,
        });

    // Kiểm tra lịch sử làm bài thật trong PostgreSQL để gợi ý bài test đánh giá năng lực (lần đầu hoặc >= 30 ngày không luyện)
    const INACTIVITY_THRESHOLD_DAYS = 30;
    let totalSubmissionsCount = 0;
    let lastSubmittedAt: Date | null = null;
    let daysSinceLastPractice: number | null = null;
    let diagnosticPrompt: {
      shouldPrompt: boolean;
      reason: 'FIRST_TIME' | 'INACTIVE_30_DAYS' | null;
      daysSinceLastPractice: number | null;
      thresholdDays: number;
    } = {
      shouldPrompt: true,
      reason: 'FIRST_TIME',
      daysSinceLastPractice: null,
      thresholdDays: INACTIVITY_THRESHOLD_DAYS,
    };

    if (!profile.isVirtual) {
      const [subCount, latestSub] = await Promise.all([
        this.prisma.examSubmission.count({
          where: { student_id: profile.id },
        }),
        this.prisma.examSubmission.findFirst({
          where: { student_id: profile.id },
          orderBy: { submitted_at: 'desc' },
          select: { id: true, submitted_at: true },
        }),
      ]);

      totalSubmissionsCount = subCount;
      lastSubmittedAt = latestSub?.submitted_at || null;
      if (lastSubmittedAt) {
        const diffMs = Math.max(0, Date.now() - new Date(lastSubmittedAt).getTime());
        daysSinceLastPractice = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      }

      if (totalSubmissionsCount === 0) {
        diagnosticPrompt = {
          shouldPrompt: true,
          reason: 'FIRST_TIME',
          daysSinceLastPractice: null,
          thresholdDays: INACTIVITY_THRESHOLD_DAYS,
        };
      } else if (
        daysSinceLastPractice !== null &&
        daysSinceLastPractice >= INACTIVITY_THRESHOLD_DAYS
      ) {
        diagnosticPrompt = {
          shouldPrompt: true,
          reason: 'INACTIVE_30_DAYS',
          daysSinceLastPractice,
          thresholdDays: INACTIVITY_THRESHOLD_DAYS,
        };
      } else {
        diagnosticPrompt = {
          shouldPrompt: false,
          reason: null,
          daysSinceLastPractice,
          thresholdDays: INACTIVITY_THRESHOLD_DAYS,
        };
      }
    }

    const examsStartedToday = todayLogs.filter(
      (l) => l.action_type === 'START_EXAM' || l.action_type === 'START_EXAM_DIAMONDS',
    ).length;
    const pointsSpentToday = todayLogs
      .filter((l) => l.action_type === 'START_EXAM')
      .reduce((sum, l) => sum + Math.abs(l.points_delta), 0);
    const pointsRewardedToday = todayLogs
      .filter((l) => l.action_type.startsWith('SCORE_REWARD'))
      .reduce((sum, l) => sum + Math.max(0, l.points_delta), 0);
    const pointsPenalizedToday = todayLogs
      .filter((l) => l.action_type === 'SCORE_PENALTY_UNDER_5')
      .reduce((sum, l) => sum + Math.abs(l.points_delta), 0);

    const alreadyClaimedToday =
      todayLogs.some((l) => l.action_type === 'DAILY_CHECKIN') ||
      Boolean(offlineClaimDates?.has(today));

    return {
      studentProfileId: profile.id,
      currentPoints,
      diamonds: currentDiamonds,
      activePackage: pkgInfo.activePackage,
      dailyAllowance: pkgInfo.dailyFreeAllowance,
      dailyXinAllowance: pkgInfo.dailyXinPoints,
      dailyXinCap: pkgInfo.maxXinCap,
      hasAi50PercentDiscount: pkgInfo.hasAi50PercentDiscount,
      lastDailyGrantDate: profile.last_daily_grant_date || today,
      alreadyClaimedToday,
      totalSubmissionsCount,
      lastSubmittedAt,
      daysSinceLastPractice,
      diagnosticPrompt,
      quotaByLevel: this.computeQuotaByLevel(currentPoints, currentDiamonds),
      todaySummary: {
        date: today,
        examsStartedToday,
        pointsSpentToday,
        pointsRewardedToday,
        pointsPenalizedToday,
      },
      recentLogs: [
        ...(offlineBonus.logs || []),
        ...todayLogs.slice(0, 10).map((l) => ({
          id: l.id,
          actionType: l.action_type,
          examLevel: l.exam_level,
          examTitle: l.exam_title,
          examScore: l.exam_score !== null ? Number(l.exam_score) : null,
          pointsBefore: l.points_before,
          pointsDelta: l.points_delta,
          pointsAfter: l.points_after,
          note: l.note,
          createdAt: l.created_at,
        })),
      ].slice(0, 10),
      rules: this.getExamPointsRules(),
    };
  }

  /**
   * Ghi thông báo phần thưởng Tia Sáng / Ngọc Tri Thức vào bảng notifications (tôn trọng tắt danh mục REWARD)
   */
  private async emitRewardNotificationIfAllowed(
    userId: string,
    payload: {
      title: string;
      message: string;
      link?: string;
      type?: 'SUCCESS' | 'INFO' | 'WARNING' | 'ERROR';
    },
  ) {
    try {
      if (typeof this.prisma.userNotificationPreference?.findUnique === 'function') {
        const pref = await this.prisma.userNotificationPreference.findUnique({
          where: { user_id: userId },
          select: { muted_categories: true },
        });
        if (pref?.muted_categories?.includes('REWARD')) {
          return;
        }
      }
      if (typeof this.prisma.notification?.create === 'function') {
        await this.prisma.notification.create({
          data: {
            user_id: userId,
            title: payload.title,
            message: payload.message,
            type: payload.type || 'SUCCESS',
            link: payload.link || '/student/exams',
            is_read: false,
          },
        });
      }
    } catch {
      // Không làm gián đoạn luồng cộng/trừ điểm nếu tạo thông báo tạm lỗi
    }
  }

  /**
   * API 2: Điểm danh nhận điểm hàng ngày (Mỗi ngày tuyệt đối chỉ được nhận 1 lần duy nhất)
   */
  async claimDailyExamPoints(userId: string | null, dto: DailyClaimPointsDto) {
    const today = this.getTodayDateStringVN();
    const effectiveUserId = userId || dto?.userId || null;
    const profile = await this.getOrInitStudentProfile(effectiveUserId);
    const before = Number(profile.exam_points ?? DAILY_EXAM_POINT_ALLOWANCE);

    if (profile.isVirtual) {
      const claimKey = effectiveUserId || 'guest';
      let dates = this.offlineDailyClaimDates.get(claimKey);
      if (!dates) {
        dates = new Set<string>();
        this.offlineDailyClaimDates.set(claimKey, dates);
      }

      const bonusBefore = this.achievementsService?.getOfflineRewardBonus(
        effectiveUserId,
      ) || { lightning: 0, diamonds: 0, highestTitle: null, logs: [] };

      if (dates.has(today)) {
        const curPoints = before + Number(bonusBefore.lightning || 0);
        const curDiamonds =
          Number(profile.points ?? 0) +
          Number(bonusBefore.diamonds || 0) +
          dates.size;
        return {
          claimed: false,
          alreadyClaimedToday: true,
          grantDate: today,
          dailyAllowance: DAILY_EXAM_POINT_ALLOWANCE,
          previousPoints: curPoints,
          currentPoints: curPoints,
          diamonds: curDiamonds,
          quotaByLevel: this.computeQuotaByLevel(curPoints, curDiamonds),
          unlockedAchievements: [],
          message: `Hôm nay (${today}) bạn đã điểm danh rồi nhé! Mỗi ngày chỉ được điểm danh 1 lần, vui lòng quay lại vào ngày mai nhé.`,
        };
      }

      dates.add(today);
      let unlockedAchievements: any[] = [];
      if (effectiveUserId && effectiveUserId !== 'guest') {
        const evalRes = await this.achievementsService
          ?.evaluateForUser(effectiveUserId, { event: 'DAILY_CLAIM' })
          .catch(() => null);
        unlockedAchievements = evalRes?.newlyUnlocked || [];
      }

      const bonusAfter = this.achievementsService?.getOfflineRewardBonus(
        effectiveUserId,
      ) || { lightning: 0, diamonds: 0, highestTitle: null, logs: [] };
      const curPoints = before + Number(bonusAfter.lightning || 0);
      const curDiamonds =
        Number(profile.points ?? 0) +
        Number(bonusAfter.diamonds || 0) +
        dates.size;

      return {
        claimed: true,
        alreadyClaimedToday: true,
        grantDate: today,
        dailyAllowance: DAILY_EXAM_POINT_ALLOWANCE,
        pointsDelta: 1,
        previousPoints: before + Number(bonusBefore.lightning || 0),
        currentPoints: curPoints,
        diamonds: curDiamonds,
        quotaByLevel: this.computeQuotaByLevel(curPoints, curDiamonds),
        unlockedAchievements,
        message: `Điểm danh thành công ngày ${today}! Bạn đã nhận +1 Ngọc Tri Thức (💎) hôm nay.`,
      };
    }

    const startOfToday = new Date(`${today}T00:00:00+07:00`);
    const existingCheckinToday = await this.prisma.examPointLog.findFirst({
      where: {
        student_id: profile.id,
        action_type: 'DAILY_CHECKIN',
        created_at: { gte: startOfToday },
      },
    });

    if (existingCheckinToday) {
      return {
        claimed: false,
        alreadyClaimedToday: true,
        grantDate: today,
        dailyAllowance: DAILY_EXAM_POINT_ALLOWANCE,
        previousPoints: before,
        currentPoints: before,
        diamonds: Number(profile.points ?? 0),
        quotaByLevel: this.computeQuotaByLevel(before, Number(profile.points ?? 0)),
        unlockedAchievements: [],
        message: `Hôm nay (${today}) bạn đã điểm danh rồi nhé! Mỗi ngày chỉ được điểm danh 1 lần, vui lòng quay lại vào ngày mai nhé.`,
      };
    }

    const checkinReward = DAILY_EXAM_POINT_ALLOWANCE;
    const updated = await this.prisma.studentProfile.update({
      where: { id: profile.id },
      data: {
        exam_points: { increment: checkinReward },
        last_daily_grant_date: today,
      },
    });

    await this.prisma.examPointLog.create({
      data: {
        student_id: profile.id,
        action_type: 'DAILY_CHECKIN',
        exam_level: 'TIA_SANG',
        points_before: before,
        points_delta: checkinReward,
        points_after: Number(updated.exam_points ?? 0),
        note: `Điểm danh tự động hàng ngày (${today}): Cộng dồn +${checkinReward} Tia Sáng`,
      },
    });

    if (profile.user_id && profile.user_id !== 'guest') {
      await this.emitRewardNotificationIfAllowed(profile.user_id, {
        title: `Điểm danh thành công: +${checkinReward} Tia Sáng`,
        message: `Chào mừng bạn truy cập ngày ${today}! Hệ thống đã tự động cộng dồn +${checkinReward} Tia Sáng. Số dư hiện tại: ${Number(updated.exam_points ?? 0)} Tia Sáng.`,
        link: '/student',
      });
    }

    let unlockedAchievements: any[] = [];
    let finalPoints = Number(updated.exam_points ?? 0);
    let finalDiamonds = Number(updated.points ?? 0);
    if (effectiveUserId && effectiveUserId !== 'guest') {
      const evalRes = await this.achievementsService
        ?.evaluateForUser(effectiveUserId, { event: 'DAILY_CLAIM' })
        .catch(() => null);
      unlockedAchievements = evalRes?.newlyUnlocked || [];
      if (unlockedAchievements.length > 0) {
        const refreshed = await this.prisma.studentProfile
          .findUnique({ where: { id: profile.id } })
          .catch(() => null);
        if (refreshed) {
          finalPoints = Number(refreshed.exam_points ?? 0);
          finalDiamonds = Number(refreshed.points ?? 0);
        }
      }
    }

    return {
      claimed: true,
      alreadyClaimedToday: true,
      grantDate: today,
      dailyAllowance: DAILY_EXAM_POINT_ALLOWANCE,
      pointsDelta: checkinReward,
      previousPoints: before,
      currentPoints: finalPoints,
      diamonds: finalDiamonds,
      quotaByLevel: this.computeQuotaByLevel(finalPoints, finalDiamonds),
      unlockedAchievements,
      message: `Điểm danh thành công ngày ${today}! Bạn đã nhận cộng dồn +${checkinReward} Tia Sáng hôm nay.`,
    };
  }

  /**
   * API 3: Kiểm tra & Trừ điểm khi bắt đầu vào làm đề thi (Hỗ trợ cả Tia Sáng ✨ và Ngọc Tri Thức 💎 tỷ lệ 1:1)
   * - Đánh giá năng lực (ASSESSMENT): 0đ (Miễn phí)
   * - Cơ bản (BASIC): -3 ✨ hoặc -3 💎
   * - Trung bình (MEDIUM): -4 ✨ hoặc -4 💎
   * - Giỏi (ADVANCED): -9 ✨ hoặc -9 💎
   */
  async startExamWithPoints(userId: string | null, dto: StartExamWithPointsDto) {
    const effectiveUserId = userId || dto.userId || null;
    const profile = await this.getOrInitStudentProfile(effectiveUserId, dto.grade);
    const levelInfo = this.normalizeExamLevel(dto.level);
    const currentPoints = Number(profile.exam_points ?? 0);
    const currentDiamonds = Number(profile.points ?? 0);

    const canPayWithExamPoints = currentPoints >= levelInfo.costPoints && !dto.useDiamonds;
    const canPayWithDiamonds = currentDiamonds >= levelInfo.costPoints;

    if (levelInfo.costPoints > 0 && !canPayWithExamPoints && !canPayWithDiamonds) {
      throw new BadRequestException({
        success: false,
        errorCode: 'INSUFFICIENT_EXAM_POINTS',
        message: `Không đủ điểm làm đề! Đề cấp độ ${levelInfo.label} cần ${levelInfo.costPoints} Tia Sáng (✨) hoặc ${levelInfo.costPoints} Ngọc Tri Thức (💎), nhưng bạn hiện chỉ còn ${currentPoints} ✨ và ${currentDiamonds} 💎.`,
        data: {
          level: levelInfo.code,
          levelLabel: levelInfo.label,
          requiredPoints: levelInfo.costPoints,
          currentPoints,
          currentDiamonds,
          shortfallPoints: Math.max(0, levelInfo.costPoints - currentPoints),
          shortfallDiamonds: Math.max(0, levelInfo.costPoints - currentDiamonds),
          quotaByLevel: this.computeQuotaByLevel(currentPoints, currentDiamonds),
        },
      });
    }

    const resolvedTitle =
      dto.examTitle ||
      `Đề thi ${dto.subjectSlug || 'Toán học'} - Cấp độ ${levelInfo.label}`;

    if ((profile as any).isVirtual || levelInfo.costPoints === 0) {
      return {
        allowed: true,
        isGuestTrial: Boolean((profile as any).isVirtual),
        paidWithDiamonds: false,
        sessionId: `SES-${Date.now()}`,
        logId: null,
        examLevel: levelInfo.code,
        examLevelLabel: levelInfo.label,
        examTitle: resolvedTitle,
        costDeducted: 0,
        pointsBefore: currentPoints,
        currentPoints,
        diamondsBefore: currentDiamonds,
        diamonds: currentDiamonds,
        quotaByLevel: this.computeQuotaByLevel(currentPoints, currentDiamonds),
        message:
          levelInfo.costPoints === 0
            ? `Bắt đầu bài ${levelInfo.label} miễn phí.`
            : `Bắt đầu bài làm thử miễn phí cấp độ ${levelInfo.label}.`,
      };
    }

    // Chống trừ đúp khi FE gọi start-exam 2 lần liên tiếp trong vòng 5 giây cho cùng 1 đề thi
    const fiveSecondsAgo = new Date(Date.now() - 5000);
    const recentDuplicateStart = await this.prisma.examPointLog.findFirst({
      where: {
        student_id: profile.id,
        action_type: { in: ['START_EXAM', 'START_EXAM_DIAMONDS'] },
        exam_level: levelInfo.code,
        exam_title: resolvedTitle,
        created_at: { gte: fiveSecondsAgo },
      },
      orderBy: { created_at: 'desc' },
    });
    if (recentDuplicateStart) {
      return {
        allowed: true,
        deduplicated: true,
        paidWithDiamonds: recentDuplicateStart.action_type === 'START_EXAM_DIAMONDS',
        sessionId: `SES-${Date.now()}`,
        logId: recentDuplicateStart.id,
        examLevel: levelInfo.code,
        examLevelLabel: levelInfo.label,
        examTitle: resolvedTitle,
        costDeducted: Math.abs(recentDuplicateStart.points_delta),
        pointsBefore: currentPoints,
        currentPoints,
        diamondsBefore: currentDiamonds,
        diamonds: currentDiamonds,
        quotaByLevel: this.computeQuotaByLevel(currentPoints, currentDiamonds),
        message: `Đã ghi nhận mở đề cấp độ ${levelInfo.label}. Số dư hiện tại: ${currentPoints} ✨.`,
      };
    }

    // Trường hợp 1: Trừ Tia Sáng (✨)
    if (canPayWithExamPoints) {
      const pointsAfter = currentPoints - levelInfo.costPoints;
      const updatedProfile = await this.prisma.studentProfile.update({
        where: { id: profile.id },
        data: {
          exam_points: pointsAfter,
        },
      });

      const log = await this.prisma.examPointLog.create({
        data: {
          student_id: profile.id,
          action_type: 'START_EXAM',
          exam_level: levelInfo.code,
          exam_title: resolvedTitle,
          points_before: currentPoints,
          points_delta: -levelInfo.costPoints,
          points_after: pointsAfter,
          note: `Trừ ${levelInfo.costPoints} Tia Sáng (✨) khi bắt đầu làm đề cấp độ ${levelInfo.label} ("${resolvedTitle}")`,
        },
      });

      return {
        allowed: true,
        paidWithDiamonds: false,
        sessionId: `SES-${Date.now()}`,
        logId: log.id,
        examLevel: levelInfo.code,
        examLevelLabel: levelInfo.label,
        examTitle: resolvedTitle,
        costDeducted: levelInfo.costPoints,
        pointsBefore: currentPoints,
        currentPoints: updatedProfile.exam_points,
        diamondsBefore: currentDiamonds,
        diamonds: Number(updatedProfile.points ?? currentDiamonds),
        quotaByLevel: this.computeQuotaByLevel(
          updatedProfile.exam_points,
          Number(updatedProfile.points ?? currentDiamonds),
        ),
        message: `Đã trừ ${levelInfo.costPoints} Tia Sáng (✨) để mở đề cấp độ ${levelInfo.label}. Số dư còn lại: ${updatedProfile.exam_points} ✨.`,
      };
    }

    // Trường hợp 2: Trừ Ngọc Tri Thức (💎) tỷ lệ 1:1
    const diamondsAfter = Math.max(0, Number((currentDiamonds - levelInfo.costPoints).toFixed(2)));
    const updatedProfile = await this.prisma.studentProfile.update({
      where: { id: profile.id },
      data: {
        points: diamondsAfter,
      },
    });

    const log = await this.prisma.examPointLog.create({
      data: {
        student_id: profile.id,
        action_type: 'START_EXAM_DIAMONDS',
        exam_level: levelInfo.code,
        exam_title: resolvedTitle,
        points_before: Math.round(currentDiamonds),
        points_delta: -levelInfo.costPoints,
        points_after: Math.round(diamondsAfter),
        note: `Trừ ${levelInfo.costPoints} Ngọc Tri Thức (💎) khi bắt đầu làm đề cấp độ ${levelInfo.label} ("${resolvedTitle}")`,
      },
    });

    return {
      allowed: true,
      paidWithDiamonds: true,
      sessionId: `SES-${Date.now()}`,
      logId: log.id,
      examLevel: levelInfo.code,
      examLevelLabel: levelInfo.label,
      examTitle: resolvedTitle,
      costDeducted: levelInfo.costPoints,
      pointsBefore: currentPoints,
      currentPoints: updatedProfile.exam_points,
      diamondsBefore: currentDiamonds,
      diamonds: Number(updatedProfile.points ?? diamondsAfter),
      quotaByLevel: this.computeQuotaByLevel(
        updatedProfile.exam_points,
        Number(updatedProfile.points ?? diamondsAfter),
      ),
      message: `Đã dùng ${levelInfo.costPoints} Ngọc Tri Thức (💎) để mở đề cấp độ ${levelInfo.label}. Số Ngọc còn lại: ${updatedProfile.points} 💎.`,
    };
  }

  /**
   * API 4: Tính thưởng / phạt điểm sau khi hoàn thành bài thi:
   * - Cơ bản (-3 Tia Sáng) & Trung bình (-4 Tia Sáng):
   *   + Đạt 8.5 – 9.9đ: +1 Tia Sáng
   *   + Đạt 10đ: +2 Tia Sáng
   *   + Dưới 5.0đ: -1 Tia Sáng (min 0)
   * - Cấp Khó / Nâng cao (-9 Tia Sáng hoặc Ngọc Tri Thức 1:1):
   *   + Đạt 8.5 – 9.9đ: +1 Ngọc Tri Thức (💎)
   *   + Đạt 10đ: +2 Ngọc Tri Thức (💎)
   *   + Dưới 5.0đ: -1 Tia Sáng (min 0)
   */
  async settleExamSubmissionPoints(
    userId: string | null,
    dto: SettleExamPointsDto,
    options?: { evaluateAchievements?: boolean },
  ) {
    const effectiveUserId = userId || dto.userId || null;
    const rawScore = Math.max(0, Math.min(10, Number(dto.score ?? 0)));
    const score = Number(rawScore.toFixed(2));
    const levelInfo = this.normalizeExamLevel(dto.level);

    let profile: any;
    try {
      profile = await this.getOrInitStudentProfile(effectiveUserId);
    } catch {
      let unlockedAchievements: any[] = [];
      if (
        options?.evaluateAchievements &&
        effectiveUserId &&
        effectiveUserId !== 'guest'
      ) {
        const evalRes = await this.achievementsService
          ?.evaluateForUser(effectiveUserId, { event: 'EXAM_SUBMIT', score })
          .catch(() => null);
        unlockedAchievements = evalRes?.newlyUnlocked || [];
      }

      const offlineBonus =
        effectiveUserId && effectiveUserId !== 'guest'
          ? this.achievementsService?.getOfflineRewardBonus(effectiveUserId) || {
              lightning: 0,
              diamonds: 0,
              logs: [],
            }
          : { lightning: 0, diamonds: 0, logs: [] };

      const isHardLevel = ['ADVANCED', 'PROVINCIAL', 'NATIONAL'].includes(levelInfo.code);
      const isAssessmentLevel = levelInfo.code === 'ASSESSMENT';
      const scoreFreeDelta = isAssessmentLevel
        ? 0
        : score < 5
          ? dto.isRemediation
            ? 0
            : -1
          : !isHardLevel && score >= 10
            ? 2
            : !isHardLevel && score >= 8.5
              ? 1
              : 0;
      const rewardXinPoints =
        !isAssessmentLevel && isHardLevel
          ? score >= 10
            ? 2
            : score >= 8.5
              ? 1
              : 0
          : 0;
      const currentPoints = Math.max(0, 9 + offlineBonus.lightning + scoreFreeDelta);
      const currentDiamonds = Math.max(0, offlineBonus.diamonds + rewardXinPoints);
      const message =
        rewardXinPoints > 0
          ? `Xuất sắc đạt ${score}/10 cấp ${levelInfo.label}! Bạn được thưởng +${rewardXinPoints} Ngọc Tri Thức.`
          : scoreFreeDelta > 0
            ? `Xuất sắc đạt ${score}/10 cấp ${levelInfo.label}! Bạn được thưởng +${scoreFreeDelta} Tia Sáng.`
            : scoreFreeDelta < 0
              ? `Bài thi đạt ${score}/10 (< 5.0đ) nên bị trừ 1 Tia Sáng. Hãy ôn lại các câu sai để gỡ điểm nhé!`
              : `Hoàn thành bài thi với ${score}/10 điểm!`;

      return {
        logId: dto.submissionId || null,
        submissionId: dto.submissionId || null,
        examLevel: levelInfo.code,
        examLevelLabel: levelInfo.label,
        score,
        tierCode: score >= 8.5 ? 'EXAM_REWARD' : 'EXAM_SETTLE',
        tierLabel: score >= 8.5 ? 'Đạt thành tích tốt' : 'Hoàn thành bài thi',
        pointsBefore: 9 + offlineBonus.lightning,
        entryCostDeducted: 0,
        scorePointDelta: scoreFreeDelta,
        rewardXinPoints,
        netPointDelta: scoreFreeDelta,
        currentPoints,
        diamonds: currentDiamonds,
        currentXinPoints: currentDiamonds,
        quotaByLevel: this.computeQuotaByLevel(currentPoints, currentDiamonds),
        unlockedAchievements,
        message,
      };
    }

    if ((profile as any).isVirtual) {
      const isRealOfflineUser = Boolean(effectiveUserId && effectiveUserId !== 'guest');
      const isHardLevel = ['ADVANCED', 'PROVINCIAL', 'NATIONAL'].includes(levelInfo.code);
      const isAssessmentLevel = levelInfo.code === 'ASSESSMENT';
      if (isRealOfflineUser) {
        let unlockedAchievements: any[] = [];
        if (options?.evaluateAchievements) {
          const evalRes = await this.achievementsService
            ?.evaluateForUser(effectiveUserId!, { event: 'EXAM_SUBMIT', score })
            .catch(() => null);
          unlockedAchievements = evalRes?.newlyUnlocked || [];
        }
        const offlineBonus =
          this.achievementsService?.getOfflineRewardBonus(effectiveUserId!) || {
            lightning: 0,
            diamonds: 0,
            logs: [],
          };
        const scoreFreeDelta = isAssessmentLevel
          ? 0
          : score < 5
            ? dto.isRemediation
              ? 0
              : -1
            : !isHardLevel && score >= 10
              ? 2
              : !isHardLevel && score >= 8.5
                ? 1
                : 0;
        const rewardXinPoints =
          !isAssessmentLevel && isHardLevel
            ? score >= 10
              ? 2
              : score >= 8.5
                ? 1
                : 0
            : 0;
        const currentPoints = Math.max(0, 9 + offlineBonus.lightning + scoreFreeDelta);
        const currentDiamonds = Math.max(0, offlineBonus.diamonds + rewardXinPoints);
        const message =
          rewardXinPoints > 0
            ? `Xuất sắc đạt ${score}/10 cấp ${levelInfo.label}! Bạn được thưởng +${rewardXinPoints} Ngọc Tri Thức.`
            : scoreFreeDelta > 0
              ? `Xuất sắc đạt ${score}/10 cấp ${levelInfo.label}! Bạn được thưởng +${scoreFreeDelta} Tia Sáng.`
              : scoreFreeDelta < 0
                ? `Bài thi đạt ${score}/10 (< 5.0đ) nên bị trừ 1 Tia Sáng. Hãy ôn lại các câu sai để gỡ điểm nhé!`
                : `Hoàn thành bài thi với ${score}/10 điểm!`;

        return {
          logId: dto.submissionId || null,
          submissionId: dto.submissionId || null,
          isGuestTrial: false,
          examLevel: levelInfo.code,
          examLevelLabel: levelInfo.label,
          score,
          tierCode: score >= 8.5 ? 'EXAM_REWARD' : 'EXAM_SETTLE',
          tierLabel: score >= 8.5 ? 'Đạt thành tích tốt' : 'Hoàn thành bài thi',
          pointsBefore: 9 + offlineBonus.lightning,
          entryCostDeducted: 0,
          scorePointDelta: scoreFreeDelta,
          rewardXinPoints,
          netPointDelta: scoreFreeDelta,
          currentPoints,
          diamonds: currentDiamonds,
          currentXinPoints: currentDiamonds,
          quotaByLevel: this.computeQuotaByLevel(currentPoints, currentDiamonds),
          unlockedAchievements,
          message,
        };
      }

      const guestPreviewDiamonds =
        !isAssessmentLevel && isHardLevel
          ? score >= 10
            ? 2
            : score >= 8.5
              ? 1
              : 0
          : 0;
      return {
        logId: null,
        submissionId: dto.submissionId || null,
        isGuestTrial: true,
        examLevel: levelInfo.code,
        examLevelLabel: levelInfo.label,
        score,
        tierCode: 'GUEST_TRIAL',
        tierLabel: 'Bài làm thử miễn phí',
        pointsBefore: 9,
        entryCostDeducted: 0,
        scorePointDelta: 0,
        rewardXinPoints: guestPreviewDiamonds,
        netPointDelta: 0,
        currentPoints: 9,
        diamonds: 0,
        currentXinPoints: 0,
        quotaByLevel: this.computeQuotaByLevel(9, 0),
        message: 'Hoàn thành bài làm thử! Đăng nhập để lưu kết quả và nhận thưởng Tia Sáng / Ngọc Tri Thức.',
      };
    }

    let workingFreePoints = Number(profile.exam_points ?? 0);
    let workingDiamonds = Number(profile.points ?? 0);
    const initialFreePoints = workingFreePoints;
    let entryCostDeducted = 0;

    // Chốt chống chốt điểm thưởng / phạt trùng (Idempotency & Dedup 30 giây):
    // Ngăn việc 1 bài nộp bị trừ phạt -1 hoặc cộng thưởng +1/+2 lặp 2-3 lần khi FE gọi đồng thời
    // POST /exams/submit, syncPendingSubmissions và POST /exams/points/settle-submission.
    const SETTLEMENT_ACTION_TYPES = [
      'SCORE_PENALTY_UNDER_5',
      'SCORE_REWARD_8_5_SPARK',
      'SCORE_REWARD_10_SPARK',
      'SCORE_REWARD_8_5_XIN',
      'SCORE_REWARD_10_XIN',
      'SCORE_NEUTRAL_5_TO_8_5',
      'ASSESSMENT_COMPLETE',
      'REMEDIATION_NEUTRAL',
    ];

    if (typeof this.prisma.examPointLog?.findFirst === 'function') {
      const thirtySecondsAgo = new Date(Date.now() - 30 * 1000);
      const duplicateBySubmission = dto.submissionId
        ? await this.prisma.examPointLog.findFirst({
            where: {
              student_id: profile.id,
              submission_id: dto.submissionId,
              action_type: { in: SETTLEMENT_ACTION_TYPES },
            },
            orderBy: { created_at: 'desc' },
          })
        : null;

      let existingSettlement = duplicateBySubmission;

      if (!existingSettlement) {
        const recentSettlement = await this.prisma.examPointLog.findFirst({
          where: {
            student_id: profile.id,
            exam_level: levelInfo.code,
            action_type: { in: SETTLEMENT_ACTION_TYPES },
            created_at: { gte: thirtySecondsAgo },
          },
          orderBy: { created_at: 'desc' },
        });

        if (
          recentSettlement &&
          recentSettlement.exam_score !== null &&
          Math.abs(Number(recentSettlement.exam_score) - score) <= 0.15
        ) {
          // Chỉ coi là trùng nếu học sinh CHƯA mở một bài thi mới (START_EXAM) sau lần chốt này
          const startedNewExamAfter = await this.prisma.examPointLog.findFirst({
            where: {
              student_id: profile.id,
              action_type: { in: ['START_EXAM', 'START_EXAM_DIAMONDS', 'START_EXAM_FREE'] },
              created_at: { gt: recentSettlement.created_at },
            },
            select: { id: true },
          });
          if (!startedNewExamAfter) {
            existingSettlement = recentSettlement;
          }
        }
      }

      if (existingSettlement) {
        const isExistingNgoc =
          existingSettlement.action_type === 'SCORE_REWARD_8_5_XIN' ||
          existingSettlement.action_type === 'SCORE_REWARD_10_XIN';
        const existingDelta = Number(existingSettlement.points_delta ?? 0);
        return {
          logId: existingSettlement.id,
          submissionId: existingSettlement.submission_id || dto.submissionId || null,
          alreadySettled: true,
          examLevel: levelInfo.code,
          examLevelLabel: levelInfo.label,
          score: existingSettlement.exam_score !== null ? Number(existingSettlement.exam_score) : score,
          tierCode: existingSettlement.action_type,
          tierLabel: existingSettlement.action_type,
          pointsBefore: Number(existingSettlement.points_before ?? workingFreePoints),
          entryCostDeducted: 0,
          scorePointDelta: isExistingNgoc ? 0 : existingDelta,
          rewardXinPoints: isExistingNgoc ? existingDelta : 0,
          netPointDelta: isExistingNgoc ? 0 : existingDelta,
          currentPoints: workingFreePoints,
          diamonds: workingDiamonds,
          currentXinPoints: workingDiamonds,
          quotaByLevel: this.computeQuotaByLevel(workingFreePoints, workingDiamonds),
          message:
            existingSettlement.note ||
            `Kết quả bài thi (${score}/10 điểm) đã được ghi nhận vào số dư của bạn.`,
        };
      }
    }

    // Nếu client yêu cầu trừ cả phí mở đề trong cùng lúc nộp bài
    if (dto.deductEntryCost && levelInfo.costPoints > 0) {
      entryCostDeducted = levelInfo.costPoints;
      if (workingFreePoints >= entryCostDeducted) {
        const afterEntry = Math.max(0, workingFreePoints - entryCostDeducted);
        await this.prisma.examPointLog.create({
          data: {
            student_id: profile.id,
            action_type: 'START_EXAM',
            exam_level: levelInfo.code,
            exam_title: dto.examTitle || `Đề thi cấp độ ${levelInfo.label}`,
            submission_id: dto.submissionId || null,
            points_before: workingFreePoints,
            points_delta: -(workingFreePoints - afterEntry),
            points_after: afterEntry,
            note: `Trừ ${entryCostDeducted} Tia Sáng (✨) phí làm đề cấp độ ${levelInfo.label}`,
          },
        });
        workingFreePoints = afterEntry;
      } else if (workingDiamonds >= entryCostDeducted) {
        const afterDiamonds = Math.max(0, Number((workingDiamonds - entryCostDeducted).toFixed(2)));
        await this.prisma.examPointLog.create({
          data: {
            student_id: profile.id,
            action_type: 'START_EXAM_DIAMONDS',
            exam_level: levelInfo.code,
            exam_title: dto.examTitle || `Đề thi cấp độ ${levelInfo.label}`,
            submission_id: dto.submissionId || null,
            points_before: Math.round(workingDiamonds),
            points_delta: -entryCostDeducted,
            points_after: Math.round(afterDiamonds),
            note: `Trừ ${entryCostDeducted} Ngọc Tri Thức (💎) phí làm đề cấp độ ${levelInfo.label}`,
          },
        });
        workingDiamonds = afterDiamonds;
      }
    }

    // Quy tắc cộng/trừ điểm chuẩn đồng bộ Pricing & Phòng thi:
    // - Cơ bản (-3) & Trung bình (-4): 8.5–9.9đ -> +1 Tia Sáng; 10đ -> +2 Tia Sáng; < 5.0đ -> -1 Tia Sáng (miễn phạt nếu là bài luyện bù isRemediation)
    // - Cấp Khó (-9: ADVANCED / PROVINCIAL / NATIONAL): 8.5–9.9đ -> +1 Ngọc Tri Thức; 10đ -> +2 Ngọc Tri Thức; < 5.0đ -> -1 Tia Sáng
    // - Bài đánh giá năng lực (ASSESSMENT): miễn phí, không cộng/trừ
    const isHardLevel = ['ADVANCED', 'PROVINCIAL', 'NATIONAL'].includes(levelInfo.code);
    const isAssessmentLevel = levelInfo.code === 'ASSESSMENT';

    let rewardXinPoints = 0;
    let scoreFreeDelta = 0;
    let actionType = 'SCORE_NEUTRAL_5_TO_8_5';
    let tierLabel = 'Từ 5.0 - dưới 8.5 điểm (Giữ nguyên)';
    let explanation = `Bạn đạt ${score}/10 điểm. Số dư Tia Sáng & Ngọc Tri Thức giữ nguyên.`;

    if (isAssessmentLevel) {
      actionType = 'ASSESSMENT_COMPLETE';
      tierLabel = 'Đánh giá năng lực (Miễn phí)';
      explanation = `Bạn đã hoàn thành bài đánh giá năng lực với ${score}/10 điểm!`;
    } else if (score < 5.0) {
      if (dto.isRemediation) {
        scoreFreeDelta = 0;
        actionType = 'REMEDIATION_NEUTRAL';
        tierLabel = 'Bài luyện bù (Không trừ Tia Sáng)';
        explanation = `Bài luyện bù đạt ${score}/10 điểm. Miễn trừ phạt Tia Sáng để bạn tiếp tục củng cố kiến thức.`;
      } else {
        scoreFreeDelta = -1;
        actionType = 'SCORE_PENALTY_UNDER_5';
        tierLabel = 'Dưới 5.0 điểm (-1 Tia Sáng)';
        explanation = `Bài thi đạt ${score}/10 điểm (dưới 5.0đ) nên bị trừ 1 Tia Sáng (-1✨). Hãy ôn kỹ lại lời giải để gỡ điểm ở bài sau nhé!`;
      }
    } else if (score >= 8.5) {
      const rewardAmt = score >= 10.0 ? 2 : 1;
      if (isHardLevel) {
        rewardXinPoints = rewardAmt;
        actionType = score >= 10.0 ? 'SCORE_REWARD_10_XIN' : 'SCORE_REWARD_8_5_XIN';
        tierLabel = `Đạt ${score}/10đ (+${rewardXinPoints} Ngọc Tri Thức)`;
        explanation = `Xuất sắc! Bạn đạt ${score}/10 điểm cấp độ ${levelInfo.label} và được thưởng nóng +${rewardXinPoints} Ngọc Tri Thức (💎 tích lũy vĩnh viễn)!`;
      } else {
        scoreFreeDelta = rewardAmt;
        actionType = score >= 10.0 ? 'SCORE_REWARD_10_SPARK' : 'SCORE_REWARD_8_5_SPARK';
        tierLabel = `Đạt ${score}/10đ (+${scoreFreeDelta} Tia Sáng)`;
        explanation = `Xuất sắc! Bạn đạt ${score}/10 điểm cấp độ ${levelInfo.label} và được thưởng nóng +${scoreFreeDelta} Tia Sáng (✨)!`;
      }
    }

    const finalFreePoints = Math.max(0, workingFreePoints + scoreFreeDelta);
    const xinBefore = workingDiamonds;
    const finalXinPoints = Number((xinBefore + rewardXinPoints).toFixed(2));

    const updatedProfile = await this.prisma.studentProfile.update({
      where: { id: profile.id },
      data: {
        exam_points: finalFreePoints,
        points: finalXinPoints,
      },
    });

    if (rewardXinPoints > 0) {
      await this.prisma.examPointLog.create({
        data: {
          student_id: profile.id,
          action_type: actionType,
          exam_level: levelInfo.code,
          exam_title: dto.examTitle || `Thưởng Ngọc Tri Thức bài thi (${score}/10)`,
          submission_id: dto.submissionId || null,
          exam_score: score,
          points_before: xinBefore,
          points_delta: rewardXinPoints,
          points_after: finalXinPoints,
          note: explanation,
        },
      });
      if (profile.user_id && profile.user_id !== 'guest') {
        await this.emitRewardNotificationIfAllowed(profile.user_id, {
          title: `Thưởng +${rewardXinPoints} Ngọc Tri Thức (${score}/10đ)`,
          message: explanation,
          link: '/student/exams',
        });
      }
    } else if (scoreFreeDelta !== 0) {
      await this.prisma.examPointLog.create({
        data: {
          student_id: profile.id,
          action_type: actionType,
          exam_level: levelInfo.code,
          exam_title: dto.examTitle || `Kết quả bài thi (${score}/10)`,
          submission_id: dto.submissionId || null,
          exam_score: score,
          points_before: workingFreePoints,
          points_delta: scoreFreeDelta,
          points_after: finalFreePoints,
          note: explanation,
        },
      });
      if (scoreFreeDelta > 0 && profile.user_id && profile.user_id !== 'guest') {
        await this.emitRewardNotificationIfAllowed(profile.user_id, {
          title: `Thưởng +${scoreFreeDelta} Tia Sáng (${score}/10đ)`,
          message: explanation,
          link: '/student/exams',
        });
      }
    }

    if (
      options?.evaluateAchievements &&
      profile.user_id &&
      profile.user_id !== 'guest'
    ) {
      await this.achievementsService
        ?.evaluateForUser(profile.user_id, { event: 'EXAM_SUBMIT', score })
        .catch(() => {});
    }

    return {
      logId: dto.submissionId || null,
      submissionId: dto.submissionId || null,
      examLevel: levelInfo.code,
      examLevelLabel: levelInfo.label,
      score,
      tierCode: actionType,
      tierLabel,
      pointsBefore: initialFreePoints,
      entryCostDeducted,
      scorePointDelta: scoreFreeDelta,
      rewardXinPoints,
      netPointDelta: finalFreePoints - initialFreePoints,
      currentPoints: updatedProfile.exam_points,
      diamonds: updatedProfile.points,
      currentXinPoints: updatedProfile.points,
      quotaByLevel: this.computeQuotaByLevel(
        updatedProfile.exam_points,
        Number(updatedProfile.points ?? 0),
      ),
      message: explanation,
    };
  }

  /**
   * API 5: Lịch sử giao dịch điểm làm đề của học sinh (Phân trang)
   */
  async getExamPointHistory(
    userId: string | null,
    page = 1,
    limit = 20,
    actionType?: string,
  ) {
    const profile = await this.getOrInitStudentProfile(userId);
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (safePage - 1) * safeLimit;

    const actionFilterWhere = (() => {
      if (!actionType) return {};
      if (actionType === 'SCORE_REWARD') {
        return {
          action_type: {
            in: [
              'SCORE_REWARD',
              'SCORE_REWARD_8_5_SPARK',
              'SCORE_REWARD_10_SPARK',
              'SCORE_REWARD_8_5_XIN',
              'SCORE_REWARD_10_XIN',
            ],
          },
        };
      }
      if (actionType === 'START_EXAM') {
        return {
          action_type: {
            in: ['START_EXAM', 'START_EXAM_DIAMONDS', 'START_EXAM_FREE'],
          },
        };
      }
      if (actionType === 'ADMIN_CSKH_ADJUST') {
        return {
          action_type: {
            in: ['ADMIN_CSKH_ADJUST', 'ADMIN_MANUAL_ADJUST'],
          },
        };
      }
      return { action_type: actionType };
    })();

    const where: any = {
      student_id: profile.id,
      ...actionFilterWhere,
    };

    const [total, items] = await Promise.all([
      this.prisma.examPointLog.count({ where }),
      this.prisma.examPointLog.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: safeLimit,
      }),
    ]);

    return {
      currentPoints: profile.exam_points,
      dailyAllowance: DAILY_EXAM_POINT_ALLOWANCE,
      lastDailyGrantDate: profile.last_daily_grant_date,
      quotaByLevel: this.computeQuotaByLevel(profile.exam_points),
      items: items.map((item) => ({
        id: item.id,
        actionType: item.action_type,
        examLevel: item.exam_level,
        examTitle: item.exam_title,
        submissionId: item.submission_id,
        examScore: item.exam_score !== null ? Number(item.exam_score) : null,
        pointsBefore: item.points_before,
        pointsDelta: item.points_delta,
        pointsAfter: item.points_after,
        note: item.note,
        createdAt: item.created_at,
      })),
      pagination: {
        totalItems: total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  /**
   * API 6: Quản trị viên bù / hoàn điểm CSKH cho học sinh (hoặc chính mình)
   * - Hỗ trợ đầy đủ cả Tia Sáng (exam_points) và Ngọc Tri Thức (points)
   * - Ghi tách từng dòng nhật ký kiểm toán vào `exam_point_logs` (action_type = 'ADMIN_CSKH_ADJUST')
   * - Tự động gửi thông báo thật vào bảng `notifications` tới tài khoản được bù/hoàn
   */
  async adminAdjustPoints(
    currentUserId: string | null,
    currentUserRole: string | undefined,
    dto: AdminAdjustPointsDto,
  ) {
    const normRole = String(currentUserRole || '').trim().toUpperCase();
    const isAdmin =
      normRole === 'ADMIN' ||
      normRole === 'SUPER_ADMIN' ||
      normRole === 'PRINCIPAL';

    if (!isAdmin) {
      throw new ForbiddenException(
        'Từ chối truy cập! Chỉ người dùng có vai trò Quản Trị Viên (ADMIN / SUPER_ADMIN) mới có quyền điều chỉnh điểm trực tiếp.',
      );
    }

    const rawNote = String(dto.note || '').trim();
    if (rawNote.length < 5) {
      throw new BadRequestException(
        'Bắt buộc nhập lý do bù / hoàn điểm (tối thiểu 5 ký tự) để lưu nhật ký kiểm toán.',
      );
    }

    const targetUserId = dto.userId || currentUserId || null;
    const profile = await this.getOrInitStudentProfile(targetUserId);

    const prevExamPoints = Number(profile.exam_points ?? 0);
    const prevDiamonds = Number(profile.points ?? 0);

    const nextExamPoints =
      dto.examPoints !== undefined && dto.examPoints !== null
        ? Math.max(0, Number(dto.examPoints))
        : prevExamPoints;
    const nextDiamonds =
      dto.diamonds !== undefined && dto.diamonds !== null
        ? Math.max(0, Number(dto.diamonds))
        : prevDiamonds;

    const deltaTiaSang = Number((nextExamPoints - prevExamPoints).toFixed(2));
    const deltaDiamonds = Number((nextDiamonds - prevDiamonds).toFixed(2));

    if (deltaTiaSang === 0 && deltaDiamonds === 0) {
      throw new BadRequestException(
        'Chưa có thay đổi số dư Tia Sáng hoặc Ngọc Tri Thức nào để lưu.',
      );
    }

    const actorUser = currentUserId
      ? await this.prisma.user.findUnique({
          where: { id: currentUserId },
          select: { id: true, fullname: true, email: true },
        })
      : null;

    const actorDisplay = actorUser
      ? `${actorUser.fullname || 'SUPER_ADMIN'} (${actorUser.email})`
      : currentUserId || 'SUPER_ADMIN';

    const cleanReason = rawNote.replace(/^\[CSKH\s*-\s*[^\]]+\]\s*/i, '').trim() || rawNote;
    const formattedAuditNote = `[CSKH - ${actorUser?.fullname || actorUser?.email || 'SUPER_ADMIN'}] ${cleanReason}`;

    const updateData: any = {};
    if (deltaTiaSang !== 0) updateData.exam_points = nextExamPoints;
    if (deltaDiamonds !== 0) updateData.points = nextDiamonds;

    const { updatedProfile, createdLogs } = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.studentProfile.update({
        where: { id: profile.id },
        data: updateData,
      });

      const logs: any[] = [];
      if (deltaTiaSang !== 0) {
        const sign = deltaTiaSang > 0 ? '+' : '';
        const logTia = await tx.examPointLog.create({
          data: {
            student_id: profile.id,
            action_type: 'ADMIN_CSKH_ADJUST',
            exam_level: 'TIA_SANG',
            exam_title: actorDisplay.slice(0, 250),
            points_before: prevExamPoints,
            points_delta: deltaTiaSang,
            points_after: Number(updated.exam_points),
            note: `${formattedAuditNote} (${sign}${deltaTiaSang} Tia Sáng ✨: ${prevExamPoints} → ${updated.exam_points})`,
          },
        });
        logs.push(logTia);
      }

      if (deltaDiamonds !== 0) {
        const sign = deltaDiamonds > 0 ? '+' : '';
        const logNgoc = await tx.examPointLog.create({
          data: {
            student_id: profile.id,
            action_type: 'ADMIN_CSKH_ADJUST',
            exam_level: 'NGOC_TRI_THUC',
            exam_title: actorDisplay.slice(0, 250),
            points_before: prevDiamonds,
            points_delta: deltaDiamonds,
            points_after: Number(updated.points ?? 0),
            note: `${formattedAuditNote} (${sign}${deltaDiamonds} Ngọc Tri Thức 💎: ${prevDiamonds} → ${updated.points})`,
          },
        });
        logs.push(logNgoc);
      }

      return { updatedProfile: updated, createdLogs: logs };
    });

    // Gửi thông báo thật vào bảng notifications cho học sinh vừa được bù / hoàn điểm
    if (profile.user_id && profile.user_id !== 'guest') {
      const changeSummaryParts: string[] = [];
      if (deltaTiaSang !== 0) {
        changeSummaryParts.push(`${deltaTiaSang > 0 ? '+' : ''}${deltaTiaSang} Tia Sáng`);
      }
      if (deltaDiamonds !== 0) {
        changeSummaryParts.push(`${deltaDiamonds > 0 ? '+' : ''}${deltaDiamonds} Ngọc Tri Thức`);
      }
      const isPositive = deltaTiaSang >= 0 && deltaDiamonds >= 0;
      await this.emitRewardNotificationIfAllowed(profile.user_id, {
        title: isPositive
          ? `Hỗ trợ CSKH: ${changeSummaryParts.join(' & ')}`
          : `Điều chỉnh số dư CSKH: ${changeSummaryParts.join(' & ')}`,
        message: `Số dư hiện tại: ${updatedProfile.exam_points} Tia Sáng • ${updatedProfile.points} Ngọc Tri Thức. Lý do: ${cleanReason}`,
        type: isPositive ? 'SUCCESS' : 'INFO',
        link: '/student/exams',
      });
    }

    return {
      studentProfileId: updatedProfile.id,
      userId: profile.user_id,
      currentPoints: Number(updatedProfile.exam_points),
      diamonds: Number(updatedProfile.points ?? 0),
      deltaTiaSang,
      deltaDiamonds,
      auditLogs: createdLogs.map((l) => ({
        id: l.id,
        actionType: l.action_type,
        currency: l.exam_level === 'NGOC_TRI_THUC' ? 'NGOC_TRI_THUC' : 'TIA_SANG',
        pointsBefore: l.points_before,
        pointsDelta: l.points_delta,
        pointsAfter: l.points_after,
        adminActor: l.exam_title,
        reason: cleanReason,
        note: l.note,
        createdAt: l.created_at,
      })),
      quotaByLevel: this.computeQuotaByLevel(Number(updatedProfile.exam_points)),
      message: `Đã cập nhật: ${updatedProfile.exam_points} Tia Sáng ✨ | ${updatedProfile.points} Ngọc Tri Thức 💎`,
    };
  }

  /**
   * API 6B: Tra cứu toàn bộ nhật ký bù / hoàn Tia Sáng & Ngọc Tri Thức (CSKH) cho SUPER_ADMIN
   */
  async getAdminPointAdjustments(params: {
    page?: number;
    limit?: number;
    search?: string;
    userId?: string;
    currency?: string;
    direction?: string;
  }) {
    const safePage = Math.max(1, Number(params.page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(params.limit) || 20));
    const skip = (safePage - 1) * safeLimit;
    const search = (params.search || '').trim();
    const userId = (params.userId || '').trim();
    const currency = (params.currency || 'ALL').trim().toUpperCase();
    const direction = (params.direction || 'ALL').trim().toUpperCase();

    const baseWhere: any = {
      action_type: { in: ['ADMIN_CSKH_ADJUST', 'ADMIN_MANUAL_ADJUST'] },
    };
    if (userId) {
      baseWhere.student = { user_id: userId };
    }

    const filteredWhere: any = { ...baseWhere };
    const andFilters: any[] = [];

    if (currency === 'NGOC_TRI_THUC') {
      andFilters.push({
        OR: [
          { exam_level: 'NGOC_TRI_THUC' },
          {
            AND: [
              { exam_level: null },
              {
                OR: [
                  { note: { contains: 'Ngọc', mode: 'insensitive' } },
                  { note: { contains: '💎' } },
                ],
              },
            ],
          },
        ],
      });
    } else if (currency === 'TIA_SANG') {
      andFilters.push({
        OR: [
          { exam_level: 'TIA_SANG' },
          {
            AND: [
              { exam_level: null },
              { NOT: { note: { contains: 'Ngọc', mode: 'insensitive' } } },
              { NOT: { note: { contains: '💎' } } },
            ],
          },
        ],
      });
    }

    if (direction === 'CREDIT') {
      andFilters.push({ points_delta: { gt: 0 } });
    } else if (direction === 'DEBIT') {
      andFilters.push({ points_delta: { lt: 0 } });
    }

    if (search) {
      andFilters.push({
        OR: [
          { note: { contains: search, mode: 'insensitive' } },
          { exam_title: { contains: search, mode: 'insensitive' } },
          {
            student: {
              user: {
                OR: [
                  { fullname: { contains: search, mode: 'insensitive' } },
                  { email: { contains: search, mode: 'insensitive' } },
                  { phone: { contains: search, mode: 'insensitive' } },
                ],
              },
            },
          },
        ],
      });
    }

    if (andFilters.length > 0) {
      filteredWhere.AND = andFilters;
    }

    const [total, rawItems, allScopeRows] = await Promise.all([
      this.prisma.examPointLog.count({ where: filteredWhere }),
      this.prisma.examPointLog.findMany({
        where: filteredWhere,
        orderBy: { created_at: 'desc' },
        skip,
        take: safeLimit,
        include: {
          student: {
            include: {
              user: {
                select: {
                  id: true,
                  fullname: true,
                  email: true,
                  phone: true,
                  avatar_url: true,
                  role: true,
                  status: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.examPointLog.findMany({
        where: baseWhere,
        select: {
          student_id: true,
          exam_level: true,
          points_delta: true,
          note: true,
          created_at: true,
        },
      }),
    ]);

    const detectCurrency = (row: {
      exam_level?: string | null;
      note?: string | null;
    }): 'TIA_SANG' | 'NGOC_TRI_THUC' => {
      if (row.exam_level === 'NGOC_TRI_THUC') return 'NGOC_TRI_THUC';
      if (row.exam_level === 'TIA_SANG') return 'TIA_SANG';
      const noteLower = (row.note || '').toLowerCase();
      if (
        noteLower.includes('ngọc') ||
        noteLower.includes('kim cương') ||
        noteLower.includes('💎')
      ) {
        return 'NGOC_TRI_THUC';
      }
      return 'TIA_SANG';
    };

    const parseNoteAndActor = (row: {
      exam_title?: string | null;
      note?: string | null;
    }) => {
      const rawNote = String(row.note || '').trim();
      const cskhMatch = rawNote.match(/^\[CSKH\s*-\s*([^\]]+)\]\s*(.*)$/i);
      const actorFromNote = cskhMatch?.[1]?.trim() || '';
      const reasonBody = (cskhMatch?.[2] ?? rawNote)
        .replace(/\s*\([+-]?\d+(?:\.\d+)?\s*(?:Tia Sáng|Ngọc Tri Thức)[^)]*\)\s*$/i, '')
        .trim();
      const adminActor = (row.exam_title || '').trim() || actorFromNote || 'Quản trị viên (SUPER_ADMIN)';
      return {
        adminActor,
        reason: reasonBody || rawNote || 'Điều chỉnh số dư CSKH',
        rawNote,
      };
    };

    // Tính thống kê tổng quan (theo ngày VN UTC+7)
    const todayVN = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    let todayAdjustments = 0;
    let totalTiaSangAdded = 0;
    let totalTiaSangDeducted = 0;
    let totalNgocAdded = 0;
    let totalNgocDeducted = 0;
    const studentIdSet = new Set<string>();

    for (const r of allScopeRows) {
      studentIdSet.add(r.student_id);
      const rowDayVN = new Date(new Date(r.created_at).getTime() + 7 * 3600 * 1000)
        .toISOString()
        .slice(0, 10);
      if (rowDayVN === todayVN) todayAdjustments += 1;
      const cur = detectCurrency(r);
      const delta = Number(r.points_delta || 0);
      if (cur === 'NGOC_TRI_THUC') {
        if (delta > 0) totalNgocAdded += delta;
        else if (delta < 0) totalNgocDeducted += Math.abs(delta);
      } else {
        if (delta > 0) totalTiaSangAdded += delta;
        else if (delta < 0) totalTiaSangDeducted += Math.abs(delta);
      }
    }

    return {
      summary: {
        totalAdjustments: allScopeRows.length,
        todayAdjustments,
        uniqueStudentsHelped: studentIdSet.size,
        totalTiaSangAdded: Number(totalTiaSangAdded.toFixed(2)),
        totalTiaSangDeducted: Number(totalTiaSangDeducted.toFixed(2)),
        netTiaSang: Number((totalTiaSangAdded - totalTiaSangDeducted).toFixed(2)),
        totalNgocAdded: Number(totalNgocAdded.toFixed(2)),
        totalNgocDeducted: Number(totalNgocDeducted.toFixed(2)),
        netNgoc: Number((totalNgocAdded - totalNgocDeducted).toFixed(2)),
      },
      items: rawItems.map((item) => {
        const cur = detectCurrency(item);
        const { adminActor, reason, rawNote } = parseNoteAndActor(item);
        const u = item.student?.user;
        return {
          id: item.id,
          actionType: item.action_type,
          currency: cur,
          pointsBefore: Number(item.points_before ?? 0),
          pointsDelta: Number(item.points_delta ?? 0),
          pointsAfter: Number(item.points_after ?? 0),
          adminActor,
          reason,
          rawNote,
          createdAt: item.created_at,
          student: {
            userId: u?.id || item.student?.user_id || '',
            studentProfileId: item.student_id,
            fullname: u?.fullname || 'Học sinh Schoolify',
            email: u?.email || '',
            phone: u?.phone || null,
            avatarUrl: u?.avatar_url || null,
            gradeLevel: item.student?.grade_level || null,
            activePackage: item.student?.active_package || 'FREE',
            currentExamPoints: Number(item.student?.exam_points ?? 0),
            currentDiamonds: Number(item.student?.points ?? 0),
          },
        };
      }),
      pagination: {
        totalItems: total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  /**
   * Lấy Hồ sơ Kiến thức & Bản đồ Lỗ hổng của học sinh từ PostgreSQL
   */
  async getKnowledgeProfile(
    userId: string | null,
    subjectSlug?: string,
    grade?: number,
  ) {
    const profile = await this.getOrInitStudentProfile(userId, grade);
    return this.knowledgeRoadmapService.getKnowledgeProfile({
      studentProfileId: profile.id,
      userId: profile.user_id,
      subjectSlug: subjectSlug || undefined,
      grade: grade || 12,
    });
  }

  /**
   * Lấy Lộ trình Học tập Cá nhân hóa 3 Chặng của học sinh từ PostgreSQL
   */
  async getPersonalizedRoadmap(
    userId: string | null,
    subjectSlug?: string,
    grade?: number,
  ) {
    const profile = await this.getOrInitStudentProfile(userId, grade);
    return this.knowledgeRoadmapService.getPersonalizedRoadmap({
      studentProfileId: profile.id,
      userId: profile.user_id,
      subjectSlug: subjectSlug || undefined,
      grade: grade || 12,
    });
  }

  /**
   * Lưu kết quả bài Luyện bù (Remediation) lên PostgreSQL và cập nhật điểm thành thạo + lộ trình
   */
  async submitRemediationResult(
    userId: string | null,
    dto: SubmitRemediationDto,
  ) {
    const effectiveUserId = userId || dto.userId || null;
    const score =
      typeof dto.finalScore === 'number' ? dto.finalScore : undefined;

    try {
      const profile = await this.getOrInitStudentProfile(
        effectiveUserId,
        dto.grade,
      );
      const result = await this.knowledgeRoadmapService.submitRemediationResult(
        profile.id,
        profile.user_id,
        dto,
      );

      if (profile.user_id && profile.user_id !== 'guest') {
        await this.achievementsService
          ?.evaluateForUser(profile.user_id, { event: 'EXAM_SUBMIT', score })
          .catch(() => {});
      }

      return result;
    } catch {
      let unlockedAchievements: any[] = [];
      if (effectiveUserId && effectiveUserId !== 'guest') {
        const evalRes = await this.achievementsService
          ?.evaluateForUser(effectiveUserId, { event: 'EXAM_SUBMIT', score })
          .catch(() => null);
        unlockedAchievements = evalRes?.newlyUnlocked || [];
      }
      return {
        remediationSaved: true,
        offlineMode: true,
        unlockedAchievements,
      };
    }
  }

  /**
   * Lưu Lịch sử Hành vi khi học sinh Luyện lại nhanh 3 câu cùng dạng (Không tính điểm học vụ)
   * vào bảng PostgreSQL `student_behavior_histories` và tái thiết kế lộ trình cá nhân hóa
   */
  async recordQuickDrillBehavior(
    userId: string | null,
    dto: RecordQuickDrillBehaviorDto,
  ) {
    const effectiveUserId = userId || dto.userId || null;
    const profile = await this.getOrInitStudentProfile(effectiveUserId, dto.grade);
    return this.knowledgeRoadmapService.recordQuickDrillBehavior(
      profile.id,
      profile.user_id,
      dto,
    );
  }

  /**
   * Lấy danh sách Lịch sử Hành vi từ bảng PostgreSQL `student_behavior_histories`
   */
  async getBehaviorHistory(
    userId: string | null,
    subjectSlug?: string,
    grade?: number,
    limit?: number,
  ) {
    const profile = await this.getOrInitStudentProfile(userId, undefined);
    return this.knowledgeRoadmapService.getBehaviorHistory({
      studentProfileId: profile.id,
      subjectSlug,
      grade,
      limit,
    });
  }

  // ==========================================================================
  // HỆ THỐNG LỘ TRÌNH CHƯƠNG KIỂU DUOLINGO (3 VƯƠNG MIỆN ⭐ & TÁCH TOÁN SỐ / HÌNH)
  // ==========================================================================

  /**
   * Cập nhật tiến độ hoàn thành cấp độ chương (BASIC / MEDIUM / ADVANCED) sau khi nộp bài.
   * Ngưỡng qua màn chuẩn Duolingo Schoolify: đạt từ 5.0 / 10 điểm trở lên.
   */
  async upsertChapterProgressAfterExam(params: {
    studentProfileId: string | null;
    subjectSlug: string;
    grade: number;
    chapterId: number;
    levelCode: string;
    score: number;
    isChapterJump?: boolean;
  }) {
    const {
      studentProfileId,
      subjectSlug,
      grade,
      chapterId,
      levelCode: rawLevelCode,
      score,
      isChapterJump: explicitJumpFlag,
    } = params;

    const levelCode: 'BASIC' | 'MEDIUM' | 'ADVANCED' =
      rawLevelCode === 'MEDIUM'
        ? 'MEDIUM'
        : rawLevelCode === 'ADVANCED' ||
            rawLevelCode === 'PROVINCIAL' ||
            rawLevelCode === 'NATIONAL'
          ? 'ADVANCED'
          : 'BASIC';

    const normalizedSubject = (subjectSlug || 'toan-hoc').trim().toLowerCase();
    const safeGrade = grade === 10 || grade === 11 || grade === 12 ? grade : 12;
    const isGuestJump = Boolean(explicitJumpFlag);
    const guestPassed = isGuestJump ? Number(score) > 5.0 : Number(score) >= 5.0;

    const chapters = getCurriculumChapters(normalizedSubject, safeGrade);
    const chapterDef = chapters.find((c) => c.id === Number(chapterId));
    const nextChapterInTrack = getNextCurriculumChapterInTrack(
      normalizedSubject,
      safeGrade,
      Number(chapterId),
    );

    const isEntryChapter = (chapterDef?.trackOrder ?? 1) === 1;

    // Chế độ khách dùng thử (Guest Trial): tính toán trên RAM, không ghi DB giả
    if (!studentProfileId) {
      const basicCompleted = guestPassed && levelCode === 'BASIC';
      const mediumCompleted = guestPassed && levelCode === 'MEDIUM';
      const advancedCompleted = guestPassed && levelCode === 'ADVANCED';
      const crownsEarned =
        (basicCompleted ? 1 : 0) +
        (mediumCompleted ? 1 : 0) +
        (advancedCompleted ? 1 : 0);

      return {
        isGuestTrial: true,
        subject: normalizedSubject,
        grade: safeGrade,
        chapterId: Number(chapterId),
        chapterName: chapterDef?.name || `Chương ${chapterId}`,
        shortName: chapterDef?.shortName || `Chương ${chapterId}`,
        track: chapterDef?.track || 'DEFAULT',
        trackLabel: chapterDef?.trackLabel || '',
        levelCompleted: levelCode,
        score: Number(score),
        passed: guestPassed,
        isChapterJump: isGuestJump,
        jumpUnlocked: isGuestJump && guestPassed && levelCode !== 'ADVANCED',
        crownsEarned,
        basicCompleted,
        mediumCompleted,
        advancedCompleted,
        unlockedNextLevel:
          guestPassed && isEntryChapter
            ? levelCode === 'BASIC'
              ? 'MEDIUM'
              : levelCode === 'MEDIUM'
                ? 'ADVANCED'
                : null
            : null,
        nextChapterInTrack: nextChapterInTrack
          ? {
              id: nextChapterInTrack.id,
              name: nextChapterInTrack.name,
              shortName: nextChapterInTrack.shortName,
              track: nextChapterInTrack.track,
              trackLabel: nextChapterInTrack.trackLabel,
              semester: nextChapterInTrack.semester,
            }
          : null,
      };
    }

    const existing = await this.prisma.studentChapterProgress.findUnique({
      where: {
        student_id_subject_grade_chapter_id: {
          student_id: studentProfileId,
          subject: normalizedSubject,
          grade: safeGrade,
          chapter_id: Number(chapterId),
        },
      },
    });

    const trackChaptersInOrder = chapters
      .filter((c) => c.track === (chapterDef?.track || 'DEFAULT'))
      .sort((a, b) => a.trackOrder - b.trackOrder);
    const currentIdxInTrack = trackChaptersInOrder.findIndex(
      (c) => c.id === Number(chapterId),
    );
    const prevTrackChapter =
      currentIdxInTrack > 0 ? trackChaptersInOrder[currentIdxInTrack - 1] : null;
    const prevTrackRow = prevTrackChapter
      ? await this.prisma.studentChapterProgress.findUnique({
          where: {
            student_id_subject_grade_chapter_id: {
              student_id: studentProfileId,
              subject: normalizedSubject,
              grade: safeGrade,
              chapter_id: prevTrackChapter.id,
            },
          },
        })
      : null;

    // Xác định trạng thái mở khóa trước khi nộp bài để phân biệt luyện bình thường vs thi nhảy chương
    const semesterInfo = getCurrentRealTimeSemester();
    const firstTrackChapter = trackChaptersInOrder[0];
    const firstHk2Chapter = trackChaptersInOrder.find((c) => c.semester === 2);
    const isCurrentSemesterEntry =
      semesterInfo.semester === 2 && firstHk2Chapter?.id === Number(chapterId);

    const trackProgressRows =
      typeof this.prisma.studentChapterProgress.findMany === 'function'
        ? await this.prisma.studentChapterProgress.findMany({
            where: {
              student_id: studentProfileId,
              subject: normalizedSubject,
              grade: safeGrade,
            },
          })
        : [];
    const progressMap = new Map<number, any>();
    for (const r of trackProgressRows || []) progressMap.set(r.chapter_id, r);
    if (existing) progressMap.set(Number(chapterId), existing);
    if (prevTrackChapter && prevTrackRow) progressMap.set(prevTrackChapter.id, prevTrackRow);

    const firstRow = firstTrackChapter ? progressMap.get(firstTrackChapter.id) : null;
    const firstHk2Row = firstHk2Chapter ? progressMap.get(firstHk2Chapter.id) : null;

    const wasBasicUnlocked =
      currentIdxInTrack <= 0 ||
      isCurrentSemesterEntry ||
      Boolean(existing?.basic_unlocked_manually) ||
      Boolean(existing?.basic_completed) ||
      Boolean(prevTrackRow?.basic_completed);

    const wasMediumUnlocked = this.isMediumUnlockedForChapter({
      idx: Math.max(0, currentIdxInTrack),
      row: existing,
      prevRow: prevTrackRow,
      firstRow,
      firstHk2Row,
      isCurrentSemesterEntry,
    });

    const wasAdvancedUnlocked =
      Boolean(existing?.advanced_unlocked_manually) ||
      Boolean(existing?.advanced_completed) ||
      (currentIdxInTrack <= 0 && Boolean(firstRow?.medium_completed)) ||
      (isCurrentSemesterEntry && Boolean(firstHk2Row?.medium_completed)) ||
      (currentIdxInTrack > 0 && Boolean(prevTrackRow?.advanced_completed));

    const wasAlreadyUnlocked =
      levelCode === 'BASIC'
        ? wasBasicUnlocked
        : levelCode === 'MEDIUM'
          ? wasMediumUnlocked
          : wasAdvancedUnlocked;

    const isJumpAttempt = Boolean(explicitJumpFlag) || !wasAlreadyUnlocked;

    let canJumpUnlock = false;
    if (isJumpAttempt) {
      if (levelCode === 'BASIC') {
        canJumpUnlock = true;
      } else if (levelCode === 'MEDIUM') {
        canJumpUnlock = trackChaptersInOrder.some((ch, idx) => {
          const r = progressMap.get(ch.id);
          const pCh = idx > 0 ? trackChaptersInOrder[idx - 1] : null;
          const pRow = pCh ? progressMap.get(pCh.id) : null;
          const isHk2Entry =
            semesterInfo.semester === 2 && firstHk2Chapter?.id === ch.id;
          return this.isMediumUnlockedForChapter({
            idx,
            row: r,
            prevRow: pRow,
            firstRow,
            firstHk2Row,
            isCurrentSemesterEntry: isHk2Entry,
          });
        });
      }
      // ADVANCED không bao giờ cho phép nhảy chương
    }

    // Nhảy chương bắt buộc đạt > 5.0đ (nghiêm ngặt); luyện chương đã mở giữ mốc >= 5.0đ
    const passed = isJumpAttempt
      ? canJumpUnlock && Number(score) > 5.0
      : Number(score) >= 5.0;
    const jumpUnlocked = isJumpAttempt && passed;

    const nextBasicCompleted =
      Boolean(existing?.basic_completed) || (passed && levelCode === 'BASIC');
    const nextMediumCompleted =
      Boolean(existing?.medium_completed) || (passed && levelCode === 'MEDIUM');
    const nextAdvancedCompleted =
      Boolean(existing?.advanced_completed) || (passed && levelCode === 'ADVANCED');

    const nextBasicManual =
      Boolean(existing?.basic_unlocked_manually) ||
      (jumpUnlocked && levelCode === 'BASIC');
    const nextMediumManual =
      Boolean(existing?.medium_unlocked_manually) ||
      (jumpUnlocked && levelCode === 'MEDIUM');

    const nextBestBasic =
      levelCode === 'BASIC'
        ? Math.max(Number(existing?.basic_best_score ?? 0), Number(score))
        : Number(existing?.basic_best_score ?? 0);
    const nextBestMedium =
      levelCode === 'MEDIUM'
        ? Math.max(Number(existing?.medium_best_score ?? 0), Number(score))
        : Number(existing?.medium_best_score ?? 0);
    const nextBestAdvanced =
      levelCode === 'ADVANCED'
        ? Math.max(Number(existing?.advanced_best_score ?? 0), Number(score))
        : Number(existing?.advanced_best_score ?? 0);

    const crownsEarned =
      (nextBasicCompleted ? 1 : 0) +
      (nextMediumCompleted ? 1 : 0) +
      (nextAdvancedCompleted ? 1 : 0);

    const updated = await this.prisma.studentChapterProgress.upsert({
      where: {
        student_id_subject_grade_chapter_id: {
          student_id: studentProfileId,
          subject: normalizedSubject,
          grade: safeGrade,
          chapter_id: Number(chapterId),
        },
      },
      create: {
        student_id: studentProfileId,
        subject: normalizedSubject,
        grade: safeGrade,
        chapter_id: Number(chapterId),
        track: chapterDef?.track || 'DEFAULT',
        basic_completed: nextBasicCompleted,
        medium_completed: nextMediumCompleted,
        advanced_completed: nextAdvancedCompleted,
        basic_unlocked_manually: nextBasicManual,
        medium_unlocked_manually: nextMediumManual,
        basic_best_score: nextBestBasic,
        medium_best_score: nextBestMedium,
        advanced_best_score: nextBestAdvanced,
        crowns_earned: crownsEarned,
        attempts_count: 1,
        last_practiced_at: new Date(),
      },
      update: {
        track: chapterDef?.track || existing?.track || 'DEFAULT',
        basic_completed: nextBasicCompleted,
        medium_completed: nextMediumCompleted,
        advanced_completed: nextAdvancedCompleted,
        basic_unlocked_manually: nextBasicManual,
        medium_unlocked_manually: nextMediumManual,
        basic_best_score: nextBestBasic,
        medium_best_score: nextBestMedium,
        advanced_best_score: nextBestAdvanced,
        crowns_earned: crownsEarned,
        attempts_count: Number(existing?.attempts_count ?? 0) + 1,
        last_practiced_at: new Date(),
      },
    });

    const canUnlockMediumHere =
      !nextMediumCompleted &&
      ((isEntryChapter && nextBasicCompleted) ||
        (!isEntryChapter && Boolean(prevTrackRow?.medium_completed)));
    const canUnlockAdvancedHere =
      !nextAdvancedCompleted &&
      ((isEntryChapter && nextMediumCompleted) ||
        (!isEntryChapter && Boolean(prevTrackRow?.advanced_completed)));

    return {
      isGuestTrial: false,
      subject: normalizedSubject,
      grade: safeGrade,
      chapterId: Number(chapterId),
      chapterName: chapterDef?.name || `Chương ${chapterId}`,
      shortName: chapterDef?.shortName || `Chương ${chapterId}`,
      track: chapterDef?.track || 'DEFAULT',
      trackLabel: chapterDef?.trackLabel || '',
      levelCompleted: levelCode,
      score: Number(score),
      passed,
      isChapterJump: isJumpAttempt,
      jumpUnlocked,
      crownsEarned: updated.crowns_earned,
      basicCompleted: updated.basic_completed,
      mediumCompleted: updated.medium_completed,
      advancedCompleted: updated.advanced_completed,
      unlockedNextLevel:
        levelCode === 'BASIC' && canUnlockMediumHere
          ? 'MEDIUM'
          : levelCode === 'MEDIUM' && canUnlockAdvancedHere
            ? 'ADVANCED'
            : null,
      nextChapterInTrack: nextChapterInTrack
        ? {
            id: nextChapterInTrack.id,
            name: nextChapterInTrack.name,
            shortName: nextChapterInTrack.shortName,
            track: nextChapterInTrack.track,
            trackLabel: nextChapterInTrack.trackLabel,
            semester: nextChapterInTrack.semester,
          }
        : null,
    };
  }

  /**
   * Lấy bản đồ Lộ trình Chương kiểu Duolingo theo Môn & Lớp:
   * - Mỗi mức độ (BASIC / MEDIUM / ADVANCED) có tiến trình mở khóa chương độc lập:
   *   + Cơ bản: Chương 1 mở sẵn, qua Chương k Cơ bản -> mở Chương k+1 Cơ bản.
   *   + Trung bình: Cổng xuất phát (Chương 1) mở khi qua Chương 1 Cơ bản; sau đó qua Chương k Trung bình -> mở Chương k+1 Trung bình độc lập.
   *   + Nâng cao: Cổng xuất phát (Chương 1) mở khi qua Chương 1 Trung bình; sau đó qua Chương k Nâng cao -> mở Chương k+1 Nâng cao độc lập.
   */
  async getChapterRoadmap(
    userId: string | null,
    subjectSlug?: string,
    gradeQuery?: number,
  ) {
    const normalizedSubject = (subjectSlug || 'toan-hoc').trim().toLowerCase();
    const semesterInfo = getCurrentRealTimeSemester();

    let savedStudentGrade: 10 | 11 | 12 | null = null;
    let needsGradeOnboarding = false;
    let studentProfileId: string | null = null;

    if (userId && userId !== 'guest') {
      const userRecord = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { student_profile: true },
      });
      if (userRecord) {
        savedStudentGrade = parseStudentGradeNumber(
          userRecord.student_profile?.grade_level,
        );
        if (userRecord.role !== 'SUPER_ADMIN') {
          const profile =
            userRecord.student_profile ||
            (await this.getOrInitStudentProfile(userId, undefined));
          if (profile && !(profile as any).isVirtual) {
            studentProfileId = profile.id;
          }
          needsGradeOnboarding = savedStudentGrade === null;
        }
      }
    }

    const requestedGrade = parseStudentGradeNumber(gradeQuery);
    const effectiveGrade: 10 | 11 | 12 = requestedGrade || savedStudentGrade || 12;
    const allChapters = getCurriculumChapters(normalizedSubject, effectiveGrade);

    // Đồng bộ bổ sung từ lịch sử bài nộp cũ nếu học sinh từng làm bài trước khi có bảng StudentChapterProgress
    if (studentProfileId) {
      const existingProgressRows = await this.prisma.studentChapterProgress.findMany({
        where: {
          student_id: studentProfileId,
          subject: normalizedSubject,
          grade: effectiveGrade,
        },
      });

      if (existingProgressRows.length === 0) {
        const pastSubmissions = await this.prisma.examSubmission.findMany({
          where: { student_id: studentProfileId },
          orderBy: { submitted_at: 'asc' },
          take: 80,
        });
        for (const sub of pastSubmissions) {
          const snap: any = sub.snapshot_data || {};
          const snapSubject = String(
            snap.subjectSlug || snap.originalExam?.subjectSlug || '',
          )
            .trim()
            .toLowerCase();
          const snapGrade = Number(snap.grade || snap.originalExam?.grade || 12);
          const snapChapterId = Number(
            snap.chapterId || snap.originalExam?.chapterId || 0,
          );
          const snapMode = String(
            snap.practiceMode || snap.originalExam?.practiceMode || 'TOPIC',
          ).toUpperCase();
          if (
            snapSubject === normalizedSubject &&
            snapGrade === effectiveGrade &&
            snapChapterId > 0 &&
            snapMode !== 'MOCK_EXAM'
          ) {
            const snapLevel = this.normalizeExamLevel(
              snap.level || snap.originalExam?.level || 'BASIC',
            ).code;
            await this.upsertChapterProgressAfterExam({
              studentProfileId,
              subjectSlug: normalizedSubject,
              grade: effectiveGrade,
              chapterId: snapChapterId,
              levelCode: snapLevel,
              score: Number(sub.score ?? 0),
            });
          }
        }
      }
    }

    // Gọi getDiagnosticStatus TRƯỚC khi tải progressRows để nếu học sinh đã làm đánh giá ở khối cao hơn
    // (VD: Lớp 12 -> chuyển sang ôn Lớp 11/10) thì hệ thống tự động kế thừa & mở khóa lộ trình ngay lập tức.
    const diagnosticStatus = await this.getDiagnosticStatus(
      userId,
      normalizedSubject,
      effectiveGrade,
    );

    const progressRows = studentProfileId
      ? await this.prisma.studentChapterProgress.findMany({
          where: {
            student_id: studentProfileId,
            subject: normalizedSubject,
            grade: effectiveGrade,
          },
        })
      : [];

    const progressMap = new Map<number, (typeof progressRows)[number]>();
    for (const row of progressRows) {
      progressMap.set(row.chapter_id, row);
    }

    const trackCodes: CurriculumTrackCode[] =
      normalizedSubject === 'toan-hoc' ? ['TOAN_SO', 'TOAN_HINH'] : ['DEFAULT'];

    const tracks = trackCodes.map((trackCode) => {
      const trackChapters = allChapters
        .filter((c) => c.track === trackCode)
        .sort((a, b) => a.trackOrder - b.trackOrder);

      const firstChapter = trackChapters[0];
      const firstRow = firstChapter ? progressMap.get(firstChapter.id) : null;
      const firstHk2Chapter = trackChapters.find((c) => c.semester === 2);
      const firstHk2Row = firstHk2Chapter
        ? progressMap.get(firstHk2Chapter.id)
        : null;

      const enrichedNodes = trackChapters.map((chapter, idx) => {
        const row = progressMap.get(chapter.id);
        const prevChapter = idx > 0 ? trackChapters[idx - 1] : null;
        const prevRow = prevChapter ? progressMap.get(prevChapter.id) : null;

        const basicCompleted = Boolean(row?.basic_completed);
        const mediumCompleted = Boolean(row?.medium_completed);
        const advancedCompleted = Boolean(row?.advanced_completed);

        const basicManual = Boolean(row?.basic_unlocked_manually);
        const mediumManual = Boolean(row?.medium_unlocked_manually);
        const advancedManual = Boolean(row?.advanced_unlocked_manually);

        const isFirstInTrack = idx === 0;
        const isCurrentSemesterEntry =
          semesterInfo.semester === 2 && firstHk2Chapter?.id === chapter.id;

        // 1. Lộ trình Cơ bản (BASIC): Chương 1 mở sẵn, sau đó đi tiếp theo chuỗi Cơ bản
        const basicUnlocked =
          isFirstInTrack ||
          isCurrentSemesterEntry ||
          basicManual ||
          basicCompleted ||
          Boolean(prevRow?.basic_completed);

        // 2. Lộ trình Trung bình (MEDIUM): Chương 1 cần qua Chương 1 Cơ bản, sau đó đi tiếp độc lập theo chuỗi Trung bình
        const mediumUnlocked = this.isMediumUnlockedForChapter({
          idx,
          row,
          prevRow,
          firstRow,
          firstHk2Row,
          isCurrentSemesterEntry,
        });

        // 3. Lộ trình Nâng cao (ADVANCED): Chương 1 cần qua Chương 1 Trung bình, sau đó đi tiếp độc lập theo chuỗi Nâng cao
        const advancedUnlocked =
          advancedManual ||
          advancedCompleted ||
          (isFirstInTrack && Boolean(firstRow?.medium_completed)) ||
          (isCurrentSemesterEntry && Boolean(firstHk2Row?.medium_completed)) ||
          (idx > 0 && Boolean(prevRow?.advanced_completed));

        const crownsEarned =
          (basicCompleted ? 1 : 0) +
          (mediumCompleted ? 1 : 0) +
          (advancedCompleted ? 1 : 0);

        return {
          ...chapter,
          isUnlocked: basicUnlocked,
          unlockedManually: basicManual,
          isCurrentSemester: chapter.semester === semesterInfo.semester,
          crownsEarned,
          maxCrowns: 3,
          attemptsCount: Number(row?.attempts_count ?? 0),
          lastPracticedAt: row?.last_practiced_at ?? null,
          levels: {
            BASIC: {
              unlocked: basicUnlocked,
              unlockedManually: basicManual,
              completed: basicCompleted,
              bestScore: row && row.basic_best_score > 0 ? row.basic_best_score : null,
              costPoints: EXAM_LEVEL_COSTS.BASIC,
            },
            MEDIUM: {
              unlocked: mediumUnlocked,
              unlockedManually: mediumManual,
              completed: mediumCompleted,
              bestScore: row && row.medium_best_score > 0 ? row.medium_best_score : null,
              costPoints: EXAM_LEVEL_COSTS.MEDIUM,
            },
            ADVANCED: {
              unlocked: advancedUnlocked,
              unlockedManually: advancedManual,
              completed: advancedCompleted,
              bestScore:
                row && row.advanced_best_score > 0 ? row.advanced_best_score : null,
              costPoints: EXAM_LEVEL_COSTS.ADVANCED,
            },
          },
        };
      });

      const resolveLevelFrontierId = (
        lvl: 'BASIC' | 'MEDIUM' | 'ADVANCED',
      ): number | null => {
        const inCurrentSem = enrichedNodes.find(
          (n) =>
            n.levels[lvl].unlocked &&
            n.isCurrentSemester &&
            !n.levels[lvl].completed,
        );
        const anyUnlockedIncomplete = enrichedNodes.find(
          (n) => n.levels[lvl].unlocked && !n.levels[lvl].completed,
        );
        const lastUnlocked = [...enrichedNodes]
          .reverse()
          .find((n) => n.levels[lvl].unlocked);
        return (
          inCurrentSem?.id ||
          anyUnlockedIncomplete?.id ||
          lastUnlocked?.id ||
          enrichedNodes[0]?.id ||
          null
        );
      };

      const frontierByLevel = {
        BASIC: resolveLevelFrontierId('BASIC'),
        MEDIUM: resolveLevelFrontierId('MEDIUM'),
        ADVANCED: resolveLevelFrontierId('ADVANCED'),
      };

      const frontierId = frontierByLevel.BASIC;

      const nodesWithFrontier = enrichedNodes.map((n) => ({
        ...n,
        isFrontier: n.id === frontierId,
      }));

      const totalCrowns = nodesWithFrontier.reduce(
        (acc, n) => acc + n.crownsEarned,
        0,
      );
      const maxCrowns = nodesWithFrontier.length * 3;
      const completedBasicCount = nodesWithFrontier.filter(
        (n) => n.levels.BASIC.completed,
      ).length;
      const completedMediumCount = nodesWithFrontier.filter(
        (n) => n.levels.MEDIUM.completed,
      ).length;
      const completedAdvancedCount = nodesWithFrontier.filter(
        (n) => n.levels.ADVANCED.completed,
      ).length;

      return {
        trackCode,
        trackTitle:
          trackCode === 'TOAN_SO'
            ? 'Toán Số (Đại số – Giải tích & Xác suất)'
            : trackCode === 'TOAN_HINH'
              ? 'Toán Hình (Hình học & Tọa độ)'
              : `Lộ trình Tin học Lớp ${effectiveGrade}`,
        shortTitle:
          trackCode === 'TOAN_SO'
            ? 'Toán Số'
            : trackCode === 'TOAN_HINH'
              ? 'Toán Hình'
              : 'Tin học',
        frontierChapterId: frontierId,
        frontierByLevel,
        totalChapters: nodesWithFrontier.length,
        completedBasicCount,
        completedMediumCount,
        completedAdvancedCount,
        totalCrowns,
        maxCrowns,
        chapters: nodesWithFrontier,
      };
    });

    const totalCrownsAll = tracks.reduce((acc, t) => acc + t.totalCrowns, 0);
    const maxCrownsAll = tracks.reduce((acc, t) => acc + t.maxCrowns, 0);

    return {
      subject: normalizedSubject,
      hasDualMathTracks: normalizedSubject === 'toan-hoc',
      grade: effectiveGrade,
      savedStudentGrade,
      needsGradeOnboarding,
      isAuthenticated: Boolean(studentProfileId),
      diagnosticStatus,
      semesterInfo,
      summary: {
        totalCrowns: totalCrownsAll,
        maxCrowns: maxCrownsAll,
        totalChapters: allChapters.length,
      },
      tracks,
    };
  }

  private isMediumUnlockedForChapter(params: {
    idx: number;
    row: any;
    prevRow: any;
    firstRow: any;
    firstHk2Row: any;
    isCurrentSemesterEntry: boolean;
  }): boolean {
    const { idx, row, prevRow, firstRow, firstHk2Row, isCurrentSemesterEntry } = params;
    return (
      Boolean(row?.medium_unlocked_manually) ||
      Boolean(row?.medium_completed) ||
      (idx === 0 && Boolean(firstRow?.basic_completed)) ||
      (isCurrentSemesterEntry && Boolean(firstHk2Row?.basic_completed)) ||
      (idx > 0 && Boolean(prevRow?.medium_completed))
    );
  }

  /**
   * Mở khóa nhảy cóc tới một chương học sinh đang học thực tế trên lớp ("Nhảy tới chương này") theo đúng mức độ đang xem:
   * - Chỉ cho phép nhảy chương ở mức Cơ bản (BASIC) và Trung bình (MEDIUM).
   * - Mức Nâng cao (ADVANCED / Khó) bắt buộc chinh phục lần lượt từng chương.
   * - Chỉ được nhảy chương khi cấp độ tương ứng đã được mở khóa trên nhánh chuyên đề đó.
   */
  async unlockChapterJump(userId: string, dto: UnlockChapterJumpDto) {
    const profile = await this.getOrInitStudentProfile(userId, dto.grade);
    if ((profile as any).isVirtual) {
      throw new UnauthorizedException('Vui lòng đăng nhập để lưu mở khóa chương.');
    }

    const normalizedSubject = (dto.subject || 'toan-hoc').trim().toLowerCase();
    const safeGrade =
      dto.grade === 10 || dto.grade === 11 || dto.grade === 12 ? dto.grade : 12;
    const targetLevel = this.normalizeExamLevel(dto.level || 'BASIC').code;
    const allChapters = getCurriculumChapters(normalizedSubject, safeGrade);
    const chapterDef = allChapters.find(
      (c) => c.id === Number(dto.chapterId),
    );
    if (!chapterDef) {
      throw new NotFoundException('Không tìm thấy chương này trong chương trình học.');
    }

    if (targetLevel === 'ADVANCED') {
      throw new ForbiddenException(
        'Mức Nâng cao bắt buộc làm lần lượt từng chương, không hỗ trợ nhảy chương.',
      );
    }

    if (targetLevel !== 'BASIC' && targetLevel !== 'MEDIUM') {
      throw new ForbiddenException(
        'Chỉ hỗ trợ nhảy chương ở cấp độ Cơ bản và Trung bình.',
      );
    }

    const progressRows = await this.prisma.studentChapterProgress.findMany({
      where: {
        student_id: profile.id,
        subject: normalizedSubject,
        grade: safeGrade,
      },
    });
    const progressMap = new Map<number, (typeof progressRows)[number]>();
    for (const r of progressRows) progressMap.set(r.chapter_id, r);

    if (targetLevel === 'MEDIUM') {
      const semesterInfo = getCurrentRealTimeSemester();
      const trackChapters = allChapters
        .filter((c) => c.track === chapterDef.track)
        .sort((a, b) => a.trackOrder - b.trackOrder);

      const firstChapter = trackChapters[0];
      const firstRow = firstChapter ? progressMap.get(firstChapter.id) : null;
      const firstHk2Chapter = trackChapters.find((c) => c.semester === 2);
      const firstHk2Row = firstHk2Chapter
        ? progressMap.get(firstHk2Chapter.id)
        : null;

      const trackHasMediumUnlocked = trackChapters.some((ch, idx) => {
        const row = progressMap.get(ch.id);
        const prevCh = idx > 0 ? trackChapters[idx - 1] : null;
        const prevRow = prevCh ? progressMap.get(prevCh.id) : null;
        const isCurrentSemesterEntry =
          semesterInfo.semester === 2 && firstHk2Chapter?.id === ch.id;
        return this.isMediumUnlockedForChapter({
          idx,
          row,
          prevRow,
          firstRow,
          firstHk2Row,
          isCurrentSemesterEntry,
        });
      });

      if (!trackHasMediumUnlocked) {
        throw new ForbiddenException(
          'Bạn mới mở mức Cơ bản ở nhánh này — cần hoàn thành mức Cơ bản để mở khóa mức Trung bình trước khi nhảy chương.',
        );
      }
    }

    // Bắt buộc học sinh phải làm bài thi ở chính chương đó và đạt > 5.0 điểm mới cho mở khóa nhảy chương
    const targetRow = progressMap.get(Number(dto.chapterId));
    const bestScoreAtTarget =
      targetLevel === 'MEDIUM'
        ? Number(targetRow?.medium_best_score ?? 0)
        : Number(targetRow?.basic_best_score ?? 0);

    if (!(bestScoreAtTarget > 5.0)) {
      throw new ForbiddenException(
        'Để nhảy tới chương này, bạn cần làm bài thi kiểm tra của chương này và đạt trên 5.0 điểm (> 5.0đ).',
      );
    }

    const levelManualPatch =
      targetLevel === 'MEDIUM'
        ? { medium_unlocked_manually: true }
        : { basic_unlocked_manually: true };

    const record = await this.prisma.studentChapterProgress.upsert({
      where: {
        student_id_subject_grade_chapter_id: {
          student_id: profile.id,
          subject: normalizedSubject,
          grade: safeGrade,
          chapter_id: Number(dto.chapterId),
        },
      },
      create: {
        student_id: profile.id,
        subject: normalizedSubject,
        grade: safeGrade,
        chapter_id: Number(dto.chapterId),
        track: chapterDef.track || 'DEFAULT',
        ...levelManualPatch,
      },
      update: {
        ...levelManualPatch,
      },
    });

    return {
      unlocked: true,
      subject: normalizedSubject,
      grade: safeGrade,
      level: targetLevel,
      chapterId: record.chapter_id,
      chapterName: chapterDef.name || `Chương ${dto.chapterId}`,
    };
  }

  /**
   * Đồng bộ dữ liệu Khách dùng thử (Tên, Khối lớp, Chương vừa hoàn thành & Bài thi thử)
   * thẳng vào tài khoản PostgreSQL ngay khi học sinh vừa đăng nhập / đăng ký thành công!
   */
  async syncGuestOnboarding(userId: string, dto: SyncGuestOnboardingDto) {
    const userRecord = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { student_profile: true },
    });

    if (!userRecord) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    const safeGrade =
      dto.grade === 10 || dto.grade === 11 || dto.grade === 12 ? dto.grade : 12;
    const gradeLabel = `Lớp ${safeGrade}`;

    // Nếu user chưa có tên hiển thị rõ ràng và có nhập tên lúc làm thử -> cập nhật fullname
    const cleanGuestName = String(dto.fullname || '').trim();
    if (
      cleanGuestName.length >= 2 &&
      (!userRecord.fullname ||
        userRecord.fullname.trim().length < 2 ||
        userRecord.fullname === userRecord.email?.split('@')[0])
    ) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { fullname: cleanGuestName },
      });
    }

    // Đảm bảo có student_profile và cập nhật grade_level nếu chưa có
    const profile = await this.getOrInitStudentProfile(userId, safeGrade);
    if (!(profile as any).isVirtual) {
      const currentParsedGrade = parseStudentGradeNumber(profile.grade_level);
      if (!currentParsedGrade) {
        await this.prisma.studentProfile.update({
          where: { id: profile.id },
          data: { grade_level: gradeLabel },
        });
      }

      // Đồng bộ danh sách chương đã hoàn thành lúc dùng thử
      if (Array.isArray(dto.completedChapters) && dto.completedChapters.length > 0) {
        for (const item of dto.completedChapters) {
          const lvl = this.normalizeExamLevel(item.level || 'BASIC').code;
          await this.upsertChapterProgressAfterExam({
            studentProfileId: profile.id,
            subjectSlug: item.subject || 'toan-hoc',
            grade: Number(item.grade || safeGrade),
            chapterId: Number(item.chapterId || 1),
            levelCode: lvl,
            score: Number(item.score ?? 0),
          });
        }
      }

      // Đồng bộ kết quả bài test đánh giá năng lực của Khách vào StudentSubjectDiagnostic & mở khóa cấp độ
      if (Array.isArray(dto.completedDiagnostics) && dto.completedDiagnostics.length > 0) {
        for (const diag of dto.completedDiagnostics) {
          const normSubj = (diag.subject || 'toan-hoc').trim().toLowerCase();
          const diagGrade =
            Number(diag.grade) === 10 || Number(diag.grade) === 11 || Number(diag.grade) === 12
              ? Number(diag.grade)
              : safeGrade;
          const assignedLevel = String(diag.assignedLevel || 'BASIC').toUpperCase();
          const overallScore = Number(diag.overallScore ?? 0);
          const trackScores =
            diag.trackScores && typeof diag.trackScores === 'object'
              ? diag.trackScores
              : { DEFAULT: overallScore };

          await this.prisma.studentSubjectDiagnostic.upsert({
            where: {
              student_id_subject_grade: {
                student_id: profile.id,
                subject: normSubj,
                grade: diagGrade,
              },
            },
            create: {
              student_id: profile.id,
              subject: normSubj,
              grade: diagGrade,
              assigned_level: assignedLevel,
              overall_score: overallScore,
              track_scores: trackScores,
              bloom_breakdown: diag.bloomBreakdown || {},
              completed_at: diag.completedAt ? new Date(diag.completedAt) : new Date(),
            },
            update: {
              assigned_level: assignedLevel,
              overall_score: overallScore,
              track_scores: trackScores,
              bloom_breakdown: diag.bloomBreakdown || {},
              completed_at: diag.completedAt ? new Date(diag.completedAt) : new Date(),
            },
          });

          await this.unlockChaptersFromTrackLevels(
            profile.id,
            normSubj,
            diagGrade,
            trackScores,
          );
        }
      }

      // Nếu có bài thi thử chi tiết chờ đồng bộ -> lưu vào exam_submissions mà không trừ điểm mở đề
      if (dto.pendingTrialSubmission && typeof dto.pendingTrialSubmission === 'object') {
        try {
          await this.submitExam(userId, {
            ...dto.pendingTrialSubmission,
            deductEntryCost: false,
          });
        } catch (err) {
          console.error('[ExamsService.syncGuestOnboarding] Pending trial sync error:', err);
        }
      }
    }

    const updatedUser = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { student_profile: true },
    });

    return {
      synced: true,
      grade: safeGrade,
      gradeLabel: updatedUser?.student_profile?.grade_level || gradeLabel,
      fullname: updatedUser?.fullname || cleanGuestName,
    };
  }

  /**
   * Kiểm tra học sinh đã làm bài test Đánh giá năng lực cho (subject, grade) chưa.
   * Admin / Giáo viên được miễn ép buộc mặc định.
   */
  async getDiagnosticStatus(
    userId: string | null,
    subjectSlug?: string,
    grade?: number,
    userRole?: string,
  ) {
    const normalizedSubject = (subjectSlug || 'toan-hoc').trim().toLowerCase();
    const safeGrade =
      Number(grade) === 10 || Number(grade) === 11 || Number(grade) === 12
        ? Number(grade)
        : 12;

    const normRole = String(userRole || '').trim().toUpperCase();
    let isPrivileged =
      normRole === 'ADMIN' || normRole === 'SUPER_ADMIN' || normRole === 'TEACHER';

    let studentProfileId: string | null = null;
    if (userId) {
      const userRec = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          role: true,
          student_profile: { select: { id: true, grade_level: true } },
        },
      });
      if (userRec) {
        const dbRole = String(userRec.role || '').toUpperCase();
        if (dbRole === 'ADMIN' || dbRole === 'SUPER_ADMIN' || dbRole === 'TEACHER') {
          isPrivileged = true;
        }
        studentProfileId = userRec.student_profile?.id || null;
      }
    }

    if (isPrivileged) {
      return {
        subject: normalizedSubject,
        grade: safeGrade,
        isAuthenticated: Boolean(userId),
        isPrivileged: true,
        diagnosticCompleted: false,
        diagnosticRequired: false,
        inheritedFromGrade: null,
        diagnosticResult: null,
      };
    }

    if (!studentProfileId) {
      return {
        subject: normalizedSubject,
        grade: safeGrade,
        isAuthenticated: false,
        isPrivileged: false,
        diagnosticCompleted: false,
        diagnosticRequired: true,
        inheritedFromGrade: null,
        diagnosticResult: null,
      };
    }

    const record = await this.prisma.studentSubjectDiagnostic.findUnique({
      where: {
        student_id_subject_grade: {
          student_id: studentProfileId,
          subject: normalizedSubject,
          grade: safeGrade,
        },
      },
    });

    if (record) {
      return {
        subject: normalizedSubject,
        grade: safeGrade,
        isAuthenticated: true,
        isPrivileged: false,
        diagnosticCompleted: true,
        diagnosticRequired: false,
        inheritedFromGrade: null,
        diagnosticResult: {
          assignedLevel: record.assigned_level,
          overallScore: record.overall_score,
          trackScores: record.track_scores,
          bloomBreakdown: record.bloom_breakdown,
          completedAt: record.completed_at,
        },
      };
    }

    // Chỉ yêu cầu làm bài đánh giá mở đầu 1 lần cho mỗi môn học:
    // Nếu đã hoàn thành ở bất kỳ khối lớp nào khác của cùng môn đó:
    // - Khối cao hơn (VD: đã làm Lớp 12 -> chuyển xuống Lớp 11/10): tự động kế thừa cấp độ & mở khóa sẵn lộ trình
    // - Khối thấp hơn (VD: đã làm Lớp 10 -> xem Lớp 11/12): không bật Gate chặn, cho phép tự chọn làm bài test riêng
    const otherRecords = this.prisma.studentSubjectDiagnostic.findMany
      ? await this.prisma.studentSubjectDiagnostic.findMany({
          where: {
            student_id: studentProfileId,
            subject: normalizedSubject,
          },
          orderBy: [{ grade: 'desc' }, { completed_at: 'desc' }],
        })
      : [];

    if (otherRecords.length === 0) {
      return {
        subject: normalizedSubject,
        grade: safeGrade,
        isAuthenticated: true,
        isPrivileged: false,
        diagnosticCompleted: false,
        diagnosticRequired: true,
        inheritedFromGrade: null,
        diagnosticResult: null,
      };
    }

    const higherRecord = otherRecords.find((r) => Number(r.grade) > safeGrade) || null;
    const sourceRecord = higherRecord || otherRecords[0];

    if (higherRecord) {
      const inheritedTrackScores =
        higherRecord.track_scores && typeof higherRecord.track_scores === 'object'
          ? (higherRecord.track_scores as Record<string, number>)
          : { DEFAULT: Number(higherRecord.overall_score ?? 0) };
      try {
        await this.unlockChaptersFromTrackLevels(
          studentProfileId,
          normalizedSubject,
          safeGrade,
          inheritedTrackScores,
        );
      } catch {
        // Không làm gián đoạn trả trạng thái nếu upsert lộ trình gặp lỗi tạm thời
      }
    }

    return {
      subject: normalizedSubject,
      grade: safeGrade,
      isAuthenticated: true,
      isPrivileged: false,
      diagnosticCompleted: Boolean(higherRecord),
      diagnosticRequired: false,
      inheritedFromGrade: Number(sourceRecord.grade),
      diagnosticResult: {
        assignedLevel: sourceRecord.assigned_level,
        overallScore: sourceRecord.overall_score,
        trackScores: sourceRecord.track_scores,
        bloomBreakdown: sourceRecord.bloom_breakdown,
        completedAt: sourceRecord.completed_at,
      },
    };
  }

  /**
   * Bốc ma trận chuẩn 20 câu / 25 phút Đánh giá năng lực theo Học kỳ thực tế, Mạch kiến thức,
   * đủ 4 mức Bloom (4 Nhận biết · 6 Thông hiểu · 6 Vận dụng · 4 Vận dụng cao)
   * và pha đủ 3 định dạng GDPT 2018 (12 Trắc nghiệm · 4 Đúng/Sai 4 ý · 4 Trả lời ngắn):
   * - Toán học: 10 Toán Số (2 NB + 3 TH + 3 VD + 2 VDC) + 10 Toán Hình (2 NB + 3 TH + 3 VD + 2 VDC)
   * - Tin học / môn đơn nhánh: 4 NB + 6 TH + 6 VD + 4 VDC
   */
  private async sampleDiagnosticAssessmentPool(params: {
    subjectGradePool: CachedQuestionPoolMeta[];
    resolvedSubject: string;
    resolvedGrade: number;
    studentProfileId: string | null;
    identitySeed: string;
    wrongQuestionIdSet: Set<string>;
    weakTopicSet: Set<string>;
  }): Promise<{
    eligiblePool: CachedQuestionPoolMeta[];
    sampledMeta: Array<{ id: string; servedEpoch: number }>;
    sections: StructuredPartSpec[];
    sectionMetaByQuestionId: Map<
      string,
      { partIndex: number; partTitle: string; pointsPerQuestion: number }
    >;
  }> {
    const {
      subjectGradePool,
      resolvedSubject,
      resolvedGrade,
      studentProfileId,
      identitySeed,
      wrongQuestionIdSet,
      weakTopicSet,
    } = params;

    const semesterInfo = getCurrentRealTimeSemester();
    const allChapters = getCurriculumChapters(resolvedSubject, resolvedGrade);
    const chapterById = new Map(allChapters.map((c) => [c.id, c]));

    const eligibleChapters =
      semesterInfo.semester === 1
        ? allChapters.filter((c) => c.semester === 1)
        : allChapters;
    const effectiveChapters =
      eligibleChapters.length > 0 ? eligibleChapters : allChapters;
    const eligibleChapterIds = new Set(effectiveChapters.map((c) => c.id));

    const eligiblePool = subjectGradePool.filter(
      (q) => q.chapter_id !== null && eligibleChapterIds.has(Number(q.chapter_id)),
    );
    const fallbackPool = eligiblePool.length > 0 ? eligiblePool : subjectGradePool;

    // 20 câu = 12 SINGLE_CHOICE + 4 TRUE_FALSE + 4 SHORT_ANSWER | 4 NB + 6 TH + 6 VD + 4 VDC
    const buckets: Array<{
      track: CurriculumTrackCode;
      bloom: BloomLevel;
      format: QuestionFormat;
      count: number;
    }> =
      resolvedSubject === 'toan-hoc'
        ? [
            // Toán Số (10 câu: 2 NB, 3 TH, 3 VD, 2 VDC | 6 SC, 2 TF, 2 SA)
            { track: 'TOAN_SO', bloom: BloomLevel.NHAN_BIET, format: QuestionFormat.SINGLE_CHOICE, count: 2 },
            { track: 'TOAN_SO', bloom: BloomLevel.THONG_HIEU, format: QuestionFormat.SINGLE_CHOICE, count: 2 },
            { track: 'TOAN_SO', bloom: BloomLevel.THONG_HIEU, format: QuestionFormat.TRUE_FALSE, count: 1 },
            { track: 'TOAN_SO', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.SINGLE_CHOICE, count: 1 },
            { track: 'TOAN_SO', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.TRUE_FALSE, count: 1 },
            { track: 'TOAN_SO', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.SHORT_ANSWER, count: 1 },
            { track: 'TOAN_SO', bloom: BloomLevel.VAN_DUNG_CAO, format: QuestionFormat.SINGLE_CHOICE, count: 1 },
            { track: 'TOAN_SO', bloom: BloomLevel.VAN_DUNG_CAO, format: QuestionFormat.SHORT_ANSWER, count: 1 },
            // Toán Hình (10 câu: 2 NB, 3 TH, 3 VD, 2 VDC | 6 SC, 2 TF, 2 SA)
            { track: 'TOAN_HINH', bloom: BloomLevel.NHAN_BIET, format: QuestionFormat.SINGLE_CHOICE, count: 2 },
            { track: 'TOAN_HINH', bloom: BloomLevel.THONG_HIEU, format: QuestionFormat.SINGLE_CHOICE, count: 2 },
            { track: 'TOAN_HINH', bloom: BloomLevel.THONG_HIEU, format: QuestionFormat.TRUE_FALSE, count: 1 },
            { track: 'TOAN_HINH', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.SINGLE_CHOICE, count: 1 },
            { track: 'TOAN_HINH', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.TRUE_FALSE, count: 1 },
            { track: 'TOAN_HINH', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.SHORT_ANSWER, count: 1 },
            { track: 'TOAN_HINH', bloom: BloomLevel.VAN_DUNG_CAO, format: QuestionFormat.SINGLE_CHOICE, count: 1 },
            { track: 'TOAN_HINH', bloom: BloomLevel.VAN_DUNG_CAO, format: QuestionFormat.SHORT_ANSWER, count: 1 },
          ]
        : [
            // Môn đơn nhánh / Tin học (20 câu: 4 NB, 6 TH, 6 VD, 4 VDC | 12 SC, 4 TF, 4 SA)
            { track: 'DEFAULT', bloom: BloomLevel.NHAN_BIET, format: QuestionFormat.SINGLE_CHOICE, count: 4 },
            { track: 'DEFAULT', bloom: BloomLevel.THONG_HIEU, format: QuestionFormat.SINGLE_CHOICE, count: 4 },
            { track: 'DEFAULT', bloom: BloomLevel.THONG_HIEU, format: QuestionFormat.TRUE_FALSE, count: 2 },
            { track: 'DEFAULT', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.SINGLE_CHOICE, count: 2 },
            { track: 'DEFAULT', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.TRUE_FALSE, count: 2 },
            { track: 'DEFAULT', bloom: BloomLevel.VAN_DUNG, format: QuestionFormat.SHORT_ANSWER, count: 2 },
            { track: 'DEFAULT', bloom: BloomLevel.VAN_DUNG_CAO, format: QuestionFormat.SINGLE_CHOICE, count: 2 },
            { track: 'DEFAULT', bloom: BloomLevel.VAN_DUNG_CAO, format: QuestionFormat.SHORT_ANSWER, count: 2 },
          ];

    const adjacentBlooms: Record<BloomLevel, BloomLevel[]> = {
      [BloomLevel.NHAN_BIET]: [BloomLevel.THONG_HIEU, BloomLevel.VAN_DUNG, BloomLevel.VAN_DUNG_CAO],
      [BloomLevel.THONG_HIEU]: [BloomLevel.VAN_DUNG, BloomLevel.NHAN_BIET, BloomLevel.VAN_DUNG_CAO],
      [BloomLevel.VAN_DUNG]: [BloomLevel.VAN_DUNG_CAO, BloomLevel.THONG_HIEU, BloomLevel.NHAN_BIET],
      [BloomLevel.VAN_DUNG_CAO]: [BloomLevel.VAN_DUNG, BloomLevel.THONG_HIEU, BloomLevel.NHAN_BIET],
    };

    const metaById = new Map<string, CachedQuestionPoolMeta>();
    for (const item of subjectGradePool) {
      metaById.set(item.id, item);
    }

    const pickedIdSet = new Set<string>();
    const rawSampledMeta: Array<{ id: string; servedEpoch: number }> = [];

    for (const bucket of buckets) {
      const matchTrack = (chId: number | null) => {
        if (bucket.track === 'DEFAULT') return true;
        const ch = chId !== null ? chapterById.get(Number(chId)) : undefined;
        return ch?.track === bucket.track;
      };
      const matchFmt = (q: CachedQuestionPoolMeta) =>
        (q.question_format || QuestionFormat.SINGLE_CHOICE) === bucket.format;

      const tier1ExactSemFmtBloom = fallbackPool.filter(
        (q) =>
          !pickedIdSet.has(q.id) &&
          matchTrack(q.chapter_id) &&
          q.bloom_level === bucket.bloom &&
          matchFmt(q),
      );
      const tier2AllChFmtBloom = subjectGradePool.filter(
        (q) =>
          !pickedIdSet.has(q.id) &&
          matchTrack(q.chapter_id) &&
          q.bloom_level === bucket.bloom &&
          matchFmt(q),
      );
      const tier3TrackFmtAdjacentBloom = subjectGradePool.filter(
        (q) =>
          !pickedIdSet.has(q.id) &&
          matchTrack(q.chapter_id) &&
          matchFmt(q) &&
          q.bloom_level !== null &&
          adjacentBlooms[bucket.bloom].slice(0, 1).includes(q.bloom_level),
      );
      const tier4TrackAnyBloomFmt = subjectGradePool.filter(
        (q) => !pickedIdSet.has(q.id) && matchTrack(q.chapter_id) && matchFmt(q),
      );
      // Nếu kho của khối/môn chưa đủ định dạng TF/SA thì vẫn ưu tiên giữ đúng mức độ khó Bloom trước!
      const tier5ExactBloomAnyFmt = fallbackPool.filter(
        (q) =>
          !pickedIdSet.has(q.id) &&
          matchTrack(q.chapter_id) &&
          q.bloom_level === bucket.bloom,
      );
      const tier6AllChExactBloomAnyFmt = subjectGradePool.filter(
        (q) =>
          !pickedIdSet.has(q.id) &&
          matchTrack(q.chapter_id) &&
          q.bloom_level === bucket.bloom,
      );
      const tier7TrackAny = fallbackPool.filter(
        (q) => !pickedIdSet.has(q.id) && matchTrack(q.chapter_id),
      );
      const tier8Remaining = subjectGradePool.filter((q) => !pickedIdSet.has(q.id));

      const bucketPool =
        tier1ExactSemFmtBloom.length >= bucket.count
          ? tier1ExactSemFmtBloom
          : tier2AllChFmtBloom.length >= bucket.count
            ? tier2AllChFmtBloom
            : tier3TrackFmtAdjacentBloom.length >= bucket.count
              ? [...tier2AllChFmtBloom, ...tier3TrackFmtAdjacentBloom]
              : tier4TrackAnyBloomFmt.length >= bucket.count
                ? [...tier2AllChFmtBloom, ...tier4TrackAnyBloomFmt]
                : tier5ExactBloomAnyFmt.length >= bucket.count
                  ? [...tier4TrackAnyBloomFmt, ...tier5ExactBloomAnyFmt]
                  : tier6AllChExactBloomAnyFmt.length >= bucket.count
                    ? [...tier4TrackAnyBloomFmt, ...tier6AllChExactBloomAnyFmt]
                    : [
                        ...tier1ExactSemFmtBloom,
                        ...tier4TrackAnyBloomFmt,
                        ...tier5ExactBloomAnyFmt,
                        ...tier7TrackAny,
                        ...tier8Remaining,
                      ];

      const dedupedPool = Array.from(
        new Map(bucketPool.map((item) => [item.id, item])).values(),
      );

      const sampled = await this.sampleAdaptivePoolWithCursor({
        pool: dedupedPool,
        targetCount: bucket.count,
        studentProfileId,
        identitySeed,
        poolKey: `${resolvedSubject}:g${resolvedGrade}:DIAG20:${bucket.track}:${bucket.bloom}:${bucket.format}`,
        wrongQuestionIdSet,
        weakTopicSet,
      });

      for (const item of sampled) {
        if (!pickedIdSet.has(item.id)) {
          pickedIdSet.add(item.id);
          rawSampledMeta.push(item);
        }
      }
    }

    // Sắp xếp lại thành 3 Phần chuẩn GDPT 2018 (Trắc nghiệm -> Đúng/Sai -> Trả lời ngắn),
    // trong mỗi phần tăng dần độ khó Bloom (NB -> TH -> VD -> VDC)
    const bloomRank: Record<string, number> = {
      NHAN_BIET: 1,
      THONG_HIEU: 2,
      VAN_DUNG: 3,
      VAN_DUNG_CAO: 4,
    };
    const sortByBloom = (a: { id: string }, b: { id: string }) =>
      (bloomRank[String(metaById.get(a.id)?.bloom_level || 'THONG_HIEU')] || 2) -
      (bloomRank[String(metaById.get(b.id)?.bloom_level || 'THONG_HIEU')] || 2);

    const part1Items = rawSampledMeta
      .filter((m) => {
        const f = metaById.get(m.id)?.question_format || QuestionFormat.SINGLE_CHOICE;
        return f !== QuestionFormat.TRUE_FALSE && f !== QuestionFormat.SHORT_ANSWER;
      })
      .sort(sortByBloom);
    const part2Items = rawSampledMeta
      .filter((m) => metaById.get(m.id)?.question_format === QuestionFormat.TRUE_FALSE)
      .sort(sortByBloom);
    const part3Items = rawSampledMeta
      .filter((m) => metaById.get(m.id)?.question_format === QuestionFormat.SHORT_ANSWER)
      .sort(sortByBloom);

    const sampledMeta = [...part1Items, ...part2Items, ...part3Items];

    // Chuẩn hóa điểm mỗi phần sao cho tổng đúng 10.0 điểm (12×0.25 + 4×1.0 + 4×0.75 = 10.0)
    const rawWeight = (fmt: QuestionFormat) =>
      fmt === QuestionFormat.TRUE_FALSE
        ? 1.0
        : fmt === QuestionFormat.SHORT_ANSWER
          ? 0.75
          : 0.25;
    const rawTotalWeight =
      part1Items.length * rawWeight(QuestionFormat.SINGLE_CHOICE) +
      part2Items.length * rawWeight(QuestionFormat.TRUE_FALSE) +
      part3Items.length * rawWeight(QuestionFormat.SHORT_ANSWER);
    const scaleFactor = rawTotalWeight > 0 ? 10 / rawTotalWeight : 1;

    const sections: StructuredPartSpec[] = [];
    const sectionMetaByQuestionId = new Map<
      string,
      { partIndex: number; partTitle: string; pointsPerQuestion: number }
    >();

    const roman = ['I', 'II', 'III'];
    const partGroups: Array<{
      format: QuestionFormat;
      label: string;
      items: Array<{ id: string; servedEpoch: number }>;
    }> = [
      { format: QuestionFormat.SINGLE_CHOICE, label: 'Trắc nghiệm nhiều phương án lựa chọn', items: part1Items },
      { format: QuestionFormat.TRUE_FALSE, label: 'Trắc nghiệm Đúng / Sai (4 ý a-b-c-d)', items: part2Items },
      { format: QuestionFormat.SHORT_ANSWER, label: 'Trả lời ngắn', items: part3Items },
    ];

    for (const grp of partGroups) {
      if (grp.items.length === 0) continue;
      const pIdx = sections.length + 1;
      const pts = Number((rawWeight(grp.format) * scaleFactor).toFixed(4));
      const partTitle = `Phần ${roman[pIdx - 1] || pIdx}. ${grp.label} (${grp.items.length} câu)`;
      sections.push({
        format: grp.format,
        count: grp.items.length,
        pointsPerQuestion: pts,
        partTitle,
      });
      for (const item of grp.items) {
        sectionMetaByQuestionId.set(item.id, {
          partIndex: pIdx,
          partTitle,
          pointsPerQuestion: pts,
        });
      }
    }

    return {
      eligiblePool: fallbackPool,
      sampledMeta,
      sections,
      sectionMetaByQuestionId,
    };
  }

  /**
   * Chấm tách nhánh + Bloom cho bài thi Chẩn đoán năng lực (ASSESSMENT),
   * lưu vào `StudentSubjectDiagnostic` và tự động mở khóa cấp độ phù hợp trong `StudentChapterProgress`.
   */
  private async applyDiagnosticResult(params: {
    studentProfileId: string | null;
    subjectSlug: string;
    grade: number;
    overallScore: number;
    details: any[];
    snapshotData: any;
  }) {
    const { studentProfileId, subjectSlug, grade, overallScore, details, snapshotData } = params;
    const normalizedSubject = (subjectSlug || 'toan-hoc').trim().toLowerCase();
    const safeGrade = grade === 10 || grade === 11 || grade === 12 ? grade : 12;

    const chapters = getCurriculumChapters(normalizedSubject, safeGrade);
    const chapterById = new Map(chapters.map((c) => [c.id, c]));

    const detailByQid = new Map<string, any>();
    for (const d of details || []) {
      if (d?.questionId) detailByQid.set(String(d.questionId), d);
    }

    const origQuestions: any[] = Array.isArray(snapshotData?.originalExam?.questions)
      ? snapshotData.originalExam.questions
      : Array.isArray(snapshotData?.questions)
        ? snapshotData.questions
        : [];

    const trackStats: Record<string, { correct: number; total: number }> =
      normalizedSubject === 'toan-hoc'
        ? { TOAN_SO: { correct: 0, total: 0 }, TOAN_HINH: { correct: 0, total: 0 } }
        : { DEFAULT: { correct: 0, total: 0 } };

    const bloomStats: Record<string, { correct: number; total: number }> = {
      NHAN_BIET: { correct: 0, total: 0 },
      THONG_HIEU: { correct: 0, total: 0 },
      VAN_DUNG: { correct: 0, total: 0 },
      VAN_DUNG_CAO: { correct: 0, total: 0 },
    };

    const sourceList = origQuestions.length > 0 ? origQuestions : details || [];
    for (const q of sourceList) {
      const qId = String(q?.id || q?.questionId || '');
      const chId = Number(q?.chapterId || q?.chapter_id || 1);
      const matchedDetail = qId ? detailByQid.get(qId) : undefined;
      const isCorrect =
        matchedDetail !== undefined ? Boolean(matchedDetail.isCorrect) : Boolean(q?.isCorrect);

      const resolvedTrack: string =
        q?.track ||
        chapterById.get(chId)?.track ||
        (normalizedSubject === 'toan-hoc' ? 'TOAN_SO' : 'DEFAULT');
      if (!trackStats[resolvedTrack]) {
        trackStats[resolvedTrack] = { correct: 0, total: 0 };
      }
      trackStats[resolvedTrack].total += 1;
      if (isCorrect) trackStats[resolvedTrack].correct += 1;

      const rawBloom = String(
        q?.bloomLevel ||
          matchedDetail?.bloomLevel ||
          (q?.difficulty === 'EASY'
            ? 'NHAN_BIET'
            : q?.difficulty === 'VERY_HARD'
              ? 'VAN_DUNG_CAO'
              : q?.difficulty === 'HARD'
                ? 'VAN_DUNG'
                : 'THONG_HIEU'),
      ).toUpperCase();
      const bloomKey =
        rawBloom === 'NHAN_BIET' ||
        rawBloom === 'THONG_HIEU' ||
        rawBloom === 'VAN_DUNG' ||
        rawBloom === 'VAN_DUNG_CAO'
          ? rawBloom
          : 'VAN_DUNG';
      bloomStats[bloomKey].total += 1;
      if (isCorrect) bloomStats[bloomKey].correct += 1;
    }

    const trackScores: Record<string, number> = {};
    for (const [trackKey, stat] of Object.entries(trackStats)) {
      trackScores[trackKey] =
        stat.total > 0
          ? Number(((stat.correct / stat.total) * 10).toFixed(2))
          : overallScore;
    }

    const assignedLevel: 'BASIC' | 'MEDIUM' | 'ADVANCED' =
      overallScore >= 8.0 ? 'ADVANCED' : overallScore >= 5.0 ? 'MEDIUM' : 'BASIC';

    let diagnosticId: string | null = null;
    if (studentProfileId) {
      const saved = await this.prisma.studentSubjectDiagnostic.upsert({
        where: {
          student_id_subject_grade: {
            student_id: studentProfileId,
            subject: normalizedSubject,
            grade: safeGrade,
          },
        },
        create: {
          student_id: studentProfileId,
          subject: normalizedSubject,
          grade: safeGrade,
          assigned_level: assignedLevel,
          overall_score: overallScore,
          track_scores: trackScores,
          bloom_breakdown: bloomStats,
          completed_at: new Date(),
        },
        update: {
          assigned_level: assignedLevel,
          overall_score: overallScore,
          track_scores: trackScores,
          bloom_breakdown: bloomStats,
          completed_at: new Date(),
        },
      });
      diagnosticId = saved.id;

      await this.unlockChaptersFromTrackLevels(
        studentProfileId,
        normalizedSubject,
        safeGrade,
        trackScores,
      );
    }

    return {
      diagnosticId,
      subject: normalizedSubject,
      grade: safeGrade,
      assignedLevel,
      overallScore,
      trackScores,
      bloomBreakdown: bloomStats,
      completedAt: new Date().toISOString(),
    };
  }

  /**
   * Tự động mở khóa cấp độ Trung bình / Nâng cao trên các chương thuộc Học kỳ hiện tại dựa vào điểm từng nhánh
   */
  private async unlockChaptersFromTrackLevels(
    studentProfileId: string,
    normalizedSubject: string,
    safeGrade: number,
    trackScores: Record<string, number>,
  ) {
    const semesterInfo = getCurrentRealTimeSemester();
    const chapters = getCurriculumChapters(normalizedSubject, safeGrade);

    for (const ch of chapters) {
      const branchScore =
        Number(
          trackScores[ch.track] ??
            trackScores.DEFAULT ??
            Object.values(trackScores)[0] ??
            0,
        ) || 0;

      const unlockMedium = branchScore >= 5.0;
      const unlockAdvanced = branchScore >= 8.0;
      if (!unlockMedium && !unlockAdvanced) continue;

      // Chỉ mở khóa sẵn cho các chương từ Học kỳ hiện tại trở về trước (hoặc chương đầu mỗi nhánh)
      const inCurrentWindow =
        semesterInfo.semester === 2 || ch.semester === 1 || ch.trackOrder === 1;
      if (!inCurrentWindow) continue;

      await this.prisma.studentChapterProgress.upsert({
        where: {
          student_id_subject_grade_chapter_id: {
            student_id: studentProfileId,
            subject: normalizedSubject,
            grade: safeGrade,
            chapter_id: ch.id,
          },
        },
        create: {
          student_id: studentProfileId,
          subject: normalizedSubject,
          grade: safeGrade,
          chapter_id: ch.id,
          track: ch.track,
          basic_unlocked_manually: ch.trackOrder === 1,
          medium_unlocked_manually: unlockMedium,
          advanced_unlocked_manually: unlockAdvanced,
        },
        update: {
          ...(unlockMedium ? { medium_unlocked_manually: true } : {}),
          ...(unlockAdvanced ? { advanced_unlocked_manually: true } : {}),
        },
      });
    }
  }

  private normalizeQuestionFormat(rawFormat?: string): QuestionFormat {
    const normalized = String(rawFormat || 'SINGLE_CHOICE').toUpperCase();
    if (normalized === 'TRUE_FALSE_GROUP' || normalized === 'TRUE_FALSE') {
      return QuestionFormat.TRUE_FALSE;
    }
    if (normalized === 'MULTIPLE_CHOICE' || normalized === 'MULTI_CHOICE') {
      return QuestionFormat.MULTI_CHOICE;
    }
    if (normalized === 'SHORT_ANSWER' || normalized === 'FILL_BLANK') {
      return QuestionFormat.SHORT_ANSWER;
    }
    return QuestionFormat.SINGLE_CHOICE;
  }

  // ============================================================================
  // QUESTION BUG REPORTS (Báo cáo sai sót câu hỏi từ phòng thi - PostgreSQL)
  // ============================================================================

  private readonly issueTypeLabelMap: Record<QuestionIssueType, string> = {
    WRONG_ANSWER: 'Sai đáp án chuẩn',
    KATEX_ERROR: 'Lỗi công thức KaTeX / Hiển thị',
    TYPO_CONTENT: 'Lỗi chính tả / Đề bài thiếu dữ kiện',
    MATRIX_MISMATCH: 'Độ khó không khớp ma trận Bloom',
    OTHER: 'Vấn đề khảo thí khác',
  };

  private formatQuestionBugReport(row: any) {
    const issueType = (row.issue_type || 'OTHER') as QuestionIssueType;
    return {
      id: row.id,
      questionId: row.question_id,
      questionTitle: row.question_title,
      subjectName: row.subject_name || 'Toán Học',
      questionSnippet: row.question_snippet || undefined,
      issueType,
      issueTypeLabel:
        row.issue_type_label || this.issueTypeLabelMap[issueType] || 'Vấn đề khảo thí khác',
      description: row.description,
      reportedAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      studentName: row.reporter?.fullname || row.reporter_name || 'Học sinh luyện thi',
      reporterId: row.reporter_id || null,
      status: row.status as 'PENDING' | 'RESOLVED',
      adminNote: row.admin_note || null,
      resolvedAt:
        row.resolved_at instanceof Date ? row.resolved_at.toISOString() : row.resolved_at || null,
      resolvedByName: row.resolved_by?.fullname || null,
    };
  }

  private assertCanModerateBugReports(authUser: AuthenticatedExamUser | null) {
    if (!authUser) {
      throw new UnauthorizedException(
        'Vui lòng đăng nhập với quyền Quản trị viên hoặc Giáo viên để duyệt / xóa báo cáo.',
      );
    }
    const allowedRoles = [
      'SUPER_ADMIN',
      'ADMIN',
      'TEACHER',
      'PRINCIPAL',
      'VICE_PRINCIPAL',
      'HEAD_OF_DEPARTMENT',
      'STAFF',
    ];
    const hasPermission =
      allowedRoles.includes(authUser.role) ||
      authUser.isTeacher ||
      authUser.schoolRoles.some((r) => allowedRoles.includes(r.toUpperCase()));

    if (!hasPermission) {
      throw new ForbiddenException(
        'Chỉ Quản trị viên hoặc Giáo viên mới có quyền duyệt / xóa báo cáo sai sót câu hỏi.',
      );
    }
  }

  private async resolveExistingUserId(candidateId?: string | null): Promise<string | null> {
    if (!candidateId) return null;
    const found = await this.prisma.user.findUnique({
      where: { id: candidateId },
      select: { id: true },
    });
    return found?.id || null;
  }

  async createQuestionBugReport(
    authUser: AuthenticatedExamUser | null,
    dto: CreateQuestionBugReportDto,
  ) {
    const reporterId = await this.resolveExistingUserId(authUser?.id);
    const issueType = dto.issueType as QuestionIssueType;
    const issueTypeLabel =
      dto.issueTypeLabel?.trim() || this.issueTypeLabelMap[issueType] || 'Vấn đề khảo thí khác';

    const created = await this.prisma.questionBugReport.create({
      data: {
        question_id: dto.questionId.trim(),
        question_title: dto.questionTitle.trim(),
        subject_name: dto.subjectName?.trim() || 'Toán Học',
        question_snippet: dto.questionContentSnippet?.trim() || null,
        issue_type: issueType,
        issue_type_label: issueTypeLabel,
        description:
          dto.description?.trim() || 'Học sinh báo cáo lỗi đề thi từ phòng thi khảo thí.',
        reporter_id: reporterId,
        reporter_name:
          dto.studentName?.trim() || authUser?.fullname?.trim() || 'Học sinh luyện thi',
        status: QuestionBugReportStatus.PENDING,
      },
      include: {
        reporter: { select: { id: true, fullname: true } },
        resolved_by: { select: { id: true, fullname: true } },
      },
    });

    return this.formatQuestionBugReport(created);
  }

  async listQuestionBugReports(params: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Number.isFinite(params.page) && (params.page ?? 0) > 0 ? Number(params.page) : 1;
    const limit =
      Number.isFinite(params.limit) && (params.limit ?? 0) > 0
        ? Math.min(Number(params.limit), 200)
        : 100;
    const skip = (page - 1) * limit;

    const where: any = {};
    const normStatus = String(params.status || '').trim().toUpperCase();
    if (normStatus === 'PENDING' || normStatus === 'RESOLVED') {
      where.status = normStatus as QuestionBugReportStatus;
    }

    const q = params.search?.trim();
    if (q) {
      where.OR = [
        { question_title: { contains: q, mode: 'insensitive' } },
        { subject_name: { contains: q, mode: 'insensitive' } },
        { issue_type_label: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { reporter_name: { contains: q, mode: 'insensitive' } },
        { question_id: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [rows, total, pendingCount, resolvedCount] = await Promise.all([
      this.prisma.questionBugReport.findMany({
        where,
        orderBy: [{ status: 'asc' }, { created_at: 'desc' }],
        skip,
        take: limit,
        include: {
          reporter: { select: { id: true, fullname: true } },
          resolved_by: { select: { id: true, fullname: true } },
        },
      }),
      this.prisma.questionBugReport.count({ where }),
      this.prisma.questionBugReport.count({ where: { status: QuestionBugReportStatus.PENDING } }),
      this.prisma.questionBugReport.count({ where: { status: QuestionBugReportStatus.RESOLVED } }),
    ]);

    return {
      items: rows.map((row) => this.formatQuestionBugReport(row)),
      total,
      pendingCount,
      resolvedCount,
      page,
      limit,
    };
  }

  async updateQuestionBugReportStatus(
    id: string,
    authUser: AuthenticatedExamUser | null,
    dto: UpdateQuestionBugReportStatusDto,
  ) {
    this.assertCanModerateBugReports(authUser);

    const existing = await this.prisma.questionBugReport.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy báo cáo câu hỏi với mã ${id}`);
    }

    const nextStatus = dto.status as QuestionBugReportStatus;
    const isResolved = nextStatus === QuestionBugReportStatus.RESOLVED;
    const resolverId = isResolved ? await this.resolveExistingUserId(authUser?.id) : null;

    const updated = await this.prisma.questionBugReport.update({
      where: { id },
      data: {
        status: nextStatus,
        admin_note: dto.adminNote !== undefined ? dto.adminNote.trim() || null : existing.admin_note,
        resolved_by_id: isResolved ? resolverId : null,
        resolved_at: isResolved ? new Date() : null,
      },
      include: {
        reporter: { select: { id: true, fullname: true } },
        resolved_by: { select: { id: true, fullname: true } },
      },
    });

    return this.formatQuestionBugReport(updated);
  }

  async deleteQuestionBugReport(id: string, authUser: AuthenticatedExamUser | null) {
    this.assertCanModerateBugReports(authUser);

    const existing = await this.prisma.questionBugReport.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy báo cáo câu hỏi với mã ${id}`);
    }

    await this.prisma.questionBugReport.delete({ where: { id } });
    return { id, deleted: true };
  }
}
