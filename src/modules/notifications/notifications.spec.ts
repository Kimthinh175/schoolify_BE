import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../../database/prisma.service';

describe('NotificationsModule (Unit Tests)', () => {
  let controller: NotificationsController;
  let service: NotificationsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      notification: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'n1',
            user_id: 'u1',
            type: 'SUCCESS',
            category: 'REWARD',
            title: 'Chúc mừng',
            message: 'Bạn vừa mở khóa thành tựu mới',
            link: '/student/achievements',
            is_read: false,
            created_at: new Date('2026-11-21T00:00:00Z'),
          },
        ]),
        create: jest.fn(),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({
          id: 'n1',
          user_id: 'u1',
          type: 'INFO',
          category: 'SYSTEM',
          title: 'Test',
          message: 'Msg',
          link: null,
          is_read: true,
          created_at: new Date('2026-11-21T00:00:00Z'),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        delete: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]),
        findUnique: jest.fn(),
      },
      notificationIssueReport: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      studentProfile: {
        create: jest.fn(),
        update: jest.fn(),
      },
      examPointLog: {
        create: jest.fn(),
      },
      $transaction: jest.fn(async (cb: any) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: new JwtService({ secret: 'test-secret' }) },
      ],
    }).compile();

    controller = module.get<NotificationsController>(NotificationsController);
    service = module.get<NotificationsService>(NotificationsService);
  });

  it('lists notifications with unread count', async () => {
    const res = await controller.list({ id: 'u1' }, '30');
    expect(res.success).toBe(true);
    expect(res.data.unreadCount).toBe(1);
    expect(res.data.items[0].title).toBe('Chúc mừng');
  });

  it('blocks marking notification owned by another user (IDOR)', async () => {
    prisma.notification.findUnique.mockResolvedValue({ id: 'n1', user_id: 'u2' });
    await expect(controller.markRead('n1', { id: 'u1', role: 'STUDENT' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('throws NotFoundException for nonexistent notification', async () => {
    prisma.notification.findUnique.mockResolvedValue(null);
    await expect(controller.remove('missing', { id: 'u1', role: 'STUDENT' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('forbids non-SUPER_ADMIN from creating notifications', async () => {
    await expect(
      service.createNotification(
        { id: 'u1', role: 'STUDENT' },
        { target: 'BROADCAST_ALL', title: 'Hi', message: 'Test' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('broadcasts notifications to all active users when SUPER_ADMIN', async () => {
    const res: any = await service.createNotification(
      { id: 'admin-1', role: 'SUPER_ADMIN' },
      {
        target: 'BROADCAST_ALL',
        user_id: null,
        type: 'SYSTEM',
        title: 'Bảo trì',
        message: 'Lúc 23h',
      },
    );

    expect(res.broadcast).toBe(true);
    expect(res.recipientCount).toBe(2);
    expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
  });

  it('lists issue reports and responds with CSKH point compensation & notification', async () => {
    const mockReport = {
      id: 'rep-12345678',
      user_id: 'stu-1',
      notification_id: 'notif-1',
      notification_title: 'Thiếu Tia Sáng sau bài thi',
      notification_message: 'Bài thi đạt 9đ nhưng chưa cộng',
      notification_category: 'POINT_CSKH',
      issue_type: 'MISSING_POINTS',
      details: 'Kiểm tra giúp em',
      status: 'OPEN',
      created_at: new Date('2026-12-11T10:00:00Z'),
      user: {
        id: 'stu-1',
        fullname: 'Nguyễn Văn A',
        email: 'a@schoolify.top',
        phone: '0912345678',
        avatar_url: null,
        role: 'USER',
        student_profile: {
          id: 'sp-1',
          exam_points: 6,
          points: 10,
          active_package: 'FREE',
          grade_level: 'Lớp 12',
        },
      },
    };

    prisma.notificationIssueReport.findMany.mockResolvedValueOnce([mockReport]);
    const listRes = await controller.listIssueReports('ALL', 'ALL', '', '1', '20');
    expect(listRes.success).toBe(true);
    expect(listRes.items).toHaveLength(1);
    expect(listRes.items[0].reportType).toBe('POINT_CSKH');

    prisma.notificationIssueReport.findUnique.mockResolvedValueOnce(mockReport);
    prisma.notificationIssueReport.update.mockResolvedValueOnce({
      ...mockReport,
      status: 'RESOLVED',
    });
    prisma.notification.create.mockResolvedValueOnce({
      id: 'n-cskh-1',
      user_id: 'stu-1',
      type: 'SUCCESS',
      category: 'REWARD',
      title: 'CSKH đã xử lý báo lỗi (+3 Tia Sáng)',
      message: 'Ok',
      link: '/student',
      is_read: false,
      created_at: new Date(),
    });

    const respondRes = await controller.respondIssueReport(
      'rep-12345678',
      { id: 'admin-1', fullname: 'Admin Schoolify', email: 'admin@schoolify.top' },
      {
        status: 'RESOLVED',
        adminReply: 'Đã đối soát và hoàn +3 Tia Sáng cho bạn.',
        deltaExamPoints: 3,
        deltaDiamonds: 0,
      },
    );

    expect(respondRes.success).toBe(true);
    expect(respondRes.updatedBalance).toEqual({ examPoints: 9, diamonds: 10 });
    expect(prisma.examPointLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action_type: 'ADMIN_CSKH_ADJUST',
          points_delta: 3,
          points_after: 9,
        }),
      }),
    );
  });
});
