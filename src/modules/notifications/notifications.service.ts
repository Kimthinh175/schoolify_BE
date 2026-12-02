import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Notification } from '@prisma/client';
import { Observable, Subject, filter, map } from 'rxjs';
import { PrismaService } from '../../database/prisma.service';
import { CreateNotificationDto } from './dto/notification.dto';
import { extractTokenFromRequest, isTokenRevoked } from '../auth/token-blacklist';

const BROADCAST_CHUNK_SIZE = 500;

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
export class NotificationsService {
  private readonly stream$ = new Subject<NotificationStreamEvent>();
  private readonly mockNotifications: Array<{
    id: string;
    user_id: string;
    type: string;
    category: string;
    title: string;
    message: string;
    link: string | null;
    is_read: boolean;
    created_at: Date;
  }> = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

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

  async listForUser(userId: string, limit = 40, role?: string) {
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 40));
    const isAdmin =
      String(role || '').toUpperCase() === 'SUPER_ADMIN' ||
      String(role || '').toUpperCase() === 'ADMIN' ||
      String(userId || '').includes('admin');

    const matchingMock = this.mockNotifications.filter(
      (n) =>
        n.user_id === userId ||
        n.user_id === 'ALL' ||
        (isAdmin && (n.user_id === 'SUPER_ADMIN' || n.user_id === 'seed-admin-01')),
    );

    try {
      const rows = await this.prisma.notification.findMany({
        where: {
          OR: [{ user_id: userId }, { user_id: 'ALL' }],
        },
        orderBy: { created_at: 'desc' },
        take: safeLimit,
      });

      const dbIds = new Set(rows.map((r) => r.id));
      const merged = [
        ...matchingMock.filter((m) => !dbIds.has(m.id)),
        ...rows,
      ]
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )
        .slice(0, safeLimit);

      const unreadCount = merged.filter((r) => !r.is_read).length;
      return {
        items: merged.map((r) => this.formatNotification(r as Notification)),
        unreadCount,
        total: merged.length,
      };
    } catch {
      const sortedMock = [...matchingMock]
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )
        .slice(0, safeLimit);
      const unreadCount = sortedMock.filter((r) => !r.is_read).length;
      return {
        items: sortedMock.map((r) => this.formatNotification(r as Notification)),
        unreadCount,
        total: sortedMock.length,
      };
    }
  }

  /**
   * Gửi thông báo tới toàn bộ tài khoản Quản trị viên (SUPER_ADMIN) — dùng cho báo cáo vi phạm diễn đàn, cảnh báo hệ thống...
   */
  async notifyAdmins(payload: {
    title: string;
    message: string;
    type?: 'success' | 'info' | 'warning' | 'error';
    category?: string;
    link?: string;
  }) {
    const type = (payload.type || 'warning').toUpperCase();
    const category = (payload.category || 'COMMUNITY').toUpperCase();
    const title = payload.title.trim();
    const message = payload.message.trim();
    const link = payload.link?.trim() || null;

    try {
      const admins = await this.prisma.user.findMany({
        where: { role: 'SUPER_ADMIN', status: true },
        select: { id: true },
      });

      if (admins.length > 0) {
        const createdList: Array<ReturnType<NotificationsService['formatNotification']>> = [];
        for (const admin of admins) {
          const created = await this.prisma.notification.create({
            data: {
              user_id: admin.id,
              title,
              message,
              type,
              category,
              link,
              is_read: false,
            },
          });
          const formatted = this.formatNotification(created);
          this.stream$.next({ userId: admin.id, notification: formatted });
          createdList.push(formatted);
        }
        return createdList;
      }
    } catch {
      // Fallback sang in-memory notification store khi DB offline
    }

    const fallbackItem = {
      id: `admin-notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: 'SUPER_ADMIN',
      type,
      category,
      title,
      message,
      link,
      is_read: false,
      created_at: new Date(),
    };
    this.mockNotifications.unshift(fallbackItem);
    if (this.mockNotifications.length > 100) {
      this.mockNotifications.length = 100;
    }
    const formatted = this.formatNotification(fallbackItem as Notification);
    this.stream$.next({ userId: 'seed-admin-01', notification: formatted });
    return [formatted];
  }

  async createForUser(payload: {
    userId: string;
    title: string;
    message: string;
    type?: 'success' | 'info' | 'warning' | 'error';
    category?: string;
    link?: string;
  }) {
    const type = (payload.type || 'info').toUpperCase();
    const category = (payload.category || 'SYSTEM').toUpperCase();
    const link = payload.link || null;

    try {
      const created = await this.prisma.notification.create({
        data: {
          user_id: payload.userId,
          title: payload.title,
          message: payload.message,
          type,
          category,
          link,
        },
      });
      const formatted = this.formatNotification(created);
      this.stream$.next({ userId: payload.userId, notification: formatted });
      return formatted;
    } catch {
      const fallbackItem = {
        id: `user-notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: payload.userId,
        type,
        category,
        title: payload.title,
        message: payload.message,
        link,
        is_read: false,
        created_at: new Date(),
      };
      this.mockNotifications.unshift(fallbackItem);
      if (this.mockNotifications.length > 150) {
        this.mockNotifications.length = 150;
      }
      const formatted = this.formatNotification(fallbackItem as Notification);
      this.stream$.next({ userId: payload.userId, notification: formatted });
      return formatted;
    }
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
    const mockFound = this.mockNotifications.find((n) => n.id === id);
    if (mockFound) {
      mockFound.is_read = true;
      return this.formatNotification(mockFound as Notification);
    }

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
    let mockUpdated = 0;
    const isAdmin =
      requester.role === 'SUPER_ADMIN' || requester.id.includes('admin');
    for (const item of this.mockNotifications) {
      if (
        !item.is_read &&
        (item.user_id === requester.id ||
          item.user_id === 'ALL' ||
          (isAdmin &&
            (item.user_id === 'SUPER_ADMIN' ||
              item.user_id === 'seed-admin-01')))
      ) {
        item.is_read = true;
        mockUpdated += 1;
      }
    }

    try {
      const result = await this.prisma.notification.updateMany({
        where: {
          OR: [{ user_id: requester.id }, { user_id: 'ALL' }],
          is_read: false,
        },
        data: { is_read: true },
      });

      return { updatedCount: result.count + mockUpdated };
    } catch {
      return { updatedCount: mockUpdated };
    }
  }

  async deleteOne(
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
