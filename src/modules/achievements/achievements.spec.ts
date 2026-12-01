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
      .mockImplementation(() => {});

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
});
