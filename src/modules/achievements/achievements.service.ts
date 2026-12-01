import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

export interface TierTaskConfig {
  id: string;
  label: string;
  target: number;
}

export interface TierConfig {
  code: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  rule_type: string;
  threshold: number;
  reward_diamonds: number;
  reward_type: 'LIGHTNING' | 'GEM';
  reward_amount: number;
  badge_title: string;
  order: number;
  tasks: TierTaskConfig[];
}

export const FIVE_TIERS_CONFIG: Record<string, TierConfig> = {
  TIER_BRONZE: {
    code: 'TIER_BRONZE',
    title: 'Thành Tựu Đồng',
    description:
      'Hoàn thành 1 trong các điều kiện: Đăng nhập lần đầu, hoặc Hoàn thành bài học đầu tiên, hoặc Đăng bài viết diễn đàn đầu tiên.',
    icon: '🥉',
    category: 'TIER',
    rule_type: 'TIER_BRONZE',
    threshold: 1,
    reward_diamonds: 0,
    reward_type: 'LIGHTNING',
    reward_amount: 2,
    badge_title: 'Tân Binh Học Đường',
    order: 1,
    tasks: [
      { id: 'LOGIN', label: 'Đăng nhập lần đầu', target: 1 },
      { id: 'LESSON', label: 'Hoàn thành bài học đầu tiên', target: 1 },
      { id: 'FORUM_POST', label: 'Đăng bài trên diễn đàn đầu tiên', target: 1 },
    ],
  },
  TIER_SILVER: {
    code: 'TIER_SILVER',
    title: 'Thành Tựu Bạc',
    description:
      'Hoàn thành 1 trong các điều kiện: Hoàn thành 7 bài giải, hoặc Đăng 2 bài viết diễn đàn, hoặc Học liên tục 3 ngày.',
    icon: '🥈',
    category: 'TIER',
    rule_type: 'TIER_SILVER',
    threshold: 1,
    reward_diamonds: 0,
    reward_type: 'LIGHTNING',
    reward_amount: 5,
    badge_title: 'Học Sinh Chuyên Cần',
    order: 2,
    tasks: [
      { id: 'SOLUTIONS', label: 'Hoàn thành 7 bài giải', target: 7 },
      { id: 'FORUM_POSTS', label: 'Đăng 2 bài viết diễn đàn', target: 2 },
      { id: 'STREAK', label: 'Học liên tục 3 ngày', target: 3 },
    ],
  },
  TIER_GOLD: {
    code: 'TIER_GOLD',
    title: 'Thành Tựu Vàng',
    description:
      'Hoàn thành 1 trong các điều kiện: Hoàn thành 15 bài giải, hoặc Đạt điểm ≥ 8 bài kiểm tra, hoặc Học liên tục 7 ngày.',
    icon: '🥇',
    category: 'TIER',
    rule_type: 'TIER_GOLD',
    threshold: 1,
    reward_diamonds: 2,
    reward_type: 'GEM',
    reward_amount: 2,
    badge_title: 'Chiến Binh Xuất Sắc',
    order: 3,
    tasks: [
      { id: 'SOLUTIONS', label: 'Hoàn thành 15 bài giải', target: 15 },
      { id: 'HIGH_SCORE_8', label: 'Đạt điểm ≥ 8 bài kiểm tra', target: 1 },
      { id: 'STREAK', label: 'Học liên tục 7 ngày', target: 7 },
    ],
  },
  TIER_PLATINUM: {
    code: 'TIER_PLATINUM',
    title: 'Thành Tựu Bạch Kim',
    description:
      'Hoàn thành 1 trong các điều kiện: Hoàn thành 20 bài giải, hoặc Đăng 7 bài viết diễn đàn, hoặc Học liên tục 20 ngày.',
    icon: '💠',
    category: 'TIER',
    rule_type: 'TIER_PLATINUM',
    threshold: 1,
    reward_diamonds: 2,
    reward_type: 'GEM',
    reward_amount: 2,
    badge_title: 'Bậc Thầy Tri Thức',
    order: 4,
    tasks: [
      { id: 'SOLUTIONS', label: 'Hoàn thành 20 bài giải', target: 20 },
      { id: 'FORUM_POSTS', label: 'Đăng 7 bài viết diễn đàn', target: 7 },
      { id: 'STREAK', label: 'Học liên tục 20 ngày', target: 20 },
    ],
  },
  TIER_LEGENDARY: {
    code: 'TIER_LEGENDARY',
    title: 'Thành Tựu Huyền Thoại',
    description:
      'Hoàn thành 1 trong các điều kiện: Hoàn thành 30 bài giải, hoặc Học liên tục 30 ngày, hoặc Đạt Top 1 bảng xếp hạng đầu tiên.',
    icon: '👑',
    category: 'TIER',
    rule_type: 'TIER_LEGENDARY',
    threshold: 1,
    reward_diamonds: 3,
    reward_type: 'GEM',
    reward_amount: 3,
    badge_title: 'Huyền Thoại Schoolify',
    order: 5,
    tasks: [
      { id: 'SOLUTIONS', label: 'Hoàn thành 30 bài giải', target: 30 },
      { id: 'STREAK', label: 'Học liên tục 30 ngày', target: 30 },
      {
        id: 'TOP1_LEADERBOARD',
        label: 'Đạt Top 1 bảng xếp hạng đầu tiên',
        target: 1,
      },
    ],
  },
};

export const DEFAULT_ACHIEVEMENT_CATALOG = [
  ...Object.values(FIVE_TIERS_CONFIG).map((t) => ({
    code: t.code,
    title: t.title,
    description: t.description,
    icon: t.icon,
    category: t.category,
    rule_type: t.rule_type,
    threshold: t.threshold,
    reward_diamonds: t.reward_diamonds,
  })),
  {
    code: 'FIRST_EXAM',
    title: 'Bước Chân Đầu Tiên',
    description: 'Hoàn thành bài luyện thi K-12 đầu tiên trên hệ thống.',
    icon: '🚀',
    category: 'EXAM',
    rule_type: 'EXAM_COUNT',
    threshold: 1,
    reward_diamonds: 5,
  },
  {
    code: 'EXAM_VETERAN_10',
    title: 'Chiến Binh Luyện Đề',
    description: 'Hoàn thành 10 bài luyện thi bất kỳ.',
    icon: '⚔️',
    category: 'EXAM',
    rule_type: 'EXAM_COUNT',
    threshold: 10,
    reward_diamonds: 20,
  },
  {
    code: 'EXAM_MASTER_50',
    title: 'Bậc Thầy Khảo Thí',
    description: 'Hoàn thành 50 bài luyện thi trên Schoolify.',
    icon: '👑',
    category: 'EXAM',
    rule_type: 'EXAM_COUNT',
    threshold: 50,
    reward_diamonds: 60,
  },
  {
    code: 'HIGH_SCORER_5',
    title: 'Phong Độ Vững Vàng',
    description: 'Đạt từ 8.5 điểm trở lên ở 5 bài thi.',
    icon: '🌟',
    category: 'SCORE',
    rule_type: 'HIGH_SCORE_COUNT',
    threshold: 5,
    reward_diamonds: 25,
  },
  {
    code: 'PERFECT_TEN',
    title: 'Điểm 10 Tuyệt Đối',
    description: 'Chinh phục ít nhất 1 bài thi đạt 10/10 điểm.',
    icon: '💯',
    category: 'SCORE',
    rule_type: 'PERFECT_SCORE',
    threshold: 1,
    reward_diamonds: 30,
  },
  {
    code: 'DAILY_STREAK_7',
    title: 'Chuyên Cần 7 Ngày',
    description: 'Điểm danh nhận Tia Sáng đủ 7 lần.',
    icon: '🔥',
    category: 'STREAK',
    rule_type: 'DAILY_CLAIM',
    threshold: 7,
    reward_diamonds: 15,
  },
  {
    code: 'FORUM_HELPER_5',
    title: 'Người Bạn Đồng Hành',
    description: 'Đóng góp 5 lời giải hoặc bình luận học thuật trên Diễn đàn.',
    icon: '💬',
    category: 'FORUM',
    rule_type: 'FORUM_COMMENT_COUNT',
    threshold: 5,
    reward_diamonds: 15,
  },
  {
    code: 'FORUM_MENTOR_20',
    title: 'Cố Vấn Cộng Đồng',
    description: 'Đóng góp 20 lời giải hoặc bình luận học thuật trên Diễn đàn.',
    icon: '🎓',
    category: 'FORUM',
    rule_type: 'FORUM_COMMENT_COUNT',
    threshold: 20,
    reward_diamonds: 40,
  },
];

@Injectable()
export class AchievementsService {
  private readonly logger = new Logger(AchievementsService.name);

  private mockAchievements = new Map<string, any>(
    DEFAULT_ACHIEVEMENT_CATALOG.map((item, idx) => [
      item.code,
      {
        id: `ach-${idx + 1}`,
        code: item.code,
        title: item.title,
        description: item.description,
        icon: item.icon,
        category: item.category,
        rule_type: item.rule_type,
        threshold: item.threshold,
        reward_diamonds: item.reward_diamonds,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]),
  );

  private mockUserAchievements: any[] = [
    {
      id: 'ua-1',
      user_id: 'usr-1',
      user: {
        id: 'usr-1',
        fullname: 'Nguyễn Hoàng Minh',
        email: 'minh.nguyen@schoolify.top',
        avatar_url: null,
        role: 'USER',
      },
      achievement_id: 'ach-1',
      achievement: {
        id: 'ach-1',
        code: 'TIER_BRONZE',
        title: 'Thành Tựu Đồng',
        icon: '🥉',
        category: 'TIER',
        reward_diamonds: 0,
      },
      progress: 100,
      unlocked_at: new Date(),
    },
    {
      id: 'ua-2',
      user_id: 'usr-2',
      user: {
        id: 'usr-2',
        fullname: 'Trần Gia Bảo',
        email: 'bao.tran@schoolify.top',
        avatar_url: null,
        role: 'USER',
      },
      achievement_id: 'ach-2',
      achievement: {
        id: 'ach-2',
        code: 'TIER_SILVER',
        title: 'Thành Tựu Bạc',
        icon: '🥈',
        category: 'TIER',
        reward_diamonds: 0,
      },
      progress: 100,
      unlocked_at: new Date(Date.now() - 3600000),
    },
  ];

  private offlineUserMetrics = new Map<
    string,
    {
      hasLoggedIn: boolean;
      forumPostsCount: number;
      forumCommentCount: number;
      solutionsCount: number;
      highScore8Count: number;
      highScoreCount: number;
      perfectScoreCount: number;
      dailyClaimCount: number;
      streakDays: number;
      isTop1Leaderboard: boolean;
      userName?: string;
      userEmail?: string;
    }
  >();

  private offlineRewardLedger = new Map<
    string,
    {
      lightning: number;
      diamonds: number;
      highestTitle: string | null;
      logs: Array<{
        id: string;
        actionType: string;
        examLevel: string | null;
        examTitle: string | null;
        examScore: number | null;
        pointsBefore: number;
        pointsDelta: number;
        pointsAfter: number;
        note: string;
        createdAt: string;
      }>;
    }
  >();

  getOfflineRewardBonus(userId?: string | null) {
    if (!userId) {
      return { lightning: 0, diamonds: 0, highestTitle: null, logs: [] };
    }
    return (
      this.offlineRewardLedger.get(userId) || {
        lightning: 0,
        diamonds: 0,
        highestTitle: null,
        logs: [],
      }
    );
  }

  private getOrInitOfflineMetrics(
    userId: string,
    context?: {
      userName?: string;
      userEmail?: string;
    },
  ) {
    let m = this.offlineUserMetrics.get(userId);
    if (!m) {
      m = {
        hasLoggedIn: true,
        forumPostsCount: 0,
        forumCommentCount: 0,
        solutionsCount: 0,
        highScore8Count: 0,
        highScoreCount: 0,
        perfectScoreCount: 0,
        dailyClaimCount: 0,
        streakDays: 1,
        isTop1Leaderboard: false,
        userName: context?.userName,
        userEmail: context?.userEmail,
      };
      this.offlineUserMetrics.set(userId, m);
    } else {
      if (context?.userName) m.userName = context.userName;
      if (context?.userEmail) m.userEmail = context.userEmail;
    }
    return m;
  }

  private recordOfflineActivity(
    userId: string,
    context?: {
      event?: 'LOGIN' | 'FORUM_POST' | 'FORUM_COMMENT' | 'EXAM_SUBMIT' | 'DAILY_CLAIM';
      score?: number;
      userName?: string;
      userEmail?: string;
    },
  ) {
    const m = this.getOrInitOfflineMetrics(userId, context);
    if (!context?.event) return m;

    switch (context.event) {
      case 'LOGIN':
        m.hasLoggedIn = true;
        if (m.streakDays < 1) m.streakDays = 1;
        break;
      case 'FORUM_POST':
        m.forumPostsCount += 1;
        break;
      case 'FORUM_COMMENT':
        m.forumCommentCount += 1;
        break;
      case 'EXAM_SUBMIT':
        m.solutionsCount += 1;
        if (typeof context.score === 'number') {
          if (context.score >= 8) m.highScore8Count += 1;
          if (context.score >= 8.5) m.highScoreCount += 1;
          if (context.score >= 10) m.perfectScoreCount += 1;
        }
        break;
      case 'DAILY_CLAIM':
        m.dailyClaimCount += 1;
        m.streakDays = Math.max(m.streakDays, m.dailyClaimCount);
        break;
    }
    return m;
  }

  private async evaluateOfflineForUser(
    userId: string,
    context?: {
      event?: 'LOGIN' | 'FORUM_POST' | 'FORUM_COMMENT' | 'EXAM_SUBMIT' | 'DAILY_CLAIM';
      score?: number;
      userName?: string;
      userEmail?: string;
    },
  ) {
    const m = this.getOrInitOfflineMetrics(userId, context);
    const metrics = {
      ...m,
      EXAM_COUNT: m.solutionsCount,
      HIGH_SCORE_COUNT: m.highScoreCount,
      PERFECT_SCORE: m.perfectScoreCount,
      DAILY_CLAIM: m.dailyClaimCount,
      FORUM_COMMENT_COUNT: m.forumCommentCount,
    };

    const existingIds = new Set(
      this.mockUserAchievements
        .filter((u) => u.user_id === userId)
        .map((u) => u.achievement_id),
    );
    const newlyUnlocked: any[] = [];

    let ledger = this.offlineRewardLedger.get(userId);
    if (!ledger) {
      ledger = { lightning: 0, diamonds: 0, highestTitle: null, logs: [] };
      this.offlineRewardLedger.set(userId, ledger);
    }

    const activeList = Array.from(this.mockAchievements.values()).filter(
      (a) => a.is_active,
    );

    for (const ach of activeList) {
      if (existingIds.has(ach.id)) continue;

      const tierConfig = FIVE_TIERS_CONFIG[ach.code];
      let isEligible = false;

      if (tierConfig) {
        const tasks = this.computeTierTasks(ach.code, metrics);
        isEligible = tasks.some((t) => t.completed);
      } else {
        const progress = Number(
          metrics[ach.rule_type as keyof typeof metrics] || 0,
        );
        isEligible = progress >= (ach.threshold || 1);
      }

      if (!isEligible) continue;

      const now = new Date();
      this.mockUserAchievements.unshift({
        id: `ua-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: userId,
        user: {
          id: userId,
          fullname: m.userName || 'Học sinh Schoolify',
          email: m.userEmail || '',
          avatar_url: null,
          role: 'USER',
        },
        achievement_id: ach.id,
        achievement: {
          id: ach.id,
          code: ach.code,
          title: ach.title,
          icon: ach.icon,
          category: ach.category,
          reward_diamonds: ach.reward_diamonds,
        },
        progress: 100,
        unlocked_at: now,
      });
      existingIds.add(ach.id);

      const rewardType: 'LIGHTNING' | 'GEM' =
        ach.reward_type || tierConfig?.reward_type || 'GEM';
      const rewardAmount =
        ach.reward_amount ?? tierConfig?.reward_amount ?? ach.reward_diamonds ?? 0;

      if (rewardType === 'LIGHTNING' && rewardAmount > 0) {
        const before = 9 + ledger.lightning;
        ledger.lightning += rewardAmount;
        ledger.logs.unshift({
          id: `ach-log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          actionType: 'ACHIEVEMENT_REWARD',
          examLevel: null,
          examTitle: ach.title,
          examScore: null,
          pointsBefore: before,
          pointsDelta: rewardAmount,
          pointsAfter: 9 + ledger.lightning,
          note: `Thưởng mở khóa ${ach.title} (+${rewardAmount} Sét ⚡)`,
          createdAt: now.toISOString(),
        });
      } else if (rewardAmount > 0) {
        ledger.diamonds += rewardAmount;
      }

      if (tierConfig?.badge_title) {
        ledger.highestTitle = tierConfig.badge_title;
      }

      await this.notificationsService
        .createForUser({
          userId,
          type: 'success',
          category: 'REWARD',
          title: `Mở khóa thành tựu: ${ach.title} ${ach.icon}`,
          message: tierConfig
            ? `Chúc mừng bạn đã đạt "${ach.title}" và nhận +${rewardAmount} ${
                rewardType === 'LIGHTNING' ? 'Sét ⚡' : 'Ngọc 💎'
              }! Danh hiệu: "${tierConfig.badge_title}".`
            : `Bạn đã đạt "${ach.description}" và nhận +${rewardAmount} Ngọc Tri Thức!`,
          link: '/student/achievements',
        })
        .catch(() => {});

      newlyUnlocked.push({
        ...ach,
        rewardType,
        rewardAmount,
        badgeTitle: tierConfig?.badge_title || null,
        unlockedAt: now.toISOString(),
      });
    }

    return { newlyUnlocked };
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async ensureSeedCatalog() {
    try {
      for (const item of DEFAULT_ACHIEVEMENT_CATALOG) {
        await this.prisma.achievement.upsert({
          where: { code: item.code },
          update: {
            title: item.title,
            description: item.description,
            icon: item.icon,
            category: item.category,
            rule_type: item.rule_type,
            threshold: item.threshold,
            reward_diamonds: item.reward_diamonds,
          },
          create: {
            code: item.code,
            title: item.title,
            description: item.description,
            icon: item.icon,
            category: item.category,
            rule_type: item.rule_type,
            threshold: item.threshold,
            reward_diamonds: item.reward_diamonds,
            is_active: true,
          },
        });
      }
    } catch (err: any) {
      this.logger.warn(`[ensureSeedCatalog] DB offline fallback: ${err?.message}`);
      DEFAULT_ACHIEVEMENT_CATALOG.forEach((item, idx) => {
        if (!this.mockAchievements.has(item.code)) {
          this.mockAchievements.set(item.code, {
            id: `ach-${idx + 1}`,
            code: item.code,
            title: item.title,
            description: item.description,
            icon: item.icon,
            category: item.category,
            rule_type: item.rule_type,
            threshold: item.threshold,
            reward_diamonds: item.reward_diamonds,
            is_active: true,
            created_at: new Date(),
            updated_at: new Date(),
          });
        }
      });
    }
  }

  private async getUserMetrics(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        created_at: true,
        last_login_at: true,
        student_profile: {
          select: {
            id: true,
            points: true,
            exam_points: true,
            equipped_frame: true,
          },
        },
      },
    });

    const studentProfile = user?.student_profile || null;
    const studentProfileId = studentProfile?.id || null;

    const [
      forumPostsCount,
      forumCommentCount,
      examCount,
      chapterProgressCount,
      highScoreCount,
      highScore8Count,
      perfectScoreCount,
      dailyClaimCount,
      examSubmissions,
      pointLogs,
      topPointProfile,
    ] = await Promise.all([
      this.prisma.forumPost.count({
        where: { author_id: userId, status: { not: 'DELETED' } },
      }),
      this.prisma.forumComment.count({
        where: { author_id: userId, status: 'ACTIVE' },
      }),
      studentProfileId
        ? this.prisma.examSubmission.count({
            where: { student_id: studentProfileId },
          })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.studentChapterProgress.count({
            where: { student_id: studentProfileId },
          })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examSubmission.count({
            where: { student_id: studentProfileId, score: { gte: 8.5 } },
          })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examSubmission.count({
            where: { student_id: studentProfileId, score: { gte: 8.0 } },
          })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examSubmission.count({
            where: { student_id: studentProfileId, score: { gte: 10 } },
          })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examPointLog.count({
            where: {
              student_id: studentProfileId,
              action_type: { in: ['DAILY_CHECKIN', 'DAILY_GRANT'] },
            },
          })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examSubmission.findMany({
            where: { student_id: studentProfileId },
            select: { submitted_at: true, started_at: true },
          })
        : Promise.resolve([]),
      studentProfileId
        ? this.prisma.examPointLog.findMany({
            where: { student_id: studentProfileId },
            select: { created_at: true },
          })
        : Promise.resolve([]),
      studentProfileId
        ? this.prisma.studentProfile.findFirst({
            orderBy: { points: 'desc' },
            select: { id: true, points: true, user_id: true },
          })
        : Promise.resolve(null),
    ]);

    // Calculate learning streak
    const activityDates = new Set<string>();
    for (const s of examSubmissions) {
      const subDate = s.submitted_at || s.started_at;
      if (subDate) activityDates.add(subDate.toISOString().slice(0, 10));
    }
    for (const p of pointLogs) {
      activityDates.add(p.created_at.toISOString().slice(0, 10));
    }
    if (user?.last_login_at) {
      activityDates.add(user.last_login_at.toISOString().slice(0, 10));
    }

    let streakDays = activityDates.size > 0 ? 1 : 0;
    if (activityDates.size > 1) {
      const sortedDates = Array.from(activityDates).sort();
      let maxStreak = 1;
      let currRun = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const prev = new Date(sortedDates[i - 1]).getTime();
        const curr = new Date(sortedDates[i]).getTime();
        const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          currRun++;
          if (currRun > maxStreak) maxStreak = currRun;
        } else if (diffDays > 1) {
          currRun = 1;
        }
      }
      streakDays = Math.max(1, maxStreak);
    }

    const hasLoggedIn = Boolean(user?.last_login_at || user?.created_at);
    const solutionsCount = Math.max(examCount, chapterProgressCount);
    const isTop1Leaderboard = Boolean(
      (topPointProfile &&
        topPointProfile.user_id === userId &&
        topPointProfile.points > 0) ||
      studentProfile?.equipped_frame?.toUpperCase().includes('TOP1') ||
      studentProfile?.equipped_frame?.toUpperCase().includes('LEGENDARY'),
    );

    return {
      studentProfile,
      studentProfileId,
      hasLoggedIn,
      forumPostsCount,
      forumCommentCount,
      solutionsCount,
      highScoreCount,
      highScore8Count,
      perfectScoreCount,
      dailyClaimCount,
      streakDays,
      isTop1Leaderboard,
      EXAM_COUNT: solutionsCount,
      HIGH_SCORE_COUNT: highScoreCount,
      PERFECT_SCORE: perfectScoreCount,
      DAILY_CLAIM: dailyClaimCount,
      FORUM_COMMENT_COUNT: forumCommentCount,
    };
  }

  private computeTierTasks(tierCode: string, metrics: any) {
    switch (tierCode) {
      case 'TIER_BRONZE':
        return [
          {
            id: 'LOGIN',
            label: 'Đăng nhập lần đầu',
            current: metrics.hasLoggedIn ? 1 : 0,
            target: 1,
            completed: Boolean(metrics.hasLoggedIn),
          },
          {
            id: 'LESSON',
            label: 'Hoàn thành bài học đầu tiên',
            current: Math.min(1, metrics.solutionsCount || 0),
            target: 1,
            completed: (metrics.solutionsCount || 0) >= 1,
          },
          {
            id: 'FORUM_POST',
            label: 'Đăng bài trên diễn đàn đầu tiên',
            current: Math.min(1, metrics.forumPostsCount || 0),
            target: 1,
            completed: (metrics.forumPostsCount || 0) >= 1,
          },
        ];

      case 'TIER_SILVER':
        return [
          {
            id: 'SOLUTIONS',
            label: 'Hoàn thành 7 bài giải',
            current: metrics.solutionsCount || 0,
            target: 7,
            completed: (metrics.solutionsCount || 0) >= 7,
          },
          {
            id: 'FORUM_POSTS',
            label: 'Đăng 2 bài viết diễn đàn',
            current: metrics.forumPostsCount || 0,
            target: 2,
            completed: (metrics.forumPostsCount || 0) >= 2,
          },
          {
            id: 'STREAK',
            label: 'Học liên tục 3 ngày',
            current: metrics.streakDays || 0,
            target: 3,
            completed: (metrics.streakDays || 0) >= 3,
          },
        ];

      case 'TIER_GOLD':
        return [
          {
            id: 'SOLUTIONS',
            label: 'Hoàn thành 15 bài giải',
            current: metrics.solutionsCount || 0,
            target: 15,
            completed: (metrics.solutionsCount || 0) >= 15,
          },
          {
            id: 'HIGH_SCORE_8',
            label: 'Đạt điểm ≥ 8 bài kiểm tra',
            current: Math.min(1, metrics.highScore8Count || 0),
            target: 1,
            completed: (metrics.highScore8Count || 0) >= 1,
          },
          {
            id: 'STREAK',
            label: 'Học liên tục 7 ngày',
            current: metrics.streakDays || 0,
            target: 7,
            completed: (metrics.streakDays || 0) >= 7,
          },
        ];

      case 'TIER_PLATINUM':
        return [
          {
            id: 'SOLUTIONS',
            label: 'Hoàn thành 20 bài giải',
            current: metrics.solutionsCount || 0,
            target: 20,
            completed: (metrics.solutionsCount || 0) >= 20,
          },
          {
            id: 'FORUM_POSTS',
            label: 'Đăng 7 bài viết diễn đàn',
            current: metrics.forumPostsCount || 0,
            target: 7,
            completed: (metrics.forumPostsCount || 0) >= 7,
          },
          {
            id: 'STREAK',
            label: 'Học liên tục 20 ngày',
            current: metrics.streakDays || 0,
            target: 20,
            completed: (metrics.streakDays || 0) >= 20,
          },
        ];

      case 'TIER_LEGENDARY':
        return [
          {
            id: 'SOLUTIONS',
            label: 'Hoàn thành 30 bài giải',
            current: metrics.solutionsCount || 0,
            target: 30,
            completed: (metrics.solutionsCount || 0) >= 30,
          },
          {
            id: 'STREAK',
            label: 'Học liên tục 30 ngày',
            current: metrics.streakDays || 0,
            target: 30,
            completed: (metrics.streakDays || 0) >= 30,
          },
          {
            id: 'TOP1_LEADERBOARD',
            label: 'Đạt Top 1 bảng xếp hạng đầu tiên',
            current: metrics.isTop1Leaderboard ? 1 : 0,
            target: 1,
            completed: Boolean(metrics.isTop1Leaderboard),
          },
        ];

      default:
        return [];
    }
  }

  async evaluateForUser(
    userId: string,
    context?: {
      event?: 'LOGIN' | 'FORUM_POST' | 'FORUM_COMMENT' | 'EXAM_SUBMIT' | 'DAILY_CLAIM';
      score?: number;
      userName?: string;
      userEmail?: string;
    },
  ) {
    if (!userId) return { newlyUnlocked: [] };

    // Ghi nhận hoạt động vào bộ đếm cục bộ để luôn sẵn sàng kể cả khi DB offline
    this.recordOfflineActivity(userId, context);

    try {
      await this.ensureSeedCatalog();
      const [achievements, existingUnlocked, metrics] = await Promise.all([
        this.prisma.achievement.findMany({ where: { is_active: true } }),
        this.prisma.userAchievement.findMany({ where: { user_id: userId } }),
        this.getUserMetrics(userId),
      ]);

      const unlockedSet = new Set(
        existingUnlocked.map((u) => u.achievement_id),
      );
      const newlyUnlocked: any[] = [];
      let highestTitleToEquip: string | null = null;

      for (const ach of achievements) {
        const tierConfig = FIVE_TIERS_CONFIG[ach.code];
        let isEligible = false;
        let progressVal = 0;

        if (tierConfig) {
          const tasks = this.computeTierTasks(ach.code, metrics);
          const completedCount = tasks.filter((t) => t.completed).length;
          // Chỉ cần hoàn thành ít nhất 1 trong 3 điều kiện là mở khóa & nhận thưởng!
          isEligible = completedCount >= 1;
          const maxTaskPct = Math.max(
            ...tasks.map((t) =>
              Math.min(100, Math.round((t.current / t.target) * 100)),
            ),
            0,
          );
          progressVal = isEligible ? 100 : maxTaskPct;
        } else {
          const progress = Number(
            metrics[ach.rule_type as keyof typeof metrics] || 0,
          );
          isEligible = progress >= ach.threshold;
          progressVal = Math.min(
            100,
            Math.round((progress / ach.threshold) * 100),
          );
        }

        if (!unlockedSet.has(ach.id) && isEligible) {
          const created = await this.prisma.userAchievement.create({
            data: {
              user_id: userId,
              achievement_id: ach.id,
              progress: 100,
            },
          });

          // Award Rewards (Sét ⚡ or Ngọc 💎)
          if (tierConfig) {
            highestTitleToEquip = tierConfig.badge_title;

            if (
              tierConfig.reward_type === 'LIGHTNING' &&
              metrics.studentProfileId
            ) {
              const beforePoints = metrics.studentProfile?.exam_points ?? 0;
              const delta = tierConfig.reward_amount;
              await this.prisma.studentProfile.update({
                where: { id: metrics.studentProfileId },
                data: { exam_points: { increment: delta } },
              });
              await this.prisma.examPointLog.create({
                data: {
                  student_id: metrics.studentProfileId,
                  action_type: 'ACHIEVEMENT_REWARD',
                  points_before: beforePoints,
                  points_delta: delta,
                  points_after: beforePoints + delta,
                  note: `Thưởng mở khóa ${ach.title} (+${delta} Sét ⚡)`,
                },
              });
            } else if (
              tierConfig.reward_type === 'GEM' &&
              metrics.studentProfileId
            ) {
              await this.prisma.studentProfile.update({
                where: { id: metrics.studentProfileId },
                data: { points: { increment: tierConfig.reward_amount } },
              });
            }

            await this.notificationsService
              .createForUser({
                userId,
                type: 'success',
                title: `Mở khóa thành tựu: ${ach.title} ${ach.icon}`,
                message: `Chúc mừng bạn đã đạt "${ach.title}" và nhận +${tierConfig.reward_amount} ${
                  tierConfig.reward_type === 'LIGHTNING' ? 'Sét ⚡' : 'Ngọc 💎'
                }! Danh hiệu: "${tierConfig.badge_title}".`,
                link: '/student/achievements',
              })
              .catch(() => {});
          } else {
            // Standard achievements
            if (ach.reward_diamonds > 0 && metrics.studentProfileId) {
              await this.prisma.studentProfile.update({
                where: { id: metrics.studentProfileId },
                data: { points: { increment: ach.reward_diamonds } },
              });
            }

            await this.notificationsService
              .createForUser({
                userId,
                type: 'success',
                title: `Mở khóa thành tựu: ${ach.title} ${ach.icon}`,
                message: `Bạn đã đạt "${ach.description}" và nhận +${ach.reward_diamonds} Ngọc Tri Thức!`,
                link: '/student/achievements',
              })
              .catch(() => {});
          }

          newlyUnlocked.push({
            ...ach,
            unlockedAt: created.unlocked_at,
          });
        }
      }

      // If user unlocked a new tier title, equip it to studentProfile.equipped_frame
      if (highestTitleToEquip && metrics.studentProfileId) {
        await this.prisma.studentProfile
          .update({
            where: { id: metrics.studentProfileId },
            data: { equipped_frame: highestTitleToEquip },
          })
          .catch(() => {});
      }

      return { newlyUnlocked };
    } catch (err: any) {
      this.logger.warn(
        `[evaluateForUser] DB offline fallback for ${userId}: ${err?.message}`,
      );
      return this.evaluateOfflineForUser(userId, context);
    }
  }

  async listAchievements(userId?: string | null) {
    try {
      await this.ensureSeedCatalog();
      const achievements = await this.prisma.achievement.findMany({
        where: { is_active: true },
        orderBy: [{ category: 'asc' }, { threshold: 'asc' }],
      });

      let unlockedMap = new Map<
        string,
        { progress: number; unlocked_at: Date }
      >();
      let metrics: any = null;

      if (userId) {
        await this.evaluateForUser(userId);
        const [userAchs, userMetrics] = await Promise.all([
          this.prisma.userAchievement.findMany({ where: { user_id: userId } }),
          this.getUserMetrics(userId),
        ]);
        metrics = userMetrics;
        unlockedMap = new Map(
          userAchs.map((ua) => [
            ua.achievement_id,
            { progress: ua.progress, unlocked_at: ua.unlocked_at },
          ]),
        );
      }

      const tierPriority: Record<string, number> = {
        TIER_BRONZE: 1,
        TIER_SILVER: 2,
        TIER_GOLD: 3,
        TIER_PLATINUM: 4,
        TIER_LEGENDARY: 5,
      };

      const items = achievements
        .map((ach) => {
          const unlockInfo = unlockedMap.get(ach.id);
          const tierDef = FIVE_TIERS_CONFIG[ach.code];
          const isTier = Boolean(tierDef);

          let tasks: any[] = [];
          let completedTasksCount = 0;
          let progressPct = 0;

          if (isTier) {
            tasks = metrics
              ? this.computeTierTasks(ach.code, metrics)
              : tierDef.tasks.map((t) => ({
                  ...t,
                  current: 0,
                  completed: false,
                }));
            completedTasksCount = tasks.filter((t) => t.completed).length;
            const isEligible = completedTasksCount >= 1;
            const maxTaskPct = Math.max(
              ...tasks.map((t) =>
                Math.min(100, Math.round((t.current / t.target) * 100)),
              ),
              0,
            );
            progressPct = unlockInfo || isEligible ? 100 : maxTaskPct;
          } else {
            const rawProgress = metrics ? Number(metrics[ach.rule_type] || 0) : 0;
            progressPct = unlockInfo
              ? 100
              : Math.min(100, Math.round((rawProgress / ach.threshold) * 100));
          }

          const isUnlocked = Boolean(
            unlockInfo || (isTier && completedTasksCount >= 1),
          );

          return {
            id: ach.id,
            code: ach.code,
            title: ach.title,
            description: ach.description,
            icon: ach.icon,
            category: ach.category,
            ruleType: ach.rule_type,
            threshold: isTier ? 1 : ach.threshold,
            badgeTitle: tierDef?.badge_title || null,
            rewardType: tierDef?.reward_type || 'GEM',
            rewardAmount: tierDef?.reward_amount || ach.reward_diamonds,
            rewardDiamonds: ach.reward_diamonds,
            progress: isUnlocked ? 100 : progressPct,
            completedTasksCount: isUnlocked
              ? Math.max(1, completedTasksCount)
              : completedTasksCount,
            totalTasksCount: isTier ? 1 : tasks.length || 1,
            tasks,
            unlocked: isUnlocked,
            unlockedAt: unlockInfo?.unlocked_at?.toISOString() || null,
            order: tierPriority[ach.code] || 99,
          };
        })
        .sort((a, b) => {
          if (a.category === 'TIER' && b.category !== 'TIER') return -1;
          if (a.category !== 'TIER' && b.category === 'TIER') return 1;
          return (a.order || 99) - (b.order || 99);
        });

      const unlockedTiers = items.filter((i) => i.unlocked && i.badgeTitle);
      const highestTitle =
        unlockedTiers.length > 0
          ? unlockedTiers[unlockedTiers.length - 1].badgeTitle
          : null;

      return {
        items,
        summary: {
          total: items.length,
          unlockedCount: items.filter((i) => i.unlocked).length,
          totalRewardDiamonds: items
            .filter((i) => i.unlocked && i.rewardType === 'GEM')
            .reduce((sum, i) => sum + i.rewardAmount, 0),
          totalRewardLightning: items
            .filter((i) => i.unlocked && i.rewardType === 'LIGHTNING')
            .reduce((sum, i) => sum + i.rewardAmount, 0),
          highestTitle,
        },
      };
    } catch (err: any) {
      this.logger.warn(`[listAchievements] DB offline fallback: ${err?.message}`);
      if (userId) {
        await this.evaluateOfflineForUser(userId);
      }
      const userMetrics = userId
        ? this.getOrInitOfflineMetrics(userId)
        : {
            hasLoggedIn: false,
            forumPostsCount: 0,
            forumCommentCount: 0,
            solutionsCount: 0,
            highScore8Count: 0,
            highScoreCount: 0,
            perfectScoreCount: 0,
            dailyClaimCount: 0,
            streakDays: 0,
            isTop1Leaderboard: false,
          };
      const extendedMetrics = {
        ...userMetrics,
        EXAM_COUNT: userMetrics.solutionsCount,
        HIGH_SCORE_COUNT: userMetrics.highScoreCount,
        PERFECT_SCORE: userMetrics.perfectScoreCount,
        DAILY_CLAIM: userMetrics.dailyClaimCount,
        FORUM_COMMENT_COUNT: userMetrics.forumCommentCount,
      };
      const unlockedByUser = new Map<string, { unlocked_at: Date }>();
      if (userId) {
        for (const ua of this.mockUserAchievements) {
          if (ua.user_id === userId) {
            unlockedByUser.set(ua.achievement_id, {
              unlocked_at: ua.unlocked_at instanceof Date ? ua.unlocked_at : new Date(ua.unlocked_at),
            });
          }
        }
      }

      const fallbackList = Array.from(this.mockAchievements.values()).filter(
        (a) => a.is_active,
      );
      const tierPriority: Record<string, number> = {
        TIER_BRONZE: 1,
        TIER_SILVER: 2,
        TIER_GOLD: 3,
        TIER_PLATINUM: 4,
        TIER_LEGENDARY: 5,
      };
      const items = fallbackList
        .map((ach) => {
          const tierDef = FIVE_TIERS_CONFIG[ach.code];
          const unlockInfo = unlockedByUser.get(ach.id);
          const isUnlocked = Boolean(unlockInfo);
          const tasks = tierDef
            ? this.computeTierTasks(ach.code, extendedMetrics)
            : [];
          const completedTasksCount = tasks.filter((t) => t.completed).length;
          let progressPct = 0;
          if (isUnlocked) {
            progressPct = 100;
          } else if (tierDef && tasks.length > 0) {
            progressPct = Math.max(
              ...tasks.map((t) =>
                Math.min(100, Math.round((t.current / Math.max(1, t.target)) * 100)),
              ),
              0,
            );
          } else {
            const rawVal = Number(
              extendedMetrics[ach.rule_type as keyof typeof extendedMetrics] || 0,
            );
            progressPct = Math.min(
              100,
              Math.round((rawVal / Math.max(1, ach.threshold || 1)) * 100),
            );
          }

          return {
            id: ach.id,
            code: ach.code,
            title: ach.title,
            description: ach.description,
            icon: ach.icon,
            category: ach.category,
            ruleType: ach.rule_type,
            threshold: tierDef ? 1 : ach.threshold,
            badgeTitle: ach.badge_title ?? tierDef?.badge_title ?? null,
            rewardType: ach.reward_type || tierDef?.reward_type || 'GEM',
            rewardAmount:
              ach.reward_amount ?? tierDef?.reward_amount ?? ach.reward_diamonds,
            rewardDiamonds: ach.reward_diamonds,
            progress: progressPct,
            completedTasksCount: isUnlocked
              ? Math.max(1, completedTasksCount)
              : completedTasksCount,
            totalTasksCount: tierDef ? 1 : tasks.length || 1,
            tasks,
            unlocked: isUnlocked,
            unlockedAt: unlockInfo?.unlocked_at?.toISOString() || null,
            order: tierPriority[ach.code] || 99,
          };
        })
        .sort((a, b) => {
          if (a.category === 'TIER' && b.category !== 'TIER') return -1;
          if (a.category !== 'TIER' && b.category === 'TIER') return 1;
          return (a.order || 99) - (b.order || 99);
        });

      const unlockedTiers = items.filter((i) => i.unlocked && i.badgeTitle);
      const highestTitle =
        unlockedTiers.length > 0
          ? unlockedTiers[unlockedTiers.length - 1].badgeTitle
          : null;

      return {
        items,
        summary: {
          total: items.length,
          unlockedCount: items.filter((i) => i.unlocked).length,
          totalRewardDiamonds: items
            .filter((i) => i.unlocked && i.rewardType === 'GEM')
            .reduce((sum, i) => sum + i.rewardAmount, 0),
          totalRewardLightning: items
            .filter((i) => i.unlocked && i.rewardType === 'LIGHTNING')
            .reduce((sum, i) => sum + i.rewardAmount, 0),
          highestTitle,
        },
      };
    }
  }

  async createAchievement(body: any) {
    const code = String(body?.code || '')
      .trim()
      .toUpperCase();
    const title = String(body?.title || '').trim();
    if (!code || !title) {
      throw new BadRequestException('Thiếu code hoặc title thành tựu');
    }

    const description = String(body?.description || title).trim();
    const icon = String(body?.icon || '🏆');
    const category = String(body?.category || 'LEARNING');
    const ruleType = String(body?.rule_type ?? body?.ruleType ?? 'CUSTOM');
    const threshold = Math.max(1, Number(body?.threshold) || 1);
    const rewardDiamonds = Math.max(
      0,
      Number(body?.reward_diamonds ?? body?.rewardDiamonds ?? body?.rewardAmount) || 0,
    );
    const isActive =
      body?.is_active !== undefined
        ? Boolean(body.is_active)
        : body?.isActive !== undefined
          ? Boolean(body.isActive)
          : true;

    try {
      return await this.prisma.achievement.create({
        data: {
          code,
          title,
          description,
          icon,
          category,
          rule_type: ruleType,
          threshold,
          reward_diamonds: rewardDiamonds,
          is_active: isActive,
        },
      });
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      this.logger.warn(`[createAchievement] DB offline fallback: ${err?.message}`);
      const created = {
        id: `ach-${Date.now()}`,
        code,
        title,
        description,
        icon,
        category,
        rule_type: ruleType,
        threshold,
        reward_diamonds: rewardDiamonds,
        reward_type: body?.rewardType === 'LIGHTNING' ? 'LIGHTNING' : 'GEM',
        reward_amount: Math.max(1, Number(body?.rewardAmount ?? rewardDiamonds) || 1),
        badge_title: body?.badgeTitle ? String(body.badgeTitle).trim() : null,
        is_active: isActive,
        created_at: new Date(),
        updated_at: new Date(),
      };
      this.mockAchievements.set(code, created);
      return created;
    }
  }

  async deleteAchievement(id: string) {
    try {
      const existing = await this.prisma.achievement.findUnique({
        where: { id },
      });
      if (!existing) throw new NotFoundException('Không tìm thấy thành tựu');
      await this.prisma.achievement.delete({ where: { id } });
      return { deletedId: id };
    } catch (err: any) {
      if (err instanceof NotFoundException) {
        // Thử tìm trong offline fallback store nếu id không nằm trong DB
        for (const [key, item] of this.mockAchievements.entries()) {
          if (item.id === id || item.code === id) {
            this.mockAchievements.delete(key);
            return { deletedId: id };
          }
        }
        throw err;
      }
      this.logger.warn(`[deleteAchievement] DB offline fallback: ${err?.message}`);
      for (const [key, item] of this.mockAchievements.entries()) {
        if (item.id === id || item.code === id) {
          this.mockAchievements.delete(key);
          return { deletedId: id };
        }
      }
      throw new NotFoundException('Không tìm thấy thành tựu');
    }
  }

  async updateAchievement(id: string, body: any) {
    const rawRuleType = body?.rule_type ?? body?.ruleType;
    const rawRewardDiamonds = body?.reward_diamonds ?? body?.rewardDiamonds;
    const rawIsActive = body?.is_active ?? body?.isActive;

    try {
      const existing = await this.prisma.achievement.findUnique({
        where: { id },
      });
      if (!existing) throw new NotFoundException('Không tìm thấy thành tựu');

      return await this.prisma.achievement.update({
        where: { id },
        data: {
          title: body?.title !== undefined ? String(body.title).trim() : undefined,
          description:
            body?.description !== undefined
              ? String(body.description).trim()
              : undefined,
          icon: body?.icon !== undefined ? String(body.icon) : undefined,
          category:
            body?.category !== undefined ? String(body.category) : undefined,
          rule_type: rawRuleType !== undefined ? String(rawRuleType) : undefined,
          threshold:
            body?.threshold !== undefined
              ? Math.max(1, Number(body.threshold) || 1)
              : undefined,
          reward_diamonds:
            rawRewardDiamonds !== undefined
              ? Math.max(0, Number(rawRewardDiamonds) || 0)
              : undefined,
          is_active:
            rawIsActive !== undefined ? Boolean(rawIsActive) : undefined,
        },
      });
    } catch (err: any) {
      if (err instanceof NotFoundException) {
        for (const [key, item] of this.mockAchievements.entries()) {
          if (item.id === id || item.code === id) {
            const updated = {
              ...item,
              title: body?.title !== undefined ? String(body.title).trim() : item.title,
              description:
                body?.description !== undefined
                  ? String(body.description).trim()
                  : item.description,
              icon: body?.icon !== undefined ? String(body.icon) : item.icon,
              category:
                body?.category !== undefined ? String(body.category) : item.category,
              rule_type: rawRuleType !== undefined ? String(rawRuleType) : item.rule_type,
              threshold:
                body?.threshold !== undefined
                  ? Math.max(1, Number(body.threshold) || 1)
                  : item.threshold,
              reward_diamonds:
                rawRewardDiamonds !== undefined
                  ? Math.max(0, Number(rawRewardDiamonds) || 0)
                  : item.reward_diamonds,
              reward_type: body?.rewardType ?? item.reward_type,
              reward_amount:
                body?.rewardAmount !== undefined
                  ? Math.max(1, Number(body.rewardAmount) || 1)
                  : item.reward_amount,
              badge_title:
                body?.badgeTitle !== undefined
                  ? String(body.badgeTitle).trim() || null
                  : item.badge_title,
              is_active: rawIsActive !== undefined ? Boolean(rawIsActive) : item.is_active,
              updated_at: new Date(),
            };
            this.mockAchievements.set(key, updated);
            return updated;
          }
        }
        throw err;
      }
      this.logger.warn(`[updateAchievement] DB offline fallback: ${err?.message}`);
      for (const [key, item] of this.mockAchievements.entries()) {
        if (item.id === id || item.code === id) {
          const updated = {
            ...item,
            title: body?.title !== undefined ? String(body.title).trim() : item.title,
            description:
              body?.description !== undefined
                ? String(body.description).trim()
                : item.description,
            icon: body?.icon !== undefined ? String(body.icon) : item.icon,
            category:
              body?.category !== undefined ? String(body.category) : item.category,
            rule_type: rawRuleType !== undefined ? String(rawRuleType) : item.rule_type,
            threshold:
              body?.threshold !== undefined
                ? Math.max(1, Number(body.threshold) || 1)
                : item.threshold,
            reward_diamonds:
              rawRewardDiamonds !== undefined
                ? Math.max(0, Number(rawRewardDiamonds) || 0)
                : item.reward_diamonds,
            reward_type: body?.rewardType ?? item.reward_type,
            reward_amount:
              body?.rewardAmount !== undefined
                ? Math.max(1, Number(body.rewardAmount) || 1)
                : item.reward_amount,
            badge_title:
              body?.badgeTitle !== undefined
                ? String(body.badgeTitle).trim() || null
                : item.badge_title,
            is_active: rawIsActive !== undefined ? Boolean(rawIsActive) : item.is_active,
            updated_at: new Date(),
          };
          this.mockAchievements.set(key, updated);
          return updated;
        }
      }
      throw new NotFoundException('Không tìm thấy thành tựu');
    }
  }

  async toggleAchievement(id: string) {
    try {
      const existing = await this.prisma.achievement.findUnique({
        where: { id },
      });
      if (existing) {
        return await this.prisma.achievement.update({
          where: { id },
          data: { is_active: !existing.is_active },
        });
      }
    } catch (err: any) {
      this.logger.warn(`[toggleAchievement] DB offline fallback: ${err?.message}`);
    }

    for (const [, item] of this.mockAchievements.entries()) {
      if (item.id === id || item.code === id) {
        item.is_active = !item.is_active;
        return item;
      }
    }
    return { id, is_active: false };
  }

  async getAdminStats() {
    try {
      await this.ensureSeedCatalog();

      const [achievements, totalUnlocks, recentUnlocks] = await Promise.all([
        this.prisma.achievement.findMany({
          include: {
            _count: {
              select: { user_achievements: true },
            },
          },
          orderBy: [{ category: 'asc' }, { threshold: 'asc' }],
        }),
        this.prisma.userAchievement.count(),
        this.prisma.userAchievement.findMany({
          take: 20,
          orderBy: { unlocked_at: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                fullname: true,
                email: true,
                avatar_url: true,
                role: true,
              },
            },
            achievement: {
              select: {
                id: true,
                code: true,
                title: true,
                icon: true,
                category: true,
                reward_diamonds: true,
              },
            },
          },
        }),
      ]);

      const tierPriority: Record<string, number> = {
        TIER_BRONZE: 1,
        TIER_SILVER: 2,
        TIER_GOLD: 3,
        TIER_PLATINUM: 4,
        TIER_LEGENDARY: 5,
      };

      const formattedAchievements = achievements
        .map((ach) => {
          const tierDef = FIVE_TIERS_CONFIG[ach.code];
          return {
            id: ach.id,
            code: ach.code,
            title: ach.title,
            description: ach.description,
            icon: ach.icon,
            category: ach.category,
            ruleType: ach.rule_type,
            threshold: tierDef ? 1 : ach.threshold,
            rewardDiamonds: ach.reward_diamonds,
            rewardType: tierDef?.reward_type || 'GEM',
            rewardAmount: tierDef?.reward_amount || ach.reward_diamonds,
            badgeTitle: tierDef?.badge_title || null,
            tasks: tierDef?.tasks || [],
            isActive: ach.is_active,
            unlocksCount: ach._count?.user_achievements || 0,
            createdAt: ach.created_at.toISOString(),
            order: tierPriority[ach.code] || 99,
          };
        })
        .sort((a, b) => (a.order || 99) - (b.order || 99));

      return {
        achievements: formattedAchievements,
        totalAchievements: achievements.length,
        activeAchievements: achievements.filter((a) => a.is_active).length,
        totalUnlocks,
        recentUnlocks: recentUnlocks.map((u) => ({
          id: u.id,
          userId: u.user_id,
          userName: u.user?.fullname || 'Học sinh',
          userEmail: u.user?.email || '',
          userAvatar: u.user?.avatar_url || null,
          achievementId: u.achievement_id,
          achievementTitle: u.achievement?.title || '',
          achievementIcon: u.achievement?.icon || '🏆',
          achievementCode: u.achievement?.code || '',
          unlockedAt: u.unlocked_at.toISOString(),
        })),
      };
    } catch (err: any) {
      this.logger.warn(`[getAdminStats] DB offline fallback: ${err?.message}`);
      const fallbackList = Array.from(this.mockAchievements.values());
      const tierPriority: Record<string, number> = {
        TIER_BRONZE: 1,
        TIER_SILVER: 2,
        TIER_GOLD: 3,
        TIER_PLATINUM: 4,
        TIER_LEGENDARY: 5,
      };
      const unlockCountByAch = new Map<string, number>();
      for (const ua of this.mockUserAchievements) {
        const key = ua.achievement_id || ua.achievement?.code;
        if (key) {
          unlockCountByAch.set(key, (unlockCountByAch.get(key) || 0) + 1);
        }
      }

      const formattedAchievements = fallbackList
        .map((ach) => {
          const tierDef = FIVE_TIERS_CONFIG[ach.code];
          const unlocksCount =
            (unlockCountByAch.get(ach.id) || 0) +
            (ach.code && ach.code !== ach.id ? unlockCountByAch.get(ach.code) || 0 : 0);
          return {
            id: ach.id,
            code: ach.code,
            title: ach.title,
            description: ach.description,
            icon: ach.icon,
            category: ach.category,
            ruleType: ach.rule_type,
            threshold: tierDef ? 1 : ach.threshold,
            rewardDiamonds: ach.reward_diamonds,
            rewardType: ach.reward_type || tierDef?.reward_type || 'GEM',
            rewardAmount:
              ach.reward_amount ?? tierDef?.reward_amount ?? ach.reward_diamonds,
            badgeTitle: ach.badge_title ?? tierDef?.badge_title ?? null,
            tasks: tierDef?.tasks || [],
            isActive: ach.is_active,
            unlocksCount,
            createdAt:
              ach.created_at?.toISOString?.() || new Date().toISOString(),
            order: tierPriority[ach.code] || 99,
          };
        })
        .sort((a, b) => (a.order || 99) - (b.order || 99));

      return {
        achievements: formattedAchievements,
        totalAchievements: formattedAchievements.length,
        activeAchievements: formattedAchievements.filter((a) => a.isActive).length,
        totalUnlocks: this.mockUserAchievements.length,
        recentUnlocks: this.mockUserAchievements.map((u) => ({
          id: u.id,
          userId: u.user_id,
          userName: u.user?.fullname || 'Học sinh',
          userEmail: u.user?.email || '',
          userAvatar: u.user?.avatar_url || null,
          achievementId: u.achievement_id,
          achievementTitle: u.achievement?.title || '',
          achievementIcon: u.achievement?.icon || '🏆',
          achievementCode: u.achievement?.code || '',
          unlockedAt:
            u.unlocked_at?.toISOString?.() || new Date().toISOString(),
        })),
      };
    }
  }

  async awardAchievement(userId: string, achievementId: string) {
    if (!userId || !achievementId) {
      throw new BadRequestException('Thiếu userId hoặc achievementId');
    }

    try {
      const [user, ach] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: userId },
          include: { student_profile: true },
        }),
        this.prisma.achievement.findUnique({ where: { id: achievementId } }),
      ]);

      if (!user) throw new NotFoundException('Không tìm thấy tài khoản người dùng');
      if (!ach) throw new NotFoundException('Không tìm thấy thành tựu');

      const tierConfig = FIVE_TIERS_CONFIG[ach.code];

      await this.prisma.userAchievement.upsert({
        where: {
          user_id_achievement_id: {
            user_id: userId,
            achievement_id: ach.id,
          },
        },
        create: {
          user_id: userId,
          achievement_id: ach.id,
          progress: 100,
          unlocked_at: new Date(),
        },
        update: {
          progress: 100,
          unlocked_at: new Date(),
        },
      });

      if (user.student_profile) {
        if (tierConfig) {
          if (tierConfig.reward_type === 'LIGHTNING') {
            await this.prisma.studentProfile.update({
              where: { id: user.student_profile.id },
              data: {
                exam_points: { increment: tierConfig.reward_amount },
                equipped_frame: tierConfig.badge_title,
              },
            });
          } else {
            await this.prisma.studentProfile.update({
              where: { id: user.student_profile.id },
              data: {
                points: { increment: tierConfig.reward_amount },
                equipped_frame: tierConfig.badge_title,
              },
            });
          }
        } else if (ach.reward_diamonds > 0) {
          await this.prisma.studentProfile.update({
            where: { id: user.student_profile.id },
            data: {
              points: { increment: ach.reward_diamonds },
            },
          });
        }
      }
      await this.notificationsService
        .createForUser({
          userId,
          type: 'success',
          title: `Quản trị viên đã trao tặng thành tựu: ${ach.title} ${ach.icon}`,
          message: `Bạn vừa được trao tặng ${ach.title}!`,
          link: '/student/achievements',
        })
        .catch(() => {});

      return { success: true };
    } catch (err: any) {
      if (err instanceof NotFoundException || err instanceof BadRequestException) {
        throw err;
      }
      this.logger.warn(`[awardAchievement] DB offline fallback: ${err?.message}`);
      const targetAch = Array.from(this.mockAchievements.values()).find(
        (a) => a.id === achievementId || a.code === achievementId,
      );
      if (targetAch) {
        this.mockUserAchievements.unshift({
          id: `ua-${Date.now()}`,
          user_id: userId,
          user: {
            id: userId,
            fullname: `Học sinh (${userId})`,
            email: '',
            avatar_url: null,
            role: 'USER',
          },
          achievement_id: targetAch.id,
          achievement: {
            id: targetAch.id,
            code: targetAch.code,
            title: targetAch.title,
            icon: targetAch.icon,
            category: targetAch.category,
            reward_diamonds: targetAch.reward_diamonds,
          },
          progress: 100,
          unlocked_at: new Date(),
        });
      }
      return { success: true };
    }
  }
}
