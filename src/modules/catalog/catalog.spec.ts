import { CatalogService } from './catalog.service';
import { SeasonStatus } from '@prisma/client';

describe('CatalogService', () => {
  let service: CatalogService;

  const mockPrisma: any = {
    studentProfile: {
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
    leaderboardSeason: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    seasonDistributionLog: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    examPointLog: {
      create: jest.fn(),
    },
    order: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    subscriptionPackage: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    notification: {
      create: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    $transaction: jest.fn((ops: any[]) => Promise.all(ops)),
  };

  const mockPayOSService: any = {};
  const mockNotificationsService: any = {
    createForUser: jest.fn().mockResolvedValue({}),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CatalogService(mockPrisma, mockPayOSService, mockNotificationsService);
  });

  it('should filter leaderboard by grade and search term', async () => {
    mockPrisma.studentProfile.findMany.mockResolvedValue([
      {
        id: 'sp-1',
        grade_level: 'Lớp 12',
        points: 1500,
        exam_points: 18,
        user: {
          id: 'u-1',
          fullname: 'Nguyễn Minh',
          email: 'minh@schoolify.vn',
          avatar_url: null,
        },
        submissions: [{ score: 9.5, status: 'SUBMITTED' }],
      },
      {
        id: 'sp-2',
        grade_level: 'Lớp 10',
        points: 1200,
        exam_points: 9,
        user: {
          id: 'u-2',
          fullname: 'Trần An',
          email: 'an@schoolify.vn',
          avatar_url: null,
        },
        submissions: [],
      },
    ]);

    const res = await service.getLeaderboard({ grade: 'GRADE_12', search: 'Minh' });
    expect(res).toHaveLength(1);
    expect(res[0].fullname).toBe('Nguyễn Minh');
    expect(res[0].rank).toBe(1);
  });

  it('should create and list leaderboard seasons', async () => {
    mockPrisma.leaderboardSeason.count.mockResolvedValue(1);
    mockPrisma.studentProfile.count.mockResolvedValue(42);
    mockPrisma.leaderboardSeason.findMany.mockResolvedValue([
      {
        id: 's-1',
        code: 'SS-2026-Q1',
        name: 'Mùa 1',
        description: 'Mô tả',
        status: SeasonStatus.ACTIVE,
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
        freeze_date: new Date('2026-12-30'),
        total_participants: 0,
        total_gems_pool: 25000,
        is_frozen: false,
        scoring_multiplier: 1,
        rules: [],
        rewards: [],
        distribution_status: 'NOT_STARTED',
      },
    ]);

    const seasons = await service.listSeasons();
    expect(seasons).toHaveLength(1);
    expect(seasons[0].totalParticipants).toBe(42);
    expect(seasons[0].code).toBe('SS-2026-Q1');
  });

  it('should distribute season rewards and notify winners', async () => {
    mockPrisma.leaderboardSeason.findUnique.mockResolvedValue({
      id: 's-1',
      code: 'SS-2026-Q1',
      name: 'Mùa 1',
      distribution_status: 'NOT_STARTED',
      rewards: [{ minRank: 1, maxRank: 1, gemReward: 500, badgeName: 'Quán Quân' }],
    });

    mockPrisma.studentProfile.findMany.mockResolvedValue([
      {
        id: 'sp-1',
        grade_level: '12',
        points: 100,
        exam_points: 9,
        user: {
          id: 'u-1',
          fullname: 'Nguyễn Minh',
          email: 'minh@schoolify.vn',
          avatar_url: null,
        },
        submissions: [],
      },
    ]);

    mockPrisma.studentProfile.update.mockResolvedValue({});
    mockPrisma.examPointLog.create.mockResolvedValue({});
    mockPrisma.leaderboardSeason.update.mockResolvedValue({
      id: 's-1',
      code: 'SS-2026-Q1',
      name: 'Mùa 1',
      description: 'Desc',
      status: SeasonStatus.COMPLETED,
      start_date: new Date(),
      end_date: new Date(),
      is_frozen: true,
      total_participants: 1,
      total_gems_pool: 500,
      scoring_multiplier: 1,
      rules: [],
      rewards: [],
      distributed_gems: 500,
      distribution_status: 'COMPLETED',
    });
    mockPrisma.seasonDistributionLog.create.mockResolvedValue({
      id: 'log-1',
      season_id: 's-1',
      season_name: 'Mùa 1',
      season_code: 'SS-2026-Q1',
      settled_at: new Date(),
      admin_name: 'Admin',
      admin_email: 'admin@schoolify.vn',
      total_recipients: 1,
      total_gems_distributed: 500,
      status: 'SUCCESS',
      top_winners: [],
    });

    const result = await service.distributeSeasonRewards('s-1', {
      fullname: 'Admin',
      email: 'admin@schoolify.vn',
    });

    expect(result.log.totalRecipients).toBe(1);
    expect(result.log.totalGemsDistributed).toBe(500);
    expect(mockNotificationsService.createForUser).toHaveBeenCalledTimes(1);
  });

  const setupConfirmOrderMocks = (orderRow: any) => {
    mockPrisma.order.findUnique.mockResolvedValue(orderRow);
    mockPrisma.order.update.mockImplementation(async ({ where }: any) => ({
      ...orderRow,
      id: where.id,
      reference_type: 'SUBSCRIPTION',
      status: 'PAID',
      payment_method: 'BANK',
      created_at: new Date(),
    }));
    mockPrisma.studentProfile.update.mockResolvedValue({});
    mockPrisma.examPointLog.create.mockResolvedValue({});
    mockPrisma.notification.create.mockResolvedValue({});
  };

  it('should compute package_expires_at for MONTHLY order using package duration_days', async () => {
    setupConfirmOrderMocks({
      id: 'ord-monthly',
      user_id: 'u-1',
      status: 'PENDING',
      item_price_snapshot: 50000,
      item_name_snapshot: {
        packageName: 'Gói Bứt Phá (50k) (1 Tháng)',
        billingCycle: 'MONTHLY',
        durationDays: 45,
      },
      subscription: { id: 'pkg-1', name: 'Gói Bứt Phá (50k)', billing_cycle: 'MONTHLY', duration_days: 45 },
      user: {
        id: 'u-1',
        fullname: 'Nguyễn Minh',
        email: 'minh@schoolify.vn',
        student_profile: { id: 'sp-1', points: 10 },
      },
    });

    const before = Date.now();
    const res = await service.confirmOrderPayment('ord-monthly');
    const after = Date.now();

    expect(res.durationDays).toBe(45);
    const updateCall = mockPrisma.studentProfile.update.mock.calls[0][0];
    const expiresMs = new Date(updateCall.data.package_expires_at).getTime();
    const expectedMs = 45 * 24 * 60 * 60 * 1000;
    expect(expiresMs).toBeGreaterThanOrEqual(before + expectedMs - 1000);
    expect(expiresMs).toBeLessThanOrEqual(after + expectedMs + 1000);
  });

  it('should compute 365 days expiration for YEARLY order even when base package is MONTHLY 30 days', async () => {
    setupConfirmOrderMocks({
      id: 'ord-yearly',
      user_id: 'u-1',
      status: 'PENDING',
      item_price_snapshot: 960000,
      item_name_snapshot: {
        packageName: 'Gói Thủ Khoa VIP (100k) (1 Năm)',
        billingCycle: 'YEARLY',
        durationDays: 30, // Legacy snapshot bug value should be overridden to 365
      },
      subscription: { id: 'pkg-vip', name: 'Gói Thủ Khoa VIP (100k)', billing_cycle: 'MONTHLY', duration_days: 30 },
      user: {
        id: 'u-1',
        fullname: 'Nguyễn Minh',
        email: 'minh@schoolify.vn',
        student_profile: { id: 'sp-1', points: 20 },
      },
    });

    const before = Date.now();
    const res = await service.confirmOrderPayment('ord-yearly');
    const after = Date.now();

    expect(res.activePackage).toBe('STUDENT_100K');
    expect(res.durationDays).toBe(365);
    const updateCall = mockPrisma.studentProfile.update.mock.calls[0][0];
    const expiresMs = new Date(updateCall.data.package_expires_at).getTime();
    const expectedMs = 365 * 24 * 60 * 60 * 1000;
    expect(expiresMs).toBeGreaterThanOrEqual(before + expectedMs - 1000);
    expect(expiresMs).toBeLessThanOrEqual(after + expectedMs + 1000);
  });

  it('should set package_expires_at to null for LIFETIME packages', async () => {
    setupConfirmOrderMocks({
      id: 'ord-life',
      user_id: 'u-1',
      status: 'PENDING',
      item_price_snapshot: 100000,
      item_name_snapshot: {
        packageName: 'Gói Thủ Khoa VIP Trọn Đời',
        billingCycle: 'LIFETIME',
        durationDays: null,
      },
      subscription: { id: 'pkg-life', name: 'Gói VIP Trọn Đời', billing_cycle: 'LIFETIME', duration_days: null },
      user: {
        id: 'u-1',
        fullname: 'Nguyễn Minh',
        email: 'minh@schoolify.vn',
        student_profile: { id: 'sp-1', points: 0 },
      },
    });

    const res = await service.confirmOrderPayment('ord-life');
    expect(res.durationDays).toBeNull();
    expect(res.packageExpiresAt).toBeNull();
    expect(mockPrisma.studentProfile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ package_expires_at: null }),
      }),
    );
  });

  it('should store resolved durationDays in createOrder and default YEARLY package duration to 365', async () => {
    mockPrisma.subscriptionPackage.create.mockImplementation(async ({ data }: any) => ({
      id: 'pkg-y',
      ...data,
    }));
    const createdPkg = await service.createPackage({
      name: 'Gói Năm',
      price: 480000,
      billing_cycle: 'YEARLY',
    });
    expect(createdPkg.duration_days).toBe(365);

    mockPrisma.user.findUnique.mockResolvedValue({ id: 'u-1', fullname: 'Minh', email: 'm@s.vn' });
    mockPrisma.subscriptionPackage.findMany.mockResolvedValue([
      {
        id: 'pkg-m',
        name: 'Gói Bứt Phá (50k)',
        price: 50000,
        billing_cycle: 'MONTHLY',
        duration_days: 30,
        features: [],
      },
    ]);
    mockPrisma.order.create.mockImplementation(async ({ data }: any) => ({
      id: 'ord-new',
      ...data,
      created_at: new Date(),
      user: { id: 'u-1', fullname: 'Minh', email: 'm@s.vn', role: 'USER' },
      subscription: { id: 'pkg-m', name: 'Gói Bứt Phá (50k)' },
    }));

    await service.createOrder({
      userId: 'u-1',
      packageId: 'pkg-m',
      packageName: 'Gói Bứt Phá (50k) (1 Năm)',
      amount: 480000,
      billingCycle: 'YEARLY',
    });

    expect(mockPrisma.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          item_name_snapshot: expect.objectContaining({
            billingCycle: 'YEARLY',
            durationDays: 365,
          }),
        }),
      }),
    );
  });

  it('should NOT grant lump-sum gems on confirmOrderPayment and should expose dailyXinCap (50 / 100)', async () => {
    setupConfirmOrderMocks({
      id: 'ord-50k-nocap-bonus',
      user_id: 'u-1',
      status: 'PENDING',
      item_price_snapshot: 50000,
      item_name_snapshot: {
        packageName: 'Gói Bứt Phá (50k) (1 Tháng)',
        billingCycle: 'MONTHLY',
        durationDays: 30,
      },
      subscription: { id: 'pkg-50', name: 'Gói Bứt Phá (50k)', billing_cycle: 'MONTHLY', duration_days: 30 },
      user: {
        id: 'u-1',
        fullname: 'Nguyễn Minh',
        email: 'minh@schoolify.vn',
        student_profile: { id: 'sp-1', points: 12 },
      },
    });

    const res50 = await service.confirmOrderPayment('ord-50k-nocap-bonus');
    expect(res50.activePackage).toBe('STUDENT_50K');
    expect(res50.bonusPointsAwarded).toBe(0);
    expect(res50.dailyFreeAllowance).toBe(18);
    expect(res50.dailyXinAllowance).toBe(5);
    expect(res50.dailyXinCap).toBe(50);

    const update50 = mockPrisma.studentProfile.update.mock.calls[0][0];
    expect(update50.data.points).toBeUndefined();
    expect(update50.data.exam_points).toBe(18);

    jest.clearAllMocks();
    setupConfirmOrderMocks({
      id: 'ord-100k-nocap-bonus',
      user_id: 'u-2',
      status: 'PENDING',
      item_price_snapshot: 100000,
      item_name_snapshot: {
        packageName: 'Gói Thủ Khoa VIP (100k) (1 Tháng)',
        billingCycle: 'MONTHLY',
        durationDays: 30,
      },
      subscription: { id: 'pkg-100', name: 'Gói Thủ Khoa VIP (100k)', billing_cycle: 'MONTHLY', duration_days: 30 },
      user: {
        id: 'u-2',
        fullname: 'Trần An',
        email: 'an@schoolify.vn',
        student_profile: { id: 'sp-2', points: 40 },
      },
    });

    const res100 = await service.confirmOrderPayment('ord-100k-nocap-bonus');
    expect(res100.activePackage).toBe('STUDENT_100K');
    expect(res100.bonusPointsAwarded).toBe(0);
    expect(res100.dailyFreeAllowance).toBe(29);
    expect(res100.dailyXinAllowance).toBe(10);
    expect(res100.dailyXinCap).toBe(100);

    const update100 = mockPrisma.studentProfile.update.mock.calls[0][0];
    expect(update100.data.points).toBeUndefined();
    expect(update100.data.exam_points).toBe(29);
  });

  describe('validateVoucher', () => {
    const voucherInv = (over: Record<string, unknown> = {}) => ({
      id: 'inv-1',
      type: 'SCH-VCH-123456',
      active: true,
      item: { type: 'VOUCHER', name: 'Voucher giảm 50% gói 100.000đ', meta: { discountPct: 50, packagePrice: 100000 } },
      ...over,
    });

    beforeEach(() => {
      mockPrisma.studentProfile.findUnique = jest.fn().mockResolvedValue({ id: 'sp-1', user_id: 'u1' });
      mockPrisma.studentInventory = { findFirst: jest.fn() };
    });

    it('returns discounted price for a valid voucher on the matching package', async () => {
      mockPrisma.studentInventory.findFirst.mockResolvedValue(voucherInv());
      const res = await service.validateVoucher('u1', ' sch-vch-123456 ', 100000);
      expect(res).toMatchObject({ valid: true, discountPct: 50, originalPrice: 100000, finalPrice: 50000 });
    });

    it('rejects a voucher used on the wrong package price', async () => {
      mockPrisma.studentInventory.findFirst.mockResolvedValue(voucherInv());
      await expect(service.validateVoucher('u1', 'SCH-VCH-123456', 50000)).rejects.toThrow(/chỉ áp dụng cho gói/);
    });

    it('rejects an already used voucher', async () => {
      mockPrisma.studentInventory.findFirst.mockResolvedValue(voucherInv({ active: false }));
      await expect(service.validateVoucher('u1', 'SCH-VCH-123456', 100000)).rejects.toThrow(/đã được sử dụng/);
    });

    it('rejects unknown codes', async () => {
      mockPrisma.studentInventory.findFirst.mockResolvedValue(null);
      await expect(service.validateVoucher('u1', 'NOPE', 100000)).rejects.toThrow(/không hợp lệ/);
    });
  });
});
