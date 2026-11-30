import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Notification } from '@prisma/client';
import { Observable, Subject, filter, map } from 'rxjs';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateNotificationDto,
  CreateNotificationReportDto,
} from './dto/notification.dto';
import {
  extractTokenFromRequest,
  isTokenRevoked,
} from '../auth/token-blacklist';

const BROADCAST_CHUNK_SIZE = 500;
const VALID_NOTIFICATION_CATEGORIES = new Set([
  'LEARNING',
  'REWARD',
  'COMMUNITY',
  'SYSTEM',
]);

export interface NotificationStreamEvent {
  userId: string;
  notification: {
    id: string;
    user_id: string;
    type: string;
    category: string;
    title: string;
    message: string;
    description: string;
    link: string | null;
    is_read: boolean;
    read: boolean;
    created_at: Date;
    createdAt: string;
  };
}

export interface NotificationRequester {
  id: string;
  role: string;
}

export interface RequestWithAuthHeaders {
  user?: { id?: string; role?: string };
  headers?: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
}

interface NotificationJwtPayload {
  sub?: string;
  id?: string;
  role?: string;
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly stream$ = new Subject<NotificationStreamEvent>();
  private cronTimer: NodeJS.Timeout | null = null;
  private lastCronSlotKey = '';

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.cronTimer = setInterval(() => {
      void this.checkAndRunScheduledReminders();
    }, 60 * 1000);
    if (typeof this.cronTimer.unref === 'function') {
      this.cronTimer.unref();
    }
  }

  onModuleDestroy() {
    if (this.cronTimer) {
      clearInterval(this.cronTimer);
      this.cronTimer = null;
    }
  }

  private getVNDateTimeParts() {
    const now = new Date();
    const dateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    const hourStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      hour12: false,
    }).format(now);
    return { dateStr, hour: Number(hourStr) };
  }

  private async checkAndRunScheduledReminders() {
    const { dateStr, hour } = this.getVNDateTimeParts();
    if (hour !== 8 && hour !== 19) return;
    const slotKey = `${dateStr}-${hour}`;
    if (this.lastCronSlotKey === slotKey) return;
    this.lastCronSlotKey = slotKey;
    try {
      await this.runDailySmartReminders(dateStr);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Daily smart reminders skipped: ${msg}`);
    }
  }

  subscribeForUser(userId: string): Observable<{ data: unknown }> {
    return this.stream$.asObservable().pipe(
      filter((evt) => evt.userId === userId || evt.userId === 'ALL'),
      map((evt) => ({ data: evt.notification })),
    );
  }

  resolveRequester(
    req: RequestWithAuthHeaders,
    requireAuth = true,
  ): NotificationRequester | null {
    if (req?.user?.id) {
      return {
        id: String(req.user.id),
        role: String(req.user.role || 'STUDENT').toUpperCase(),
      };
    }

    const token = extractTokenFromRequest(req);
    if (token && !isTokenRevoked(token)) {
      try {
        const payload = this.jwtService.verify<NotificationJwtPayload>(token, {
          secret:
            process.env.JWT_SECRET || 'schoolify_super_secret_key_2026_local',
        });
        const uid = String(payload?.sub || payload?.id || '');
        if (uid) {
          return {
            id: uid,
            role: String(payload?.role || 'STUDENT').toUpperCase(),
          };
        }
      } catch {
        // Invalid/expired JWT falls through to UnauthorizedException below
      }
    }

    if (requireAuth) {
      throw new UnauthorizedException(
        'Vui lòng đăng nhập để truy cập thông báo',
      );
    }
    return null;
  }

  private toRequester(
    userOrRequester: string | NotificationRequester,
  ): NotificationRequester {
    if (typeof userOrRequester === 'string') {
      return { id: userOrRequester, role: 'STUDENT' };
    }
    return userOrRequester;
  }

  private formatNotification(n: Notification) {
    const createdAtIso =
      n.created_at instanceof Date
        ? n.created_at.toISOString()
        : new Date(n.created_at).toISOString();
    return {
      id: n.id,
      user_id: n.user_id,
      type: n.type || 'INFO',
      category: n.category || 'SYSTEM',
      title: n.title,
      message: n.message,
      description: n.message,
      link: n.link ?? null,
      is_read: Boolean(n.is_read),
      read: Boolean(n.is_read),
      created_at: n.created_at,
      createdAt: createdAtIso,
    };
  }

  async listForUser(userId: string, limit = 40) {
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 40));
    const rows = await this.prisma.notification.findMany({
      where: {
        OR: [{ user_id: userId }, { user_id: 'ALL' }],
      },
      orderBy: { created_at: 'desc' },
      take: safeLimit,
    });

    const unreadCount = rows.filter((r) => !r.is_read).length;
    return {
      items: rows.map((r) => this.formatNotification(r)),
      unreadCount,
      total: rows.length,
    };
  }

  async createForUser(payload: {
    userId: string;
    title: string;
    message: string;
    type?: 'success' | 'info' | 'warning' | 'error';
    category?: string;
    link?: string;
  }) {
    const normalizedType = (payload.type || 'info').toLowerCase();
    const normalizedCategory = (payload.category || 'SYSTEM').toUpperCase();

    if (normalizedType !== 'error' && normalizedCategory !== 'SECURITY') {
      const pref = await this.prisma.userNotificationPreference.findUnique({
        where: { user_id: payload.userId },
        select: { muted_categories: true },
      });
      if (pref?.muted_categories?.includes(normalizedCategory)) {
        return { skipped: true, reason: 'CATEGORY_MUTED' };
      }
    }

    const created = await this.prisma.notification.create({
      data: {
        user_id: payload.userId,
        title: payload.title,
        message: payload.message,
        type: normalizedType.toUpperCase(),
        category: normalizedCategory,
        link: payload.link || null,
      },
    });
    const formatted = this.formatNotification(created);
    this.stream$.next({ userId: payload.userId, notification: formatted });
    return formatted;
  }

  async getPreferences(userId: string) {
    const pref = await this.prisma.userNotificationPreference.findUnique({
      where: { user_id: userId },
      select: { muted_categories: true },
    });
    return {
      mutedCategories: pref?.muted_categories || [],
    };
  }

  async updatePreferences(userId: string, mutedCategories: string[]) {
    const sanitized = Array.from(
      new Set(
        (mutedCategories || [])
          .map((c) =>
            String(c || '')
              .trim()
              .toUpperCase(),
          )
          .filter((c) => VALID_NOTIFICATION_CATEGORIES.has(c)),
      ),
    );

    const saved = await this.prisma.userNotificationPreference.upsert({
      where: { user_id: userId },
      update: { muted_categories: sanitized },
      create: {
        user_id: userId,
        muted_categories: sanitized,
      },
      select: { muted_categories: true },
    });

    return {
      mutedCategories: saved.muted_categories,
    };
  }

  async createIssueReport(userId: string, dto: CreateNotificationReportDto) {
    const created = await this.prisma.notificationIssueReport.create({
      data: {
        user_id: userId,
        notification_id: dto.notificationId.trim(),
        notification_title: dto.notificationTitle.trim(),
        notification_message: dto.notificationMessage?.trim() || null,
        notification_category: (dto.notificationCategory || 'SYSTEM')
          .trim()
          .toUpperCase(),
        issue_type: dto.issueType.trim(),
        details: dto.details?.trim() || null,
        status: 'OPEN',
      },
    });

    const admins = await this.prisma.user.findMany({
      where: { role: 'SUPER_ADMIN', status: true },
      select: { id: true },
    });
    for (const admin of admins) {
      await this.createForUser({
        userId: admin.id,
        type: 'warning',
        category: 'SYSTEM',
        title: 'Báo cáo sự cố thông báo mới',
        message: `${dto.issueType}: "${dto.notificationTitle}"`,
        link: '/admin',
      }).catch(() => {});
    }

    return {
      reportId: created.id,
      status: created.status,
    };
  }

  async runDailySmartReminders(dateStrOverride?: string) {
    const today = dateStrOverride || this.getVNDateTimeParts().dateStr;
    const startOfToday = new Date(`${today}T00:00:00+07:00`);

    const students = await this.prisma.studentProfile.findMany({
      where: { user: { status: true } },
      select: {
        id: true,
        user_id: true,
        last_daily_grant_date: true,
      },
      take: 500,
    });

    let sentCount = 0;
    for (const sp of students) {
      const existingToday = await this.prisma.notification.findMany({
        where: {
          user_id: sp.user_id,
          created_at: { gte: startOfToday },
        },
        select: { link: true },
      });
      const existingLinks = new Set(existingToday.map((n) => n.link || ''));

      // 1. Nhắc điểm danh (+9 Tia Sáng)
      if (
        sp.last_daily_grant_date !== today &&
        !existingLinks.has('/student/rewards')
      ) {
        const res = (await this.createForUser({
          userId: sp.user_id,
          type: 'info',
          category: 'REWARD',
          title: 'Đừng quên điểm danh nhận +9 Tia Sáng hôm nay!',
          message:
            'Vào mục Phần thưởng để nhận +9 Tia Sáng tích lũy luyện đề mỗi ngày.',
          link: '/student/rewards',
        })) as { skipped?: boolean };
        if (!res?.skipped) sentCount++;
      }

      // 2. Nhắc luyện thi chuyên đề tiếp theo
      if (!existingLinks.has('/student/practice')) {
        const weakTopic = await this.prisma.studentTopicMastery.findFirst({
          where: {
            student_id: sp.id,
            mastery_status: { in: ['WEAK', 'REVIEW'] },
          },
          orderBy: { mastery_score: 'asc' },
          select: { topic_tag: true },
        });
        const res = (await this.createForUser({
          userId: sp.user_id,
          type: 'info',
          category: 'LEARNING',
          title: weakTopic
            ? `Gợi ý luyện tập: ${weakTopic.topic_tag}`
            : 'Duy trì nhịp luyện đề hôm nay',
          message: weakTopic
            ? `Chuyên đề "${weakTopic.topic_tag}" đang cần củng cố trong lộ trình AI của bạn.`
            : 'Hãy làm 1 đề luyện tập để giữ vững phong độ và tăng Tia Sáng.',
          link: '/student/practice',
        })) as { skipped?: boolean };
        if (!res?.skipped) sentCount++;
      }

      // 3. Nhắc tiến độ Thành tựu sắp đạt
      if (!existingLinks.has('/student/achievements')) {
        const res = (await this.createForUser({
          userId: sp.user_id,
          type: 'info',
          category: 'REWARD',
          title: 'Kiểm tra tiến độ Thành tựu nhận Ngọc Tri Thức',
          message:
            'Hoàn thành thêm các cột mốc luyện thi để mở khóa huy hiệu và nhận Ngọc Tri Thức.',
          link: '/student/achievements',
        })) as { skipped?: boolean };
        if (!res?.skipped) sentCount++;
      }
    }

    return { date: today, sentCount };
  }

  async createNotification(
    requester: NotificationRequester,
    dto: CreateNotificationDto,
  ) {
    if (requester.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Chỉ SUPER_ADMIN mới có quyền phát thông báo hệ thống',
      );
    }

    const rawTargetId = (dto.userId || dto.user_id || '').trim();
    const isBroadcast =
      dto.target === 'BROADCAST_ALL' ||
      !rawTargetId ||
      rawTargetId.toUpperCase() === 'ALL';

    const type = (dto.type || 'INFO').toUpperCase();
    const category = (dto.category || 'SYSTEM').toUpperCase();
    const title = dto.title.trim();
    const message = dto.message.trim();
    const link = dto.link?.trim() || null;

    if (isBroadcast) {
      const activeUsers = await this.prisma.user.findMany({
        where: { status: true },
        select: { id: true },
      });

      if (activeUsers.length === 0) {
        return {
          broadcast: true,
          recipientCount: 0,
          type,
          category,
          title,
          message,
          link,
        };
      }

      const rows = activeUsers.map((u) => ({
        user_id: u.id,
        type,
        category,
        title,
        message,
        link,
        is_read: false,
      }));

      for (let i = 0; i < rows.length; i += BROADCAST_CHUNK_SIZE) {
        await this.prisma.notification.createMany({
          data: rows.slice(i, i + BROADCAST_CHUNK_SIZE),
        });
      }

      const now = new Date();
      for (const u of activeUsers) {
        this.stream$.next({
          userId: u.id,
          notification: {
            id: `broadcast-${now.getTime()}`,
            user_id: u.id,
            type,
            category,
            title,
            message,
            description: message,
            link,
            is_read: false,
            read: false,
            created_at: now,
            createdAt: now.toISOString(),
          },
        });
      }

      return {
        broadcast: true,
        recipientCount: activeUsers.length,
        type,
        category,
        title,
        message,
        link,
      };
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: rawTargetId },
      select: { id: true },
    });
    if (!targetUser) {
      throw new NotFoundException('Không tìm thấy người dùng nhận thông báo');
    }

    const created = await this.prisma.notification.create({
      data: {
        user_id: rawTargetId,
        type,
        category,
        title,
        message,
        link,
        is_read: false,
      },
    });

    const formatted = this.formatNotification(created);
    this.stream$.next({ userId: rawTargetId, notification: formatted });
    return formatted;
  }

  async markAsRead(
    id: string,
    userOrRequester: string | NotificationRequester,
  ) {
    const requester = this.toRequester(userOrRequester);
    const existing = await this.prisma.notification.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy thông báo');
    }
    if (
      existing.user_id !== requester.id &&
      existing.user_id !== 'ALL' &&
      requester.role !== 'SUPER_ADMIN'
    ) {
      throw new ForbiddenException('Bạn không có quyền thao tác thông báo này');
    }

    const updated = await this.prisma.notification.update({
      where: { id },
      data: { is_read: true },
    });

    return this.formatNotification(updated);
  }

  async markAllAsRead(userOrRequester: string | NotificationRequester) {
    const requester = this.toRequester(userOrRequester);
    const result = await this.prisma.notification.updateMany({
      where: {
        OR: [{ user_id: requester.id }, { user_id: 'ALL' }],
        is_read: false,
      },
      data: { is_read: true },
    });

    return { updatedCount: result.count };
  }

  async deleteOne(id: string, userOrRequester: string | NotificationRequester) {
    const requester = this.toRequester(userOrRequester);
    const existing = await this.prisma.notification.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy thông báo');
    }
    const isAdmin = requester.role === 'SUPER_ADMIN';
    if (
      existing.user_id !== requester.id &&
      !(existing.user_id === 'ALL' && isAdmin)
    ) {
      throw new ForbiddenException('Bạn không có quyền xóa thông báo này');
    }

    await this.prisma.notification.delete({ where: { id } });
    return { deletedId: id };
  }

  async clearAll(userOrRequester: string | NotificationRequester) {
    const requester = this.toRequester(userOrRequester);
    const result = await this.prisma.notification.deleteMany({
      where: { user_id: requester.id },
    });
    return { deletedCount: result.count };
  }
}
