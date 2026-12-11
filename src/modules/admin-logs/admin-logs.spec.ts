import { Reflector } from '@nestjs/core';
import { SystemRole } from '@prisma/client';
import { of, throwError, lastValueFrom } from 'rxjs';
import { AdminLogsService } from './admin-logs.service';
import { AdminLogsController } from './admin-logs.controller';
import {
  AdminAuditInterceptor,
  describeAdminAction,
  sanitizeAuditPayload,
} from './admin-audit.interceptor';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';

describe('AdminLogsModule (Unit Tests)', () => {
  let service: AdminLogsService;
  let controller: AdminLogsController;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      adminLog: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        groupBy: jest.fn(),
      },
    };
    service = new AdminLogsService(prisma);
    controller = new AdminLogsController(service);
  });

  it('restricts GET /admin/logs to SUPER_ADMIN', () => {
    const reflector = new Reflector();
    const roles = reflector.get<SystemRole[]>(ROLES_KEY, AdminLogsController.prototype.findAll);
    expect(roles).toEqual([SystemRole.SUPER_ADMIN]);
  });

  it('redacts sensitive fields in audit payload', () => {
    const cleaned = sanitizeAuditPayload({
      email: 'admin@schoolify.top',
      password: 'plain-password',
      newPassword: 'secret',
      nested: { accessToken: 'jwt-123', safe: 'ok' },
    });
    expect(cleaned.email).toBe('admin@schoolify.top');
    expect(cleaned.password).toBe('[REDACTED]');
    expect(cleaned.newPassword).toBe('[REDACTED]');
    expect(cleaned.nested.accessToken).toBe('[REDACTED]');
    expect(cleaned.nested.safe).toBe('ok');
  });

  it('describes CSKH point adjustment and user actions cleanly', () => {
    const pts = describeAdminAction(
      'POST',
      '/exams/admin/adjust-points',
      {},
      { userId: 'u-1', currency: 'NGOC_TRI_THUC', delta: 500, reason: 'Hỗ trợ' },
    );
    expect(pts.module).toBe('points');
    expect(pts.action).toBe('ADJUST_POINTS');
    expect(pts.targetId).toBe('u-1');
    expect(pts.summary).toContain('NGOC_TRI_THUC: +500');

    const lock = describeAdminAction('PATCH', '/users/u-2', { id: 'u-2' }, { status: false });
    expect(lock.module).toBe('users');
    expect(lock.action).toBe('LOCK_USER');
    expect(lock.targetId).toBe('u-2');
  });

  it('records SUPER_ADMIN mutations in AdminAuditInterceptor and skips GET or student calls', async () => {
    const recordMock = jest.spyOn(service, 'record').mockResolvedValue(null);
    const interceptor = new AdminAuditInterceptor(service);

    const makeCtx = (method: string, url: string, user?: any, body?: any) =>
      ({
        getType: () => 'http',
        switchToHttp: () => ({
          getRequest: () => ({
            method,
            originalUrl: url,
            user,
            params: { id: 'usr-99' },
            query: {},
            body: body || {},
            headers: { 'user-agent': 'jest-test' },
            ip: '127.0.0.1',
          }),
          getResponse: () => ({ statusCode: 200 }),
        }),
      }) as any;

    // 1. GET should not log
    await lastValueFrom(
      interceptor.intercept(
        makeCtx('GET', '/users', { id: 'adm-1', email: 'a@s.vn', role: 'SUPER_ADMIN' }),
        { handle: () => of({ ok: true }) },
      ),
    );
    expect(recordMock).not.toHaveBeenCalled();

    // 2. Non-admin mutation should not log
    await lastValueFrom(
      interceptor.intercept(
        makeCtx('POST', '/forum/posts', { id: 'stu-1', email: 's@s.vn', role: 'USER' }),
        { handle: () => of({ ok: true }) },
      ),
    );
    expect(recordMock).not.toHaveBeenCalled();

    // 3. SUPER_ADMIN mutation logs with redacted password
    await lastValueFrom(
      interceptor.intercept(
        makeCtx(
          'POST',
          '/users',
          { id: 'adm-1', email: 'admin@schoolify.top', fullname: 'Admin', role: 'SUPER_ADMIN' },
          { email: 'new@s.vn', password: 'secret' },
        ),
        { handle: () => of({ success: true, user: { id: 'new-1' } }) },
      ),
    );
    expect(recordMock).toHaveBeenCalledWith(
      expect.objectContaining({
        admin_id: 'adm-1',
        action: 'CREATE_USER',
        module: 'users',
        target_id: 'new-1',
      }),
    );

    // 4. Failed SUPER_ADMIN mutation still logs error status code
    recordMock.mockClear();
    await expect(
      lastValueFrom(
        interceptor.intercept(
          makeCtx('DELETE', '/users/usr-99', {
            id: 'adm-1',
            email: 'admin@schoolify.top',
            fullname: 'Admin',
            role: 'SUPER_ADMIN',
          }),
          { handle: () => throwError(() => ({ status: 404, message: 'Not found' })) },
        ),
      ),
    ).rejects.toBeDefined();

    expect(recordMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'DELETE_USER',
        status_code: 404,
      }),
    );
  });

  it('queries paginated admin logs and summary stats', async () => {
    prisma.adminLog.findMany
      .mockResolvedValueOnce([{ id: 'log-1', action: 'ADJUST_POINTS', module: 'points' }])
      .mockResolvedValueOnce([
        { admin_id: 'adm-1', admin_email: 'admin@schoolify.top', admin_name: 'Admin' },
      ]);
    prisma.adminLog.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1);
    prisma.adminLog.groupBy.mockResolvedValueOnce([{ module: 'points', _count: { _all: 5 } }]);

    const res = await controller.findAll('1', '20', 'ngoc', 'points', 'ALL', 'ALL', 'ALL');
    expect(res.success).toBe(true);
    expect(res.items).toHaveLength(1);
    expect(res.summary.totalLogs).toBe(10);
    expect(res.summary.todayLogs).toBe(3);
    expect(res.summary.failedActionsCount).toBe(1);
    expect(res.pagination.totalItems).toBe(1);
  });
});
