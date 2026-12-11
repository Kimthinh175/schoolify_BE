import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface CreateAdminLogInput {
  admin_id?: string | null;
  admin_email: string;
  admin_name: string;
  action: string;
  module: string;
  method: string;
  path: string;
  target_type?: string | null;
  target_id?: string | null;
  status_code?: number;
  summary: string;
  details?: Record<string, any> | null;
  ip_address?: string | null;
  user_agent?: string | null;
  duration_ms?: number | null;
}

export interface QueryAdminLogsParams {
  page?: number;
  limit?: number;
  search?: string;
  module?: string;
  action?: string;
  adminId?: string;
  statusGroup?: 'ALL' | 'SUCCESS' | 'ERROR';
  from?: string;
  to?: string;
}

@Injectable()
export class AdminLogsService {
  private readonly logger = new Logger(AdminLogsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: CreateAdminLogInput) {
    try {
      return await this.prisma.adminLog.create({
        data: {
          admin_id: entry.admin_id || null,
          admin_email: (entry.admin_email || 'unknown@schoolify.top').slice(0, 255),
          admin_name: (entry.admin_name || 'Quản trị viên').slice(0, 255),
          action: entry.action.slice(0, 80),
          module: entry.module.slice(0, 60),
          method: entry.method.slice(0, 16),
          path: entry.path.slice(0, 500),
          target_type: entry.target_type ? entry.target_type.slice(0, 80) : null,
          target_id: entry.target_id ? entry.target_id.slice(0, 120) : null,
          status_code: Number(entry.status_code || 200),
          summary: entry.summary.slice(0, 500),
          details: entry.details ?? undefined,
          ip_address: entry.ip_address ? entry.ip_address.slice(0, 120) : null,
          user_agent: entry.user_agent ? entry.user_agent.slice(0, 500) : null,
          duration_ms:
            typeof entry.duration_ms === 'number' && Number.isFinite(entry.duration_ms)
              ? Math.max(0, Math.round(entry.duration_ms))
              : null,
        },
      });
    } catch (err: any) {
      // Nếu admin_id không tồn tại (vd offline fallback id), thử ghi lại với admin_id = null
      if (entry.admin_id && err?.code === 'P2003') {
        try {
          return await this.prisma.adminLog.create({
            data: {
              admin_id: null,
              admin_email: (entry.admin_email || 'unknown@schoolify.top').slice(0, 255),
              admin_name: (entry.admin_name || 'Quản trị viên').slice(0, 255),
              action: entry.action.slice(0, 80),
              module: entry.module.slice(0, 60),
              method: entry.method.slice(0, 16),
              path: entry.path.slice(0, 500),
              target_type: entry.target_type ? entry.target_type.slice(0, 80) : null,
              target_id: entry.target_id ? entry.target_id.slice(0, 120) : null,
              status_code: Number(entry.status_code || 200),
              summary: entry.summary.slice(0, 500),
              details: entry.details ?? undefined,
              ip_address: entry.ip_address ? entry.ip_address.slice(0, 120) : null,
              user_agent: entry.user_agent ? entry.user_agent.slice(0, 500) : null,
              duration_ms:
                typeof entry.duration_ms === 'number' && Number.isFinite(entry.duration_ms)
                  ? Math.max(0, Math.round(entry.duration_ms))
                  : null,
            },
          });
        } catch {
          return null;
        }
      }
      this.logger.warn(`Failed to write admin log: ${err?.message || err}`);
      return null;
    }
  }

  async findAll(query: QueryAdminLogsParams = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};

    const search = String(query.search || '').trim();
    if (search) {
      where.OR = [
        { admin_email: { contains: search, mode: 'insensitive' } },
        { admin_name: { contains: search, mode: 'insensitive' } },
        { summary: { contains: search, mode: 'insensitive' } },
        { path: { contains: search, mode: 'insensitive' } },
        { action: { contains: search, mode: 'insensitive' } },
        { target_id: { contains: search, mode: 'insensitive' } },
        { ip_address: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (query.module && query.module !== 'ALL') {
      where.module = query.module;
    }

    if (query.action && query.action !== 'ALL') {
      where.action = query.action;
    }

    if (query.adminId && query.adminId !== 'ALL') {
      where.admin_id = query.adminId;
    }

    if (query.statusGroup === 'SUCCESS') {
      where.status_code = { lt: 400 };
    } else if (query.statusGroup === 'ERROR') {
      where.status_code = { gte: 400 };
    }

    if (query.from || query.to) {
      where.created_at = {};
      if (query.from) {
        const fromDate = new Date(query.from);
        if (!Number.isNaN(fromDate.getTime())) {
          where.created_at.gte = fromDate;
        }
      }
      if (query.to) {
        const toDate = new Date(query.to);
        if (!Number.isNaN(toDate.getTime())) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(query.to.trim())) {
            toDate.setHours(23, 59, 59, 999);
          }
          where.created_at.lte = toDate;
        }
      }
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      items,
      totalItems,
      totalLogsAll,
      todayLogs,
      failedActionsCount,
      moduleGroups,
      adminGroups,
    ] = await Promise.all([
      this.prisma.adminLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.adminLog.count({ where }),
      this.prisma.adminLog.count(),
      this.prisma.adminLog.count({ where: { created_at: { gte: startOfToday } } }),
      this.prisma.adminLog.count({ where: { status_code: { gte: 400 } } }),
      this.prisma.adminLog.groupBy({
        by: ['module'],
        _count: { _all: true },
      }),
      this.prisma.adminLog.findMany({
        distinct: ['admin_email'],
        select: {
          admin_id: true,
          admin_email: true,
          admin_name: true,
        },
        orderBy: { created_at: 'desc' },
        take: 50,
      }),
    ]);

    return {
      summary: {
        totalLogs: totalLogsAll,
        todayLogs,
        activeAdminsCount: adminGroups.length,
        failedActionsCount,
        moduleBreakdown: moduleGroups.map((g: any) => ({
          module: g.module,
          count: g._count?._all ?? 0,
        })),
        distinctAdmins: adminGroups,
      },
      items,
      pagination: {
        totalItems,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }
}
