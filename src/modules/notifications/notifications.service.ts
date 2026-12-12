import {
  BadRequestException,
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
  RespondNotificationReportDto,
} from './dto/notification.dto';
import { extractTokenFromRequest, isTokenRevoked } from '../auth/token-blacklist';
import { getJwtSecret } from '../auth/jwt-secret.util';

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
  private readonly mockPreferences = new Map<string, string[]>();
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
          secret: getJwtSecret(),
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
    force?: boolean;
  }) {
    const normalizedType = (payload.type || 'info').toLowerCase();
    const type = normalizedType.toUpperCase();
    const category = (payload.category || 'SYSTEM').toUpperCase();
    const link = payload.link || null;

    // Không bao giờ tắt thông báo lỗi, cảnh báo kiểm duyệt hoặc bảo mật
    const bypassMute =
      Boolean(payload.force) ||
      normalizedType === 'error' ||
      normalizedType === 'warning' ||
      category === 'SECURITY';

    if (!bypassMute) {
      try {
        if (
          this.prisma?.userNotificationPreference &&
          typeof this.prisma.userNotificationPreference.findUnique === 'function'
        ) {
          const pref = await this.prisma.userNotificationPreference.findUnique({
            where: { user_id: payload.userId },
            select: { muted_categories: true },
          });
          if (pref?.muted_categories?.includes(category)) {
            return { skipped: true, reason: 'CATEGORY_MUTED' };
          }
        } else if (this.mockPreferences.get(payload.userId)?.includes(category)) {
          return { skipped: true, reason: 'CATEGORY_MUTED' };
        }
      } catch {
        if (this.mockPreferences.get(payload.userId)?.includes(category)) {
          return { skipped: true, reason: 'CATEGORY_MUTED' };
        }
      }
    }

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

  async getPreferences(userId: string) {
    try {
      const pref = await this.prisma.userNotificationPreference.findUnique({
        where: { user_id: userId },
        select: { muted_categories: true },
      });
      return {
        mutedCategories: pref?.muted_categories || [],
      };
    } catch {
      return {
        mutedCategories: this.mockPreferences.get(userId) || [],
      };
    }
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

    this.mockPreferences.set(userId, sanitized);
    try {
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
    } catch {
      return {
        mutedCategories: sanitized,
      };
    }
  }

  async createIssueReport(userId: string, dto: CreateNotificationReportDto) {
    let reportId = `notif-report-${Date.now()}`;
    let status = 'OPEN';

    try {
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
      reportId = created.id;
      status = created.status;
    } catch {
      // Fallback vẫn gửi cảnh báo cho Admin khi DB chưa sẵn sàng
    }

    const isPointCskh =
      (dto.notificationCategory || '').trim().toUpperCase() === 'POINT_CSKH';

    await this.notifyAdmins({
      type: 'warning',
      category: isPointCskh ? 'REWARD' : 'SYSTEM',
      title: isPointCskh
        ? 'Yêu cầu CSKH kiểm tra lỗi Tia Sáng / Ngọc'
        : 'Báo cáo sự cố thông báo mới',
      message: `${dto.issueType.trim()}: "${dto.notificationTitle.trim()}"${
        dto.details?.trim() ? ` — ${dto.details.trim()}` : ''
      }`,
      link: '/admin/reports',
    }).catch(() => {});

    return {
      reportId,
      status,
    };
  }

  private readonly CSKH_RESPONSES_MARKER = '\n---CSKH_RESPONSES_JSON---\n';

  private parseReportDetails(raw?: string | null): {
    userDetails: string;
    responses: Array<{
      id: string;
      status: string;
      adminName: string;
      adminReply: string;
      deltaExamPoints: number;
      deltaDiamonds: number;
      respondedAt: string;
    }>;
  } {
    const text = String(raw || '');
    const idx = text.indexOf(this.CSKH_RESPONSES_MARKER);
    if (idx === -1) {
      return { userDetails: text.trim(), responses: [] };
    }
    const userDetails = text.slice(0, idx).trim();
    const jsonPart = text.slice(idx + this.CSKH_RESPONSES_MARKER.length).trim();
    try {
      const parsed = JSON.parse(jsonPart);
      return {
        userDetails,
        responses: Array.isArray(parsed) ? parsed : [],
      };
    } catch {
      return { userDetails, responses: [] };
    }
  }

  private serializeReportDetails(
    userDetails: string,
    responses: Array<{
      id: string;
      status: string;
      adminName: string;
      adminReply: string;
      deltaExamPoints: number;
      deltaDiamonds: number;
      respondedAt: string;
    }>,
  ): string {
    const cleanUser = (userDetails || '').trim();
    if (!responses.length) return cleanUser;
    return `${cleanUser}${this.CSKH_RESPONSES_MARKER}${JSON.stringify(responses)}`;
  }

  private formatIssueReportItem(row: any) {
    const isPointCskh =
      String(row.notification_category || '').toUpperCase() === 'POINT_CSKH';
    const parsed = this.parseReportDetails(row.details);
    const sp = row.user?.student_profile || null;
    const lastResponse =
      parsed.responses.length > 0
        ? parsed.responses[parsed.responses.length - 1]
        : null;

    return {
      id: row.id,
      reportCode: `BL-${String(row.id).slice(0, 8).toUpperCase()}`,
      reportType: isPointCskh ? 'POINT_CSKH' : 'NOTIFICATION',
      userId: row.user_id,
      user: row.user
        ? {
            id: row.user.id,
            fullname: row.user.fullname,
            email: row.user.email,
            phone: row.user.phone,
            avatarUrl: row.user.avatar_url,
            role: row.user.role,
            examPoints: sp?.exam_points ?? 0,
            diamonds: sp?.points ?? 0,
            activePackage: sp?.active_package || 'FREE',
            gradeLevel: sp?.grade_level || null,
          }
        : null,
      notificationId: row.notification_id,
      notificationTitle: row.notification_title,
      notificationMessage: row.notification_message,
      notificationCategory: row.notification_category,
      issueType: row.issue_type,
      details: parsed.userDetails || null,
      responses: parsed.responses,
      lastResponse,
      status: String(row.status || 'OPEN').toUpperCase(),
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at),
    };
  }

  async listIssueReportsForAdmin(query: {
    type?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const normType = String(query.type || 'ALL').trim().toUpperCase();
    const normStatus = String(query.status || 'ALL').trim().toUpperCase();
    const search = String(query.search || '').trim();

    const where: any = {};
    if (normType === 'POINT_CSKH') {
      where.notification_category = 'POINT_CSKH';
    } else if (normType === 'NOTIFICATION') {
      where.NOT = { notification_category: 'POINT_CSKH' };
    }

    if (normStatus && normStatus !== 'ALL') {
      where.status = normStatus;
    }

    if (search) {
      where.OR = [
        { notification_title: { contains: search, mode: 'insensitive' } },
        { notification_message: { contains: search, mode: 'insensitive' } },
        { issue_type: { contains: search, mode: 'insensitive' } },
        { details: { contains: search, mode: 'insensitive' } },
        {
          user: {
            OR: [
              { fullname: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    const [
      total,
      rows,
      totalAll,
      openCount,
      inProgressCount,
      resolvedCount,
      rejectedCount,
      pointCskhCount,
      notificationErrorCount,
    ] = await Promise.all([
      this.prisma.notificationIssueReport.count({ where }),
      this.prisma.notificationIssueReport.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              fullname: true,
              email: true,
              phone: true,
              avatar_url: true,
              role: true,
              student_profile: {
                select: {
                  id: true,
                  exam_points: true,
                  points: true,
                  active_package: true,
                  grade_level: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.notificationIssueReport.count(),
      this.prisma.notificationIssueReport.count({ where: { status: 'OPEN' } }),
      this.prisma.notificationIssueReport.count({
        where: { status: 'IN_PROGRESS' },
      }),
      this.prisma.notificationIssueReport.count({
        where: { status: 'RESOLVED' },
      }),
      this.prisma.notificationIssueReport.count({
        where: { status: 'REJECTED' },
      }),
      this.prisma.notificationIssueReport.count({
        where: { notification_category: 'POINT_CSKH' },
      }),
      this.prisma.notificationIssueReport.count({
        where: { NOT: { notification_category: 'POINT_CSKH' } },
      }),
    ]);

    return {
      items: rows.map((r) => this.formatIssueReportItem(r)),
      summary: {
        total: totalAll,
        openCount,
        inProgressCount,
        resolvedCount,
        rejectedCount,
        pointCskhCount,
        notificationErrorCount,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async respondToIssueReport(
    reportId: string,
    adminActor: { id: string; fullname: string; email?: string },
    dto: RespondNotificationReportDto,
  ) {
    const existing = await this.prisma.notificationIssueReport.findUnique({
      where: { id: reportId },
      include: {
        user: {
          select: {
            id: true,
            fullname: true,
            email: true,
            phone: true,
            avatar_url: true,
            role: true,
            student_profile: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Không tìm thấy phiếu báo lỗi cần xử lý.');
    }

    const nextStatus = String(dto.status || 'RESOLVED').toUpperCase();
    const adminReply = String(dto.adminReply || '').trim();
    if (!adminReply) {
      throw new BadRequestException(
        'Vui lòng nhập nội dung phản hồi gửi tới người dùng.',
      );
    }

    const deltaExamPoints = Math.trunc(Number(dto.deltaExamPoints ?? 0) || 0);
    const deltaDiamonds = Math.trunc(Number(dto.deltaDiamonds ?? 0) || 0);
    const isPointCskh =
      String(existing.notification_category || '').toUpperCase() === 'POINT_CSKH';
    const reportCode = `BL-${String(existing.id).slice(0, 8).toUpperCase()}`;
    const actorDisplay = adminActor.fullname || adminActor.email || 'Quản trị viên CSKH';

    const parsed = this.parseReportDetails(existing.details);
    const shouldRecordCskhAudit =
      deltaExamPoints !== 0 ||
      deltaDiamonds !== 0 ||
      (isPointCskh && (nextStatus === 'RESOLVED' || nextStatus === 'REJECTED'));

    const txResult = await this.prisma.$transaction(async (tx) => {
      let createdLogs: any[] = [];
      let updatedBalance: { examPoints: number; diamonds: number } | null = null;
      let actualDeltaExam = 0;
      let actualDeltaDiamonds = 0;

      if (shouldRecordCskhAudit && existing.user) {
        let profile = existing.user.student_profile;
        if (!profile) {
          profile = await tx.studentProfile.create({
            data: {
              user_id: existing.user.id,
              grade_level: 'Lớp 12',
              points: 0,
              exam_points: 9,
              active_package: 'FREE',
            },
          });
        }

        const prevExamPoints = Number(profile.exam_points ?? 0);
        const prevDiamonds = Number(profile.points ?? 0);
        const nextExamPoints = Math.max(0, prevExamPoints + deltaExamPoints);
        const nextDiamonds = Math.max(0, prevDiamonds + deltaDiamonds);
        actualDeltaExam = nextExamPoints - prevExamPoints;
        actualDeltaDiamonds = nextDiamonds - prevDiamonds;

        if (actualDeltaExam !== 0 || actualDeltaDiamonds !== 0) {
          await tx.studentProfile.update({
            where: { id: profile.id },
            data: {
              exam_points: nextExamPoints,
              points: nextDiamonds,
            },
          });
        }

        updatedBalance = {
          examPoints: nextExamPoints,
          diamonds: nextDiamonds,
        };

        const auditPrefix = `[Phản hồi ${reportCode}]`;

        if (actualDeltaExam !== 0) {
          const sign = actualDeltaExam > 0 ? '+' : '';
          const logTia = await tx.examPointLog.create({
            data: {
              student_id: profile.id,
              action_type: 'ADMIN_CSKH_ADJUST',
              exam_level: 'TIA_SANG',
              exam_title: actorDisplay.slice(0, 250),
              points_before: prevExamPoints,
              points_delta: actualDeltaExam,
              points_after: nextExamPoints,
              note: `${auditPrefix} ${adminReply} (${sign}${actualDeltaExam} Tia Sáng: ${prevExamPoints} → ${nextExamPoints})`,
            },
          });
          createdLogs.push(logTia);
        }

        if (actualDeltaDiamonds !== 0) {
          const sign = actualDeltaDiamonds > 0 ? '+' : '';
          const logNgoc = await tx.examPointLog.create({
            data: {
              student_id: profile.id,
              action_type: 'ADMIN_CSKH_ADJUST',
              exam_level: 'NGOC_TRI_THUC',
              exam_title: actorDisplay.slice(0, 250),
              points_before: prevDiamonds,
              points_delta: actualDeltaDiamonds,
              points_after: nextDiamonds,
              note: `${auditPrefix} ${adminReply} (${sign}${actualDeltaDiamonds} Ngọc Tri Thức: ${prevDiamonds} → ${nextDiamonds})`,
            },
          });
          createdLogs.push(logNgoc);
        }

        // Nếu là phản hồi lỗi Tia Sáng / Ngọc không thay đổi số dư -> vẫn ghi biên bản đối soát vào Điều chỉnh CSKH
        if (actualDeltaExam === 0 && actualDeltaDiamonds === 0 && isPointCskh) {
          const isNgocTitle = String(existing.notification_title || '')
            .toLowerCase()
            .includes('ngọc');
          const logReceipt = await tx.examPointLog.create({
            data: {
              student_id: profile.id,
              action_type: 'ADMIN_CSKH_ADJUST',
              exam_level: isNgocTitle ? 'NGOC_TRI_THUC' : 'TIA_SANG',
              exam_title: actorDisplay.slice(0, 250),
              points_before: isNgocTitle ? prevDiamonds : prevExamPoints,
              points_delta: 0,
              points_after: isNgocTitle ? nextDiamonds : nextExamPoints,
              note: `${auditPrefix} ${adminReply}`,
            },
          });
          createdLogs.push(logReceipt);
        }
      }

      const nextResponseEntry = {
        id: `resp-${Date.now()}`,
        status: nextStatus,
        adminName: actorDisplay,
        adminReply,
        deltaExamPoints: actualDeltaExam,
        deltaDiamonds: actualDeltaDiamonds,
        respondedAt: new Date().toISOString(),
      };
      const mergedDetails = this.serializeReportDetails(parsed.userDetails, [
        ...parsed.responses,
        nextResponseEntry,
      ]);

      const updatedReport = await tx.notificationIssueReport.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          details: mergedDetails,
        },
        include: {
          user: {
            select: {
              id: true,
              fullname: true,
              email: true,
              phone: true,
              avatar_url: true,
              role: true,
              student_profile: {
                select: {
                  id: true,
                  exam_points: true,
                  points: true,
                  active_package: true,
                  grade_level: true,
                },
              },
            },
          },
        },
      });

      return {
        updatedReport,
        createdLogs,
        updatedBalance,
        actualDeltaExam,
        actualDeltaDiamonds,
      };
    });

    // Gửi thông báo thật thời gian thực cho người dùng (kèm cập nhật số dư thực tế nếu có bù/hoàn)
    const adjustSegments: string[] = [];
    if (txResult.actualDeltaExam !== 0) {
      adjustSegments.push(
        `${txResult.actualDeltaExam > 0 ? '+' : ''}${txResult.actualDeltaExam} Tia Sáng`,
      );
    }
    if (txResult.actualDeltaDiamonds !== 0) {
      adjustSegments.push(
        `${txResult.actualDeltaDiamonds > 0 ? '+' : ''}${txResult.actualDeltaDiamonds} Ngọc Tri Thức`,
      );
    }

    const statusLabel =
      nextStatus === 'RESOLVED'
        ? 'đã xử lý'
        : nextStatus === 'REJECTED'
          ? 'đã phản hồi'
          : 'đang kiểm tra';

    const notifTitle = isPointCskh
      ? adjustSegments.length > 0
        ? `CSKH ${statusLabel} báo lỗi (${adjustSegments.join(', ')})`
        : `CSKH ${statusLabel} báo lỗi Tia Sáng & Ngọc`
      : `CSKH ${statusLabel} báo cáo lỗi thông báo`;

    const notifMessage =
      adjustSegments.length > 0
        ? `[${reportCode}] ${adminReply} — Đã cập nhật ${adjustSegments.join(' và ')} vào tài khoản của bạn.`
        : `[${reportCode}] ${adminReply}`;

    const sentNotification = await this.createForUser({
      userId: existing.user_id,
      type:
        nextStatus === 'RESOLVED'
          ? 'success'
          : nextStatus === 'REJECTED'
            ? 'warning'
            : 'info',
      category:
        isPointCskh || adjustSegments.length > 0 ? 'REWARD' : 'SYSTEM',
      title: notifTitle,
      message: notifMessage,
      link: '/student',
    }).catch(() => null);

    return {
      message:
        adjustSegments.length > 0
          ? `Đã gửi phản hồi, thông báo tới học sinh và cập nhật ${adjustSegments.join(', ')} vào Điều chỉnh CSKH.`
          : 'Đã gửi phản hồi và thông báo tới người dùng thành công.',
      report: this.formatIssueReportItem(txResult.updatedReport),
      cskhLogsCount: txResult.createdLogs.length,
      updatedBalance: txResult.updatedBalance,
      notificationSent: Boolean(sentNotification),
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
      },
      take: 500,
    });

    if (students.length === 0) {
      return { date: today, sentCount: 0 };
    }

    const userIds = students.map((s) => s.user_id);
    const studentIds = students.map((s) => s.id);

    const [todayNotifications, todayCheckins] = await Promise.all([
      this.prisma.notification.findMany({
        where: {
          user_id: { in: userIds },
          created_at: { gte: startOfToday },
        },
        select: { user_id: true, link: true },
      }),
      this.prisma.examPointLog.findMany({
        where: {
          student_id: { in: studentIds },
          action_type: 'DAILY_CHECKIN',
          created_at: { gte: startOfToday },
        },
        select: { student_id: true },
      }),
    ]);

    const linksByUser = new Map<string, Set<string>>();
    for (const n of todayNotifications) {
      let set = linksByUser.get(n.user_id);
      if (!set) {
        set = new Set();
        linksByUser.set(n.user_id, set);
      }
      if (n.link) set.add(n.link);
    }
    const checkedInStudents = new Set(todayCheckins.map((c) => c.student_id));

    let sentCount = 0;
    for (const sp of students) {
      const existingLinks = linksByUser.get(sp.user_id) || new Set<string>();

      // 1. Nhắc điểm danh nhận +9 Tia Sáng nếu hôm nay chưa vào hệ thống
      if (
        !checkedInStudents.has(sp.id) &&
        !existingLinks.has('/student')
      ) {
        const res = (await this.createForUser({
          userId: sp.user_id,
          type: 'info',
          category: 'REWARD',
          title: 'Đừng quên truy cập nhận +9 Tia Sáng điểm danh hôm nay!',
          message:
            'Truy cập vào Schoolify mỗi ngày để tự động điểm danh cộng dồn +9 Tia Sáng luyện đề.',
          link: '/student',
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
            : 'Hãy làm 1 đề luyện tập để giữ vững phong độ và chinh phục điểm cao.',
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
