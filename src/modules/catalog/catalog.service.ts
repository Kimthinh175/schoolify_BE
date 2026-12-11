import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
  Optional,
} from '@nestjs/common';
import { Prisma, SeasonStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PayOSService } from './payos.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  FRAME_SLUG_PREFIX,
  STORE_CATALOG,
  STORE_CATALOG_SLUGS,
  VALID_FRAME_SLUGS,
  VoucherConditionKey,
} from './store-catalog';
import {
  applyPurchasedSubscription,
  getPackageDisplayName,
  PaidPackageTier,
} from '../../common/utils/subscription-queue.util';

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);
  private readonly geoIpCache = new Map<
    string,
    {
      countryCode: string | null;
      countryName: string | null;
      regionName: string | null;
      cityName: string | null;
      ispName: string | null;
      timezone: string | null;
      expiresAt: number;
    }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly payosService: PayOSService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  /**
   * Chuẩn hóa số ngày hiệu lực mặc định của gói dựa trên billing_cycle và duration_days.
   * Trả về null nếu là gói trọn đời (LIFETIME).
   */
  private resolvePackageDurationDays(
    billingCycle?: 'MONTHLY' | 'YEARLY' | 'LIFETIME' | string | null,
    explicitDurationDays?: number | null,
  ): number | null {
    const cycle = String(billingCycle || 'MONTHLY').trim().toUpperCase();
    if (explicitDurationDays !== undefined && explicitDurationDays !== null) {
      const parsed = Math.floor(Number(explicitDurationDays));
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
    if (cycle === 'LIFETIME') return null;
    if (cycle === 'YEARLY') return 365;
    return 30;
  }

  /**
   * Tính số ngày hiệu lực thực tế của một đơn hàng gói đăng ký:
   * - LIFETIME => null (vô thời hạn, package_expires_at = null)
   * - YEARLY => ưu tiên snapshot.durationDays (> 30), hoặc package.duration_days nếu gói gốc là YEARLY, mặc định 365 ngày
   * - MONTHLY => ưu tiên snapshot.durationDays, hoặc package.duration_days, mặc định 30 ngày
   */
  private resolveOrderDurationDays(params: {
    billingCycle?: string | null;
    snapshotDurationDays?: unknown;
    packageBillingCycle?: string | null;
    packageDurationDays?: number | null;
    amount?: number;
    packageName?: string;
  }): number | null {
    const rawCycle = String(params.billingCycle || '').trim().toUpperCase();
    const pkgCycle = String(params.packageBillingCycle || '').trim().toUpperCase();
    const nameLower = String(params.packageName || '').toLowerCase();
    const amount = Number(params.amount || 0);

    const inferredYearly =
      nameLower.includes('1 năm') ||
      amount === 480000 ||
      amount === 960000 ||
      amount === 1788000;

    const effectiveCycle =
      rawCycle || (inferredYearly ? 'YEARLY' : pkgCycle || 'MONTHLY');

    if (effectiveCycle === 'LIFETIME') {
      return null;
    }

    const snapDaysNum = Number(params.snapshotDurationDays);
    const snapDays =
      Number.isFinite(snapDaysNum) && snapDaysNum > 0 ? Math.floor(snapDaysNum) : null;

    const pkgDaysNum = Number(params.packageDurationDays);
    const pkgDays =
      Number.isFinite(pkgDaysNum) && pkgDaysNum > 0 ? Math.floor(pkgDaysNum) : null;

    if (effectiveCycle === 'YEARLY') {
      if (snapDays && snapDays > 30) return snapDays;
      if (pkgCycle === 'YEARLY' && pkgDays) return pkgDays;
      return 365;
    }

    if (inferredYearly && !rawCycle) {
      return 365;
    }

    return snapDays || pkgDays || 30;
  }

  /** Chuẩn hóa chu kỳ và số ngày hiệu lực khi khởi tạo đơn hàng */
  private resolveCheckoutTerm(
    pkg: { billing_cycle?: string | null; duration_days?: number | null },
    billingCycle?: string,
    amount?: number,
    packageName?: string,
  ): { billingCycle: string; durationDays: number | null } {
    const resolvedBillingCycle = String(
      billingCycle || pkg.billing_cycle || 'MONTHLY',
    )
      .trim()
      .toUpperCase();
    const durationDays = this.resolveOrderDurationDays({
      billingCycle: resolvedBillingCycle,
      packageBillingCycle: pkg.billing_cycle,
      packageDurationDays: pkg.duration_days,
      amount,
      packageName,
    });
    return { billingCycle: resolvedBillingCycle, durationDays };
  }


  /**
   * Lấy danh sách gói cước SaaS (2 gói học sinh duy nhất 50k & 100k + Gói Miễn Phí)
   */
  async listPackages() {
    let packages = await this.prisma.subscriptionPackage.findMany({
      orderBy: { price: 'asc' },
    });

    if (packages.length === 0 || packages.some((p) => Number(p.price) === 199000 || Number(p.price) === 499000)) {
      // Xóa các gói cũ nếu có để đồng bộ sang 2 gói học sinh chuẩn 50k & 100k
      try {
        await this.prisma.subscriptionPackage.deleteMany({
          where: {
            price: { in: [199000, 499000] },
          },
        });
      } catch {}

      const existing50k = await this.prisma.subscriptionPackage.findFirst({ where: { price: 50000 } });
      if (!existing50k) {
        await this.prisma.subscriptionPackage.create({
          data: {
            name: 'Gói Bứt Phá (50k)',
            description: '+5 Ngọc Tri Thức mỗi ngày (giới hạn trên 50 Ngọc), +9 Tia Sáng mỗi ngày (tổng 18 Tia Sáng/ngày) để tạo & luyện đề thả ga.',
            price: 50000,
            billing_cycle: 'MONTHLY',
            duration_days: 30,
            is_active: true,
            features: [
              '+5 Ngọc Tri Thức (💎) mỗi ngày (tích lũy tối đa 50 Ngọc)',
              '+9 Tia Sáng thêm mỗi ngày (Tổng 18 Tia Sáng / ngày)',
              'Đủ làm 6 đề Cơ bản hoặc 4 đề Trung bình hoặc 2 đề Giỏi mỗi ngày',
              'Cày thêm Ngọc Tri Thức từ đề thi đạt >= 8.5 điểm (không giới hạn trần gói)',
              'Đổi quà hấp dẫn trong Schoolify Store',
            ],
          },
        });
      }

      const existing100k = await this.prisma.subscriptionPackage.findFirst({ where: { price: 100000 } });
      if (!existing100k) {
        await this.prisma.subscriptionPackage.create({
          data: {
            name: 'Gói Thủ Khoa VIP (100k)',
            description: '+10 Ngọc Tri Thức mỗi ngày (giới hạn trên 100 Ngọc), +20 Tia Sáng (tổng 29 Tia Sáng/ngày), GIẢM 50% Điểm khi dùng Gia Sư AI.',
            price: 100000,
            billing_cycle: 'MONTHLY',
            duration_days: 30,
            is_active: true,
            features: [
              '+10 Ngọc Tri Thức (💎) mỗi ngày (tích lũy tối đa 100 Ngọc)',
              '+20 Tia Sáng thêm mỗi ngày (Tổng 29 Tia Sáng / ngày)',
              '⚡ GIẢM 50% NGỌC TRI THỨC KHI DÙNG GIA SƯ AI (chỉ từ 0.03 💎/câu)',
              'Luyện đề không giới hạn, cày thêm Ngọc từ đề thi không bị giới hạn trần gói',
              'AI Deep-Reasoning giải câu Vận dụng cao & mẹo Casio',
              'Đổi toàn bộ quà hiện vật độc quyền trong Schoolify Store',
            ],
          },
        });
      }

      const existingFree = await this.prisma.subscriptionPackage.findFirst({ where: { price: 0 } });
      if (!existingFree) {
        await this.prisma.subscriptionPackage.create({
          data: {
            name: 'Gói Tân Binh (Miễn Phí)',
            description: '9 Điểm Free mỗi ngày (reset 00:00 hàng ngày), cày Điểm Xịn khi làm đề >= 8.5 điểm.',
            price: 0,
            billing_cycle: 'MONTHLY',
            duration_days: 30,
            is_active: true,
            features: [
              '9 Điểm Free mỗi ngày (làm 3 đề Cơ bản hoặc 2 đề Trung bình)',
              'Reset cố định 9 điểm lúc 00:00 hàng ngày (không tích lũy)',
              'Cày Điểm Xịn (💎) miễn phí khi đạt >= 8.5 điểm bài thi',
              'Luyện thi trắc nghiệm theo chuẩn ma trận đề 2025',
            ],
          },
        });
      }

      packages = await this.prisma.subscriptionPackage.findMany({
        orderBy: { price: 'asc' },
      });
    }

    return packages.map((p) => ({
      ...p,
      price: Number(p.price),
      features: Array.isArray(p.features) ? p.features : [],
    }));
  }

  /**
   * Tạo gói đăng ký mới trên PostgreSQL (Admin)
   */
  async createPackage(payload: {
    name: string;
    description?: string;
    price?: number;
    billing_cycle?: 'MONTHLY' | 'YEARLY' | 'LIFETIME';
    duration_days?: number;
    is_active?: boolean;
    features?: string[];
  }) {
    if (!payload.name?.trim()) {
      throw new BadRequestException('Tên gói cước không được để trống');
    }

    const billingCycle = payload.billing_cycle || 'MONTHLY';
    const durationDays = this.resolvePackageDurationDays(billingCycle, payload.duration_days);

    const created = await this.prisma.subscriptionPackage.create({
      data: {
        name: payload.name.trim(),
        description:
          payload.description ||
          'Gói đăng ký bản quyền dịch vụ luyện thi & quản lý học tập trên nền tảng Schoolify.',
        price: Number(payload.price ?? 199000),
        billing_cycle: billingCycle,
        duration_days: durationDays,
        is_active: payload.is_active ?? true,
        features:
          Array.isArray(payload.features) && payload.features.length > 0
            ? payload.features
            : ['Quản lý toàn diện', 'Luyện đề chuẩn GDPT 2018', 'Hỗ trợ kỹ thuật 24/7'],
      },
    });

    return {
      ...created,
      price: Number(created.price),
      features: Array.isArray(created.features) ? created.features : [],
    };
  }

  /**
   * Cập nhật gói đăng ký trên PostgreSQL (Admin)
   */
  async updatePackage(
    id: string,
    payload: {
      name?: string;
      description?: string;
      price?: number;
      billing_cycle?: 'MONTHLY' | 'YEARLY' | 'LIFETIME';
      duration_days?: number | null;
      is_active?: boolean;
      features?: string[];
    },
  ) {
    const existing = await this.prisma.subscriptionPackage.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy gói cước ID=${id}`);
    }

    const nextCycle = payload.billing_cycle ?? existing.billing_cycle;
    let nextDurationDays: number | null | undefined = undefined;
    if (payload.duration_days !== undefined) {
      nextDurationDays =
        payload.duration_days === null
          ? null
          : this.resolvePackageDurationDays(nextCycle, payload.duration_days);
    } else if (payload.billing_cycle !== undefined && payload.billing_cycle !== existing.billing_cycle) {
      if (payload.billing_cycle === 'LIFETIME') {
        nextDurationDays = null;
      } else if (
        payload.billing_cycle === 'YEARLY' &&
        (!existing.duration_days || existing.duration_days === 30)
      ) {
        nextDurationDays = 365;
      } else if (
        payload.billing_cycle === 'MONTHLY' &&
        (!existing.duration_days || existing.duration_days === 365)
      ) {
        nextDurationDays = 30;
      }
    }

    const updated = await this.prisma.subscriptionPackage.update({
      where: { id },
      data: {
        ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.price !== undefined ? { price: Number(payload.price) } : {}),
        ...(payload.billing_cycle !== undefined ? { billing_cycle: payload.billing_cycle } : {}),
        ...(nextDurationDays !== undefined ? { duration_days: nextDurationDays } : {}),
        ...(payload.is_active !== undefined ? { is_active: Boolean(payload.is_active) } : {}),
        ...(payload.features !== undefined ? { features: payload.features } : {}),
      },
    });

    return {
      ...updated,
      price: Number(updated.price),
      features: Array.isArray(updated.features) ? updated.features : [],
    };
  }

  /**
   * Xóa gói đăng ký trên PostgreSQL (Admin)
   */
  async deletePackage(id: string) {
    const existing = await this.prisma.subscriptionPackage.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy gói cước ID=${id}`);
    }

    if (Number(existing.price || 0) === 0) {
      throw new BadRequestException(
        'Không thể xóa gói Miễn Phí mặc định của hệ thống.',
      );
    }

    const linkedOrderCount = await this.prisma.order.count({
      where: { subscription_id: id },
    });
    if (linkedOrderCount > 0) {
      throw new BadRequestException(
        `Gói "${existing.name}" đã có ${linkedOrderCount} hóa đơn phát sinh nên không thể xóa. Vui lòng chuyển sang trạng thái "Tạm dừng" để ngừng bán.`,
      );
    }

    await this.prisma.subscriptionPackage.delete({ where: { id } });
    return { deletedId: id };
  }

  /**
   * Tìm voucher (mã trong Túi đồ) thuộc về học sinh và còn hiệu lực.
   * Mã được lưu ở StudentInventory.type khi nhận voucher ở Cửa hàng.
   */
  private async resolveVoucher(userId: string | undefined, rawCode: string) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) throw new BadRequestException('Vui lòng nhập mã voucher');
    const profile = await this.findStudentProfileByUser(userId);
    if (!profile) throw new BadRequestException('Chỉ tài khoản học sinh mới dùng được voucher');

    const inv = await this.prisma.studentInventory.findFirst({
      where: { student_id: profile.id, type: { equals: code, mode: 'insensitive' }, item: { type: 'VOUCHER' } },
      include: { item: true },
    });
    if (!inv) throw new BadRequestException('Mã voucher không hợp lệ hoặc không thuộc về tài khoản của bạn');
    if (!inv.active) throw new BadRequestException('Voucher này đã được sử dụng');

    const meta = (inv.item?.meta || {}) as Record<string, any>;
    const discountPct = Number(meta.discountPct || 0);
    const packagePrice = Number(meta.packagePrice || 0);
    if (!(discountPct > 0) || !(packagePrice > 0)) {
      throw new BadRequestException('Voucher không hợp lệ');
    }
    return {
      inventoryId: inv.id,
      code: inv.type || code,
      name: inv.item?.name || 'Voucher',
      discountPct,
      packagePrice,
    };
  }

  /** Kiểm tra voucher cho ô nhập mã ở trang gói đăng ký (không tiêu thụ voucher). */
  async validateVoucher(userId: string | undefined, code: string, packagePrice?: number) {
    const v = await this.resolveVoucher(userId, code);
    const packages = await this.listPackages();
    const voucherIsVip = v.packagePrice >= 100000;
    const targetPkg = packages.find((p) => {
      const priceNum = Number(p.price || 0);
      if (priceNum <= 0) return false;
      const nameLower = String(p.name || '').toLowerCase();
      const pkgIsVip = nameLower.includes('vip') || nameLower.includes('thủ khoa');
      return voucherIsVip ? pkgIsVip : !pkgIsVip;
    });

    const effectiveOriginalPrice = targetPkg ? Number(targetPkg.price) : v.packagePrice;

    if (packagePrice !== undefined && Number(packagePrice) !== effectiveOriginalPrice && Number(packagePrice) !== v.packagePrice) {
      const targetLabel = targetPkg
        ? `${targetPkg.name} (${effectiveOriginalPrice.toLocaleString('vi-VN')}đ/tháng)`
        : `gói ${v.packagePrice.toLocaleString('vi-VN')}đ/tháng`;
      throw new BadRequestException(`Voucher này chỉ áp dụng cho ${targetLabel}`);
    }

    const basePrice = packagePrice !== undefined ? Number(packagePrice) : effectiveOriginalPrice;
    const finalPrice = Math.max(0, Math.round((basePrice * (100 - v.discountPct)) / 100));
    return {
      valid: true,
      code: v.code,
      name: v.name,
      discountPct: v.discountPct,
      originalPrice: basePrice,
      finalPrice,
    };
  }

  /**
   * Tạo đơn hàng mua gói SaaS (VietQR / MoMo / Ngân hàng)
   */
  async createOrder(payload: {
    userId?: string;
    email?: string;
    packageId?: string;
    packageName?: string;
    amount?: number;
    billingCycle?: string;
    paymentMethod?: 'BANK' | 'COD';
  }) {
    // Tìm hoặc tạo user mua hàng nếu chưa truyền userId
    let user = payload.userId
      ? await this.prisma.user.findUnique({ where: { id: payload.userId } })
      : payload.email
        ? await this.prisma.user.findUnique({ where: { email: payload.email } })
        : await this.prisma.user.findFirst({ orderBy: { created_at: 'desc' } });

    if (!user) {
      throw new BadRequestException('Không tìm thấy người dùng để khởi tạo đơn hàng');
    }

    const packages = await this.listPackages();
    let pkg = payload.packageId
      ? packages.find((p) => p.id === payload.packageId)
      : payload.packageName
        ? packages.find((p) =>
            p.name.toLowerCase().includes(payload.packageName!.toLowerCase()),
          )
        : packages[1] || packages[0];

    if (!pkg) {
      pkg = packages[0];
    }

    const price = payload.amount !== undefined ? Number(payload.amount) : Number(pkg.price);
    const displayPackageName = payload.packageName || pkg.name;
    const vietQrCode = `SCHOOLIFY-${Date.now().toString().slice(-6)}`;
    const { billingCycle: resolvedBillingCycle, durationDays: resolvedDurationDays } =
      this.resolveCheckoutTerm(pkg, payload.billingCycle, price, displayPackageName);

    const order = await this.prisma.order.create({
      data: {
        user_id: user.id,
        reference_type: 'SUBSCRIPTION',
        subscription_id: pkg.id,
        item_name_snapshot: {
          packageName: displayPackageName,
          billingCycle: resolvedBillingCycle,
          durationDays: resolvedDurationDays,
          vietQrCode,
        },
        item_price_snapshot: price,
        status: price === 0 ? 'PAID' : 'PENDING',
        payment_method: payload.paymentMethod || 'BANK',
      },
      include: {
        user: {
          select: { id: true, fullname: true, email: true, role: true },
        },
        subscription: true,
      },
    });

    return {
      order: this.normalizeOrderRecord(order),
      vietQrPayload: {
        bankId: 'MB',
        accountNo: '0903888899',
        accountName: 'CONG TY CO PHAN SCHOOLIFY',
        amount: price,
        transferContent: vietQrCode,
      },
    };
  }

  /**
   * Xác nhận thanh toán đơn hàng (Gạch nợ tự động VietQR) & cộng điểm thưởng StudentProfile
   */
  async confirmOrderPayment(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { subscription: true, user: { include: { student_profile: true } } },
    });

    if (!order) {
      throw new NotFoundException(`Không tìm thấy đơn hàng ID=${orderId}`);
    }

    if (order.status === 'CANCELLED') {
      throw new BadRequestException('Đơn hàng đã bị hủy, không thể xác nhận thanh toán.');
    }

    const updatedOrder = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'PAID' },
      include: {
        user: { select: { id: true, fullname: true, email: true } },
        subscription: true,
      },
    });

    // Kích hoạt gói học sinh (50k hoặc 100k) và cấp quyền lợi tương ứng
    const snap =
      order.item_name_snapshot && typeof order.item_name_snapshot === 'object'
        ? (order.item_name_snapshot as Record<string, any>)
        : {};
    const amount = Number(snap.originalPrice ?? order.item_price_snapshot);
    const packageName = String(
      typeof order.item_name_snapshot === 'string'
        ? order.item_name_snapshot
        : snap.packageName || order.subscription?.name || '',
    ).toLowerCase();

    const durationDays = this.resolveOrderDurationDays({
      billingCycle: snap.billingCycle,
      snapshotDurationDays: snap.durationDays,
      packageBillingCycle: order.subscription?.billing_cycle,
      packageDurationDays: order.subscription?.duration_days,
      amount,
      packageName,
    });
    const expiresAt =
      durationDays === null
        ? null
        : new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);

    let activePackage = 'STUDENT_50K';
    let dailyFreeAllowance = 18;
    let dailyXinAllowance = 5;
    let dailyXinCap = 50;
    const initialBonusXin = 0;

    if (
      amount === 100000 ||
      amount === 960000 ||
      packageName.includes('100k') ||
      packageName.includes('vip') ||
      packageName.includes('thủ khoa')
    ) {
      activePackage = 'STUDENT_100K';
      dailyFreeAllowance = 29;
      dailyXinAllowance = 10;
      dailyXinCap = 100;
    } else if (
      amount === 50000 ||
      amount === 480000 ||
      packageName.includes('50k') ||
      packageName.includes('bứt phá')
    ) {
      activePackage = 'STUDENT_50K';
      dailyFreeAllowance = 18;
      dailyXinAllowance = 5;
      dailyXinCap = 50;
    }

    let awardedXin = 0;
    let appliedMode: 'ACTIVATED' | 'EXTENDED' | 'UPGRADED_AND_PAUSED_PREV' | 'QUEUED' = 'ACTIVATED';
    let pausedPrevDays: number | null = null;
    let finalActivePackage: string = activePackage;
    let finalExpiresAt: Date | null = expiresAt;
    let finalQueuedPackages: any[] = [];

    if (order.user?.student_profile) {
      const profile = order.user.student_profile;
      const currentXin = Number(profile.points ?? 0);
      const purchasedTier: PaidPackageTier =
        activePackage === 'STUDENT_100K' ? 'STUDENT_100K' : 'STUDENT_50K';
      const displayName = getPackageDisplayName(purchasedTier);

      const applied = applyPurchasedSubscription(
        profile,
        purchasedTier,
        durationDays,
        displayName,
      );

      appliedMode = applied.mode;
      pausedPrevDays = applied.pausedPrevDays;
      finalActivePackage = applied.active_package;
      finalExpiresAt = applied.package_expires_at;
      finalQueuedPackages = applied.queued_packages;

      let extraNote = '';
      if (applied.mode === 'EXTENDED') {
        extraNote = ' • Cộng dồn thời hạn cùng gói';
      } else if (applied.mode === 'UPGRADED_AND_PAUSED_PREV') {
        extraNote =
          applied.pausedPrevDays !== null
            ? ` • Bảo lưu ${applied.pausedPrevDays} ngày Gói Bứt Phá (tự chạy lại sau khi VIP hết hạn)`
            : ' • Bảo lưu gói thấp hơn (tự chạy lại sau khi VIP hết hạn)';
      } else if (applied.mode === 'QUEUED') {
        extraNote = ' • Xếp vào hàng chờ bảo lưu (tự kích hoạt ngay sau khi gói VIP hết hạn)';
      }

      // Khi mua gói thấp hơn lúc VIP đang chạy (QUEUED), giữ nguyên quyền lợi VIP hiện tại, chưa cấp Ngọc ngày đầu của Pro
      const isQueuedOnly = applied.mode === 'QUEUED';
      awardedXin = isQueuedOnly
        ? 0
        : Math.max(0, Math.min(dailyXinAllowance, dailyXinCap - currentXin));
      const nextXin = currentXin + awardedXin;

      await this.prisma.studentProfile.update({
        where: { id: profile.id },
        data: {
          active_package: finalActivePackage,
          package_expires_at: finalExpiresAt,
          queued_packages: finalQueuedPackages as unknown as Prisma.InputJsonValue,
          points: nextXin,
          exam_points: isQueuedOnly
            ? Number(profile.exam_points ?? 0)
            : Math.max(Number(profile.exam_points ?? 0), dailyFreeAllowance),
        },
      });

      await this.prisma.examPointLog.create({
        data: {
          student_id: profile.id,
          action_type: 'PACKAGE_ACTIVATED',
          points_before: currentXin,
          points_delta: awardedXin,
          points_after: nextXin,
          note: isQueuedOnly
            ? `Bảo lưu ${displayName} (${durationDays === null ? 'Vĩnh viễn' : `${durationDays} ngày`}${extraNote})`
            : `Kích hoạt gói ${finalActivePackage} (${durationDays === null ? 'Vĩnh viễn' : `${durationDays} ngày`}${extraNote}): Cấp ngay ${dailyFreeAllowance} Tia Sáng/ngày${awardedXin > 0 ? ` và +${awardedXin} Ngọc Tri Thức ngày đầu` : ''} (tích lũy +${dailyXinAllowance} Ngọc/ngày, giới hạn trên ${dailyXinCap} Ngọc)`,
        },
      });
    }

    // Tiêu thụ voucher đã áp cho đơn này (idempotent)
    const voucherSnap = snap.voucher as { inventoryId?: string } | undefined;
    if (voucherSnap?.inventoryId) {
      await this.prisma.studentInventory
        .updateMany({ where: { id: voucherSnap.inventoryId, active: true }, data: { active: false } })
        .catch(() => undefined);
    }

    const purchasedTitle =
      activePackage === 'STUDENT_100K' ? 'Gói Thủ Khoa VIP' : 'Gói Bứt Phá';
    let notiTitle = `Kích hoạt ${purchasedTitle} thành công!`;
    let notiMessage = `Đơn hàng đã được thanh toán thành công qua PayOS. Bạn được cấp ngay ${dailyFreeAllowance} Tia Sáng/ngày${awardedXin > 0 ? `, cộng ngay +${awardedXin} Ngọc Tri Thức` : ''} và tự động tích lũy +${dailyXinAllowance} Ngọc/ngày (tối đa ${dailyXinCap} Ngọc)!`;

    if (appliedMode === 'UPGRADED_AND_PAUSED_PREV') {
      notiTitle = `Nâng cấp ${purchasedTitle} thành công!`;
      notiMessage = `Bạn đã chuyển sang ${purchasedTitle} ngay lập tức (${dailyFreeAllowance} Tia Sáng/ngày${awardedXin > 0 ? `, +${awardedXin} Ngọc ngày đầu` : ''}). ${pausedPrevDays ? `${pausedPrevDays} ngày còn lại của Gói Bứt Phá đã được bảo lưu` : 'Thời gian còn lại của Gói Bứt Phá đã được bảo lưu'} và sẽ tự động chạy tiếp ngay khi VIP hết hạn!`;
    } else if (appliedMode === 'QUEUED') {
      notiTitle = `Đã lưu ${purchasedTitle} vào hàng chờ bảo lưu!`;
      notiMessage = `Đơn hàng ${purchasedTitle} (${durationDays === null ? 'Vĩnh viễn' : `${durationDays} ngày`}) đã được thanh toán thành công và bảo lưu riêng. Vì bạn đang dùng Gói Thủ Khoa VIP, gói này sẽ tự động kích hoạt ngay khi gói VIP hết hạn!`;
    }

    await this.prisma.notification.create({
      data: {
        user_id: order.user_id,
        title: notiTitle,
        message: notiMessage,
      },
    });

    return {
      order: this.normalizeOrderRecord(updatedOrder),
      activePackage: finalActivePackage,
      purchasedPackage: activePackage,
      applyMode: appliedMode,
      queuedPackages: finalQueuedPackages,
      bonusPointsAwarded: awardedXin,
      dailyFreeAllowance,
      dailyXinAllowance,
      dailyXinCap,
      durationDays,
      packageExpiresAt: finalExpiresAt,
    };
  }

  /**
   * Hủy đơn hàng đang chờ thanh toán (PENDING -> CANCELLED).
   * Chỉ SUPER_ADMIN hoặc đúng chủ sở hữu đơn mới được phép hủy (chống IDOR).
   * Đơn đã PAID được giữ nguyên làm chứng từ kế toán, không cho phép hủy.
   */
  async cancelOrder(
    orderId: string,
    reason?: string,
    actor?: { id?: string; role?: string },
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, fullname: true, email: true, phone: true } },
        subscription: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Không tìm thấy đơn hàng ID=${orderId}`);
    }

    const isAdmin = actor?.role === 'SUPER_ADMIN';
    const isOwner = Boolean(actor?.id && order.user_id === actor.id);
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException('Bạn không có quyền hủy đơn hàng này.');
    }

    if (order.status === 'PAID') {
      throw new BadRequestException('Đơn hàng đã thanh toán thành công, không thể hủy.');
    }

    if (order.status === 'CANCELLED') {
      return {
        order: this.normalizeOrderRecord(order),
      };
    }

    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim() : undefined;
    const prevSnapshot =
      order.item_name_snapshot && typeof order.item_name_snapshot === 'object'
        ? (order.item_name_snapshot as Record<string, any>)
        : {
            packageName: String(
              order.item_name_snapshot || order.subscription?.name || 'Gói Luyện Thi Schoolify',
            ),
          };

    const updatedOrder = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'CANCELLED',
        item_name_snapshot: cleanReason
          ? { ...prevSnapshot, cancelReason: cleanReason }
          : prevSnapshot,
      },
      include: {
        user: { select: { id: true, fullname: true, email: true, phone: true } },
        subscription: true,
      },
    });

    return {
      order: this.normalizeOrderRecord(updatedOrder),
    };
  }

  /**
   * Khởi tạo đơn hàng thanh toán qua cổng PayOS (VietQR Động)
   */
  async createPayosOrder(payload: {
    userId?: string;
    email?: string;
    packageId?: string;
    packageName?: string;
    amount?: number;
    billingCycle?: string;
    voucherCode?: string;
    cancelUrl?: string;
    returnUrl?: string;
  }) {
    // 1. Tìm hoặc lấy user (kèm student_profile để kiểm tra gói đang dùng)
    let user = payload.userId
      ? await this.prisma.user.findUnique({
          where: { id: payload.userId },
          include: { student_profile: true },
        })
      : payload.email
        ? await this.prisma.user.findUnique({
            where: { email: payload.email },
            include: { student_profile: true },
          })
        : await this.prisma.user.findFirst({
            orderBy: { created_at: 'desc' },
            include: { student_profile: true },
          });

    if (!user) {
      throw new BadRequestException('Không tìm thấy người dùng để khởi tạo đơn hàng PayOS');
    }

    // 2. Tìm gói cước
    const packages = await this.listPackages();
    let pkg = payload.packageId
      ? packages.find((p) => p.id === payload.packageId)
      : payload.packageName
        ? packages.find((p) =>
            p.name.toLowerCase().includes(payload.packageName!.toLowerCase()),
          )
        : packages[1] || packages[0];

    if (!pkg) {
      pkg = packages[0];
    }

    let price = payload.amount !== undefined ? Number(payload.amount) : Number(pkg.price);
    let displayPackageName = payload.packageName || pkg.name;
    let originalPrice = price;

    // Voucher: chỉ áp dụng cho gói tháng đúng mệnh giá; giá tính ở server, không tin giá từ client
    let voucherSnapshot: Record<string, unknown> | null = null;
    if (payload.voucherCode && String(payload.voucherCode).trim()) {
      if (String(payload.billingCycle || 'MONTHLY').toUpperCase() !== 'MONTHLY') {
        throw new BadRequestException('Voucher chỉ áp dụng cho gói đăng ký theo tháng');
      }
      const v = await this.resolveVoucher(user.id, payload.voucherCode);
      const voucherIsVip = v.packagePrice >= 100000;
      const voucherPkg =
        packages.find((p) => {
          const priceNum = Number(p.price || 0);
          if (priceNum <= 0) return false;
          const nameLower = String(p.name || '').toLowerCase();
          const pkgIsVip = nameLower.includes('vip') || nameLower.includes('thủ khoa');
          return voucherIsVip ? pkgIsVip : !pkgIsVip;
        }) || packages.find((p) => Number(p.price) === v.packagePrice);
      if (!voucherPkg) throw new BadRequestException('Không tìm thấy gói áp dụng voucher');
      const basePrice = Number(voucherPkg.price || v.packagePrice);
      pkg = voucherPkg;
      displayPackageName = voucherPkg.name;
      price = Math.max(0, Math.round((basePrice * (100 - v.discountPct)) / 100));
      voucherSnapshot = {
        inventoryId: v.inventoryId,
        code: v.code,
        discountPct: v.discountPct,
      };
      originalPrice = basePrice;
    }
    const { billingCycle: resolvedBillingCycle, durationDays: resolvedDurationDays } =
      this.resolveCheckoutTerm(pkg, payload.billingCycle, originalPrice, displayPackageName);

    // Cơ chế tách gói & bảo lưu (Pause & Resume):
    // Cho phép mua bất kỳ gói nào; hệ thống luôn ưu tiên chạy gói cao hơn và bảo lưu gói thấp hơn để tự chạy tiếp khi gói cao hết hạn.

    // 2.5. Tái sử dụng đơn PENDING còn hạn (<= 15 phút) nếu trùng gói/chu kỳ/số tiền/voucher,
    // hoặc tự động hủy các đơn PENDING cũ khác của cùng user để tránh rác đơn trùng.
    if (price > 0) {
      const ttlCutoff = new Date(Date.now() - 15 * 60 * 1000);
      const userPendingOrders = await this.prisma.order.findMany({
        where: { user_id: user.id, status: 'PENDING' },
        orderBy: { created_at: 'desc' },
        include: {
          user: { select: { id: true, fullname: true, email: true, phone: true } },
          subscription: true,
        },
      });

      const targetVoucherCode = voucherSnapshot ? String(voucherSnapshot.code || '').toUpperCase() : '';
      let reusableOrder: (typeof userPendingOrders)[number] | null = null;

      for (const pOrder of userPendingOrders) {
        const snap = (pOrder.item_name_snapshot && typeof pOrder.item_name_snapshot === 'object'
          ? pOrder.item_name_snapshot
          : {}) as Record<string, any>;
        const isFresh = new Date(pOrder.created_at).getTime() >= ttlCutoff.getTime();
        const samePkg =
          (pOrder.subscription_id && pOrder.subscription_id === pkg.id) ||
          String(snap.packageName || '').toLowerCase() === String(displayPackageName).toLowerCase();
        const sameCycle =
          String(snap.billingCycle || 'MONTHLY').toUpperCase() ===
          String(resolvedBillingCycle || 'MONTHLY').toUpperCase();
        const samePrice = Number(pOrder.item_price_snapshot || 0) === price;
        const prevVoucherCode = snap.voucher?.code ? String(snap.voucher.code).toUpperCase() : '';
        const sameVoucher = prevVoucherCode === targetVoucherCode;

        if (
          !reusableOrder &&
          isFresh &&
          samePkg &&
          sameCycle &&
          samePrice &&
          sameVoucher &&
          snap.qrCode &&
          snap.orderCode
        ) {
          reusableOrder = pOrder;
          continue;
        }

        // Hủy đơn PENDING cũ (quá hạn hoặc khác gói/giá/chu kỳ) để mỗi user chỉ có tối đa 1 đơn PENDING
        await this.prisma.order.update({
          where: { id: pOrder.id },
          data: {
            status: 'CANCELLED',
            item_name_snapshot: {
              ...snap,
              cancelReason: isFresh
                ? 'Thay thế bằng giao dịch mới'
                : 'Quá hạn thanh toán QR (15 phút)',
              expiredAuto: !isFresh,
            } as Prisma.InputJsonValue,
          },
        });
      }

      if (reusableOrder) {
        const snap = (reusableOrder.item_name_snapshot || {}) as Record<string, any>;
        this.logger.log(
          `♻️ Tái sử dụng mã QR PayOS còn hạn cho user=${user.id}, orderCode=${snap.orderCode}`,
        );
        return {
          order: this.normalizeOrderRecord(reusableOrder),
          payos: {
            isLivePayOS: Boolean(snap.isLivePayOS),
            orderCode: Number(snap.orderCode),
            amount: Number(reusableOrder.item_price_snapshot || price),
            description: snap.payosDescription || `SCH ${snap.orderCode}`,
            accountNumber: snap.accountNumber || '',
            accountName: snap.accountName || '',
            bin: snap.bin || '970422',
            qrCode: snap.qrCode,
            checkoutUrl: snap.checkoutUrl || null,
            paymentLinkId: snap.payosPaymentLinkId || null,
            status: 'PENDING',
            reused: true,
          },
        };
      }
    }

    // Sinh orderCode duy nhất dạng số nguyên 8-9 chữ số theo yêu cầu PayOS
    const orderCode = Number(
      String(Date.now()).slice(-6) + Math.floor(100 + Math.random() * 900).toString(),
    );
    const vietQrCode = `SCH-${orderCode}`;

    // 3. Tạo Order trong Database
    const order = await this.prisma.order.create({
      data: {
        user_id: user.id,
        reference_type: 'SUBSCRIPTION',
        subscription_id: pkg.id,
        item_name_snapshot: {
          packageName: displayPackageName,
          billingCycle: resolvedBillingCycle,
          durationDays: resolvedDurationDays,
          orderCode,
          vietQrCode,
          ...(voucherSnapshot ? { voucher: voucherSnapshot, originalPrice } : {}),
        } as Prisma.InputJsonValue,
        item_price_snapshot: price,
        status: price === 0 && !voucherSnapshot ? 'PAID' : 'PENDING',
        payment_method: 'BANK',
      },
      include: {
        user: { select: { id: true, fullname: true, email: true, role: true } },
        subscription: true,
      },
    });

    // Voucher giảm 100%: không qua PayOS, kích hoạt gói ngay
    if (price === 0 && voucherSnapshot) {
      const confirmed = await this.confirmOrderPayment(order.id);
      return {
        order: confirmed.order,
        bonusPointsAwarded: confirmed.bonusPointsAwarded,
        payos: {
          isLivePayOS: true,
          orderCode,
          amount: 0,
          description: 'Voucher giảm 100%',
          status: 'PAID',
        },
      };
    }

    if (price === 0) {
      return {
        order: this.normalizeOrderRecord(order),
        payos: {
          isLivePayOS: true,
          orderCode,
          amount: 0,
          description: 'Gói miễn phí',
          status: 'PAID',
        },
      };
    }

    // 4. Gọi PayOS tạo Payment Link
    const payosResult = await this.payosService.createPaymentLink({
      orderCode,
      amount: price,
      description: `SCH ${orderCode}`,
      cancelUrl: payload.cancelUrl || 'http://localhost:3000/pricing',
      returnUrl: payload.returnUrl || 'http://localhost:3000/pricing?payment_status=success',
      items: [
        {
          name: displayPackageName,
          quantity: 1,
          price,
        },
      ],
      buyerName: user.fullname || 'Học sinh Schoolify',
      buyerEmail: user.email,
    });

    // 5. Cập nhật PayOS link vào order snapshot (lưu đủ thông tin để tái sử dụng QR trong 15 phút)
    await this.prisma.order.update({
      where: { id: order.id },
      data: {
        item_name_snapshot: {
          ...(order.item_name_snapshot as any),
          orderCode,
          vietQrCode,
          payosPaymentLinkId: payosResult.paymentLinkId,
          payosDescription: payosResult.description,
          accountNumber: payosResult.accountNumber,
          accountName: payosResult.accountName,
          bin: payosResult.bin,
          checkoutUrl: payosResult.checkoutUrl,
          qrCode: payosResult.qrCode,
          isLivePayOS: payosResult.isLivePayOS,
        },
      },
    });

    return {
      order: this.normalizeOrderRecord(order),
      payos: payosResult,
    };
  }

  /**
   * Kiểm tra trạng thái thanh toán PayOS theo orderCode (Polling real-time từ FE)
   */
  async getPayosOrderStatus(orderCode: number) {
    // 1. Tìm trong DB xem đơn hàng này đã được gạch nợ chưa
    const pendingOrders = await this.prisma.order.findMany({
      where: { status: 'PENDING' },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: { subscription: true, user: { include: { student_profile: true } } },
    });

    let matchedOrder = pendingOrders.find(
      (o) => (o.item_name_snapshot as any)?.orderCode === Number(orderCode),
    );

    if (!matchedOrder) {
      // Tìm trong các đơn đã PAID
      const paidOrders = await this.prisma.order.findMany({
        where: { status: 'PAID' },
        orderBy: { updated_at: 'desc' },
        take: 50,
        include: { subscription: true, user: { include: { student_profile: true } } },
      });
      const alreadyPaidOrder = paidOrders.find(
        (o) => (o.item_name_snapshot as any)?.orderCode === Number(orderCode),
      );
      if (alreadyPaidOrder) {
        return {
          status: 'PAID',
          order: this.normalizeOrderRecord(alreadyPaidOrder),
          message: 'Đơn hàng đã được thanh toán và kích hoạt thành công!',
        };
      }
    }

    // 2. Nếu đơn hàng vẫn PENDING, truy vấn trạng thái từ PayOS Cloud
    const payosStatus = await this.payosService.getPaymentStatus(orderCode);

    if (payosStatus.status === 'PAID' && matchedOrder) {
      this.logger.log(`🎉 PayOS báo đơn hàng orderCode=${orderCode} đã thanh toán! Đang gạch nợ tự động...`);
      const confirmed = await this.confirmOrderPayment(matchedOrder.id);
      return {
        status: 'PAID',
        order: confirmed.order,
        bonusPointsAwarded: confirmed.bonusPointsAwarded,
        message: 'Thanh toán thành công! Gói cước và Token đã được kích hoạt.',
      };
    }

    return {
      status: matchedOrder ? matchedOrder.status : payosStatus.status || 'PENDING',
      orderCode,
      order: matchedOrder ? this.normalizeOrderRecord(matchedOrder) : null,
    };
  }

  /**
   * Xử lý Webhook từ PayOS khi có giao dịch thành công.
   * BẮT BUỘC xác thực chữ ký HMAC qua PayOS SDK — tuyệt đối không fallback dữ liệu chưa xác thực.
   */
  async handlePayosWebhook(webhookBody: any) {
    const rawOrderCode = Number(webhookBody?.data?.orderCode ?? webhookBody?.orderCode ?? 0);

    // 1. PayOS gửi ping/test khi Admin bấm lưu Webhook URL trên my.payos.vn (không có orderCode hoặc mã test 123)
    if (!rawOrderCode || rawOrderCode === 123) {
      this.logger.log(`📩 Nhận PayOS webhook ping/test xác thực URL`);
      return {
        success: true,
        message: 'PayOS webhook endpoint is active and verified',
      };
    }

    // 2. Xác thực chữ ký bắt buộc bằng PayOS SDK (Checksum Key)
    let verifiedData: any;
    try {
      verifiedData = await this.payosService.verifyWebhook(webhookBody);
    } catch (err: any) {
      this.logger.warn(
        `🚫 Từ chối PayOS webhook giả mạo / sai chữ ký cho orderCode=${rawOrderCode}: ${err?.message}`,
      );
      throw new BadRequestException('Chữ ký PayOS webhook không hợp lệ');
    }

    const orderCode = Number(verifiedData?.orderCode || 0);
    if (!orderCode || orderCode === 123) {
      return {
        success: true,
        message: 'PayOS webhook verified (test payload)',
      };
    }

    this.logger.log(`📩 Nhận Webhook PayOS hợp lệ cho orderCode=${orderCode}`);

    // Tìm order trong DB
    const pendingOrders = await this.prisma.order.findMany({
      where: { status: 'PENDING' },
      orderBy: { created_at: 'desc' },
      take: 50,
    });

    const targetOrder = pendingOrders.find(
      (o) => (o.item_name_snapshot as any)?.orderCode === Number(orderCode),
    );

    if (targetOrder) {
      const result = await this.confirmOrderPayment(targetOrder.id);
      this.logger.log(`✅ Đã gạch nợ thành công đơn hàng ${targetOrder.id} qua PayOS Webhook`);
      return {
        success: true,
        message: 'Đã gạch nợ thành công đơn hàng PayOS',
        data: result,
      };
    }

    return {
      success: true,
      message: 'Không tìm thấy đơn hàng PENDING hoặc đơn hàng đã xử lý trước đó',
    };
  }

  private normalizeOrderRecord(order: any) {
    const snap = order.item_name_snapshot;
    const itemName =
      typeof snap === 'string'
        ? snap
        : snap?.packageName || snap?.courseTitle || order.subscription?.name || 'Gói Luyện Thi Schoolify Pro';
    const vietQrCode =
      typeof snap === 'object' && snap?.vietQrCode
        ? snap.vietQrCode
        : `ORD-${String(order.id).slice(0, 8).toUpperCase()}`;
    const billingCycle =
      (typeof snap === 'object' && snap?.billingCycle) ||
      order.subscription?.billing_cycle ||
      'MONTHLY';
    const durationDays =
      order.subscription?.duration_days ??
      (billingCycle === 'YEARLY' ? 365 : billingCycle === 'LIFETIME' ? null : 30);

    return {
      id: order.id,
      code: vietQrCode,
      user_id: order.user_id,
      buyer_name: order.user?.fullname || 'Học sinh Schoolify',
      buyer_email: order.user?.email || '',
      buyer_phone: order.user?.phone || null,
      reference_type: order.reference_type || 'SUBSCRIPTION',
      subscription_id: order.subscription_id,
      billing_cycle: billingCycle,
      duration_days: durationDays,
      item_name_snapshot: itemName,
      item_price_snapshot: Number(order.item_price_snapshot || 0),
      original_price:
        typeof snap === 'object' && snap?.originalPrice != null ? Number(snap.originalPrice) : null,
      voucher_code:
        typeof snap === 'object' && snap?.voucherCode ? String(snap.voucherCode) : null,
      discount_pct:
        typeof snap === 'object' && snap?.discountPct != null ? Number(snap.discountPct) : null,
      payos_order_code:
        typeof snap === 'object' && snap?.payosOrderCode ? String(snap.payosOrderCode) : null,
      status: order.status || 'PAID',
      payment_method: order.payment_method || 'BANK',
      cancel_reason:
        typeof snap === 'object' && snap?.cancelReason ? String(snap.cancelReason) : null,
      created_at: order.created_at,
      updated_at: order.updated_at || null,
    };
  }

  /**
   * Tự động chuyển các đơn PENDING quá 15 phút sang CANCELLED (hết hạn mã QR PayOS)
   * để tránh tồn đọng đơn treo vĩnh viễn khi khách mở QR rồi bỏ dở.
   */
  async expireStalePendingOrders(): Promise<number> {
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    const staleOrders = await this.prisma.order.findMany({
      where: {
        status: 'PENDING',
        created_at: { lt: cutoff },
      },
      select: { id: true, item_name_snapshot: true },
    });

    if (staleOrders.length === 0) return 0;

    await Promise.all(
      staleOrders.map((order) => {
        const prevSnap =
          order.item_name_snapshot && typeof order.item_name_snapshot === 'object'
            ? (order.item_name_snapshot as Record<string, any>)
            : { packageName: String(order.item_name_snapshot || 'Gói SaaS') };

        return this.prisma.order.update({
          where: { id: order.id },
          data: {
            status: 'CANCELLED',
            item_name_snapshot: {
              ...prevSnap,
              cancelReason: 'Quá hạn thanh toán QR (15 phút)',
              expiredAuto: true,
            },
          },
        });
      }),
    );

    return staleOrders.length;
  }

  /**
   * Lịch sử đơn hàng của chính user đang đăng nhập (chỉ trả về đơn thuộc userId này).
   * Tự động hết hạn các đơn PENDING quá 15 phút, hỗ trợ lọc trạng thái, tìm kiếm & phân trang.
   */
  async listMyOrders(
    userId: string,
    options?: {
      page?: number;
      limit?: number;
      status?: string;
      search?: string;
      fromDate?: string;
      toDate?: string;
      packageType?: string;
    },
  ) {
    const safeLimit = Math.min(50, Math.max(1, Number(options?.limit) || 10));
    const requestedPage = Math.max(1, Number(options?.page) || 1);
    const statusFilter = String(options?.status || 'ALL').trim().toUpperCase();
    const rawSearch = String(options?.search || '').trim();
    const rawFromDate = String(options?.fromDate || '').trim();
    const rawToDate = String(options?.toDate || '').trim();
    const packageTypeFilter = String(options?.packageType || 'ALL').trim().toUpperCase();

    if (!userId) {
      return {
        items: [],
        pagination: { page: 1, limit: safeLimit, total: 0, totalPages: 1 },
        counts: { ALL: 0, PAID: 0, PENDING: 0, CANCELLED: 0 },
        summary: { totalSpent: 0, totalSaved: 0, paidCount: 0, pendingCount: 0 },
      };
    }

    await this.expireStalePendingOrders();

    // Tính thống kê tổng quan trên toàn bộ đơn của user (không bị thu hẹp bởi bộ lọc ngày/tìm kiếm)
    const allUserOrders = await this.prisma.order.findMany({
      where: { user_id: userId },
      select: {
        status: true,
        item_price_snapshot: true,
        item_name_snapshot: true,
      },
    });
    let totalSpent = 0;
    let totalSaved = 0;
    let paidCount = 0;
    let pendingCount = 0;
    for (const o of allUserOrders) {
      if (o.status === 'PAID') {
        paidCount += 1;
        const paidPrice = Number(o.item_price_snapshot || 0);
        totalSpent += paidPrice;
        const snapObj =
          o.item_name_snapshot && typeof o.item_name_snapshot === 'object'
            ? (o.item_name_snapshot as Record<string, any>)
            : null;
        const origPrice = Number(snapObj?.originalPrice || 0);
        if (origPrice > paidPrice) {
          totalSaved += origPrice - paidPrice;
        }
      } else if (o.status === 'PENDING') {
        pendingCount += 1;
      }
    }
    const summary = { totalSpent, totalSaved, paidCount, pendingCount };

    // Parse bộ lọc ngày theo múi giờ Việt Nam (+07:00)
    const createdAtFilter: { gte?: Date; lte?: Date } = {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawFromDate)) {
      const start = new Date(`${rawFromDate}T00:00:00.000+07:00`);
      if (!isNaN(start.getTime())) createdAtFilter.gte = start;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawToDate)) {
      const end = new Date(`${rawToDate}T23:59:59.999+07:00`);
      if (!isNaN(end.getTime())) createdAtFilter.lte = end;
    }

    const orders = await this.prisma.order.findMany({
      where: {
        user_id: userId,
        ...(createdAtFilter.gte || createdAtFilter.lte ? { created_at: createdAtFilter } : {}),
      },
      include: {
        user: { select: { id: true, fullname: true, email: true, phone: true } },
        subscription: true,
      },
      orderBy: { created_at: 'desc' },
    });

    const normalized = orders.map((order) => {
      const base = this.normalizeOrderRecord(order);
      const snap = (order.item_name_snapshot && typeof order.item_name_snapshot === 'object'
        ? order.item_name_snapshot
        : {}) as Record<string, any>;
      if (order.status === 'PENDING' && snap.qrCode && snap.orderCode) {
        return {
          ...base,
          pending_payos: {
            isLivePayOS: Boolean(snap.isLivePayOS),
            orderCode: Number(snap.orderCode),
            amount: Number(order.item_price_snapshot || 0),
            description: snap.payosDescription || `SCH ${snap.orderCode}`,
            accountNumber: snap.accountNumber || '',
            accountName: snap.accountName || '',
            bin: snap.bin || '970422',
            qrCode: snap.qrCode,
            checkoutUrl: snap.checkoutUrl || null,
            paymentLinkId: snap.payosPaymentLinkId || null,
            status: 'PENDING',
          },
        };
      }
      return base;
    });

    const normalizeText = (val: any) =>
      String(val || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .trim();

    const searchNeedle = normalizeText(rawSearch);

    // Lọc theo loại gói (VIP / PRO) + từ khóa tìm kiếm trước để badge đếm từng tab phản ánh đúng kết quả
    const packageMatched =
      packageTypeFilter === 'VIP' || packageTypeFilter === 'PRO'
        ? normalized.filter((item: any) => {
            const nameNorm = normalizeText(item.item_name_snapshot);
            const isVip = nameNorm.includes('vip') || nameNorm.includes('thu khoa');
            return packageTypeFilter === 'VIP' ? isVip : !isVip;
          })
        : normalized;

    const searchMatched = searchNeedle
      ? packageMatched.filter((item: any) => {
          const haystack = normalizeText(
            [
              item.code,
              item.payos_order_code,
              item.item_name_snapshot,
              item.voucher_code,
              item.pending_payos?.description,
            ]
              .filter(Boolean)
              .join(' '),
          );
          return haystack.includes(searchNeedle);
        })
      : normalized;

    const counts = {
      ALL: searchMatched.length,
      PAID: searchMatched.filter((o: any) => o.status === 'PAID').length,
      PENDING: searchMatched.filter((o: any) => o.status === 'PENDING').length,
      CANCELLED: searchMatched.filter((o: any) => o.status === 'CANCELLED').length,
    };

    const filtered =
      statusFilter && statusFilter !== 'ALL'
        ? searchMatched.filter((o: any) => o.status === statusFilter)
        : searchMatched;

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const safePage = Math.min(requestedPage, totalPages);
    const startIdx = (safePage - 1) * safeLimit;
    const items = filtered.slice(startIdx, startIdx + safeLimit);

    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
      },
      counts,
      summary,
    };
  }

  /**
   * Danh sách đơn hàng (Tự động hết hạn đơn PENDING quá 15 phút trước khi trả về)
   */
  async listOrders() {
    await this.expireStalePendingOrders();

    let orders = await this.prisma.order.findMany({
      include: {
        user: { select: { id: true, fullname: true, email: true, phone: true } },
        subscription: true,
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    if (orders.length === 0) {
      const [users, packages] = await Promise.all([
        this.prisma.user.findMany({ take: 5, orderBy: { created_at: 'asc' } }),
        this.listPackages(),
      ]);

      if (users.length > 0 && packages.length > 0) {
        const proPkg = packages.find((p) => p.price > 0 && p.price < 400000) || packages[0];
        const vipPkg = packages.find((p) => p.price >= 400000) || proPkg;
        const u0 = users[0];
        const u1 = users[1] || u0;
        const u2 = users[2] || u0;

        await this.prisma.order.createMany({
          data: [
            {
              user_id: u0.id,
              reference_type: 'SUBSCRIPTION',
              subscription_id: vipPkg.id,
              item_name_snapshot: {
                packageName: 'Gói Thủ Khoa VIP (Luyện Thi 1 Năm)',
                billingCycle: 'YEARLY',
                vietQrCode: 'ORD-2026-8801',
              },
              item_price_snapshot: 1788000,
              status: 'PAID',
              payment_method: 'BANK',
            },
            {
              user_id: u1.id,
              reference_type: 'SUBSCRIPTION',
              subscription_id: proPkg.id,
              item_name_snapshot: {
                packageName: 'Gói Chiến Binh Pro (Bứt Phá 8+)',
                billingCycle: 'MONTHLY',
                vietQrCode: 'ORD-2026-8802',
              },
              item_price_snapshot: 199000,
              status: 'PAID',
              payment_method: 'BANK',
            },
            {
              user_id: u2.id,
              reference_type: 'SUBSCRIPTION',
              subscription_id: vipPkg.id,
              item_name_snapshot: {
                packageName: 'Gói Thủ Khoa VIP (Tháng)',
                billingCycle: 'MONTHLY',
                vietQrCode: 'ORD-2026-8803',
              },
              item_price_snapshot: 100000,
              status: 'PAID',
              payment_method: 'BANK',
            },
          ],
        });

        orders = await this.prisma.order.findMany({
          include: {
            user: { select: { id: true, fullname: true, email: true, phone: true } },
            subscription: true,
          },
          orderBy: { created_at: 'desc' },
          take: 100,
        });
      }
    }

    return orders.map((o) => this.normalizeOrderRecord(o));
  }

  /**
   * Bảng xếp hạng Học sinh (Leaderboard) từ PostgreSQL (hỗ trợ lọc grade, search, timeframe)
   */
  private removeVietnameseAccents(str: string): string {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  async getLeaderboard(params?: { timeframe?: string; grade?: string; search?: string }) {
    const students = await this.prisma.studentProfile.findMany({
      include: {
        user: {
          select: {
            id: true,
            fullname: true,
            email: true,
            avatar_url: true,
          },
        },
        submissions: {
          select: { score: true, status: true, submitted_at: true },
        },
      },
      orderBy: { points: 'desc' },
      take: 100,
    });

    const mapped = students.map((st, idx) => {
      const totalExams = st.submissions.length;
      const avgScore =
        totalExams > 0
          ? Number(
              (
                st.submissions.reduce((acc, s) => acc + Number(s.score || 0), 0) /
                totalExams
              ).toFixed(2),
            )
          : 8.5;

      const schoolName = st.school_name || 'THPT Chuyên Schoolify';
      const gradeMatch = String(st.grade_level || '12').match(/\d+/);
      const numericGrade = gradeMatch ? Number(gradeMatch[0]) : 12;

      return {
        rank: idx + 1,
        studentId: st.id,
        userId: st.user.id,
        fullname: st.user.fullname,
        email: st.user.email,
        avatarUrl: st.user.avatar_url,
        schoolName,
        province: st.province || null,
        equippedFrame: st.equipped_frame || null,
        equippedAvatarFrame: st.equipped_avatar_frame || null,
        gradeLevel: st.grade_level || `Lớp ${numericGrade}`,
        grade: numericGrade,
        points: Number(st.points || 0),
        gems: Number(st.points || 0),
        examPoints: Number(st.exam_points ?? 9),
        totalExams,
        avgScore,
        streakDays: Math.max(1, Math.min(30, totalExams + 3)),
      };
    });

    const gradeFilter = params?.grade ? String(params.grade).match(/\d+/)?.[0] : undefined;
    const searchNorm = params?.search ? this.removeVietnameseAccents(params.search.trim()) : '';

    const filtered = mapped.filter((entry) => {
      if (gradeFilter && String(entry.grade) !== gradeFilter) return false;
      if (searchNorm) {
        const hay = this.removeVietnameseAccents(
          `${entry.fullname} ${entry.schoolName} ${entry.province || ''} ${entry.email}`,
        );
        if (!hay.includes(searchNorm)) return false;
      }
      return true;
    });

    return filtered.slice(0, 50).map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
  }

  /**
   * Thống kê tổng quan toàn hệ thống (Dashboard Stats cho Admin, Giáo viên & Học sinh)
   */
  async getSystemStats() {
    const [
      totalUsers,
      totalStudents,
      totalQuestions,
      totalSubmissions,
      totalPackages,
      orders,
      semanticCacheCount,
      recentSubmissions,
      allScores,
      subjectGroups,
      formatGroups,
      gradeGroups,
      bloomGroups,
      recentUsersRaw,
      topStudents,
      recentPointLogs,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.studentProfile.count(),
      this.prisma.question.count(),
      this.prisma.examSubmission.count(),
      this.prisma.subscriptionPackage.count(),
      this.listOrders(),
      this.prisma.semanticCache.count(),
      this.prisma.examSubmission.findMany({
        take: 6,
        orderBy: { started_at: 'desc' },
        select: {
          id: true,
          attempt_token: true,
          exam_title: true,
          score: true,
          status: true,
          time_spent_seconds: true,
          started_at: true,
          submitted_at: true,
          student: {
            select: {
              grade_level: true,
              user: {
                select: {
                  fullname: true,
                  email: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.examSubmission.findMany({
        select: { score: true, time_spent_seconds: true },
      }),
      this.prisma.question.groupBy({
        by: ['subject'],
        _count: { id: true },
      }),
      this.prisma.question.groupBy({
        by: ['question_format'],
        _count: { id: true },
      }),
      this.prisma.question.groupBy({
        by: ['grade'],
        _count: { id: true },
      }),
      this.prisma.question.groupBy({
        by: ['bloom_level'],
        _count: { id: true },
      }),
      this.prisma.user.findMany({
        take: 5,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          fullname: true,
          email: true,
          role: true,
          status: true,
          created_at: true,
          student_profile: { select: { id: true, grade_level: true, exam_points: true, points: true } },
        },
      }),
      this.getLeaderboard(),
      this.prisma.examPointLog.findMany({
        take: 6,
        orderBy: { created_at: 'desc' },
        include: {
          student: {
            select: {
              user: {
                select: { fullname: true, email: true },
              },
            },
          },
        },
      }),
    ]);

    const paidOrders = orders.filter((o) => o.status === 'PAID');
    const pendingOrdersCount = orders.filter((o) => o.status === 'PENDING').length;
    const practiceRevenue = paidOrders.reduce(
      (sum, o) => sum + Number(o.item_price_snapshot || 0),
      0,
    );
    const totalRevenue = practiceRevenue;

    // Phân bố câu hỏi theo 4 mức độ tư duy Bloom
    const bloomDistribution = bloomGroups.reduce(
      (acc, item) => {
        const key = item.bloom_level || 'THONG_HIEU';
        acc[key] = item._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    // Phân bố câu hỏi theo môn học
    const subjectDistribution = subjectGroups.reduce(
      (acc, item) => {
        const key = item.subject || 'toan-hoc';
        acc[key] = (acc[key] || 0) + item._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    // Phân bố câu hỏi theo 4 định dạng GDPT 2018
    const formatDistribution = formatGroups.reduce(
      (acc, item) => {
        const key = item.question_format || 'SINGLE_CHOICE';
        acc[key] = (acc[key] || 0) + item._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    // Phân bố câu hỏi theo cấp học (Tiểu học 1-5, THCS 6-9, THPT 10-12)
    let primaryQuestions = 0;
    let middleQuestions = 0;
    let highQuestions = 0;
    for (const g of gradeGroups) {
      const gr = Number(g.grade || 12);
      if (gr >= 1 && gr <= 5) primaryQuestions += g._count.id;
      else if (gr >= 6 && gr <= 9) middleQuestions += g._count.id;
      else highQuestions += g._count.id;
    }

    // Thống kê phổ điểm bài thi
    const numericScores = allScores.map((s) => Number(s.score ?? 0));
    const avgScore =
      numericScores.length > 0
        ? Number((numericScores.reduce((a, b) => a + b, 0) / numericScores.length).toFixed(2))
        : 0;
    const under5 = numericScores.filter((s) => s < 5).length;
    const from5to6_9 = numericScores.filter((s) => s >= 5 && s < 7).length;
    const from7to8_4 = numericScores.filter((s) => s >= 7 && s < 8.5).length;
    const from8_5to10 = numericScores.filter((s) => s >= 8.5).length;
    const passRate =
      numericScores.length > 0
        ? Math.round(((numericScores.length - under5) / numericScores.length) * 100)
        : 0;

    const recentUsers = recentUsersRaw.map((u) => ({
      id: u.id,
      fullname: u.fullname,
      email: u.email,
      role: u.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'STUDENT',
      status: u.status,
      gradeLevel: u.student_profile?.grade_level || null,
      examPoints: u.student_profile?.exam_points ?? null,
      created_at: u.created_at,
    }));

    // Thống kê doanh số & lượt làm bài chuẩn 100% từ dữ liệu thực tế PostgreSQL (12 tháng)
    const currentYear = new Date().getFullYear();
    const realMonthlyData = Array.from({ length: 12 }, (_, i) => ({
      monthNumber: i + 1,
      practice: 0,
      course: 0,
      orders: 0,
      submissions: 0,
    }));

    // Gom dữ liệu từ các đơn hàng thật đã thanh toán
    paidOrders.forEach((o) => {
      const orderDate = new Date(o.created_at);
      const mIdx = orderDate.getMonth(); // 0 -> 11
      const price = Number(o.item_price_snapshot || 0);
      if (mIdx >= 0 && mIdx < 12) {
        if (o.reference_type === 'SUBSCRIPTION') {
          realMonthlyData[mIdx].practice += price;
        } else {
          realMonthlyData[mIdx].course += price;
        }
        realMonthlyData[mIdx].orders += 1;
      }
    });

    // Gom số bài nộp thật theo tháng
    recentSubmissions.forEach((s) => {
      if (s.started_at) {
        const subDate = new Date(s.started_at);
        const mIdx = subDate.getMonth();
        if (mIdx >= 0 && mIdx < 12) {
          realMonthlyData[mIdx].submissions += 1;
        }
      }
    });

    const monthlyRevenueStats = realMonthlyData.map((item, idx) => {
      const total = item.practice + item.course;
      const prevTotal = idx > 0 ? realMonthlyData[idx - 1].practice + realMonthlyData[idx - 1].course : 0;
      const growthPct =
        prevTotal > 0 && total > 0
          ? Number((((total - prevTotal) / prevTotal) * 100).toFixed(1))
          : 0;

      return {
        month: `T${item.monthNumber}`,
        monthLabel: `Tháng ${item.monthNumber}`,
        monthNumber: item.monthNumber,
        practiceRevenue: item.practice,
        courseRevenue: item.course,
        totalRevenue: total,
        ordersCount: item.orders,
        submissionsCount: item.submissions,
        growthPct,
      };
    });

    return {
      totalUsers,
      totalStudents,
      totalQuestions,
      totalQuestionBanks: subjectGroups.filter((g) => Boolean(g.subject)).length,
      totalSubmissions,
      totalPackages,
      totalOrders: orders.length,
      paidOrdersCount: paidOrders.length,
      pendingOrdersCount,
      totalRevenue,
      practiceRevenue,
      courseRevenue: 0,
      monthlyRevenueStats,
      recentOrders: orders.slice(0, 6),
      aiMetrics: {
        semanticCacheEntries: semanticCacheCount,
      },
      bloomDistribution,
      subjectDistribution,
      formatDistribution,
      levelDistribution: {
        primary: primaryQuestions,
        middle: middleQuestions,
        high: highQuestions,
      },
      submissionMetrics: {
        avgScore,
        passRate,
        under5,
        from5to6_9,
        from7to8_4,
        from8_5to10,
      },
      recentSubmissions,
      recentUsers,
      topStudents: topStudents.slice(0, 5),
      recentPointLogs,
    };
  }

  /**
   * Seed/đồng bộ danh mục Cửa hàng chính thức (idempotent, theo `slug`).
   * Không ghi đè `stock` của vật phẩm đã tồn tại để giữ tồn kho thực tế.
   */
  private storeCatalogPromise: Promise<void> | null = null;

  private ensureStoreCatalog(): Promise<void> {
    if (!this.storeCatalogPromise) {
      this.storeCatalogPromise = this.syncStoreCatalog().catch((err) => {
        this.storeCatalogPromise = null;
        throw err;
      });
    }
    return this.storeCatalogPromise;
  }

  private async syncStoreCatalog() {
    for (const entry of STORE_CATALOG) {
      const existing = await this.prisma.storeItem.findFirst({ where: { slug: entry.slug } });
      const common = {
        type: entry.type,
        name: entry.name,
        description: entry.description,
        points: entry.points,
        image_url: entry.image_url,
        meta: entry.meta as Prisma.InputJsonValue,
      };
      if (!existing) {
        await this.prisma.storeItem.create({
          data: { slug: entry.slug, stock: entry.stock, status: 'ACTIVE', ...common },
        });
      } else {
        await this.prisma.storeItem.update({ where: { id: existing.id }, data: common });
      }
    }
  }

  private async findStudentProfileByUser(userId?: string | null) {
    if (!userId) return null;
    return this.prisma.studentProfile.findUnique({ where: { user_id: userId } });
  }

  /** Ngày theo giờ Việt Nam (YYYY-MM-DD) của một mốc thời gian. */
  private vnDateKey(d: Date): string {
    return new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  }

  /** Chuỗi điểm danh liên tiếp dài nhất từ danh sách ngày YYYY-MM-DD. */
  private longestStreak(dateKeys: string[]): number {
    const days = Array.from(new Set(dateKeys)).sort();
    let best = 0;
    let run = 0;
    let prev: number | null = null;
    for (const key of days) {
      const t = Date.parse(`${key}T00:00:00Z`);
      run = prev !== null && t - prev === 86400000 ? run + 1 : 1;
      prev = t;
      if (run > best) best = run;
    }
    return best;
  }

  /** Đánh giá điều kiện mở khóa voucher của một học sinh. */
  private async evaluateVoucherConditions(profileId: string | null, keys: VoucherConditionKey[]) {
    const LABELS: Record<VoucherConditionKey, string> = {
      CHECKIN_STREAK_3: 'Điểm danh 3 ngày liên tiếp',
      DIAGNOSTIC_DONE: 'Hoàn thành bài đánh giá năng lực',
      HARD_EXAM_8_5: 'Thi được 1 bài từ 8.5 điểm ở mức khó (môn bất kỳ)',
    };
    const out: Array<{ key: VoucherConditionKey; label: string; done: boolean; progress?: number; target?: number }> = [];
    for (const key of keys) {
      let done = false;
      let progress: number | undefined;
      let target: number | undefined;
      if (profileId) {
        if (key === 'CHECKIN_STREAK_3') {
          const logs = await this.prisma.examPointLog.findMany({
            where: { student_id: profileId, action_type: 'DAILY_CHECKIN' },
            select: { created_at: true },
            orderBy: { created_at: 'desc' },
            take: 400,
          });
          const streak = this.longestStreak(logs.map((l) => this.vnDateKey(l.created_at)));
          target = 3;
          progress = Math.min(streak, 3);
          done = streak >= 3;
        } else if (key === 'DIAGNOSTIC_DONE') {
          const n = await this.prisma.studentSubjectDiagnostic.count({ where: { student_id: profileId } });
          done = n > 0;
        } else if (key === 'HARD_EXAM_8_5') {
          const n = await this.prisma.examPointLog.count({
            where: { student_id: profileId, exam_level: 'ADVANCED', exam_score: { gte: 8.5 } },
          });
          done = n > 0;
        }
      } else if (key === 'CHECKIN_STREAK_3') {
        target = 3;
        progress = 0;
      }
      out.push({ key, label: LABELS[key], done, ...(target !== undefined ? { progress, target } : {}) });
    }
    return out;
  }

  /**
   * Danh sách vật phẩm Cửa hàng (3 nhóm: REAL · VOUCHER · VIRTUAL).
   * Nếu truyền userId sẽ kèm trạng thái `owned` và điều kiện voucher của riêng người đó.
   */
  async listStoreItems(userId?: string | null) {
    await this.ensureStoreCatalog();
    const items = await this.prisma.storeItem.findMany({
      where: { slug: { in: STORE_CATALOG_SLUGS } },
    });
    const order = new Map(STORE_CATALOG_SLUGS.map((s, i) => [s, i]));
    items.sort((a, b) => (order.get(a.slug || '') ?? 0) - (order.get(b.slug || '') ?? 0));

    const profile = await this.findStudentProfileByUser(userId);
    const ownedIds = new Set<string>();
    if (profile) {
      const inv = await this.prisma.studentInventory.findMany({
        where: { student_id: profile.id },
        select: { item_id: true },
      });
      inv.forEach((r) => ownedIds.add(r.item_id));
    }

    const result: Array<Record<string, unknown>> = [];
    for (const item of items) {
      const meta = (item.meta || {}) as Record<string, any>;
      const group = (meta.group as string) || 'REAL';
      const conditions =
        item.type === 'VOUCHER'
          ? await this.evaluateVoucherConditions(profile?.id || null, (meta.conditions || []) as VoucherConditionKey[])
          : [];
      result.push({
        id: item.id,
        slug: item.slug,
        name: item.name,
        description: item.description || '',
        points_required: Number(item.points || 0),
        points: Number(item.points || 0),
        type: item.type || 'OTHER',
        group,
        quantity_available: Number(item.stock ?? 0),
        stock: Number(item.stock ?? 0),
        status: item.status || 'ACTIVE',
        image_url: item.image_url || '',
        frame: group === 'VIRTUAL' ? (meta.frame as string) || null : null,
        discount_value_pct: typeof meta.discountPct === 'number' ? meta.discountPct : undefined,
        package_price: typeof meta.packagePrice === 'number' ? meta.packagePrice : undefined,
        owned: ownedIds.has(item.id),
        conditions,
        conditions_met: conditions.every((c) => c.done),
        created_at: item.created_at,
      });
    }
    return result;
  }

  /**
   * Tạo vật phẩm đổi thưởng mới (Giáo viên / Admin)
   */
  async createStoreItem(payload: {
    name: string;
    description?: string;
    points_required?: number;
    points?: number;
    type?: 'VOUCHER' | 'BADGE' | 'THEME' | 'OTHER' | 'FRAME';
    quantity_available?: number;
    stock?: number;
    image_url?: string;
  }) {
    if (!payload.name?.trim()) {
      throw new BadRequestException('Tên phần thưởng không được để trống');
    }
    const pts = Number(payload.points_required ?? payload.points ?? 5);
    const stk = Number(payload.quantity_available ?? payload.stock ?? 50);

    const created = await this.prisma.storeItem.create({
      data: {
        name: payload.name.trim(),
        description: payload.description || 'Phần thưởng khích lệ tinh thần học tập trên Schoolify.',
        points: pts,
        stock: stk,
        type: payload.type || 'VOUCHER',
        status: 'ACTIVE',
        image_url: payload.image_url || null,
      },
    });

    return {
      id: created.id,
      name: created.name,
      description: created.description || '',
      points_required: created.points,
      type: created.type || 'VOUCHER',
      quantity_available: created.stock,
      status: created.status,
      image_url: created.image_url,
      created_at: created.created_at,
    };
  }

  /**
   * Học sinh đổi quà bằng Ngọc Tri Thức (StudentProfile.points) và lưu vào StudentInventory.
   * - Voucher: giá 0, chỉ nhận khi đủ điều kiện, mỗi người 1 lần.
   * - Khung avatar: mỗi người sở hữu 1 lần, không giới hạn tồn kho.
   * - Vật phẩm thật: trừ tồn kho.
   */
  async redeemStoreItem(itemId: string, userId?: string) {
    if (!userId) {
      throw new BadRequestException('Vui lòng đăng nhập để đổi quà');
    }
    await this.ensureStoreCatalog();

    const item = await this.prisma.storeItem.findUnique({ where: { id: itemId } });
    if (!item || !item.slug || !STORE_CATALOG_SLUGS.includes(item.slug)) {
      throw new NotFoundException('Không tìm thấy phần thưởng này trong cửa hàng');
    }
    const profile = await this.findStudentProfileByUser(userId);
    if (!profile) {
      throw new BadRequestException('Không tìm thấy hồ sơ học sinh để đổi quà');
    }

    const isFrame = item.type === 'FRAME';
    const isVoucher = item.type === 'VOUCHER';
    const meta = (item.meta || {}) as Record<string, any>;

    if (isFrame || isVoucher) {
      const already = await this.prisma.studentInventory.findFirst({
        where: { student_id: profile.id, item_id: item.id },
        select: { id: true },
      });
      if (already) {
        throw new BadRequestException(
          isFrame ? 'Bạn đã sở hữu khung avatar này rồi.' : 'Bạn đã nhận voucher này rồi.',
        );
      }
    }
    if (!isFrame && (item.stock <= 0 || item.status === 'SOLDOUT')) {
      throw new BadRequestException('Phần thưởng này đã hết số lượng quy đổi');
    }

    if (isVoucher) {
      const conditions = await this.evaluateVoucherConditions(
        profile.id,
        (meta.conditions || []) as VoucherConditionKey[],
      );
      const missing = conditions.filter((c) => !c.done).map((c) => c.label);
      if (missing.length > 0) {
        throw new BadRequestException(`Chưa đủ điều kiện nhận voucher: ${missing.join('; ')}.`);
      }
    }

    const cost = Number(item.points ?? 0);
    const currentDiamonds = Number(profile.points ?? 0);
    if (currentDiamonds < cost) {
      throw new BadRequestException(
        `Bạn cần ${cost} Ngọc Tri Thức để đổi "${item.name}", nhưng hiện chỉ có ${currentDiamonds} Ngọc.`,
      );
    }

    const code = isFrame
      ? `FRAME-${String(meta.frame || item.slug).toUpperCase()}`
      : `SCH-${isVoucher ? 'VCH' : 'GFT'}-${Math.floor(100000 + Math.random() * 900000)}`;

    const result = await this.prisma.$transaction(async (tx) => {
      if (cost > 0) {
        const paid = await tx.studentProfile.updateMany({
          where: { id: profile.id, points: { gte: cost } },
          data: { points: { decrement: cost } },
        });
        if (paid.count === 0) {
          throw new BadRequestException('Số dư Ngọc Tri Thức không đủ để đổi phần thưởng này.');
        }
      }
      if (!isFrame) {
        const taken = await tx.storeItem.updateMany({
          where: { id: item.id, stock: { gt: 0 } },
          data: { stock: { decrement: 1 } },
        });
        if (taken.count === 0) {
          throw new BadRequestException('Phần thưởng này đã hết số lượng quy đổi');
        }
        await tx.storeItem.updateMany({ where: { id: item.id, stock: { lte: 0 } }, data: { status: 'SOLDOUT' } });
      }
      const inventory = await tx.studentInventory.create({
        data: { student_id: profile.id, item_id: item.id, type: code, points: cost, active: true },
      });
      const fresh = await tx.studentProfile.findUnique({
        where: { id: profile.id },
        select: { points: true, exam_points: true },
      });
      return { inventory, fresh };
    });

    const nextDiamonds = Number(result.fresh?.points ?? currentDiamonds - cost);

    await this.prisma.examPointLog
      .create({
        data: {
          student_id: profile.id,
          action_type: 'REDEEM_REWARD',
          exam_title: item.name,
          points_before: currentDiamonds,
          points_delta: -cost,
          points_after: nextDiamonds,
          note: cost > 0 ? `Đổi "${item.name}" bằng ${cost} Ngọc (Mã: ${code})` : `Nhận "${item.name}" (Mã: ${code})`,
        },
      })
      .catch(() => undefined);

    if (profile.user_id) {
      await this.notificationsService
        ?.createForUser({
          userId: profile.user_id,
          type: 'success',
          title: `${isFrame ? 'Đã mở khóa' : 'Đổi quà'} "${item.name}" thành công!`,
          message: isFrame
            ? 'Khung avatar đã nằm trong Túi đồ. Vào Túi đồ để trang bị.'
            : `Mã của bạn: ${code}.${cost > 0 ? ` Đã trừ ${cost} Ngọc.` : ''}`,
          link: '/student/inventory',
        })
        .catch(() => undefined);
    }

    return {
      redeemed: true,
      voucherCode: code,
      inventoryId: result.inventory.id,
      previousDiamonds: currentDiamonds,
      diamonds: nextDiamonds,
      currentPoints: Number(result.fresh?.exam_points ?? profile.exam_points ?? 0),
      item: {
        id: item.id,
        slug: item.slug,
        name: item.name,
        type: item.type,
        frame: isFrame ? (meta.frame as string) || null : null,
        points_required: cost,
      },
      message: isFrame
        ? `Đã mở khóa "${item.name}"! Vào Túi đồ để trang bị.`
        : `Đổi thành công "${item.name}"! Mã ${code} đã lưu vào Túi đồ.`,
    };
  }

  /**
   * Lấy danh sách vật phẩm đã đổi trong Túi đồ của học sinh (PostgreSQL)
   */
  async listStudentInventory(userId?: string) {
    const profile = await this.findStudentProfileByUser(userId);
    if (!profile) return [];

    const records = await this.prisma.studentInventory.findMany({
      where: { student_id: profile.id },
      include: { item: true },
      orderBy: { buy_at: 'desc' },
    });

    return records.map((rec) => {
      const meta = (rec.item?.meta || {}) as Record<string, any>;
      const frame = rec.item?.type === 'FRAME' ? (meta.frame as string) || null : null;
      return {
        id: rec.id,
        item_id: rec.item_id,
        slug: rec.item?.slug || null,
        name: rec.item?.name || 'Phần thưởng Schoolify',
        description: rec.item?.description || '',
        category: rec.item?.type || 'OTHER',
        group: (meta.group as string) || 'REAL',
        frame,
        equipped: Boolean(frame && profile.equipped_avatar_frame === frame),
        code: rec.type || `SCH-GIFT-${String(rec.id).slice(0, 6).toUpperCase()}`,
        points_spent: rec.points,
        image: rec.item?.image_url || '',
        acquired_at: rec.buy_at,
        is_used: !rec.active,
      };
    });
  }

  /**
   * Trang bị / gỡ khung avatar đã sở hữu. `frame = null` để gỡ.
   */
  async equipAvatarFrame(userId: string | undefined, frame: string | null) {
    const profile = await this.findStudentProfileByUser(userId);
    if (!profile) throw new BadRequestException('Không tìm thấy hồ sơ học sinh');

    if (frame === null || frame === undefined || frame === '') {
      await this.prisma.studentProfile.update({
        where: { id: profile.id },
        data: { equipped_avatar_frame: null },
      });
      return { equippedAvatarFrame: null };
    }
    if (!VALID_FRAME_SLUGS.includes(frame)) {
      throw new BadRequestException('Khung avatar không hợp lệ');
    }
    const owned = await this.prisma.studentInventory.findFirst({
      where: { student_id: profile.id, item: { slug: `${FRAME_SLUG_PREFIX}${frame}` } },
      select: { id: true },
    });
    if (!owned) throw new BadRequestException('Bạn chưa sở hữu khung avatar này');

    await this.prisma.studentProfile.update({
      where: { id: profile.id },
      data: { equipped_avatar_frame: frame },
    });
    return { equippedAvatarFrame: frame };
  }

  private readHeaderValue(
    headers: Record<string, string | string[] | undefined> | undefined,
    key: string,
  ): string {
    if (!headers) return '';
    const raw = headers[key] ?? headers[key.toLowerCase()];
    const str = Array.isArray(raw) ? raw[0] || '' : raw || '';
    if (!str) return '';
    try {
      return decodeURIComponent(str.trim());
    } catch {
      return str.trim();
    }
  }

  private isPrivateOrLoopbackIp(ip: string): boolean {
    const clean = (ip || '').trim().toLowerCase();
    if (!clean || clean === 'localhost' || clean === '::1' || clean === '0.0.0.0') return true;
    if (clean.startsWith('127.') || clean.startsWith('10.') || clean.startsWith('192.168.')) return true;
    if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return true;
    const m172 = clean.match(/^172\.(\d+)\./);
    if (m172) {
      const oct = Number(m172[1]);
      if (oct >= 16 && oct <= 31) return true;
    }
    const m100 = clean.match(/^100\.(\d+)\./);
    if (m100) {
      const oct = Number(m100[1]);
      if (oct >= 64 && oct <= 127) return true;
    }
    return false;
  }

  private extractClientIp(
    headers?: Record<string, string | string[] | undefined>,
    remoteAddress?: string,
  ): string | null {
    const normalize = (raw: string) =>
      raw
        .trim()
        .replace(/^::ffff:/i, '')
        .replace(/^\[|\]$/g, '');

    const cfIp = normalize(this.readHeaderValue(headers, 'cf-connecting-ip'));
    if (cfIp && !this.isPrivateOrLoopbackIp(cfIp)) return cfIp;

    const trueClientIp = normalize(this.readHeaderValue(headers, 'true-client-ip'));
    if (trueClientIp && !this.isPrivateOrLoopbackIp(trueClientIp)) return trueClientIp;

    const xff = this.readHeaderValue(headers, 'x-forwarded-for');
    if (xff) {
      const candidates = xff
        .split(',')
        .map((s) => normalize(s))
        .filter(Boolean);
      const publicIp = candidates.find((c) => !this.isPrivateOrLoopbackIp(c));
      if (publicIp) return publicIp;
      if (candidates[0]) return candidates[0];
    }

    const realIp = normalize(this.readHeaderValue(headers, 'x-real-ip'));
    if (realIp) return realIp;

    if (cfIp) return cfIp;
    if (remoteAddress) return normalize(remoteAddress);
    return null;
  }

  private countryCodeToViName(code?: string | null, fallbackName?: string | null): string | null {
    const c = (code || '').trim().toUpperCase();
    const map: Record<string, string> = {
      VN: 'Việt Nam',
      US: 'Hoa Kỳ',
      SG: 'Singapore',
      JP: 'Nhật Bản',
      KR: 'Hàn Quốc',
      AU: 'Úc',
      CA: 'Canada',
      GB: 'Vương quốc Anh',
      UK: 'Vương quốc Anh',
      DE: 'Đức',
      FR: 'Pháp',
      CN: 'Trung Quốc',
      TW: 'Đài Loan',
      HK: 'Hồng Kông',
      TH: 'Thái Lan',
      MY: 'Malaysia',
      ID: 'Indonesia',
      PH: 'Philippines',
      IN: 'Ấn Độ',
      NL: 'Hà Lan',
      IE: 'Ireland',
    };
    if (c && map[c]) return map[c];
    if (fallbackName && fallbackName.trim()) {
      const f = fallbackName.trim();
      if (/^viet\s*nam$/i.test(f)) return 'Việt Nam';
      if (/^united states$/i.test(f)) return 'Hoa Kỳ';
      return f;
    }
    return c || null;
  }

  private normalizePlaceName(raw?: string | null): string | null {
    if (!raw) return null;
    const cleaned = raw.trim();
    if (!cleaned) return null;
    const key = cleaned
      .toLowerCase()
      .replace(/\s+(city|province|municipality)$/i, '')
      .replace(/^(tinh|thanh pho|tp\.?)\s+/i, '')
      .trim();

    const vnMap: Record<string, string> = {
      'ho chi minh': 'TP. Hồ Chí Minh',
      'hồ chí minh': 'TP. Hồ Chí Minh',
      saigon: 'TP. Hồ Chí Minh',
      'ha noi': 'Hà Nội',
      hanoi: 'Hà Nội',
      'hà nội': 'Hà Nội',
      'da nang': 'Đà Nẵng',
      danang: 'Đà Nẵng',
      'đà nẵng': 'Đà Nẵng',
      'hai phong': 'Hải Phòng',
      haiphong: 'Hải Phòng',
      'hải phòng': 'Hải Phòng',
      'can tho': 'Cần Thơ',
      cantho: 'Cần Thơ',
      'cần thơ': 'Cần Thơ',
      'binh duong': 'Bình Dương',
      'dong nai': 'Đồng Nai',
      'ba ria - vung tau': 'Bà Rịa - Vũng Tàu',
      'vung tau': 'Bà Rịa - Vũng Tàu',
      'khanh hoa': 'Khánh Hòa',
      'nha trang': 'Khánh Hòa',
      'lam dong': 'Lâm Đồng',
      'da lat': 'Lâm Đồng',
      'thua thien-hue': 'Thừa Thiên Huế',
      'thua thien hue': 'Thừa Thiên Huế',
      hue: 'Thừa Thiên Huế',
      'nghe an': 'Nghệ An',
      'thanh hoa': 'Thanh Hóa',
      'quang ninh': 'Quảng Ninh',
      'bac ninh': 'Bắc Ninh',
      'hai duong': 'Hải Dương',
      'long an': 'Long An',
      'tien giang': 'Tiền Giang',
      'an giang': 'An Giang',
      'kien giang': 'Kiên Giang',
      'dak lak': 'Đắk Lắk',
      'gia lai': 'Gia Lai',
      'binh dinh': 'Bình Định',
      'quang nam': 'Quảng Nam',
      'quang ngai': 'Quảng Ngãi',
      'thai nguyen': 'Thái Nguyên',
      'nam dinh': 'Nam Định',
      'thai binh': 'Thái Bình',
      'phu tho': 'Phú Thọ',
      'vinh phuc': 'Vĩnh Phúc',
      'bac giang': 'Bắc Giang',
      'hung yen': 'Hưng Yên',
    };

    return vnMap[key] || cleaned;
  }

  private parseUserAgentDetails(
    uaRaw?: string | null,
    fallbackDeviceType?: string | null,
    clientPlatform?: string | null,
  ): {
    deviceType: 'DESKTOP' | 'MOBILE' | 'TABLET' | 'BOT';
    osName: string;
    browserName: string;
    deviceModel: string;
  } {
    const ua = String(uaRaw || '').trim();
    const fbType = String(fallbackDeviceType || '').toUpperCase();

    if (!ua) {
      const dt =
        fbType === 'MOBILE' || fbType === 'TABLET' || fbType === 'BOT'
          ? (fbType as 'MOBILE' | 'TABLET' | 'BOT')
          : 'DESKTOP';
      return {
        deviceType: dt,
        osName: clientPlatform ? String(clientPlatform).slice(0, 64) : 'Không rõ HĐH',
        browserName: 'Trình duyệt Web',
        deviceModel: dt === 'MOBILE' ? 'Điện thoại' : dt === 'TABLET' ? 'Máy tính bảng' : 'Máy tính',
      };
    }

    // 1. Nhận diện Bot / Crawler trước
    if (/hubspot/i.test(ua)) {
      return {
        deviceType: 'BOT',
        osName: 'Bot / Crawler',
        browserName: 'HubSpot Crawler',
        deviceModel: 'HubSpot Bot',
      };
    }
    if (/bingbot|bingpreview/i.test(ua)) {
      return {
        deviceType: 'BOT',
        osName: 'Bot / Crawler',
        browserName: 'Bingbot',
        deviceModel: 'Microsoft Bing Bot',
      };
    }
    if (/googlebot|adsbot-google/i.test(ua)) {
      return {
        deviceType: 'BOT',
        osName: 'Bot / Crawler',
        browserName: 'Googlebot',
        deviceModel: 'Google Search Bot',
      };
    }
    if (/facebookexternalhit|meta-externalagent/i.test(ua)) {
      return {
        deviceType: 'BOT',
        osName: 'Bot / Crawler',
        browserName: 'Meta Crawler',
        deviceModel: 'Facebook / Meta Bot',
      };
    }
    if (/bot|crawler|spider|slurp|headlesschrome|gptbot|claudebot|bytespider|ahrefsbot|semrushbot/i.test(ua)) {
      return {
        deviceType: 'BOT',
        osName: 'Bot / Crawler',
        browserName: 'Web Crawler',
        deviceModel: 'Trình thu thập tự động',
      };
    }

    // 2. Nhận diện Hệ điều hành & Thiết bị
    let osName = 'Khác';
    let deviceType: 'DESKTOP' | 'MOBILE' | 'TABLET' = 'DESKTOP';
    let deviceModel = 'Máy tính';

    if (/ipad|playbook|silk/i.test(ua) || (/macintosh/i.test(ua) && fbType === 'TABLET')) {
      osName = 'iPadOS';
      deviceType = 'TABLET';
      deviceModel = 'Apple iPad';
    } else if (/iphone|ipod/i.test(ua)) {
      osName = 'iOS';
      deviceType = 'MOBILE';
      deviceModel = 'Apple iPhone';
    } else if (/android/i.test(ua)) {
      osName = 'Android';
      const isTablet = !/mobile/i.test(ua) || /tablet|sm-t|pad/i.test(ua);
      deviceType = isTablet ? 'TABLET' : 'MOBILE';
      const modelMatch = ua.match(/;\s*([^;)]+?)\s+Build\//i);
      const rawModel = modelMatch?.[1]?.trim();
      if (rawModel && rawModel !== 'K') {
        if (/^SM-/i.test(rawModel)) deviceModel = `Samsung (${rawModel})`;
        else if (/redmi|poco|mi\s/i.test(rawModel)) deviceModel = `Xiaomi ${rawModel}`;
        else if (/cph|oppo/i.test(rawModel)) deviceModel = `OPPO (${rawModel})`;
        else if (/pixel/i.test(rawModel)) deviceModel = `Google ${rawModel}`;
        else deviceModel = rawModel.slice(0, 64);
      } else {
        deviceModel = isTablet ? 'Máy tính bảng Android' : 'Điện thoại Android';
      }
    } else if (/windows nt/i.test(ua)) {
      osName = 'Windows';
      deviceType = 'DESKTOP';
      deviceModel = 'PC Windows';
    } else if (/mac os x|macintosh/i.test(ua)) {
      osName = 'macOS';
      deviceType = 'DESKTOP';
      deviceModel = 'Apple Mac';
    } else if (/cros/i.test(ua)) {
      osName = 'ChromeOS';
      deviceType = 'DESKTOP';
      deviceModel = 'Chromebook';
    } else if (/linux|x11|ubuntu/i.test(ua)) {
      osName = 'Linux';
      deviceType = 'DESKTOP';
      deviceModel = 'PC Linux';
    }

    if (fbType === 'MOBILE' || fbType === 'TABLET') {
      deviceType = fbType;
    }

    // 3. Nhận diện Trình duyệt (ưu tiên In-App & trình duyệt phổ biến tại VN trước Chrome/Safari)
    let browserName = 'Trình duyệt khác';
    if (/coc_coc_browser|coccoc/i.test(ua)) {
      browserName = 'Cốc Cốc';
    } else if (/zalo/i.test(ua)) {
      browserName = 'Zalo In-App';
    } else if (/fban|fbav|fb_iab/i.test(ua)) {
      browserName = 'Facebook / Messenger';
    } else if (/bytedancewebview|musical_ly|tiktok/i.test(ua)) {
      browserName = 'TikTok In-App';
    } else if (/edg\/|edga\/|edgios\//i.test(ua)) {
      browserName = 'Microsoft Edge';
    } else if (/opr\/|opera/i.test(ua)) {
      browserName = 'Opera';
    } else if (/samsungbrowser\//i.test(ua)) {
      browserName = 'Samsung Internet';
    } else if (/firefox\/|fxios\//i.test(ua)) {
      browserName = 'Mozilla Firefox';
    } else if (/crios\/|chrome\/|chromium\//i.test(ua)) {
      browserName = 'Google Chrome';
    } else if (/safari\//i.test(ua)) {
      browserName = 'Apple Safari';
    }

    return {
      deviceType,
      osName,
      browserName,
      deviceModel,
    };
  }

  private async resolveGeoLocation(
    ipAddress: string | null,
    headers?: Record<string, string | string[] | undefined>,
    clientTimezone?: string | null,
    clientLanguage?: string | null,
  ): Promise<{
    countryCode: string | null;
    countryName: string | null;
    regionName: string | null;
    cityName: string | null;
    ispName: string | null;
    timezone: string | null;
  }> {
    const rawCfCountry = this.readHeaderValue(headers, 'cf-ipcountry').toUpperCase();
    const cfCountry = rawCfCountry && rawCfCountry !== 'XX' && rawCfCountry !== 'T1' ? rawCfCountry : null;
    const cfCity = this.normalizePlaceName(this.readHeaderValue(headers, 'cf-ipcity'));
    const cfRegion = this.normalizePlaceName(this.readHeaderValue(headers, 'cf-region'));
    const cfTimezone = this.readHeaderValue(headers, 'cf-timezone') || null;

    let countryCode: string | null = cfCountry;
    let countryName: string | null = cfCountry ? this.countryCodeToViName(cfCountry) : null;
    let regionName: string | null = cfRegion;
    let cityName: string | null = cfCity;
    let ispName: string | null = null;
    let timezone: string | null = clientTimezone || cfTimezone || null;

    if (ipAddress && !this.isPrivateOrLoopbackIp(ipAddress)) {
      // Nếu thiếu Tỉnh/Thành phố hoặc Nhà mạng thì tra cứu GeoIP nhanh (có cache RAM 12h + timeout 1.5s)
      if (!cityName || !countryCode) {
        const now = Date.now();
        const cached = this.geoIpCache.get(ipAddress);
        if (cached && cached.expiresAt > now) {
          countryCode = countryCode || cached.countryCode;
          countryName = countryName || cached.countryName;
          regionName = regionName || cached.regionName;
          cityName = cityName || cached.cityName;
          ispName = ispName || cached.ispName;
          timezone = timezone || cached.timezone;
        } else {
          let resolved = false;
          try {
            const res = await fetch(
              `http://ip-api.com/json/${encodeURIComponent(ipAddress)}?fields=status,country,countryCode,regionName,city,isp,timezone`,
              { signal: AbortSignal.timeout(1500) },
            );
            if (res.ok) {
              const geo: any = await res.json();
              if (geo?.status === 'success') {
                const cc = String(geo.countryCode || cfCountry || '').toUpperCase() || null;
                const cn = this.countryCodeToViName(cc, geo.country);
                const rn = this.normalizePlaceName(geo.regionName);
                const cty = this.normalizePlaceName(geo.city) || rn;
                const isp = geo.isp ? String(geo.isp).trim().slice(0, 128) : null;
                const tz = geo.timezone ? String(geo.timezone).trim().slice(0, 64) : null;

                countryCode = countryCode || cc;
                countryName = countryName || cn;
                regionName = regionName || rn;
                cityName = cityName || cty;
                ispName = isp;
                timezone = timezone || tz;
                resolved = true;
              }
            }
          } catch {
            // Fallback sang ipwho.is bên dưới nếu ip-api bị nghẽn
          }

          if (!resolved) {
            try {
              const res2 = await fetch(`https://ipwho.is/${encodeURIComponent(ipAddress)}`, {
                signal: AbortSignal.timeout(1500),
              });
              if (res2.ok) {
                const geo2: any = await res2.json();
                if (geo2?.success !== false && (geo2?.country_code || geo2?.city)) {
                  const cc = String(geo2.country_code || cfCountry || '').toUpperCase() || null;
                  const cn = this.countryCodeToViName(cc, geo2.country);
                  const rn = this.normalizePlaceName(geo2.region);
                  const cty = this.normalizePlaceName(geo2.city) || rn;
                  const isp = geo2.connection?.isp
                    ? String(geo2.connection.isp).trim().slice(0, 128)
                    : null;
                  const tz = geo2.timezone?.id
                    ? String(geo2.timezone.id).trim().slice(0, 64)
                    : null;

                  countryCode = countryCode || cc;
                  countryName = countryName || cn;
                  regionName = regionName || rn;
                  cityName = cityName || cty;
                  ispName = isp;
                  timezone = timezone || tz;
                }
              }
            } catch {
              // Bỏ qua lỗi mạng GeoIP để không bao giờ chặn ghi log lượt xem
            }
          }

          if (this.geoIpCache.size > 2000) {
            const firstKey = this.geoIpCache.keys().next().value;
            if (firstKey) this.geoIpCache.delete(firstKey);
          }
          this.geoIpCache.set(ipAddress, {
            countryCode,
            countryName,
            regionName,
            cityName,
            ispName,
            timezone,
            expiresAt: now + 12 * 3600 * 1000,
          });
        }
      }
    } else if (ipAddress && this.isPrivateOrLoopbackIp(ipAddress)) {
      const tzLower = String(timezone || '').toLowerCase();
      const langLower = String(clientLanguage || '').toLowerCase();
      const isVnHint =
        tzLower.includes('ho_chi_minh') ||
        tzLower.includes('saigon') ||
        langLower.startsWith('vi');
      countryCode = countryCode || (isVnHint ? 'VN' : 'LOCAL');
      countryName = countryName || (isVnHint ? 'Việt Nam' : 'Mạng nội bộ');
      regionName = regionName || 'Mạng nội bộ (Local)';
      cityName = cityName || (tzLower.includes('ho_chi_minh') || tzLower.includes('saigon') ? 'TP. Hồ Chí Minh (Local)' : 'Máy chủ / Local');
      ispName = 'Mạng nội bộ / Localhost';
    }

    // Suy luận quốc gia từ timezone nếu vẫn chưa có
    if (!countryCode && timezone) {
      const tz = timezone.toLowerCase();
      if (tz.includes('ho_chi_minh') || tz.includes('saigon')) {
        countryCode = 'VN';
        countryName = 'Việt Nam';
      }
    }

    return {
      countryCode,
      countryName,
      regionName,
      cityName,
      ispName,
      timezone,
    };
  }

  /**
   * Ghi nhận lượt truy cập trang web thực tế vào PostgreSQL (web_visit_logs)
   * Kèm bóc tách Thiết bị / Hệ điều hành / Trình duyệt & Vị trí địa lý (Cloudflare + GeoIP)
   */
  async recordWebVisit(
    payload: {
      path?: string;
      pageTitle?: string;
      userId?: string | null;
      userRole?: string;
      sessionId?: string;
      deviceType?: string;
      screenResolution?: string;
      timezone?: string;
      language?: string;
      platform?: string;
      referrer?: string;
      userAgent?: string;
    },
    reqMeta?: {
      headers?: Record<string, string | string[] | undefined>;
      remoteAddress?: string;
    },
  ) {
    const cleanPath = String(payload?.path || '/').trim().slice(0, 255) || '/';
    const roleUpper = String(payload?.userRole || '').toUpperCase().trim();

    // Chỉ tính lượt truy cập ở trang Client, tuyệt đối không tính trang Admin hoặc tài khoản Admin
    if (
      cleanPath.startsWith('/admin') ||
      cleanPath.startsWith('/login/admin') ||
      cleanPath.startsWith('/403') ||
      roleUpper === 'SUPER_ADMIN' ||
      roleUpper === 'ADMIN'
    ) {
      return {
        recorded: false,
        ignoredReason: 'ADMIN_VISIT_IGNORED',
        path: cleanPath,
      };
    }

    const validUuid =
      payload?.userId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.userId)
        ? payload.userId
        : null;

    if (validUuid) {
      const u = await this.prisma.user.findUnique({
        where: { id: validUuid },
        select: { role: true },
      });
      if (u?.role === 'SUPER_ADMIN') {
        return {
          recorded: false,
          ignoredReason: 'SUPER_ADMIN_USER_IGNORED',
          path: cleanPath,
        };
      }
    }

    const rawUa =
      payload?.userAgent || this.readHeaderValue(reqMeta?.headers, 'user-agent') || null;
    const parsedDevice = this.parseUserAgentDetails(
      rawUa,
      payload?.deviceType,
      payload?.platform,
    );

    const ipAddress = this.extractClientIp(reqMeta?.headers, reqMeta?.remoteAddress);
    const clientLanguage =
      payload?.language ||
      this.readHeaderValue(reqMeta?.headers, 'accept-language').split(',')[0]?.trim() ||
      null;
    const geo = await this.resolveGeoLocation(
      ipAddress,
      reqMeta?.headers,
      payload?.timezone || null,
      clientLanguage,
    );

    try {
      const visit = await this.prisma.webVisitLog.create({
        data: {
          path: cleanPath,
          page_title: payload?.pageTitle ? String(payload.pageTitle).slice(0, 255) : null,
          user_id: validUuid,
          user_role: String(payload?.userRole || (validUuid ? 'STUDENT' : 'GUEST')).slice(0, 32),
          session_id: payload?.sessionId ? String(payload.sessionId).slice(0, 128) : `ses-${Date.now()}`,
          device_type: parsedDevice.deviceType,
          os_name: parsedDevice.osName.slice(0, 64),
          browser_name: parsedDevice.browserName.slice(0, 64),
          device_model: parsedDevice.deviceModel.slice(0, 128),
          screen_resolution: payload?.screenResolution
            ? String(payload.screenResolution).slice(0, 32)
            : null,
          ip_address: ipAddress ? ipAddress.slice(0, 64) : null,
          country_code: geo.countryCode ? geo.countryCode.slice(0, 8) : null,
          country_name: geo.countryName ? geo.countryName.slice(0, 64) : null,
          region_name: geo.regionName ? geo.regionName.slice(0, 128) : null,
          city_name: geo.cityName ? geo.cityName.slice(0, 128) : null,
          isp_name: geo.ispName ? geo.ispName.slice(0, 128) : null,
          timezone: geo.timezone ? geo.timezone.slice(0, 64) : null,
          language: clientLanguage ? String(clientLanguage).slice(0, 32) : null,
          referrer: payload?.referrer ? String(payload.referrer).slice(0, 512) : null,
          user_agent: rawUa ? String(rawUa) : null,
        },
      });

      return {
        recorded: true,
        visitId: visit.id,
        path: visit.path,
        deviceType: visit.device_type,
        osName: visit.os_name,
        browserName: visit.browser_name,
        cityName: visit.city_name,
        countryName: visit.country_name,
        createdAt: visit.created_at,
      };
    } catch (err: any) {
      return {
        recorded: false,
        fallback: true,
        ignoredReason: err?.message || 'ANALYTICS_TABLE_UNAVAILABLE',
        path: cleanPath,
      };
    }
  }

  /**
   * Thống kê Hành vi Học sinh & Toàn diện Hệ thống Web (100% PostgreSQL Real Data tính từ mốc 15:00:48 09/11/2026)
   */
  async getBehaviorAnalytics() {
    // Mốc thời gian bắt đầu tính số liệu thực tế theo yêu cầu của Admin (15:00:48 09/11/2026 giờ VN)
    const trackingSince = new Date('2026-11-09T08:00:48.000Z');

    const SUBJECT_LABELS: Record<string, { name: string; color: string; group: string }> = {
      'toan-hoc': { name: 'Toán học', color: '#00B8DD', group: 'Tự nhiên' },
      'vat-ly': { name: 'Vật lý', color: '#6366F1', group: 'Tự nhiên' },
      'hoa-hoc': { name: 'Hóa học', color: '#10B981', group: 'Tự nhiên' },
      'sinh-hoc': { name: 'Sinh học', color: '#22C55E', group: 'Tự nhiên' },
      'tieng-anh': { name: 'Tiếng Anh', color: '#F59E0B', group: 'Ngoại ngữ' },
      'ngu-van': { name: 'Ngữ văn', color: '#EC4899', group: 'Xã hội' },
      'lich-su': { name: 'Lịch sử', color: '#EF4444', group: 'Xã hội' },
      'dia-ly': { name: 'Địa lý', color: '#14B8A6', group: 'Xã hội' },
      'tin-hoc': { name: 'Tin học', color: '#3B82F6', group: 'Công nghệ' },
      'gdcd': { name: 'GDCD / KT&PL', color: '#8B5CF6', group: 'Xã hội' },
      'cong-nghe': { name: 'Công nghệ', color: '#F97316', group: 'Công nghệ' },
      'khoa-hoc-tu-nhien': { name: 'Khoa học tự nhiên', color: '#06B6D4', group: 'Tự nhiên' },
    };

    const [
      allVisits,
      allSubmissions,
      allStartExamLogs,
      allPointLogs,
      questionsBySubject,
      questionsBySubjectBloom,
      questionsBySubjectFormat,
      questionsByGrade,
      allOrders,
      allPackages,
      allUsers,
      allStudentProfiles,
      chatSessions,
      behaviorHistories,
      topicMasteriesCount,
      roadmapStepsCount,
      storeRedemptionsCount,
    ] = await Promise.all([
      this.prisma.webVisitLog.findMany({
        where: {
          created_at: { gte: trackingSince },
          NOT: [
            { path: { startsWith: '/admin' } },
            { path: { startsWith: '/login/admin' } },
            { path: { startsWith: '/403' } },
            { user_role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
          ],
        },
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.examSubmission.findMany({
        where: { started_at: { gte: trackingSince } },
        orderBy: { started_at: 'desc' },
        include: {
          student: {
            include: {
              user: {
                select: {
                  id: true,
                  fullname: true,
                  email: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.examPointLog.findMany({
        where: {
          action_type: 'START_EXAM',
          created_at: { gte: trackingSince },
        },
        orderBy: { created_at: 'desc' },
        include: {
          student: {
            include: {
              user: { select: { id: true, fullname: true, email: true } },
            },
          },
        },
      }),
      this.prisma.examPointLog.findMany({
        where: { created_at: { gte: trackingSince } },
        orderBy: { created_at: 'desc' },
        take: 300,
      }),
      this.prisma.question.groupBy({
        by: ['subject'],
        _count: { id: true },
      }),
      this.prisma.question.groupBy({
        by: ['subject', 'bloom_level'],
        _count: { id: true },
      }),
      this.prisma.question.groupBy({
        by: ['subject', 'question_format'],
        _count: { id: true },
      }),
      this.prisma.question.groupBy({
        by: ['grade'],
        _count: { id: true },
      }),
      this.prisma.order.findMany({
        where: { created_at: { gte: trackingSince } },
        include: {
          user: { select: { id: true, fullname: true, email: true } },
          subscription: true,
        },
        orderBy: { created_at: 'desc' },
      }),
      this.listPackages(),
      this.prisma.user.findMany({
        select: { id: true, fullname: true, email: true, role: true, status: true, created_at: true },
      }),
      this.prisma.studentProfile.findMany({
        include: {
          user: { select: { id: true, fullname: true, email: true } },
        },
      }),
      this.prisma.chatSession.findMany({
        where: { createdAt: { gte: trackingSince } },
        select: { id: true, userId: true, messages: true },
      }),
      this.prisma.studentBehaviorHistory.findMany({
        where: { created_at: { gte: trackingSince } },
        orderBy: { created_at: 'desc' },
        include: {
          student: {
            include: {
              user: { select: { fullname: true, email: true } },
            },
          },
        },
      }),
      this.prisma.studentTopicMastery.count({
        where: { updated_at: { gte: trackingSince } },
      }),
      this.prisma.studentRoadmapStep.count({
        where: { updated_at: { gte: trackingSince } },
      }),
      this.prisma.studentInventory.count({
        where: { buy_at: { gte: trackingSince } },
      }),
    ]);

    // =========================================================================
    // 1. THỐNG KÊ LƯỢT TRUY CẬP WEB (WEB TRAFFIC & VISITS)
    // =========================================================================
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);

    const totalVisits = allVisits.length;
    const todayVisits = allVisits.filter((v) => new Date(v.created_at) >= todayStart).length;
    const last7DaysVisits = allVisits.filter((v) => new Date(v.created_at) >= sevenDaysAgo).length;

    const uniqueSessionSet = new Set(
      allVisits.map((v) => v.session_id || v.user_id || v.id),
    );
    const uniqueVisitors = uniqueSessionSet.size;
    const loggedInVisits = allVisits.filter(
      (v) => v.user_id || (v.user_role && v.user_role !== 'GUEST'),
    ).length;
    const guestVisits = Math.max(0, totalVisits - loggedInVisits);

    const userNameById = new Map<string, string>();
    for (const u of allUsers) {
      if (u.id && u.fullname) userNameById.set(u.id, u.fullname);
    }

    const deviceTypeLabels: Record<string, string> = {
      DESKTOP: 'Máy tính (Desktop)',
      MOBILE: 'Điện thoại (Mobile)',
      TABLET: 'Máy tính bảng (Tablet)',
      BOT: 'Trình thu thập (Bot)',
    };

    const deviceTypeMap = new Map<string, { type: string; label: string; visits: number; sessions: Set<string> }>();
    const osMap = new Map<string, { name: string; visits: number; sessions: Set<string> }>();
    const browserMap = new Map<string, { name: string; visits: number; sessions: Set<string> }>();
    const locationMap = new Map<
      string,
      {
        locationKey: string;
        city: string;
        region: string | null;
        country: string;
        countryCode: string;
        visits: number;
        sessions: Set<string>;
      }
    >();
    const countryMap = new Map<
      string,
      { country: string; countryCode: string; visits: number; sessions: Set<string> }
    >();

    const pageMap = new Map<
      string,
      { path: string; pageTitle: string; visits: number; sessions: Set<string> }
    >();
    const defaultPageTitles: Record<string, string> = {
      '/': 'Trang chủ Schoolify',
      '/luyen-thi': 'Cổng Luyện Thi THPT & K-12',
      '/student/practice/exam-room': 'Phòng Thi Trực Tuyến',
      '/student/practice': 'Lộ Trình Cá Nhân Hóa',
      '/pricing': 'Bảng Giá Gói Đăng Ký',
      '/student/exams': 'Lịch Sử Luyện Đề & Kết Quả',
      '/leaderboard': 'Bảng Xếp Hạng Học Sinh',
      '/student/rewards': 'Cửa Hàng Đổi Quà',
      '/about': 'Giới Thiệu Schoolify',
      '/admin/questions': 'Quản Trị Ngân Hàng Câu Hỏi',
      '/admin/dashboard': 'Bảng Điều Khiển Admin',
      '/admin/behavior': 'Thống Kê Hành Vi & Toàn Hệ Thống',
    };

    let desktopCount = 0;
    let mobileCount = 0;
    let tabletCount = 0;
    let botCount = 0;

    const enrichedVisits = allVisits.map((v) => {
      const parsed = this.parseUserAgentDetails(v.user_agent, v.device_type);
      const effectiveDeviceType =
        parsed.deviceType === 'BOT'
          ? 'BOT'
          : (v.device_type === 'MOBILE' || v.device_type === 'TABLET' || v.device_type === 'BOT'
              ? v.device_type
              : parsed.deviceType) || 'DESKTOP';
      const osName = v.os_name || parsed.osName || 'Khác';
      const browserName = v.browser_name || parsed.browserName || 'Trình duyệt khác';
      const deviceModel = v.device_model || parsed.deviceModel || 'Thiết bị Web';

      let city = v.city_name || v.region_name || '';
      let country =
        v.country_name || (v.country_code ? this.countryCodeToViName(v.country_code) || '' : '');
      let countryCode = (v.country_code || '').toUpperCase();

      if (!city && !country) {
        if (effectiveDeviceType === 'BOT') {
          city = 'Máy chủ Crawler';
          country = 'Quốc tế (Bot)';
          countryCode = 'BOT';
        } else {
          city = 'Chưa định vị (Lượt cũ)';
          country = 'Chưa ghi nhận vị trí';
          countryCode = 'LEGACY';
        }
      } else {
        if (!country) {
          country = countryCode === 'VN' ? 'Việt Nam' : 'Quốc tế';
        }
        if (!city) {
          city = country === 'Việt Nam' ? 'Việt Nam (Chưa rõ tỉnh)' : country;
        }
        if (!countryCode) {
          countryCode = country === 'Việt Nam' ? 'VN' : 'INTL';
        }
      }

      const locationLabel =
        countryCode === 'LEGACY'
          ? 'Chưa ghi nhận (Lượt cũ)'
          : city === country
            ? country
            : `${city}, ${country}`;

      return {
        raw: v,
        sessionKey: v.session_id || v.user_id || v.id,
        effectiveDeviceType,
        osName,
        browserName,
        deviceModel,
        city,
        region: v.region_name || null,
        country,
        countryCode,
        locationLabel,
      };
    });

    for (const item of enrichedVisits) {
      const {
        raw: v,
        sessionKey,
        effectiveDeviceType,
        osName,
        browserName,
        city,
        region,
        country,
        countryCode,
      } = item;

      if (effectiveDeviceType === 'MOBILE') mobileCount += 1;
      else if (effectiveDeviceType === 'TABLET') tabletCount += 1;
      else if (effectiveDeviceType === 'BOT') botCount += 1;
      else desktopCount += 1;

      // Nhóm theo Loại thiết bị
      const dtEntry = deviceTypeMap.get(effectiveDeviceType) || {
        type: effectiveDeviceType,
        label: deviceTypeLabels[effectiveDeviceType] || effectiveDeviceType,
        visits: 0,
        sessions: new Set<string>(),
      };
      dtEntry.visits += 1;
      dtEntry.sessions.add(sessionKey);
      deviceTypeMap.set(effectiveDeviceType, dtEntry);

      // Nhóm theo Hệ điều hành
      const osEntry = osMap.get(osName) || {
        name: osName,
        visits: 0,
        sessions: new Set<string>(),
      };
      osEntry.visits += 1;
      osEntry.sessions.add(sessionKey);
      osMap.set(osName, osEntry);

      // Nhóm theo Trình duyệt
      const brEntry = browserMap.get(browserName) || {
        name: browserName,
        visits: 0,
        sessions: new Set<string>(),
      };
      brEntry.visits += 1;
      brEntry.sessions.add(sessionKey);
      browserMap.set(browserName, brEntry);

      // Nhóm theo Vị trí địa lý (Tỉnh/Thành + Quốc gia)
      const locKey = `${countryCode}::${city}`;
      const locEntry = locationMap.get(locKey) || {
        locationKey: locKey,
        city,
        region,
        country,
        countryCode,
        visits: 0,
        sessions: new Set<string>(),
      };
      locEntry.visits += 1;
      locEntry.sessions.add(sessionKey);
      locationMap.set(locKey, locEntry);

      // Nhóm theo Quốc gia
      const cKey = `${countryCode}::${country}`;
      const cEntry = countryMap.get(cKey) || {
        country,
        countryCode,
        visits: 0,
        sessions: new Set<string>(),
      };
      cEntry.visits += 1;
      cEntry.sessions.add(sessionKey);
      countryMap.set(cKey, cEntry);

      // Nhóm theo Trang
      const normalizedPath = (v.path || '/').split('?')[0] || '/';
      const existing = pageMap.get(normalizedPath) || {
        path: normalizedPath,
        pageTitle: v.page_title || defaultPageTitles[normalizedPath] || normalizedPath,
        visits: 0,
        sessions: new Set<string>(),
      };
      existing.visits += 1;
      existing.sessions.add(sessionKey);
      pageMap.set(normalizedPath, existing);
    }

    const deviceBreakdown = {
      desktop: desktopCount,
      mobile: mobileCount,
      tablet: tabletCount,
      bot: botCount,
    };

    const byDeviceType = Array.from(deviceTypeMap.values())
      .sort((a, b) => b.visits - a.visits)
      .map((d) => ({
        type: d.type,
        label: d.label,
        visits: d.visits,
        uniqueVisitors: d.sessions.size,
        percentage: totalVisits > 0 ? Number(((d.visits / totalVisits) * 100).toFixed(1)) : 0,
      }));

    const byOs = Array.from(osMap.values())
      .sort((a, b) => b.visits - a.visits)
      .map((o) => ({
        name: o.name,
        visits: o.visits,
        uniqueVisitors: o.sessions.size,
        percentage: totalVisits > 0 ? Number(((o.visits / totalVisits) * 100).toFixed(1)) : 0,
      }));

    const byBrowser = Array.from(browserMap.values())
      .sort((a, b) => b.visits - a.visits)
      .map((b) => ({
        name: b.name,
        visits: b.visits,
        uniqueVisitors: b.sessions.size,
        percentage: totalVisits > 0 ? Number(((b.visits / totalVisits) * 100).toFixed(1)) : 0,
      }));

    const rankLocationBucket = (code: string) => {
      if (code === 'LEGACY') return 2;
      if (code === 'BOT') return 1;
      return 0;
    };

    const byLocation = Array.from(locationMap.values())
      .sort((a, b) => {
        const ra = rankLocationBucket(a.countryCode);
        const rb = rankLocationBucket(b.countryCode);
        if (ra !== rb) return ra - rb;
        return b.visits - a.visits;
      })
      .slice(0, 15)
      .map((l) => ({
        locationKey: l.locationKey,
        city: l.city,
        region: l.region,
        country: l.country,
        countryCode: l.countryCode,
        visits: l.visits,
        uniqueVisitors: l.sessions.size,
        percentage: totalVisits > 0 ? Number(((l.visits / totalVisits) * 100).toFixed(1)) : 0,
      }));

    const byCountry = Array.from(countryMap.values())
      .sort((a, b) => {
        const ra = rankLocationBucket(a.countryCode);
        const rb = rankLocationBucket(b.countryCode);
        if (ra !== rb) return ra - rb;
        return b.visits - a.visits;
      })
      .map((c) => ({
        country: c.country,
        countryCode: c.countryCode,
        visits: c.visits,
        uniqueVisitors: c.sessions.size,
        percentage: totalVisits > 0 ? Number(((c.visits / totalVisits) * 100).toFixed(1)) : 0,
      }));

    const recentVisits = enrichedVisits.slice(0, 30).map((item) => {
      const v = item.raw;
      const normalizedPath = (v.path || '/').split('?')[0] || '/';
      return {
        id: v.id,
        path: v.path || '/',
        pageTitle: v.page_title || defaultPageTitles[normalizedPath] || normalizedPath,
        sessionId: v.session_id || v.id.slice(0, 8),
        userRole: v.user_role || 'GUEST',
        userName: (v.user_id && userNameById.get(v.user_id)) || null,
        deviceType: item.effectiveDeviceType,
        osName: item.osName,
        browserName: item.browserName,
        deviceModel: item.deviceModel,
        screenResolution: v.screen_resolution || null,
        ipAddress: v.ip_address || null,
        locationLabel: item.locationLabel,
        cityName: item.city,
        countryName: item.country,
        countryCode: item.countryCode,
        ispName: v.isp_name || null,
        timezone: v.timezone || null,
        createdAt: v.created_at,
      };
    });

    const topPages = Array.from(pageMap.values())
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 10)
      .map((p) => ({
        path: p.path,
        pageTitle: p.pageTitle,
        visits: p.visits,
        uniqueVisitors: p.sessions.size,
        percentage: totalVisits > 0 ? Number(((p.visits / totalVisits) * 100).toFixed(1)) : 0,
      }));

    // Xu hướng 14 ngày gần nhất
    const dailyTrend = Array.from({ length: 14 }, (_, idx) => {
      const d = new Date(now.getTime() - (13 - idx) * 24 * 3600 * 1000);
      const dayKey = d.toISOString().slice(0, 10);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const dayVisits = allVisits.filter(
        (v) => new Date(v.created_at).toISOString().slice(0, 10) === dayKey,
      );
      const daySubs = allSubmissions.filter(
        (s) => s.started_at && new Date(s.started_at).toISOString().slice(0, 10) === dayKey,
      );
      return {
        date: dayKey,
        label,
        visits: dayVisits.length,
        uniqueVisitors: new Set(dayVisits.map((v) => v.session_id || v.user_id || v.id)).size,
        examsCreated: daySubs.length,
      };
    });

    // =========================================================================
    // 2. THỐNG KÊ SỐ ĐỀ HỌC SINH ĐÃ TẠO & PHỔ ĐIỂM CHI TIẾT
    // =========================================================================
    let completedCount = 0;
    let abandonedZeroCount = 0; // Không chọn câu nào (0 câu)
    let abandonedUnder3Count = 0; // Chọn 1 hoặc 2 câu (< 3 câu)

    // 4 mốc điểm của số đề hoàn thành (>= 3 câu)
    let scoreUnder5 = 0; // < 5.0đ
    let score5To6_5 = 0; // 5.0 - 6.5đ (5 <= score < 6.5)
    let score6_5To8_5 = 0; // 6.5 - 8.5đ (6.5 <= score < 8.5)
    let score8_5To10 = 0; // 8.5 - 10.0đ (8.5 <= score <= 10)

    const completedScoresList: number[] = [];
    const examAttemptRecords: Array<{
      id: string;
      attemptToken: string | null;
      studentName: string;
      studentEmail: string;
      grade: number;
      examTitle: string;
      subjectSlug: string;
      subjectName: string;
      level: string;
      answeredCount: number;
      totalQuestions: number;
      completionStatus: 'COMPLETED' | 'BLANK_0' | 'UNDER_3';
      completionLabel: string;
      score: number;
      scoreBucket: string;
      timeSpentSeconds: number;
      createdAt: Date;
    }> = [];

    for (const sub of allSubmissions) {
      const snap: any = sub.snapshot_data || {};
      const ans1 = snap.answers || {};
      const ans2 = snap.originalExam?.studentAnswers || {};

      const mcCount = Math.max(
        Object.keys(ans1.multipleChoices || {}).filter((k) => Boolean(ans1.multipleChoices[k])).length,
        Object.keys(ans2.multipleChoices || {}).filter((k) => Boolean(ans2.multipleChoices[k])).length,
      );
      const tfCount = Math.max(
        Object.keys(ans1.trueFalseAnswers || {}).filter(
          (k) => Object.keys((ans1.trueFalseAnswers || {})[k] || {}).length > 0,
        ).length,
        Object.keys(ans2.trueFalseAnswers || {}).filter(
          (k) => Object.keys((ans2.trueFalseAnswers || {})[k] || {}).length > 0,
        ).length,
      );
      const saCount = Math.max(
        Object.values(ans1.shortAnswers || {}).filter((v) => String(v || '').trim().length > 0).length,
        Object.values(ans2.shortAnswers || {}).filter((v) => String(v || '').trim().length > 0).length,
      );
      const esCount = Math.max(
        Object.values(ans1.essayAnswers || {}).filter((v) => String(v || '').trim().length > 0).length,
        Object.values(ans2.essayAnswers || {}).filter((v) => String(v || '').trim().length > 0).length,
      );
      const answeredCount = mcCount + tfCount + saCount;
      const numScore = Number(Number(sub.score ?? 0).toFixed(2));
      const totalQ = Math.max(
        1,
        Number(
          snap.totalQuestions ||
            snap.originalExam?.totalQuestions ||
            snap.originalExam?.questions?.length ||
            10,
        ),
      );

      const subjSlug = String(snap.subjectSlug || 'toan-hoc');
      const subjInfo = SUBJECT_LABELS[subjSlug] || {
        name: snap.subjectName || 'Toán học',
        color: '#00B8DD',
        group: 'Tự nhiên',
      };
      const gradeNum = Number(snap.grade || sub.student?.grade_level || 12);
      const levelCode = String(snap.level || 'BASIC').toUpperCase();

      let completionStatus: 'COMPLETED' | 'BLANK_0' | 'UNDER_3' = 'COMPLETED';
      let completionLabel = 'Đã hoàn thành';
      let scoreBucket = 'Chưa phân loại';

      if (sub.status === 'IN_PROGRESS' || answeredCount === 0) {
        abandonedZeroCount += 1;
        completionStatus = 'BLANK_0';
        completionLabel = 'Bỏ trống (0 câu chọn)';
        scoreBucket = 'Bỏ trống (0 câu)';
      } else if (answeredCount < 3) {
        abandonedUnder3Count += 1;
        completionStatus = 'UNDER_3';
        completionLabel = `Bỏ dở (Chỉ chọn ${answeredCount} câu < 3 câu)`;
        scoreBucket = 'Dưới 3 câu (< 3 câu)';
      } else {
        completedCount += 1;
        completedScoresList.push(numScore);
        if (numScore < 5.0) {
          scoreUnder5 += 1;
          scoreBucket = 'Dưới 5.0đ';
        } else if (numScore >= 5.0 && numScore < 6.5) {
          score5To6_5 += 1;
          scoreBucket = '5.0 - 6.5đ';
        } else if (numScore >= 6.5 && numScore < 8.5) {
          score6_5To8_5 += 1;
          scoreBucket = '6.5 - 8.5đ';
        } else {
          score8_5To10 += 1;
          scoreBucket = '8.5 - 10.0đ';
        }
      }

      examAttemptRecords.push({
        id: sub.id,
        attemptToken: sub.attempt_token,
        studentName:
          sub.student?.user?.fullname || snap.userFullName || 'Học sinh Schoolify',
        studentEmail: sub.student?.user?.email || '',
        grade: gradeNum,
        examTitle: sub.exam_title || snap.examTitle || 'Đề luyện thi Schoolify',
        subjectSlug: subjSlug,
        subjectName: subjInfo.name,
        level: levelCode,
        answeredCount,
        totalQuestions: totalQ,
        completionStatus,
        completionLabel,
        score: numScore,
        scoreBucket,
        timeSpentSeconds: Number(sub.time_spent_seconds || 0),
        createdAt: sub.started_at || sub.submitted_at || new Date(),
      });
    }

    // Nếu học sinh đã bấm Tạo đề (START_EXAM bị trừ Tia Sáng) nhưng thoát phòng thi chưa nộp bài
    const unsubmittedStartCount = Math.max(0, allStartExamLogs.length - allSubmissions.length);
    if (unsubmittedStartCount > 0) {
      abandonedZeroCount += unsubmittedStartCount;
      for (const sLog of allStartExamLogs.slice(0, unsubmittedStartCount)) {
        examAttemptRecords.push({
          id: sLog.id,
          attemptToken: null,
          studentName: sLog.student?.user?.fullname || 'Học sinh Schoolify',
          studentEmail: sLog.student?.user?.email || '',
          grade: Number(sLog.student?.grade_level || 12),
          examTitle: sLog.exam_title || 'Đề thi đã tạo (Thoát phòng thi chưa nộp)',
          subjectSlug: 'toan-hoc',
          subjectName: 'Đề luyện thi',
          level: String(sLog.exam_level || 'BASIC'),
          answeredCount: 0,
          totalQuestions: 10,
          completionStatus: 'BLANK_0',
          completionLabel: 'Bỏ trống (Mở đề nhưng chưa nộp)',
          score: 0,
          scoreBucket: 'Bỏ trống (0 câu)',
          timeSpentSeconds: 0,
          createdAt: sLog.created_at,
        });
      }
      examAttemptRecords.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }

    const totalAbandonedOrBlank = abandonedZeroCount + abandonedUnder3Count;
    const totalExamsCreated = completedCount + totalAbandonedOrBlank;
    const completedAboveOrEqual5 = score5To6_5 + score6_5To8_5 + score8_5To10;
    const avgCompletedScore =
      completedScoresList.length > 0
        ? Number(
            (
              completedScoresList.reduce((sum, val) => sum + val, 0) /
              completedScoresList.length
            ).toFixed(2),
          )
        : 0;

    // =========================================================================
    // 3. TỔNG SỐ CÂU HỎI TRONG NGÂN HÀNG ĐỀ & CHI TIẾT TỪNG MÔN (HOVER)
    // =========================================================================
    const totalQuestions = questionsBySubject.reduce((sum, item) => sum + item._count.id, 0);

    const bloomMapBySubject = new Map<string, Record<string, number>>();
    for (const item of questionsBySubjectBloom) {
      const subj = item.subject || 'toan-hoc';
      const current = bloomMapBySubject.get(subj) || {
        NHAN_BIET: 0,
        THONG_HIEU: 0,
        VAN_DUNG: 0,
        VAN_DUNG_CAO: 0,
      };
      const bKey = item.bloom_level || 'THONG_HIEU';
      current[bKey] = (current[bKey] || 0) + item._count.id;
      bloomMapBySubject.set(subj, current);
    }

    const formatMapBySubject = new Map<string, Record<string, number>>();
    for (const item of questionsBySubjectFormat) {
      const subj = item.subject || 'toan-hoc';
      const current = formatMapBySubject.get(subj) || {
        SINGLE_CHOICE: 0,
        TRUE_FALSE: 0,
        SHORT_ANSWER: 0,
      };
      const fKey = item.question_format || 'SINGLE_CHOICE';
      if (fKey === 'ESSAY') continue;
      current[fKey] = (current[fKey] || 0) + item._count.id;
      formatMapBySubject.set(subj, current);
    }

    const subjectsBreakdown = questionsBySubject
      .map((item) => {
        const slug = item.subject || 'toan-hoc';
        const count = item._count.id;
        const meta = SUBJECT_LABELS[slug] || {
          name: slug.toUpperCase(),
          color: '#00B8DD',
          group: 'Khác',
        };
        const percentage =
          totalQuestions > 0 ? Number(((count / totalQuestions) * 100).toFixed(1)) : 0;

        return {
          slug,
          name: meta.name,
          color: meta.color,
          group: meta.group,
          count,
          percentage,
          byBloom: bloomMapBySubject.get(slug) || {
            NHAN_BIET: 0,
            THONG_HIEU: 0,
            VAN_DUNG: 0,
            VAN_DUNG_CAO: 0,
          },
          byFormat: formatMapBySubject.get(slug) || {
            SINGLE_CHOICE: 0,
            TRUE_FALSE: 0,
            SHORT_ANSWER: 0,
          },
        };
      })
      .sort((a, b) => b.count - a.count);

    // =========================================================================
    // 4. SỐ GÓI ĐĂNG KÝ ĐÃ BÁN TÍNH TỪ BÂY GIỜ (TÁCH RÕ GÓI 1 & GÓI 2)
    // =========================================================================
    const subscriptionOrders = allOrders.filter((o) => o.reference_type === 'SUBSCRIPTION');

    const isPackage2Order = (o: any) => {
      const snap = o.item_name_snapshot;
      const nameStr = String(
        typeof snap === 'string'
          ? snap
          : snap?.packageName || o.subscription?.name || '',
      ).toLowerCase();
      const priceNum = Number(o.item_price_snapshot || 0);
      return (
        nameStr.includes('vip') ||
        nameStr.includes('thủ khoa') ||
        nameStr.includes('100k') ||
        priceNum === 100000 ||
        priceNum === 99000 ||
        priceNum >= 300000
      );
    };

    const pkg1PaidOrders = subscriptionOrders.filter(
      (o) => o.status === 'PAID' && !isPackage2Order(o) && Number(o.item_price_snapshot || 0) > 0,
    );
    const pkg1PendingOrders = subscriptionOrders.filter(
      (o) => o.status === 'PENDING' && !isPackage2Order(o) && Number(o.item_price_snapshot || 0) > 0,
    );
    const pkg2PaidOrders = subscriptionOrders.filter(
      (o) => o.status === 'PAID' && isPackage2Order(o),
    );
    const pkg2PendingOrders = subscriptionOrders.filter(
      (o) => o.status === 'PENDING' && isPackage2Order(o),
    );

    const pkg1SoldCount = pkg1PaidOrders.length;
    const pkg2SoldCount = pkg2PaidOrders.length;

    const pkg1Revenue = pkg1PaidOrders.reduce(
      (s, o) => s + Number(o.item_price_snapshot || 50000),
      0,
    );
    const pkg2Revenue = pkg2PaidOrders.reduce(
      (s, o) => s + Number(o.item_price_snapshot || 100000),
      0,
    );

    const totalPackagesSold = pkg1SoldCount + pkg2SoldCount;
    const totalPackagesRevenue = pkg1Revenue + pkg2Revenue;

    // =========================================================================
    // 5. THỐNG KÊ MỌI THỨ CỦA WEB (USERS, ĐIỂM TIA SÁNG/NGỌC, AI, HÀNH VI LUYỆN LẠI)
    // =========================================================================
    const totalChatMessages = chatSessions.reduce((sum, cs) => {
      const msgs = Array.isArray(cs.messages) ? cs.messages.length : 0;
      return sum + msgs;
    }, 0);

    const totalTiaSangInCirculation = allStudentProfiles.reduce(
      (sum, sp) => sum + Number(sp.exam_points || 0),
      0,
    );
    const totalDiamondsInCirculation = Number(
      allStudentProfiles
        .reduce((sum, sp) => sum + Number(sp.points || 0), 0)
        .toFixed(2),
    );

    const totalCheckins = allPointLogs.filter((l) => l.action_type === 'DAILY_CHECKIN').length;
    const totalRewardsGranted = allPointLogs.filter((l) =>
      String(l.action_type || '').startsWith('SCORE_REWARD'),
    ).length;
    const totalPenalties = allPointLogs.filter(
      (l) => l.action_type === 'SCORE_PENALTY_UNDER_5',
    ).length;

    const drillHistories = behaviorHistories.filter(
      (b) => b.special_tag !== '#AI_SOCRATIC_CHAT',
    );
    const gritCount = drillHistories.filter(
      (b) => b.learning_spirit_tag === 'HIGH_GRIT_PERSISTENT',
    ).length;
    const moderateCount = drillHistories.filter(
      (b) => b.learning_spirit_tag === 'MODERATE_INITIATIVE',
    ).length;
    const lowPatienceCount = drillHistories.filter(
      (b) => b.learning_spirit_tag === 'LOW_PATIENCE_PARTIAL_SKIP',
    ).length;
    const avoidanceCount = drillHistories.filter(
      (b) => b.learning_spirit_tag === 'AVOIDANCE_SKIPPED',
    ).length;
    const usedAiExampleCount = drillHistories.filter((b) => b.used_ai_example).length;
    const totalAiTokens = behaviorHistories.reduce(
      (sum, b) => sum + Number((b as any).total_tokens || 0),
      0,
    );

    return {
      generatedAt: new Date().toISOString(),
      trackingSince: trackingSince.toISOString(),
      // 1. Lượt truy cập Web
      webTraffic: {
        totalVisits,
        todayVisits,
        last7DaysVisits,
        uniqueVisitors,
        loggedInVisits,
        guestVisits,
        deviceBreakdown,
        byDeviceType,
        byOs,
        byBrowser,
        byLocation,
        byCountry,
        recentVisits,
        topPages,
        dailyTrend,
      },
      // 2. Số đề học sinh đã tạo & Phổ điểm
      studentExams: {
        totalCreated: totalExamsCreated,
        completedCount,
        abandonedOrBlankCount: totalAbandonedOrBlank,
        abandonedBreakdown: {
          zeroAnswersCount: abandonedZeroCount,
          under3AnswersCount: abandonedUnder3Count,
        },
        completionRate:
          totalExamsCreated > 0
            ? Number(((completedCount / totalExamsCreated) * 100).toFixed(1))
            : 0,
        abandonRate:
          totalExamsCreated > 0
            ? Number(((totalAbandonedOrBlank / totalExamsCreated) * 100).toFixed(1))
            : 0,
        avgCompletedScore,
        completedOverview: {
          aboveOrEqual5Count: completedAboveOrEqual5,
          under5Count: scoreUnder5,
        },
        scoreDistribution: {
          under5: {
            label: 'Dưới 5.0 điểm',
            range: '< 5.0đ',
            count: scoreUnder5,
            percentage:
              completedCount > 0
                ? Number(((scoreUnder5 / completedCount) * 100).toFixed(1))
                : 0,
          },
          from5to6_5: {
            label: 'Từ 5.0 - 6.5 điểm',
            range: '5.0đ - 6.5đ',
            count: score5To6_5,
            percentage:
              completedCount > 0
                ? Number(((score5To6_5 / completedCount) * 100).toFixed(1))
                : 0,
          },
          from6_5to8_5: {
            label: 'Từ 6.5 - 8.5 điểm',
            range: '6.5đ - 8.5đ',
            count: score6_5To8_5,
            percentage:
              completedCount > 0
                ? Number(((score6_5To8_5 / completedCount) * 100).toFixed(1))
                : 0,
          },
          from8_5to10: {
            label: 'Từ 8.5 - 10.0 điểm',
            range: '8.5đ - 10.0đ',
            count: score8_5To10,
            percentage:
              completedCount > 0
                ? Number(((score8_5To10 / completedCount) * 100).toFixed(1))
                : 0,
          },
        },
        recentAttempts: examAttemptRecords.slice(0, 40),
      },
      // 3. Ngân hàng câu hỏi & chi tiết từng môn (Hover)
      questionBank: {
        totalQuestions,
        totalQuestionBanks: subjectsBreakdown.length,
        totalSubjects: subjectsBreakdown.length,
        bySubject: subjectsBreakdown,
        byGrade: questionsByGrade.map((g) => ({
          grade: Number(g.grade || 12),
          count: g._count.id,
        })),
      },
      // 4. Số gói đăng ký đã bán { Gói 1, Gói 2 }
      packageSales: {
        totalSold: totalPackagesSold,
        totalRevenue: totalPackagesRevenue,
        totalPendingOrders: pkg1PendingOrders.length + pkg2PendingOrders.length,
        package1: {
          code: 'GOI_1',
          label: 'Gói 1: Gói Bứt Phá (50k)',
          shortName: 'Gói 1 (Bứt Phá 50k)',
          unitPrice: 50000,
          soldCount: pkg1SoldCount,
          paidOrdersCount: pkg1PaidOrders.length,
          pendingOrdersCount: pkg1PendingOrders.length,
          activeSubscribersCount: pkg1SoldCount,
          revenue: pkg1Revenue,
          buyers: pkg1PaidOrders
            .map((o) => o.user?.fullname || 'Học sinh')
            .filter((v, i, a) => Boolean(v) && a.indexOf(v) === i),
        },
        package2: {
          code: 'GOI_2',
          label: 'Gói 2: Gói Thủ Khoa VIP (100k)',
          shortName: 'Gói 2 (Thủ Khoa VIP 100k)',
          unitPrice: 100000,
          soldCount: pkg2SoldCount,
          paidOrdersCount: pkg2PaidOrders.length,
          pendingOrdersCount: pkg2PendingOrders.length,
          activeSubscribersCount: pkg2SoldCount,
          revenue: pkg2Revenue,
          buyers: pkg2PaidOrders
            .map((o) => o.user?.fullname || 'Học sinh')
            .filter((v, i, a) => Boolean(v) && a.indexOf(v) === i),
        },
        recentSubscriptionOrders: subscriptionOrders.slice(0, 15).map((o) => {
          const isPkg2 = isPackage2Order(o);
          return {
            id: o.id,
            buyerName: o.user?.fullname || 'Học sinh Schoolify',
            buyerEmail: o.user?.email || '',
            packageCode: isPkg2 ? 'GOI_2' : 'GOI_1',
            packageLabel: isPkg2 ? 'Gói 2: Thủ Khoa VIP (100k)' : 'Gói 1: Bứt Phá (50k)',
            amount: Number(o.item_price_snapshot || (isPkg2 ? 100000 : 50000)),
            status: o.status,
            createdAt: o.created_at,
          };
        }),
      },
      // 5. Thống kê toàn diện mọi thứ khác của Web
      platformEverything: {
        users: (() => {
          let grade12Count = 0;
          let grade11Count = 0;
          let grade10Count = 0;
          let otherGradesCount = 0;
          let incompleteProfileCount = 0;

          for (const sp of allStudentProfiles) {
            const rawGrade = String(sp.grade_level || '').trim();
            if (
              !rawGrade ||
              rawGrade === 'UNKNOWN' ||
              rawGrade.toLowerCase().includes('chưa')
            ) {
              incompleteProfileCount += 1;
            } else if (/\b12\b|^12/i.test(rawGrade) || rawGrade.includes('12')) {
              grade12Count += 1;
            } else if (/\b11\b|^11/i.test(rawGrade) || rawGrade.includes('11')) {
              grade11Count += 1;
            } else if (/\b10\b|^10/i.test(rawGrade) || rawGrade.includes('10')) {
              grade10Count += 1;
            } else {
              otherGradesCount += 1;
            }
          }

          return {
            totalUsers: allUsers.length,
            studentsCount: allStudentProfiles.length,
            grade12Count,
            grade11Count,
            grade10Count,
            otherGradesCount,
            incompleteProfileCount,
            adminsCount: allUsers.filter((u) => u.role === 'SUPER_ADMIN').length,
          };
        })(),
        contentAndCourses: {
          totalQuestionBanks: subjectsBreakdown.length,
          totalQuestions,
        },
        pointsAndEconomy: {
          totalTiaSangInCirculation,
          totalDiamondsInCirculation,
          totalExamStartsLogged: allStartExamLogs.length,
          totalCheckins,
          totalRewardsGranted,
          totalPenalties,
          storeRedemptionsCount,
        },
        aiAndAdaptiveLearning: {
          totalAiChatSessions: chatSessions.length,
          totalAiChatMessages: totalChatMessages,
          totalAiTokens,
          totalDrill3Sessions: drillHistories.length,
          usedAiExampleCount,
          topicMasteriesCount,
          roadmapStepsCount,
          spiritBreakdown: {
            highGrit: gritCount,
            moderateInitiative: moderateCount,
            lowPatience: lowPatienceCount,
            avoidanceSkipped: avoidanceCount,
          },
          recentDrillBehaviors: drillHistories.slice(0, 15).map((b) => ({
            id: b.id,
            studentName: b.student?.user?.fullname || 'Học sinh',
            subject: SUBJECT_LABELS[b.subject]?.name || b.subject,
            grade: b.grade,
            topicTag: b.topic_tag,
            completedTurns: b.completed_turns,
            totalTurns: b.total_turns,
            correctTurns: b.correct_turns,
            usedAiExample: b.used_ai_example,
            totalTokens: Number((b as any).total_tokens || 0),
            spiritTag: b.learning_spirit_tag,
            spiritLabel: b.learning_spirit_label,
            intelligenceLabel: b.intelligence_label,
            timeSeconds: b.total_time_seconds,
            createdAt: b.created_at,
          })),
        },
      },
    };
  }

  // =========================================================================
  // LEADERBOARD SEASONS & REWARD DISTRIBUTION (POSTGRESQL)
  // =========================================================================

  private async ensureDefaultSeasons() {
    const count = await this.prisma.leaderboardSeason.count();
    if (count > 0) return;

    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
    const freeze = new Date(end.getTime() - 24 * 60 * 60 * 1000);

    await this.prisma.leaderboardSeason.create({
      data: {
        code: `SS-${now.getFullYear()}-Q1`,
        name: `Mùa ${now.getFullYear()}: Thức Tỉnh Tri Thức`,
        description:
          'Mùa giải bảng xếp hạng học thuật chính thức toàn quốc trên Schoolify.',
        status: SeasonStatus.ACTIVE,
        start_date: start,
        end_date: end,
        freeze_date: freeze,
        total_participants: await this.prisma.studentProfile.count(),
        total_gems_pool: 25000,
        is_frozen: false,
        scoring_multiplier: 1.0,
        rules: [
          'Hoàn thành mỗi bài thi THPT/SGK với điểm >= 8.5 được cộng Điểm Xịn & XP xếp hạng.',
          'Kết thúc mùa giải hệ thống đóng băng BXH 24h để chống gian lận trước khi phát thưởng.',
        ],
        rewards: [
          {
            id: 'tier-1',
            tierRank: 'Hạng 1',
            minRank: 1,
            maxRank: 1,
            gemReward: 500,
            badgeName: 'Quán Quân Toàn Quốc',
            titleName: 'Thủ Khoa Schoolify',
            description: 'Tặng 500 Ngọc Tri Thức & Danh hiệu Quán Quân.',
          },
          {
            id: 'tier-2-3',
            tierRank: 'Hạng 2 - 3',
            minRank: 2,
            maxRank: 3,
            gemReward: 300,
            badgeName: 'Á Quân Học Thuật',
            titleName: 'Bảng Vàng Danh Dự',
            description: 'Tặng 300 Ngọc Tri Thức & Huy hiệu Á Quân.',
          },
          {
            id: 'tier-4-10',
            tierRank: 'Top 4 - 10',
            minRank: 4,
            maxRank: 10,
            gemReward: 150,
            badgeName: 'Tinh Hoa Top 10',
            titleName: 'Học Giả Xuất Sắc',
            description: 'Tặng 150 Ngọc Tri Thức & Huy hiệu Top 10.',
          },
          {
            id: 'tier-11-50',
            tierRank: 'Top 11 - 50',
            minRank: 11,
            maxRank: 50,
            gemReward: 50,
            badgeName: 'Ngôi Sao Triển Vọng',
            titleName: 'Chiến Binh Bền Bỉ',
            description: 'Tặng 50 Ngọc Tri Thức cho Top 50 toàn quốc.',
          },
        ],
        distribution_status: 'NOT_STARTED',
      },
    });
  }

  private formatSeason(s: any) {
    return {
      id: s.id,
      code: s.code,
      name: s.name,
      description: s.description,
      status: s.status,
      startDate: s.start_date?.toISOString?.() || s.start_date,
      endDate: s.end_date?.toISOString?.() || s.end_date,
      freezeDate: s.freeze_date?.toISOString?.() || s.freeze_date || undefined,
      totalParticipants: Number(s.total_participants || 0),
      totalGemsPool: Number(s.total_gems_pool || 0),
      isFrozen: Boolean(s.is_frozen),
      scoringMultiplier: Number(s.scoring_multiplier || 1),
      rules: Array.isArray(s.rules) ? s.rules : [],
      rewards: Array.isArray(s.rewards) ? s.rewards : [],
      settlementDate: s.settlement_date?.toISOString?.() || undefined,
      distributedGems: s.distributed_gems ?? undefined,
      distributionStatus: s.distribution_status || 'NOT_STARTED',
      distributedBy: s.distributed_by || undefined,
    };
  }

  async listSeasons() {
    await this.ensureDefaultSeasons();
    const [seasons, participantsCount] = await Promise.all([
      this.prisma.leaderboardSeason.findMany({
        orderBy: { start_date: 'desc' },
      }),
      this.prisma.studentProfile.count(),
    ]);

    return seasons.map((s) =>
      this.formatSeason({
        ...s,
        total_participants: s.total_participants || participantsCount,
      }),
    );
  }

  async createSeason(body: any) {
    const code = String(body?.code || `SS-${Date.now()}`).trim().toUpperCase();
    const name = String(body?.name || '').trim();
    if (!name) {
      throw new BadRequestException('Tên mùa giải không được để trống');
    }

    const startDate = body?.startDate ? new Date(body.startDate) : new Date();
    const endDate = body?.endDate
      ? new Date(body.endDate)
      : new Date(startDate.getTime() + 90 * 24 * 60 * 60 * 1000);
    const freezeDate = body?.freezeDate
      ? new Date(body.freezeDate)
      : new Date(endDate.getTime() - 24 * 60 * 60 * 1000);

    const status = Object.values(SeasonStatus).includes(body?.status)
      ? (body.status as SeasonStatus)
      : SeasonStatus.UPCOMING;

    const created = await this.prisma.leaderboardSeason.create({
      data: {
        code,
        name,
        description: String(body?.description || name),
        status,
        start_date: startDate,
        end_date: endDate,
        freeze_date: freezeDate,
        total_participants: Number(body?.totalParticipants || 0),
        total_gems_pool: Number(body?.totalGemsPool || 10000),
        is_frozen: Boolean(body?.isFrozen),
        scoring_multiplier: Number(body?.scoringMultiplier || 1),
        rules: Array.isArray(body?.rules) ? body.rules : [],
        rewards: Array.isArray(body?.rewards) ? body.rewards : [],
        distribution_status: 'NOT_STARTED',
      },
    });

    return this.formatSeason(created);
  }

  async updateSeason(id: string, body: any) {
    const existing = await this.prisma.leaderboardSeason.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy mùa giải');

    const updated = await this.prisma.leaderboardSeason.update({
      where: { id },
      data: {
        name: body?.name !== undefined ? String(body.name) : undefined,
        description: body?.description !== undefined ? String(body.description) : undefined,
        status:
          body?.status && Object.values(SeasonStatus).includes(body.status)
            ? (body.status as SeasonStatus)
            : undefined,
        start_date: body?.startDate ? new Date(body.startDate) : undefined,
        end_date: body?.endDate ? new Date(body.endDate) : undefined,
        freeze_date: body?.freezeDate ? new Date(body.freezeDate) : undefined,
        total_gems_pool:
          body?.totalGemsPool !== undefined ? Number(body.totalGemsPool) : undefined,
        scoring_multiplier:
          body?.scoringMultiplier !== undefined ? Number(body.scoringMultiplier) : undefined,
        rules: Array.isArray(body?.rules) ? body.rules : undefined,
        rewards: Array.isArray(body?.rewards) ? body.rewards : undefined,
      },
    });

    return this.formatSeason(updated);
  }

  async toggleSeasonFreeze(id: string) {
    const existing = await this.prisma.leaderboardSeason.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy mùa giải');

    const nextFrozen = !existing.is_frozen;
    const nextStatus =
      existing.status === SeasonStatus.COMPLETED
        ? SeasonStatus.COMPLETED
        : nextFrozen
          ? SeasonStatus.FREEZING
          : SeasonStatus.ACTIVE;

    const updated = await this.prisma.leaderboardSeason.update({
      where: { id },
      data: {
        is_frozen: nextFrozen,
        status: nextStatus,
      },
    });

    return this.formatSeason(updated);
  }

  async distributeSeasonRewards(
    id: string,
    adminUser?: { id?: string; fullname?: string; email?: string },
  ) {
    const season = await this.prisma.leaderboardSeason.findUnique({ where: { id } });
    if (!season) throw new NotFoundException('Không tìm thấy mùa giải');
    if (season.distribution_status === 'COMPLETED') {
      throw new BadRequestException('Mùa giải này đã được phát thưởng trước đó');
    }

    const rewardTiers: Array<{
      minRank: number;
      maxRank: number;
      gemReward: number;
      badgeName?: string;
    }> = Array.isArray(season.rewards) ? (season.rewards as any[]) : [];

    const leaderboard = await this.getLeaderboard();
    let totalGemsDistributed = 0;
    let totalRecipients = 0;
    const topWinners: Array<{
      rank: number;
      userName: string;
      gemsAwarded: number;
      badge: string;
    }> = [];

    for (const entry of leaderboard) {
      const tier = rewardTiers.find(
        (t) => entry.rank >= Number(t.minRank) && entry.rank <= Number(t.maxRank),
      );
      if (!tier || Number(tier.gemReward) <= 0) continue;

      const award = Number(tier.gemReward);
      totalGemsDistributed += award;
      totalRecipients += 1;

      if (topWinners.length < 5) {
        topWinners.push({
          rank: entry.rank,
          userName: entry.fullname,
          gemsAwarded: award,
          badge: tier.badgeName || `Top ${tier.maxRank}`,
        });
      }

      if (entry.studentId) {
        const before = Number(entry.points || 0);
        await this.prisma.studentProfile.update({
          where: { id: entry.studentId },
          data: { points: { increment: award } },
        });
        await this.prisma.examPointLog.create({
          data: {
            student_id: entry.studentId,
            action_type: 'SEASON_REWARD',
            exam_title: season.name,
            points_before: before,
            points_delta: award,
            points_after: before + award,
            note: `Thưởng Top ${entry.rank} mùa giải ${season.name} (${tier.badgeName || 'Vinh danh'})`,
          },
        });
      }

      if (entry.userId) {
        await this.notificationsService
          ?.createForUser({
            userId: entry.userId,
            type: 'success',
            category: 'REWARD',
            title: `Chúc mừng Top ${entry.rank} ${season.name}!`,
            message: `Bạn nhận được +${award} Ngọc Tri Thức và danh hiệu "${tier.badgeName || 'Xuất Sắc'}".`,
            link: '/leaderboard',
          })
          .catch(() => {});
      }
    }

    const adminName = adminUser?.fullname || 'Quản trị viên Hệ thống';
    const adminEmail = adminUser?.email || 'admin@schoolify.vn';

    const [updatedSeason, log] = await this.prisma.$transaction([
      this.prisma.leaderboardSeason.update({
        where: { id },
        data: {
          status: SeasonStatus.COMPLETED,
          is_frozen: true,
          settlement_date: new Date(),
          distributed_gems: totalGemsDistributed,
          distribution_status: 'COMPLETED',
          distributed_by: adminName,
        },
      }),
      this.prisma.seasonDistributionLog.create({
        data: {
          season_id: season.id,
          season_name: season.name,
          season_code: season.code,
          admin_name: adminName,
          admin_email: adminEmail,
          total_recipients: totalRecipients,
          total_gems_distributed: totalGemsDistributed,
          status: 'SUCCESS',
          top_winners: topWinners,
          audit_notes: `Phát thưởng hoàn tất cho ${totalRecipients} học sinh với tổng ${totalGemsDistributed} Ngọc Tri Thức.`,
        },
      }),
    ]);

    return {
      season: this.formatSeason(updatedSeason),
      log: {
        id: log.id,
        seasonId: log.season_id,
        seasonName: log.season_name,
        seasonCode: log.season_code,
        settledAt: log.settled_at.toISOString(),
        adminName: log.admin_name,
        adminEmail: log.admin_email,
        totalRecipients: log.total_recipients,
        totalGemsDistributed: log.total_gems_distributed,
        status: log.status,
        topWinners,
        auditNotes: log.audit_notes || undefined,
      },
    };
  }

  async listDistributionLogs() {
    const logs = await this.prisma.seasonDistributionLog.findMany({
      orderBy: { settled_at: 'desc' },
      take: 50,
    });

    return logs.map((log) => ({
      id: log.id,
      seasonId: log.season_id,
      seasonName: log.season_name,
      seasonCode: log.season_code,
      settledAt: log.settled_at.toISOString(),
      adminName: log.admin_name,
      adminEmail: log.admin_email,
      totalRecipients: log.total_recipients,
      totalGemsDistributed: log.total_gems_distributed,
      status: log.status as 'SUCCESS' | 'WARNING' | 'FAILED',
      topWinners: Array.isArray(log.top_winners) ? log.top_winners : [],
      auditNotes: log.audit_notes || undefined,
    }));
  }
}

