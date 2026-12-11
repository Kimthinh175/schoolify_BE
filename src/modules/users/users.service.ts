import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { SystemRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import {
  reconcileActiveSubscription,
  normalizeQueuedPackages,
  getPackageDisplayName,
  getPackageRank,
  type PaidPackageTier,
  type QueuedPackageItem,
} from '../../common/utils/subscription-queue.util';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        student_profile: true,
        credential: true,
      },
    });
  }

  async findCredentialHashByUserId(userId: string): Promise<string | null> {
    const cred = await this.prisma.userCredential.findUnique({
      where: { user_id: userId },
      select: { password_hash: true },
    });
    return cred?.password_hash ?? null;
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        student_profile: true,
      },
    });
  }

  async create(data: {
    fullname: string;
    email: string;
    phone?: string;
    password_hash: string;
    role?: SystemRole;
    profile_type?: 'STUDENT';
    google_id?: string;
    avatar_url?: string;
    grade_level?: string | null;
  }) {
    const existing = await this.prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    if (existing) {
      throw new ConflictException('Email này đã được sử dụng');
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullname: data.fullname,
          email: data.email.toLowerCase(),
          phone: data.phone,
          role: data.role || SystemRole.USER,
          google_id: data.google_id || null,
          avatar_url: data.avatar_url || null,
        },
      });

      await tx.userCredential.create({
        data: {
          user_id: user.id,
          password_hash: data.password_hash,
        },
      });

      await tx.studentProfile.create({
        data: { user_id: user.id, grade_level: data.grade_level || null, points: 0 },
      });

      return tx.user.findUnique({
        where: { id: user.id },
        include: {
          student_profile: true,
        },
      });
    });
  }

  async createAdminUser(data: {
    fullname: string;
    email: string;
    phone?: string;
    password?: string;
    role?: 'SUPER_ADMIN' | 'STUDENT';
  }) {
    const trimmedPhone = data.phone ? String(data.phone).replace(/[\s.-]/g, '').trim() : undefined;
    if (trimmedPhone) {
      if (!/^(0|\+84)[0-9]{8,10}$/.test(trimmedPhone)) {
        throw new BadRequestException('Số điện thoại không đúng định dạng (ví dụ: 0912345678)');
      }
      const phoneOwner = await this.prisma.user.findFirst({
        where: { phone: trimmedPhone },
        select: { id: true },
      });
      if (phoneOwner) {
        throw new ConflictException('Số điện thoại này đã được sử dụng bởi tài khoản khác');
      }
    }

    const hashedPassword = await bcrypt.hash(data.password || '123456', 10);
    const isSuperAdmin = data.role === 'SUPER_ADMIN';

    const created = await this.create({
      fullname: data.fullname,
      email: data.email,
      phone: trimmedPhone,
      password_hash: hashedPassword,
      role: isSuperAdmin ? SystemRole.SUPER_ADMIN : SystemRole.USER,
      profile_type: 'STUDENT',
    });

    if (!created) return null;
    return this.formatUserItem(created);
  }

  /**
   * Tìm hoặc tự động khởi tạo tài khoản khi người dùng đăng nhập bằng Google OAuth
   */
  async loginWithGoogle(data: {
    email: string;
    name: string;
    googleId: string;
    avatarUrl?: string;
    profile_type?: 'STUDENT';
  }) {
    const normalizedEmail = data.email.toLowerCase().trim();

    try {
      let user = await this.prisma.user.findFirst({
        where: {
          OR: [{ google_id: data.googleId }, { email: normalizedEmail }],
        },
        include: {
          student_profile: true,
        },
      });

      if (!user) {
        const randomPass = Math.random().toString(36).slice(-10);
        const hashedPassword = await bcrypt.hash(randomPass, 10);

        user = await this.create({
          fullname: data.name || normalizedEmail.split('@')[0],
          email: normalizedEmail,
          phone: 'GG_' + data.googleId.slice(-8),
          password_hash: hashedPassword,
          google_id: data.googleId,
          avatar_url: data.avatarUrl,
          profile_type: 'STUDENT',
        });
      } else {
        const isFirstTimeGoogle = !user.google_id;
        const hasNoAvatar = !user.avatar_url || user.avatar_url.trim() === '';
        const shouldTakeGoogleAvatar =
          isFirstTimeGoogle && hasNoAvatar && Boolean(data.avatarUrl);

        const needUpdate = isFirstTimeGoogle || shouldTakeGoogleAvatar;

        if (needUpdate) {
          user = await this.prisma.user.update({
            where: { id: user.id },
            data: {
              google_id: user.google_id || data.googleId,
              ...(shouldTakeGoogleAvatar ? { avatar_url: data.avatarUrl } : {}),
              last_login_at: new Date(),
            },
            include: {
              student_profile: true,
            },
          });
        } else {
          await this.updateLastLogin(user.id);
        }
      }

      return user!;
    } catch (err) {
      if (process.env.NODE_ENV === 'production') {
        throw err;
      }
      const now = new Date();
      const suffix =
        data.googleId.replace(/[^a-zA-Z0-9]/g, '').slice(-10) ||
        normalizedEmail.replace(/[^a-z0-9]/g, '').slice(0, 10) ||
        'student';
      const fallbackId = `usr-gg-${suffix}`;
      return {
        id: fallbackId,
        role: 'USER',
        fullname: data.name || normalizedEmail.split('@')[0] || 'Học sinh Schoolify',
        email: normalizedEmail,
        phone: null,
        avatar_url: data.avatarUrl || null,
        status: true,
        last_login_at: now,
        created_at: now,
        updated_at: now,
        student_profile: {
          id: `sp-gg-${suffix}`,
          user_id: fallbackId,
          grade_level: 'Lớp 12',
          points: 0,
          exam_points: 9,
          active_package: 'FREE',
        },
      } as any;
    }
  }

  async loginWithOtp(phoneOrEmail: string) {
    const rawTrimmed = phoneOrEmail.trim();
    const stripped = rawTrimmed.replace(/[\s.-]/g, '');
    const isEmail = stripped.includes('@');

    let localPhone = stripped;
    let e164Phone = stripped;
    if (!isEmail) {
      if (/^\+84[0-9]{8,10}$/.test(stripped)) {
        localPhone = `0${stripped.slice(3)}`;
        e164Phone = stripped;
      } else if (/^84[0-9]{8,10}$/.test(stripped)) {
        localPhone = `0${stripped.slice(2)}`;
        e164Phone = `+${stripped}`;
      } else if (/^0[0-9]{8,10}$/.test(stripped)) {
        localPhone = stripped;
        e164Phone = `+84${stripped.slice(1)}`;
      }
    }

    const clean = (isEmail ? stripped : localPhone).toLowerCase();
    const lookupEmail = isEmail ? clean : `${clean}@otp.schoolify.local`;
    const e164LookupEmail = isEmail ? clean : `${e164Phone.toLowerCase()}@otp.schoolify.local`;

    try {
      let user = await this.prisma.user.findFirst({
        where: {
          OR: isEmail
            ? [{ email: lookupEmail }]
            : [
                { email: lookupEmail },
                { email: e164LookupEmail },
                { phone: localPhone },
                { phone: e164Phone },
                { phone: rawTrimmed },
              ],
        },
        include: {
          student_profile: true,
        },
      });

      if (!user) {
        const randomPass = Math.random().toString(36).slice(-8);
        const hashedPassword = await bcrypt.hash(randomPass, 10);
        user = await this.create({
          fullname: isEmail ? clean.split('@')[0] : `Học sinh ${localPhone.slice(-4)}`,
          email: lookupEmail,
          phone: isEmail ? undefined : localPhone,
          password_hash: hashedPassword,
          profile_type: 'STUDENT',
        });
      } else {
        await this.updateLastLogin(user.id);
      }

      return user!;
    } catch (err) {
      if (process.env.NODE_ENV === 'production') {
        throw err;
      }
      // Fallback khi PostgreSQL đang offline ở môi trường local dev
      const now = new Date();
      const suffix = clean.replace(/[^a-z0-9]/g, '').slice(-8) || 'student';
      const fallbackId = `usr-otp-${suffix}`;
      return {
        id: fallbackId,
        role: 'USER',
        fullname: isEmail ? clean.split('@')[0] : `Học sinh ${clean.slice(-4)}`,
        email: lookupEmail,
        phone: isEmail ? null : phoneOrEmail.trim(),
        avatar_url: null,
        status: true,
        last_login_at: now,
        created_at: now,
        updated_at: now,
        student_profile: {
          id: `sp-otp-${suffix}`,
          user_id: fallbackId,
          grade_level: 'Lớp 12',
          points: 0,
          exam_points: 9,
          active_package: 'FREE',
        },
      } as any;
    }
  }

  async updateLastLogin(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: { last_login_at: new Date() },
    });
  }

  /**
   * Đối soát gói hết hạn và LUÔN ưu tiên sử dụng gói có hạng cao nhất đang sở hữu
   * (VD: có cả Thủ Khoa VIP 100K và Bứt Phá 50K -> luôn kích hoạt VIP 100K, bảo lưu 50K vào hàng chờ).
   */
  private reconcileSubscriptionWithHighestPriority(sp: any, nowMs: number = Date.now()) {
    const base = reconcileActiveSubscription(sp, nowMs);
    const activeRank = getPackageRank(base.active_package);
    const highestQueued = base.queued_packages[0];

    if (highestQueued && getPackageRank(highestQueued.tier) > activeRank) {
      const restQueue: QueuedPackageItem[] = base.queued_packages.slice(1);
      if (
        base.active_package === 'STUDENT_50K' ||
        base.active_package === 'STUDENT_100K'
      ) {
        const prevRemainingMs =
          base.package_expires_at === null
            ? null
            : Math.max(0, base.package_expires_at.getTime() - nowMs);
        if (prevRemainingMs === null || prevRemainingMs > 0) {
          restQueue.push({
            tier: base.active_package as PaidPackageTier,
            remaining_ms: prevRemainingMs,
            package_name: getPackageDisplayName(base.active_package),
            paused_at: new Date(nowMs).toISOString(),
          });
        }
      }

      const nextExpiresAt =
        highestQueued.remaining_ms === null
          ? null
          : new Date(nowMs + Math.max(0, highestQueued.remaining_ms));

      return {
        changed: true,
        promotedFromQueue: true,
        active_package: highestQueued.tier,
        package_expires_at: nextExpiresAt,
        queued_packages: normalizeQueuedPackages(restQueue),
      };
    }

    return base;
  }

  /**
   * Kiểm tra gói hết hạn & tự động ưu tiên gói hạng cao nhất (đôn gói bảo lưu khi gói hiện tại hết hạn),
   * đồng thời ghi kết quả mới xuống PostgreSQL (student_profile) nếu có thay đổi.
   */
  async reconcileAndPersistSubscription(user: any) {
    const sp = user?.student_profile;
    if (!sp?.id) return user;
    const subState = this.reconcileSubscriptionWithHighestPriority(sp);
    if (!subState.changed) return user;
    try {
      const updatedSp = await this.prisma.studentProfile.update({
        where: { id: sp.id },
        data: {
          active_package: subState.active_package,
          package_expires_at: subState.package_expires_at,
          queued_packages: subState.queued_packages as any,
        },
      });
      return {
        ...user,
        student_profile: updatedSp,
      };
    } catch {
      return {
        ...user,
        student_profile: {
          ...sp,
          active_package: subState.active_package,
          package_expires_at: subState.package_expires_at,
          queued_packages: subState.queued_packages,
        },
      };
    }
  }

  /**
   * Cho phép học sinh tự chuyển đổi gói đang kích hoạt sang một trong các gói đang bảo lưu (queued_packages)
   * mà tài khoản thực sự đang sở hữu. Thời gian còn lại của gói hiện tại sẽ được bảo lưu nguyên vẹn vào queued_packages.
   */
  async switchActivePackage(userId: string, targetTierRaw: string) {
    const targetTier = String(targetTierRaw || '').trim().toUpperCase();
    if (targetTier !== 'STUDENT_50K' && targetTier !== 'STUDENT_100K') {
      throw new BadRequestException(
        'Gói cần chuyển không hợp lệ (chỉ hỗ trợ chuyển giữa các gói trả phí đang sở hữu).',
      );
    }

    const user = await this.findById(userId);
    if (!user || !user.student_profile) {
      throw new NotFoundException('Không tìm thấy hồ sơ học sinh');
    }

    const nowMs = Date.now();
    const reconciled = reconcileActiveSubscription(user.student_profile, nowMs);

    if (reconciled.active_package === targetTier) {
      const sanitized = await this.reconcileAndPersistSubscription(user);
      return {
        switched: false,
        message: `Bạn đang sử dụng ${getPackageDisplayName(targetTier)}.`,
        user: this.formatUserItem(sanitized),
      };
    }

    const targetIndex = reconciled.queued_packages.findIndex((q) => q.tier === targetTier);
    if (targetIndex === -1) {
      throw new BadRequestException(
        `Tài khoản hiện không có ${getPackageDisplayName(targetTier)} trong danh sách gói bảo lưu.`,
      );
    }

    const chosenQueued = reconciled.queued_packages[targetIndex];
    const nextQueue: QueuedPackageItem[] = reconciled.queued_packages.filter(
      (_, idx) => idx !== targetIndex,
    );

    // Bảo lưu toàn bộ thời gian còn lại của gói đang chạy hiện tại (nếu là gói trả phí còn hạn)
    const prevTier = reconciled.active_package;
    let prevRemainingMs: number | null = null;
    if (prevTier === 'STUDENT_50K' || prevTier === 'STUDENT_100K') {
      prevRemainingMs =
        reconciled.package_expires_at === null
          ? null
          : Math.max(0, reconciled.package_expires_at.getTime() - nowMs);
      if (prevRemainingMs === null || prevRemainingMs > 0) {
        nextQueue.push({
          tier: prevTier as PaidPackageTier,
          remaining_ms: prevRemainingMs,
          package_name: getPackageDisplayName(prevTier),
          paused_at: new Date(nowMs).toISOString(),
        });
      }
    }

    const normalizedNextQueue = normalizeQueuedPackages(nextQueue);
    const nextExpiresAt =
      chosenQueued.remaining_ms === null
        ? null
        : new Date(nowMs + Math.max(0, chosenQueued.remaining_ms));

    const updatedSp = await this.prisma.studentProfile.update({
      where: { id: user.student_profile.id },
      data: {
        active_package: chosenQueued.tier,
        package_expires_at: nextExpiresAt,
        queued_packages: normalizedNextQueue as any,
      },
    });

    const sanitized = {
      ...user,
      student_profile: updatedSp,
    };

    const chosenName = chosenQueued.package_name || getPackageDisplayName(chosenQueued.tier);
    const prevName = getPackageDisplayName(prevTier);
    const prevDaysText =
      prevRemainingMs === null
        ? 'vĩnh viễn'
        : `${Math.max(1, Math.ceil(prevRemainingMs / (24 * 60 * 60 * 1000)))} ngày`;

    return {
      switched: true,
      message:
        prevTier === 'STUDENT_50K' || prevTier === 'STUDENT_100K'
          ? `Đã chuyển sang ${chosenName} và bảo lưu ${prevDaysText} của ${prevName}.`
          : `Đã kích hoạt ${chosenName} thành công.`,
      user: this.formatUserItem(sanitized),
    };
  }

  formatUserItem(rawUser: any) {
    const { password_hash: _p, credential: _c, ...u } = rawUser || {};
    const appRole: 'SUPER_ADMIN' | 'STUDENT' =
      u.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'STUDENT';

    const sp = u.student_profile || null;
    const subState = this.reconcileSubscriptionWithHighestPriority(sp);
    const schoolName =
      sp?.school_name ||
      (appRole === 'SUPER_ADMIN'
        ? 'Nền Tảng Gốc Schoolify'
        : 'Học Sinh Toàn Quốc');

    return {
      ...u,
      ...(sp
        ? {
            student_profile: {
              ...sp,
              active_package: subState.active_package,
              package_expires_at: subState.package_expires_at,
              queued_packages: subState.queued_packages,
            },
          }
        : {}),
      name: u.fullname,
      avatarUrl: u.avatar_url,
      avatar: u.avatar_url,
      appRole,
      date_of_birth: sp?.date_of_birth ?? null,
      dateOfBirth: sp?.date_of_birth ?? null,
      grade_level: sp?.grade_level || null,
      gradeLevel: sp?.grade_level || null,
      school_name: sp?.school_name || null,
      schoolName,
      province: sp?.province || null,
      bio: sp?.bio || null,
      equipped_frame: sp?.equipped_frame || null,
      equippedFrame: sp?.equipped_frame || null,
      equipped_avatar_frame: sp?.equipped_avatar_frame || null,
      equippedAvatarFrame: sp?.equipped_avatar_frame || null,
      points: sp?.points ?? 0,
      exam_points: sp?.exam_points ?? 9,
      examPoints: sp?.exam_points ?? 9,
      last_daily_grant_date: sp?.last_daily_grant_date || null,
      lastDailyGrantDate: sp?.last_daily_grant_date || null,
      active_package: subState.active_package,
      activePackage: subState.active_package,
      package_expires_at: subState.package_expires_at,
      packageExpiresAt: subState.package_expires_at,
      queued_packages: subState.queued_packages,
      queuedPackages: subState.queued_packages,
    };
  }

  /**
   * Danh sách người dùng phân trang cho Admin (/users)
   */
  async findAll(query: {
    page?: number;
    limit?: number;
    search?: string;
    role?: string;
    status?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(500, Math.max(1, Number(query.limit) || 50));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.search) {
      where.OR = [
        { fullname: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.role === 'SUPER_ADMIN') {
      where.role = 'SUPER_ADMIN';
    } else if (query.role === 'STUDENT') {
      where.role = 'USER';
    }

    if (
      query.status !== undefined &&
      query.status !== '' &&
      query.status.toUpperCase() !== 'ALL'
    ) {
      const normalizedStatus = query.status.trim().toLowerCase();
      if (
        normalizedStatus === 'true' ||
        normalizedStatus === 'active' ||
        normalizedStatus === '1'
      ) {
        where.status = true;
      } else if (
        normalizedStatus === 'false' ||
        normalizedStatus === 'locked' ||
        normalizedStatus === 'inactive' ||
        normalizedStatus === '0'
      ) {
        where.status = false;
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          student_profile: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map((item) => this.formatUserItem(item)),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  private normalizeGradeLevel(
    raw?: string | number | null,
  ): string | null | undefined {
    if (raw === undefined) return undefined;
    if (raw === null || raw === '') return null;
    const str = String(raw).trim();
    if (/^(10|11|12)$/.test(str)) return `Lớp ${str}`;
    return str;
  }

  private parseOptionalDate(
    raw?: string | Date | null,
  ): Date | null | undefined {
    if (raw === undefined) return undefined;
    if (raw === null || raw === '') return null;
    const d = raw instanceof Date ? raw : new Date(raw);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }

  private normalizeOptionalText(raw?: string | null): string | null | undefined {
    if (raw === undefined) return undefined;
    if (raw === null) return null;
    const trimmed = String(raw).trim();
    return trimmed === '' ? null : trimmed;
  }

  async updateUser(
    id: string,
    data: {
      fullname?: string;
      phone?: string;
      avatar_url?: string;
      avatarUrl?: string;
      status?: boolean;
      points?: number;
      exam_points?: number;
      examPoints?: number;
      date_of_birth?: string | Date | null;
      dateOfBirth?: string | Date | null;
      grade_level?: string | number | null;
      gradeLevel?: string | number | null;
      school_name?: string | null;
      schoolName?: string | null;
      province?: string | null;
      bio?: string | null;
      equipped_frame?: string | null;
      equippedFrame?: string | null;
      active_package?: string | null;
      activePackage?: string | null;
      package_expires_at?: string | Date | null;
      packageExpiresAt?: string | Date | null;
      role?: 'SUPER_ADMIN' | 'STUDENT';
    },
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: { student_profile: true },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    let systemRoleUpdate: SystemRole | undefined = undefined;
    if (data.role === 'SUPER_ADMIN') {
      systemRoleUpdate = SystemRole.SUPER_ADMIN;
    } else if (data.role === 'STUDENT') {
      systemRoleUpdate = SystemRole.USER;
    }

    if (data.fullname !== undefined) {
      const trimmedName = String(data.fullname || '').trim();
      if (trimmedName.length < 2) {
        throw new BadRequestException('Họ và tên phải có ít nhất 2 ký tự');
      }
      data.fullname = trimmedName;
    }

    let normalizedPhone: string | null | undefined = undefined;
    if (data.phone !== undefined) {
      const trimmedPhone = String(data.phone || '').trim();
      if (trimmedPhone === '') {
        normalizedPhone = null;
      } else {
        const digitsOnly = trimmedPhone.replace(/[\s.-]/g, '');
        if (!/^(0|\+84)[0-9]{8,10}$/.test(digitsOnly)) {
          throw new BadRequestException(
            'Số điện thoại không đúng định dạng (ví dụ: 0912345678)',
          );
        }
        if (typeof this.prisma.user.findFirst === 'function') {
          const phoneOwner = await this.prisma.user.findFirst({
            where: { phone: digitsOnly, NOT: { id } },
            select: { id: true },
          });
          if (phoneOwner) {
            throw new BadRequestException(
              'Số điện thoại này đã được sử dụng bởi tài khoản khác',
            );
          }
        }
        normalizedPhone = digitsOnly;
      }
    }

    const avatarUrl = this.normalizeOptionalText(
      data.avatar_url !== undefined ? data.avatar_url : data.avatarUrl,
    );
    const examPoints =
      data.exam_points !== undefined ? data.exam_points : data.examPoints;
    const dateOfBirth = this.parseOptionalDate(
      data.date_of_birth !== undefined ? data.date_of_birth : data.dateOfBirth,
    );
    const gradeLevel = this.normalizeGradeLevel(
      data.grade_level !== undefined ? data.grade_level : data.gradeLevel,
    );
    const schoolName = this.normalizeOptionalText(
      data.school_name !== undefined ? data.school_name : data.schoolName,
    );
    const province = this.normalizeOptionalText(data.province);
    const bio = this.normalizeOptionalText(data.bio);
    const equippedFrame = this.normalizeOptionalText(
      data.equipped_frame !== undefined
        ? data.equipped_frame
        : data.equippedFrame,
    );
    const activePackage =
      data.active_package !== undefined
        ? data.active_package
        : data.activePackage;
    const packageExpiresAt = this.parseOptionalDate(
      data.package_expires_at !== undefined
        ? data.package_expires_at
        : data.packageExpiresAt,
    );

    const studentProfilePatch: any = {
      ...(data.points !== undefined ? { points: Number(data.points) } : {}),
      ...(examPoints !== undefined ? { exam_points: Number(examPoints) } : {}),
      ...(dateOfBirth !== undefined ? { date_of_birth: dateOfBirth } : {}),
      ...(gradeLevel !== undefined ? { grade_level: gradeLevel } : {}),
      ...(schoolName !== undefined ? { school_name: schoolName } : {}),
      ...(province !== undefined ? { province } : {}),
      ...(bio !== undefined ? { bio } : {}),
      ...(equippedFrame !== undefined ? { equipped_frame: equippedFrame } : {}),
      ...(activePackage !== undefined ? { active_package: activePackage } : {}),
      ...(packageExpiresAt !== undefined
        ? { package_expires_at: packageExpiresAt }
        : {}),
    };

    const hasProfilePatch = Object.keys(studentProfilePatch).length > 0;
    if (existing.student_profile && hasProfilePatch) {
      await this.prisma.studentProfile.update({
        where: { id: existing.student_profile.id },
        data: studentProfilePatch,
      });
    } else if (
      !existing.student_profile &&
      existing.role !== 'SUPER_ADMIN' &&
      hasProfilePatch
    ) {
      await this.prisma.studentProfile.create({
        data: {
          user_id: id,
          points: 0,
          exam_points: 9,
          ...studentProfilePatch,
        },
      });
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(data.fullname !== undefined ? { fullname: data.fullname } : {}),
        ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
        ...(avatarUrl !== undefined ? { avatar_url: avatarUrl } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(systemRoleUpdate !== undefined ? { role: systemRoleUpdate } : {}),
      },
      include: {
        student_profile: true,
      },
    });

    return this.formatUserItem(updated);
  }

  async deleteUser(id: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    await this.prisma.user.delete({ where: { id } });
    return { deletedId: id };
  }

  async updatePasswordHash(id: string, password_hash: string) {
    return this.prisma.userCredential.upsert({
      where: { user_id: id },
      update: { password_hash },
      create: { user_id: id, password_hash },
    });
  }
}
