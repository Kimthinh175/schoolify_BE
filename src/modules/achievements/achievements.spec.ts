import { Test, TestingModule } from '@nestjs/testing';
import { AchievementsController } from './achievements.controller';
import { AchievementsService } from './achievements.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../database/prisma.service';

interface MockPrismaClient {
  user: { findUnique: jest.Mock };
  achievement: {
    findMany: jest.Mock;
    upsert: jest.Mock;
    create: jest.Mock;
    findUnique: jest.Mock;
    update: jest.Mock;
  };
  userAchievement: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    count: jest.Mock;
  };
  studentProfile: { findFirst: jest.Mock; update: jest.Mock };
  forumPost: { count: jest.Mock };
  forumComment: { count: jest.Mock };
  examSubmission: { count: jest.Mock; findMany: jest.Mock };
  studentChapterProgress: { count: jest.Mock };
  examPointLog: { count: jest.Mock; findMany: jest.Mock; create: jest.Mock };
  $transaction: jest.Mock;
}

describe('AchievementsModule (Unit Tests)', () => {
  let controller: AchievementsController;
  let service: AchievementsService;
  let prisma: MockPrismaClient;
  let notificationsService: { createForUser: jest.Mock };

  beforeEach(async () => {
    notificationsService = {
      createForUser: jest.fn().mockResolvedValue({}),
    };

    prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u1',
          created_at: new Date(),
          last_login_at: new Date(),
          student_profile: {
            id: 'sp-1',
            points: 0,
            exam_points: 9,
            equipped_frame: null,
          },
        }),
      },
      achievement: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'ach-bronze',
            code: 'TIER_BRONZE',
            title: 'Thành Tựu Đồng',
            description: 'Hoàn thành 1 trong 3 điều kiện',
            icon: '🥉',
            category: 'TIER',
            rule_type: 'TIER_BRONZE',
            threshold: 1,
            reward_type: 'LIGHTNING',
            reward_value: 2,
            is_active: true,
            created_at: new Date(),
          },
          {
            id: 'ach-exam',
            code: 'FIRST_EXAM',
            title: 'Bước Chân Đầu Tiên',
            description: 'Hoàn thành 1 đề',
            icon: '🚀',
            category: 'EXAM',
            rule_type: 'EXAM_COUNT',
            threshold: 1,
            reward_type: 'GEM',
            reward_value: 5,
            is_active: true,
            created_at: new Date(),
          },
        ]),
        upsert: jest.fn().mockResolvedValue({}),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'ach-new', created_at: new Date(), ...data }),
          ),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      userAchievement: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(
            ({ data }: { data: { achievement_id: string } }) =>
              Promise.resolve({
                id: `ua-${data.achievement_id}`,
                ...data,
                unlocked_at: new Date(),
              }),
          ),
        count: jest.fn().mockResolvedValue(0),
      },
      studentProfile: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
      },
      forumPost: {
        count: jest.fn().mockResolvedValue(1),
      },
      forumComment: {
        count: jest.fn().mockResolvedValue(0),
      },
      examSubmission: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([]),
      },
      studentChapterProgress: {
        count: jest.fn().mockResolvedValue(0),
      },
      examPointLog: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest
        .fn()
        .mockImplementation((cb: (tx: MockPrismaClient) => Promise<unknown>) =>
          cb(prisma),
        ),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AchievementsController],
      providers: [
        AchievementsService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: notificationsService },
      ],
    }).compile();

    controller = module.get<AchievementsController>(AchievementsController);
    service = module.get<AchievementsService>(AchievementsService);
  });

  it('does NOT unlock TIER_BRONZE until ALL 3 conditions are completed', async () => {
    prisma.forumPost.count.mockResolvedValueOnce(0);
    const partialRes = await service.evaluateForUser('u1', { event: 'LOGIN' });
    expect(partialRes.newlyUnlocked.map((a) => a.code)).not.toContain(
      'TIER_BRONZE',
    );
  });

  it('auto-unlocks LIGHTNING tier (all 3-of-3) and GEM achievement inside $transaction', async () => {
    const res = await service.evaluateForUser('u1', { event: 'LOGIN' });
    expect(res.newlyUnlocked).toHaveLength(2);
    expect(res.newlyUnlocked.map((a) => a.code)).toEqual([
      'TIER_BRONZE',
      'FIRST_EXAM',
    ]);

    expect(prisma.studentProfile.update).toHaveBeenCalledWith({
      where: { id: 'sp-1' },
      data: { exam_points: { increment: 2 } },
    });
    expect(prisma.examPointLog.create).toHaveBeenCalledTimes(1);
    const pointLogCall = prisma.examPointLog.create.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    expect(pointLogCall[0].data).toMatchObject({
      student_id: 'sp-1',
      action_type: 'ACHIEVEMENT_REWARD',
      points_delta: 2,
    });
    expect(prisma.studentProfile.update).toHaveBeenCalledWith({
      where: { id: 'sp-1' },
      data: { points: { increment: 5 } },
    });
    expect(notificationsService.createForUser).toHaveBeenCalledTimes(2);
  });

  it('skips duplicate rewards gracefully on P2002 unique violation', async () => {
    prisma.userAchievement.create.mockRejectedValueOnce({ code: 'P2002' });
    const res = await service.evaluateForUser('u1');
    expect(res.newlyUnlocked).toHaveLength(1);
    expect(res.newlyUnlocked[0].code).toBe('FIRST_EXAM');
  });

  it('lists achievements with rewardType and rewardValue for authenticated user', async () => {
    const res = await controller.myAchievements({ id: 'u1' });
    expect(res.success).toBe(true);
    expect(res.data.items).toHaveLength(2);
    expect(res.data.items[0]).toMatchObject({
      code: 'TIER_BRONZE',
      rewardType: 'LIGHTNING',
      rewardValue: 2,
    });
    expect(res.data.items[1]).toMatchObject({
      code: 'FIRST_EXAM',
      rewardType: 'GEM',
      rewardValue: 5,
    });
  });

  it('creates a new achievement using reward_type and reward_value', async () => {
    const res = await controller.create({
      code: 'FORUM_STAR',
      title: 'Ngôi Sao Diễn Đàn',
      category: 'FORUM',
      ruleType: 'FORUM_COMMENT_COUNT',
      threshold: 10,
      rewardType: 'LIGHTNING',
      rewardValue: 3,
    });
    expect(res.success).toBe(true);
    expect(prisma.achievement.create).toHaveBeenCalledTimes(1);
    const createCall = prisma.achievement.create.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    expect(createCall[0].data).toMatchObject({
      code: 'FORUM_STAR',
      reward_type: 'LIGHTNING',
      reward_value: 3,
    });
  });

  it('creates and awards BOTH Lightning and Gem rewards simultaneously', async () => {
    await controller.create({
      code: 'DUAL_REWARD',
      title: 'Chiến Binh Toàn Năng',
      category: 'SPECIAL',
      ruleType: 'EXAM_COUNT',
      threshold: 1,
      rewardLightning: 3,
      rewardGem: 7,
    });
    const createCall = prisma.achievement.create.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    expect(createCall[0].data).toMatchObject({
      code: 'DUAL_REWARD',
      reward_type: 'BOTH:L3:G7',
      reward_value: 10,
    });

    prisma.achievement.findMany.mockResolvedValueOnce([
      {
        id: 'ach-dual',
        code: 'DUAL_REWARD',
        title: 'Chiến Binh Toàn Năng',
        description: 'Thưởng kép Sét và Ngọc',
        icon: '🌟',
        category: 'SPECIAL',
        rule_type: 'EXAM_COUNT',
        threshold: 1,
        reward_type: 'BOTH:L3:G7',
        reward_value: 10,
        is_active: true,
        created_at: new Date(),
      },
    ]);

    const res = await service.evaluateForUser('u1');
    expect(res.newlyUnlocked).toHaveLength(1);
    expect(res.newlyUnlocked[0]).toMatchObject({
      rewardType: 'BOTH',
      rewardLightning: 3,
      rewardGem: 7,
    });
    expect(prisma.studentProfile.update).toHaveBeenCalledWith({
      where: { id: 'sp-1' },
      data: { exam_points: { increment: 3 } },
    });
    expect(prisma.studentProfile.update).toHaveBeenCalledWith({
      where: { id: 'sp-1' },
      data: { points: { increment: 7 } },
    });
  });

  it('auto-unlocks custom achievement (rule_type=CUSTOM, category=LEARNING) and returns custom badge for Forum', async () => {
    jest
      .spyOn(
        service as unknown as { persistOfflineStoreToDisk: () => void },
        'persistOfflineStoreToDisk',
      )
      .mockImplementation(() => { });

    prisma.achievement.create.mockRejectedValueOnce(new Error('DB offline'));
    const created = await service.createAchievement({
      code: 'TRY_TEST',
      title: 'thành tựu đỉnh',
      description: 'Hoàn thành 1 bài luyện thi',
      icon: '🏆',
      category: 'LEARNING',
      ruleType: 'CUSTOM',
      threshold: 1,
      rewardGem: 2,
      badgeTitle: 'tân binh',
    });
    expect(created).toMatchObject({
      code: 'TRY_TEST',
      badge_title: 'tân binh',
    });

    prisma.achievement.findMany.mockRejectedValueOnce(new Error('DB offline'));
    const evalRes = await service.evaluateForUser('u-custom-1', {
      event: 'EXAM_SUBMIT',
      score: 7.5,
    });
    const tryEvt = evalRes.newlyUnlocked.find((a) => a.code === 'TRY_TEST');
    expect(tryEvt).toBeDefined();
    expect(tryEvt).toMatchObject({
      code: 'TRY_TEST',
      badgeTitle: 'tân binh',
      rewardGem: 2,
    });

    prisma.userAchievement.findMany.mockRejectedValueOnce(
      new Error('DB offline'),
    );
    const badges = await service.getHighestBadgeForUsers(['u-custom-1']);
    expect(badges.get('u-custom-1')).toMatchObject({
      code: 'TRY_TEST',
      badgeTitle: 'tân binh',
      icon: '🏆',
    });
  });

  it('exposes API rule catalog and evaluates DAILY_CLAIM, FORUM_COMMENT_COUNT, and HIGH_SCORE_8_COUNT with dual rewards', async () => {
    jest
      .spyOn(
        service as unknown as { persistOfflineStoreToDisk: () => void },
        'persistOfflineStoreToDisk',
      )
      .mockImplementation(() => { });

    const catalogRes = controller.getRuleCatalog();
    expect(catalogRes.success).toBe(true);
    expect(catalogRes.data.rules.map((r) => r.code)).toEqual(
      expect.arrayContaining([
        'EXAM_COUNT',
        'HIGH_SCORE_8_COUNT',
        'HIGH_SCORE_COUNT',
        'PERFECT_SCORE',
        'FORUM_POST_COUNT',
        'FORUM_COMMENT_COUNT',
        'DAILY_CLAIM',
        'STREAK_DAYS',
        'LOGIN_COUNT',
        'TOP1_LEADERBOARD',
      ]),
    );

    prisma.achievement.create.mockRejectedValue(new Error('DB offline'));
    await service.createAchievement({
      code: 'DAILY_1',
      title: 'Điểm Danh Chuyên Cần',
      description: 'Điểm danh nhận Tia Sáng 1 lần',
      category: 'STREAK',
      ruleType: 'DAILY_CLAIM',
      threshold: 1,
      rewardLightning: 1,
      rewardGem: 2,
      badgeTitle: 'Chăm Chỉ',
    });
    await service.createAchievement({
      code: 'COMMENT_1',
      title: 'Người Góp Ý',
      description: 'Bình luận 1 lần trên Diễn đàn',
      category: 'FORUM',
      ruleType: 'FORUM_COMMENT_COUNT',
      threshold: 1,
      rewardGem: 3,
    });
    await service.createAchievement({
      code: 'SCORE8_1',
      title: 'Vượt Ngưỡng 8 Điểm',
      description: 'Đạt ≥ 8 điểm ở 1 bài luyện thi',
      category: 'SCORE',
      ruleType: 'HIGH_SCORE_8_COUNT',
      threshold: 1,
      rewardLightning: 2,
    });

    prisma.achievement.findMany.mockRejectedValue(new Error('DB offline'));

    // Before daily claim, DAILY_1 must NOT unlock on login alone
    const loginRes = await service.evaluateForUser('u-all-rules', {
      event: 'LOGIN',
    });
    expect(
      loginRes.newlyUnlocked.find((a) => a.code === 'DAILY_1'),
    ).toBeUndefined();

    // Daily claim unlocks DAILY_1 (+1 Sét, +2 Ngọc)
    const dailyRes = await service.evaluateForUser('u-all-rules', {
      event: 'DAILY_CLAIM',
    });
    expect(
      dailyRes.newlyUnlocked.find((a) => a.code === 'DAILY_1'),
    ).toMatchObject({
      code: 'DAILY_1',
      rewardLightning: 1,
      rewardGem: 2,
      badgeTitle: 'Chăm Chỉ',
    });

    // Forum comment unlocks COMMENT_1 (+3 Ngọc)
    const cmtRes = await service.evaluateForUser('u-all-rules', {
      event: 'FORUM_COMMENT',
    });
    expect(
      cmtRes.newlyUnlocked.find((a) => a.code === 'COMMENT_1'),
    ).toMatchObject({
      code: 'COMMENT_1',
      rewardGem: 3,
    });

    // Exam with score 8.5 unlocks SCORE8_1 (+2 Sét)
    const examRes = await service.evaluateForUser('u-all-rules', {
      event: 'EXAM_SUBMIT',
      score: 8.5,
    });
    expect(
      examRes.newlyUnlocked.find((a) => a.code === 'SCORE8_1'),
    ).toMatchObject({
      code: 'SCORE8_1',
      rewardLightning: 2,
    });

    const bonus = service.getOfflineRewardBonus('u-all-rules');
    expect(bonus.lightning).toBeGreaterThanOrEqual(3);
    expect(bonus.diamonds).toBeGreaterThanOrEqual(5);
  });

  it('exposes API rule catalog and evaluates DAILY_CLAIM, FORUM_COMMENT_COUNT, and HIGH_SCORE_8_COUNT with dual rewards', async () => {
    jest
      .spyOn(
        service as unknown as { persistOfflineStoreToDisk: () => void },
        'persistOfflineStoreToDisk',
      )
      .mockImplementation(() => { });

    const catalogRes = controller.getRuleCatalog();
    expect(catalogRes.success).toBe(true);
    expect(catalogRes.data.rules.map((r) => r.code)).toEqual(
      expect.arrayContaining([
        'EXAM_COUNT',
        'HIGH_SCORE_8_COUNT',
        'HIGH_SCORE_COUNT',
        'PERFECT_SCORE',
        'FORUM_POST_COUNT',
        'FORUM_COMMENT_COUNT',
        'DAILY_CLAIM',
        'STREAK_DAYS',
        'LOGIN_COUNT',
        'TOP1_LEADERBOARD',
      ]),
    );

    prisma.achievement.create.mockRejectedValue(new Error('DB offline'));
    await service.createAchievement({
      code: 'DAILY_1',
      title: 'Điểm Danh Chuyên Cần',
      description: 'Điểm danh nhận Tia Sáng 1 lần',
      category: 'STREAK',
      ruleType: 'DAILY_CLAIM',
      threshold: 1,
      rewardLightning: 1,
      rewardGem: 2,
      badgeTitle: 'Chăm Chỉ',
    });
    await service.createAchievement({
      code: 'COMMENT_1',
      title: 'Người Góp Ý',
      description: 'Bình luận 1 lần trên Diễn đàn',
      category: 'FORUM',
      ruleType: 'FORUM_COMMENT_COUNT',
      threshold: 1,
      rewardGem: 3,
    });
    await service.createAchievement({
      code: 'SCORE8_1',
      title: 'Vượt Ngưỡng 8 Điểm',
      description: 'Đạt ≥ 8 điểm ở 1 bài luyện thi',
      category: 'SCORE',
      ruleType: 'HIGH_SCORE_8_COUNT',
      threshold: 1,
      rewardLightning: 2,
    });

    prisma.achievement.findMany.mockRejectedValue(new Error('DB offline'));

    // Before daily claim, DAILY_1 must NOT unlock on login alone
    const loginRes = await service.evaluateForUser('u-all-rules', {
      event: 'LOGIN',
    });
    expect(loginRes.newlyUnlocked.find((a) => a.code === 'DAILY_1')).toBeUndefined();

    // Daily claim unlocks DAILY_1 (+1 Sét, +2 Ngọc)
    const dailyRes = await service.evaluateForUser('u-all-rules', {
      event: 'DAILY_CLAIM',
    });
    expect(dailyRes.newlyUnlocked.find((a) => a.code === 'DAILY_1')).toMatchObject({
      code: 'DAILY_1',
      rewardLightning: 1,
      rewardGem: 2,
      badgeTitle: 'Chăm Chỉ',
    });

    // Forum comment unlocks COMMENT_1 (+3 Ngọc)
    const cmtRes = await service.evaluateForUser('u-all-rules', {
      event: 'FORUM_COMMENT',
    });
    expect(cmtRes.newlyUnlocked.find((a) => a.code === 'COMMENT_1')).toMatchObject({
      code: 'COMMENT_1',
      rewardGem: 3,
    });

    // Exam with score 8.5 unlocks SCORE8_1 (+2 Sét)
    const examRes = await service.evaluateForUser('u-all-rules', {
      event: 'EXAM_SUBMIT',
      score: 8.5,
    });
    expect(examRes.newlyUnlocked.find((a) => a.code === 'SCORE8_1')).toMatchObject({
      code: 'SCORE8_1',
      rewardLightning: 2,
    });

    const bonus = service.getOfflineRewardBonus('u-all-rules');
    expect(bonus.lightning).toBeGreaterThanOrEqual(3);
    expect(bonus.diamonds).toBeGreaterThanOrEqual(5);
  });

  it('prevents duplicate offline code, cascades deletes, hides inactive badges, and returns newlyUnlocked on listAchievements', async () => {
    prisma.achievement.create.mockRejectedValue(new Error('DB offline'));
    prisma.achievement.findUnique.mockRejectedValue(new Error('DB offline'));
    prisma.achievement.findMany.mockRejectedValue(new Error('DB offline'));
    prisma.user.findUnique.mockRejectedValue(new Error('DB offline'));
    prisma.userAchievement.findMany.mockRejectedValue(new Error('DB offline'));

    const created = await service.createAchievement({
      code: 'UNIQUE_BADGE_1',
      title: 'Chiến Binh Diễn Đàn',
      description: 'Đăng 1 bài viết diễn đàn',
      category: 'FORUM',
      ruleType: 'FORUM_POST_COUNT',
      threshold: 1,
      rewardLightning: 3,
      rewardGem: 2,
      badgeTitle: 'Hiệp Sĩ Bài Viết',
    });

    // Duplicate code in offline mode must throw instead of silently overwriting
    await expect(
      service.createAchievement({
        code: 'UNIQUE_BADGE_1',
        title: 'Bản Trùng',
        description: 'Trùng mã',
        category: 'FORUM',
        ruleType: 'FORUM_POST_COUNT',
        threshold: 1,
        rewardLightning: 5,
      }),
    ).rejects.toThrow('đã tồn tại');

    // Award manually in offline mode and verify ledger + highestTitle + badge
    await service.awardAchievement('u-audit-1', created.id);
    const bonusAfterAward = service.getOfflineRewardBonus('u-audit-1');
    expect(bonusAfterAward.lightning).toBe(3);
    expect(bonusAfterAward.diamonds).toBe(2);
    expect(bonusAfterAward.highestTitle).toBe('Hiệp Sĩ Bài Viết');

    const badgesActive = await service.getHighestBadgeForUsers(['u-audit-1']);
    expect(badgesActive.get('u-audit-1')?.badgeTitle).toBe('Hiệp Sĩ Bài Viết');

    // Deactivating the achievement must hide its badge on Forum
    await service.toggleAchievement(created.id);
    const badgesInactive = await service.getHighestBadgeForUsers(['u-audit-1']);
    expect(badgesInactive.get('u-audit-1')).toBeUndefined();

    // Reactivate, then delete: must cascade-remove unlocks and admin stats
    await service.toggleAchievement(created.id);
    await service.deleteAchievement(created.id);

    const badgesAfterDelete = await service.getHighestBadgeForUsers(['u-audit-1']);
    expect(badgesAfterDelete.get('u-audit-1')).toBeUndefined();

    const adminStats = await service.getAdminStats();
    expect(
      adminStats.recentUnlocks.find((u) => u.achievementCode === 'UNIQUE_BADGE_1'),
    ).toBeUndefined();

    // listAchievements returns newlyUnlocked when a user qualifies upon visiting the page
    await service.evaluateForUser('u-audit-2', { event: 'LOGIN' });
    await service.createAchievement({
      code: 'AUTO_ON_VISIT',
      title: 'Khách Quen',
      description: 'Đăng nhập lần đầu',
      category: 'SPECIAL',
      ruleType: 'LOGIN_COUNT',
      threshold: 1,
      rewardLightning: 1,
    });
    const listRes = await service.listAchievements('u-audit-2');
    expect(
      listRes.newlyUnlocked?.find((a) => a.code === 'AUTO_ON_VISIT'),
    ).toMatchObject({
      code: 'AUTO_ON_VISIT',
      rewardLightning: 1,
    });
  });

  it('supports multi-condition custom achievements with per-condition task checklist and N/N unlock rule', async () => {
    prisma.achievement.create.mockRejectedValue(new Error('DB offline'));
    prisma.achievement.findMany.mockRejectedValue(new Error('DB offline'));
    prisma.userAchievement.findMany.mockRejectedValue(new Error('DB offline'));

    await service.createAchievement({
      code: 'COMBO_MASTER',
      title: 'Chiến Binh Toàn Diện',
      category: 'LEARNING',
      conditions: [
        { ruleType: 'EXAM_COUNT', threshold: 2 },
        { ruleType: 'FORUM_POST_COUNT', threshold: 1 },
        { ruleType: 'DAILY_CLAIM', threshold: 1 },
      ],
      rewardLightning: 4,
      rewardGem: 3,
      badgeTitle: 'Toàn Diện',
    });

    // Complete only 1 of 3 conditions (Forum Post) -> must NOT unlock yet, shows 1/3 checklist
    const afterPost = await service.evaluateForUser('u-combo-1', {
      event: 'FORUM_POST',
    });
    expect(
      afterPost.newlyUnlocked.find((a) => a.code === 'COMBO_MASTER'),
    ).toBeUndefined();

    const midList = await service.listAchievements('u-combo-1');
    const midItem = midList.items.find((i) => i.code === 'COMBO_MASTER');
    expect(midItem).toBeDefined();
    expect(midItem?.unlocked).toBe(false);
    expect(midItem?.completedTasksCount).toBe(1);
    expect(midItem?.tasks).toHaveLength(3);
    expect(midItem?.tasks[0]).toMatchObject({ current: 0, target: 2, completed: false });
    expect(midItem?.tasks[1]).toMatchObject({ current: 1, target: 1, completed: true });
    expect(midItem?.tasks[2]).toMatchObject({ current: 0, target: 1, completed: false });

    // Complete remaining 2 conditions (2 exams + 1 daily claim) -> unlocks and grants rewards
    await service.evaluateForUser('u-combo-1', { event: 'EXAM_SUBMIT', score: 8 });
    await service.evaluateForUser('u-combo-1', { event: 'EXAM_SUBMIT', score: 9 });
    const finalEval = await service.evaluateForUser('u-combo-1', {
      event: 'DAILY_CLAIM',
    });
    expect(
      finalEval.newlyUnlocked.find((a) => a.code === 'COMBO_MASTER'),
    ).toMatchObject({
      code: 'COMBO_MASTER',
      rewardLightning: 4,
      rewardGem: 3,
      badgeTitle: 'Toàn Diện',
    });

    const doneList = await service.listAchievements('u-combo-1');
    const doneItem = doneList.items.find((i) => i.code === 'COMBO_MASTER');
    expect(doneItem?.unlocked).toBe(true);
    expect(doneItem?.completedTasksCount).toBe(3);
    expect(doneItem?.tasks.every((t) => t.completed)).toBe(true);
  });
});
