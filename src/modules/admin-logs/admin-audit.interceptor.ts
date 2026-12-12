import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { SystemRole } from '@prisma/client';
import { AdminLogsService } from './admin-logs.service';

const SENSITIVE_KEY_PATTERN =
  /password|password_hash|newpassword|currentpassword|token|accesstoken|idtoken|secret|authorization|cookie|credential/i;

const SKIPPED_PATHS = ['/catalog/visits/track', '/exams/behavior-events'];

export function sanitizeAuditPayload(value: any, depth = 0): any {
  if (value === null || value === undefined) return undefined;
  if (depth > 3) return '[Nested]';
  if (typeof value === 'string') {
    return value.length > 500 ? `${value.slice(0, 500)}... (${value.length} chars)` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > 12) {
      return {
        _type: 'Array',
        count: value.length,
        sample: value.slice(0, 3).map((v) => sanitizeAuditPayload(v, depth + 1)),
      };
    }
    return value.map((v) => sanitizeAuditPayload(v, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    const keys = Object.keys(value).slice(0, 40);
    for (const key of keys) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        const cleaned = sanitizeAuditPayload(value[key], depth + 1);
        if (cleaned !== undefined) {
          out[key] = cleaned;
        }
      }
    }
    return out;
  }
  return String(value);
}

export function extractClientIp(req: any): string | null {
  const cfIp = req?.headers?.['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const xff = req?.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req?.ip ? String(req.ip) : null;
}

export function describeAdminAction(
  method: string,
  rawPath: string,
  params: Record<string, any> = {},
  body: Record<string, any> = {},
  resBody?: any,
): {
  module: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  summary: string;
} {
  const cleanPath = String(rawPath || '/').split('?')[0].replace(/^\/api\/v1/, '');
  const parts = cleanPath.split('/').filter(Boolean);
  const top = parts[0] || 'system';
  const paramId =
    params?.id ||
    params?.postId ||
    params?.commentId ||
    params?.reportId ||
    params?.seasonId ||
    params?.code ||
    body?.userId ||
    body?.id ||
    resBody?.user?.id ||
    resBody?.data?.id ||
    resBody?.id ||
    null;

  if (cleanPath.startsWith('/auth/login')) {
    return {
      module: 'auth',
      action: 'LOGIN',
      targetType: 'User',
      targetId: resBody?.user?.id || null,
      summary: `Đăng nhập hệ thống quản trị (${resBody?.user?.email || body?.email || 'Admin'})`,
    };
  }
  if (cleanPath.startsWith('/auth/change-password')) {
    return {
      module: 'auth',
      action: 'CHANGE_PASSWORD',
      targetType: 'UserCredential',
      targetId: paramId,
      summary: 'Đổi mật khẩu tài khoản quản trị',
    };
  }

  if (top === 'users') {
    if (method === 'POST') {
      return {
        module: 'users',
        action: 'CREATE_USER',
        targetType: 'User',
        targetId: resBody?.user?.id || null,
        summary: `Tạo người dùng mới (${body?.email || body?.fullname || 'tài khoản'})`,
      };
    }
    if (method === 'DELETE') {
      return {
        module: 'users',
        action: 'DELETE_USER',
        targetType: 'User',
        targetId: paramId,
        summary: `Xóa tài khoản người dùng #${paramId || ''}`.trim(),
      };
    }
    if (method === 'PATCH' || method === 'PUT') {
      if (body?.status === false) {
        return {
          module: 'users',
          action: 'LOCK_USER',
          targetType: 'User',
          targetId: paramId,
          summary: `Khóa tài khoản người dùng #${paramId || ''}`.trim(),
        };
      }
      if (body?.status === true && Object.keys(body).length === 1) {
        return {
          module: 'users',
          action: 'UNLOCK_USER',
          targetType: 'User',
          targetId: paramId,
          summary: `Mở khóa tài khoản người dùng #${paramId || ''}`.trim(),
        };
      }
      if (body?.role !== undefined) {
        return {
          module: 'users',
          action: 'UPDATE_USER_ROLE',
          targetType: 'User',
          targetId: paramId,
          summary: `Cập nhật quyền (${body.role}) cho tài khoản #${paramId || ''}`.trim(),
        };
      }
      return {
        module: 'users',
        action: 'UPDATE_USER',
        targetType: 'User',
        targetId: paramId,
        summary: `Cập nhật thông tin tài khoản #${paramId || ''}`.trim(),
      };
    }
  }

  if (top === 'exams') {
    if (cleanPath.includes('/admin/adjust-points')) {
      const currency = body?.currency || 'POINTS';
      const delta = Number(body?.delta || 0);
      const sign = delta > 0 ? `+${delta}` : `${delta}`;
      return {
        module: 'points',
        action: 'ADJUST_POINTS',
        targetType: 'StudentProfile',
        targetId: body?.userId || body?.studentProfileId || null,
        summary: `Điều chỉnh điểm CSKH (${currency}: ${sign})${body?.reason ? ` — ${body.reason}` : ''}`,
      };
    }
    if (cleanPath.includes('matrix')) {
      return {
        module: 'exams',
        action: 'UPDATE_EXAM_MATRIX',
        targetType: 'ExamMatrix',
        targetId: paramId,
        summary: 'Cập nhật ma trận cấu trúc đề thi',
      };
    }
    if (cleanPath.includes('question')) {
      const verb = method === 'POST' ? 'CREATE' : method === 'DELETE' ? 'DELETE' : 'UPDATE';
      return {
        module: 'questions',
        action: `${verb}_QUESTION`,
        targetType: 'Question',
        targetId: paramId,
        summary:
          verb === 'CREATE'
            ? 'Thêm / import câu hỏi vào ngân hàng đề'
            : verb === 'DELETE'
              ? `Xóa câu hỏi #${paramId || ''}`.trim()
              : `Cập nhật câu hỏi #${paramId || ''}`.trim(),
      };
    }
  }

  if (top === 'catalog') {
    if (cleanPath.includes('/orders/') && cleanPath.endsWith('/pay')) {
      return {
        module: 'orders',
        action: 'CONFIRM_ORDER',
        targetType: 'Order',
        targetId: paramId,
        summary: `Xác nhận thanh toán đơn hàng #${paramId || ''}`.trim(),
      };
    }
    if (cleanPath.includes('/orders/') && cleanPath.endsWith('/cancel')) {
      return {
        module: 'orders',
        action: 'CANCEL_ORDER',
        targetType: 'Order',
        targetId: paramId,
        summary: `Hủy đơn hàng #${paramId || ''}`.trim(),
      };
    }
    if (cleanPath.includes('/packages')) {
      const verb = method === 'POST' ? 'CREATE' : method === 'DELETE' ? 'DELETE' : 'UPDATE';
      return {
        module: 'packages',
        action: `${verb}_PACKAGE`,
        targetType: 'SubscriptionPackage',
        targetId: paramId,
        summary: `${verb === 'CREATE' ? 'Tạo' : verb === 'DELETE' ? 'Xóa' : 'Cập nhật'} gói đăng ký ${body?.name || paramId || ''}`.trim(),
      };
    }
    if (cleanPath.includes('/leaderboard') || cleanPath.includes('/seasons')) {
      if (cleanPath.includes('/settle') || cleanPath.includes('/distribute')) {
        return {
          module: 'leaderboard',
          action: 'SETTLE_SEASON',
          targetType: 'LeaderboardSeason',
          targetId: paramId,
          summary: `Chốt sổ & phát thưởng mùa giải BXH #${paramId || ''}`.trim(),
        };
      }
      return {
        module: 'leaderboard',
        action: `${method}_SEASON`,
        targetType: 'LeaderboardSeason',
        targetId: paramId,
        summary: `Quản lý mùa giải BXH (${method}) #${paramId || ''}`.trim(),
      };
    }
    if (cleanPath.includes('/store')) {
      return {
        module: 'store',
        action: `${method}_STORE_ITEM`,
        targetType: 'StoreItem',
        targetId: paramId,
        summary: `Cập nhật vật phẩm cửa hàng (${method})`,
      };
    }
  }

  if (top === 'forum') {
    if (cleanPath.includes('moderation') || cleanPath.includes('report')) {
      return {
        module: 'forum',
        action: 'MODERATE_FORUM',
        targetType: cleanPath.includes('report') ? 'ForumReport' : cleanPath.includes('comment') ? 'ForumComment' : 'ForumPost',
        targetId: paramId,
        summary: `Kiểm duyệt diễn đàn (${cleanPath.split('/').slice(-2).join('/')})`,
      };
    }
    return {
      module: 'forum',
      action: `${method}_FORUM`,
      targetType: 'Forum',
      targetId: paramId,
      summary: `Thao tác diễn đàn (${method} ${cleanPath})`,
    };
  }

  if (top === 'news') {
    const verb = method === 'POST' ? 'CREATE' : method === 'DELETE' ? 'DELETE' : 'UPDATE';
    return {
      module: 'news',
      action: `${verb}_NEWS`,
      targetType: cleanPath.includes('categor') ? 'Category' : 'NewsArticle',
      targetId: paramId,
      summary: `${verb === 'CREATE' ? 'Tạo' : verb === 'DELETE' ? 'Xóa' : 'Cập nhật'} nội dung tin tức ${body?.title || paramId || ''}`.trim(),
    };
  }

  if (top === 'achievements') {
    return {
      module: 'achievements',
      action: `${method}_ACHIEVEMENT`,
      targetType: 'Achievement',
      targetId: paramId,
      summary: `Quản lý thành tựu / danh hiệu (${method} ${cleanPath})`,
    };
  }

  if (top === 'notifications') {
    if (cleanPath.includes('/reports/') && cleanPath.endsWith('/respond')) {
      return {
        module: 'reports',
        action: 'RESPOND_ISSUE_REPORT',
        targetType: 'NotificationIssueReport',
        targetId: paramId,
        summary: `Phản hồi báo lỗi CSKH #${paramId || ''}${
          body?.status ? ` (${String(body.status).toUpperCase()})` : ''
        }`.trim(),
      };
    }
    return {
      module: 'notifications',
      action: method === 'POST' ? 'BROADCAST_NOTIFICATION' : `${method}_NOTIFICATION`,
      targetType: 'Notification',
      targetId: body?.userId || paramId,
      summary:
        method === 'POST'
          ? `Phát thông báo hệ thống (${body?.userId === 'ALL' ? 'Toàn hệ thống' : body?.userId || 'User'})`
          : `Cập nhật thông báo / báo lỗi (${method})`,
    };
  }

  if (top === 'agent') {
    return {
      module: 'agent',
      action: `${method}_AGENT`,
      targetType: 'Agent',
      targetId: paramId,
      summary: `Thao tác Trợ lý AI / Docx (${cleanPath})`,
    };
  }

  if (top === 'reviews') {
    return {
      module: 'reviews',
      action: `${method}_REVIEW`,
      targetType: 'UserReview',
      targetId: paramId,
      summary: `Kiểm duyệt đánh giá học viên (${method})`,
    };
  }

  return {
    module: top,
    action: method,
    targetType: null,
    targetId: paramId ? String(paramId) : null,
    summary: `${method} ${cleanPath}`,
  };
}

@Injectable()
export class AdminAuditInterceptor implements NestInterceptor {
  constructor(private readonly adminLogsService: AdminLogsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const method = String(req?.method || 'GET').toUpperCase();
    const rawPath = String(req?.originalUrl || req?.url || '/').split('?')[0];

    // Chỉ ghi nhận các thao tác thay đổi trạng thái (không ghi GET/HEAD/OPTIONS để tránh nhiễu)
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      return next.handle();
    }

    if (
      rawPath.startsWith('/admin/logs') ||
      rawPath.startsWith('/api/v1/admin/logs') ||
      SKIPPED_PATHS.some((p) => rawPath.includes(p))
    ) {
      return next.handle();
    }

    const startedAt = Date.now();
    const ipAddress = extractClientIp(req);
    const userAgent = req?.headers?.['user-agent'] ? String(req.headers['user-agent']) : null;

    const persistLog = (
      actor: any,
      statusCode: number,
      resBody?: any,
      errorMsg?: string,
    ) => {
      if (!actor || String(actor.role || '').toUpperCase() !== SystemRole.SUPER_ADMIN) {
        return;
      }

      const meta = describeAdminAction(method, rawPath, req?.params, req?.body, resBody);
      const summary = errorMsg ? `[Lỗi ${statusCode}] ${meta.summary} — ${errorMsg}` : meta.summary;

      const details: Record<string, any> = {
        params: sanitizeAuditPayload(req?.params),
        query: sanitizeAuditPayload(req?.query),
        body: sanitizeAuditPayload(req?.body),
      };
      if (errorMsg) {
        details.error = errorMsg;
      }

      void this.adminLogsService.record({
        admin_id: actor.id || null,
        admin_email: actor.email || 'admin@schoolify.top',
        admin_name: actor.fullname || actor.name || 'Super Admin',
        action: meta.action,
        module: meta.module,
        method,
        path: rawPath,
        target_type: meta.targetType,
        target_id: meta.targetId ? String(meta.targetId) : null,
        status_code: statusCode,
        summary,
        details,
        ip_address: ipAddress,
        user_agent: userAgent,
        duration_ms: Date.now() - startedAt,
      });
    };

    return next.handle().pipe(
      tap((resBody) => {
        const actor =
          req?.user ||
          (rawPath.includes('/auth/login') && resBody?.user ? resBody.user : null);
        const statusCode = Number(res?.statusCode || 200);
        persistLog(actor, statusCode, resBody);
      }),
      catchError((err) => {
        const actor = req?.user;
        const statusCode =
          typeof err?.getStatus === 'function'
            ? err.getStatus()
            : Number(err?.status || err?.statusCode || 500);
        const errMessage = Array.isArray(err?.response?.message)
          ? err.response.message.join(', ')
          : err?.response?.message || err?.message || 'Request failed';
        persistLog(actor, statusCode, undefined, String(errMessage));
        return throwError(() => err);
      }),
    );
  }
}
