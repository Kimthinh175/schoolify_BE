import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  MessageEvent,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { SystemRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  NotificationsService,
  type RequestWithAuthHeaders,
} from './notifications.service';
import {
  CreateNotificationDto,
  CreateNotificationReportDto,
  RespondNotificationReportDto,
  UpdateNotificationPreferencesDto,
} from './dto/notification.dto';

@ApiTags('Notifications (Thông báo Hệ thống)')
@ApiCookieAuth('access_token')
@ApiBearerAuth()
@Controller(['notifications', 'api/v1/notifications'])
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Sse('stream')
  @ApiOperation({
    summary: 'Luồng SSE đẩy thông báo real-time cho user hiện tại',
  })
  stream(@Req() req: RequestWithAuthHeaders): Observable<MessageEvent> {
    const requester = this.notificationsService.resolveRequester(req, true)!;
    return this.notificationsService.subscribeForUser(
      requester.id,
    ) as Observable<MessageEvent>;
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary:
      'Lấy danh sách thông báo của user hiện tại (bao gồm thông báo chung user_id = ALL)',
  })
  @ApiQuery({ name: 'limit', required: false, example: 40 })
  async list(@CurrentUser() user: any, @Query('limit') limit?: string) {
    const data = await this.notificationsService.listForUser(
      user.id,
      limit ? parseInt(limit, 10) : 40,
      user?.role,
    );
    return {
      success: true,
      items: data.items,
      unreadCount: data.unreadCount,
      total: data.total,
      data: {
        items: data.items,
        unreadCount: data.unreadCount,
        total: data.total,
      },
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiOperation({
    summary:
      'Admin phát thông báo hệ thống (userId = ALL) hoặc gửi tới 1 user (Chỉ SUPER_ADMIN)',
  })
  async create(@CurrentUser() user: any, @Body() dto: CreateNotificationDto) {
    const requester = {
      id: String(user.id),
      role: String(user.role || 'SUPER_ADMIN').toUpperCase(),
    };
    const notification = await this.notificationsService.createNotification(
      requester,
      dto,
    );
    return {
      success: true,
      message: 'Gửi thông báo thành công',
      notification,
      data: notification,
    };
  }

  @Get('preferences')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Lấy cấu hình tắt/bật thông báo theo nhóm' })
  async getPreferences(@CurrentUser() user: { id: string }) {
    const data = await this.notificationsService.getPreferences(
      String(user.id),
    );
    return {
      success: true,
      data,
    };
  }

  @Patch('preferences')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Cập nhật danh sách nhóm thông báo đã tắt' })
  async updatePreferences(
    @CurrentUser() user: { id: string },
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    const data = await this.notificationsService.updatePreferences(
      String(user.id),
      dto.mutedCategories,
    );
    return {
      success: true,
      data,
    };
  }

  @Post('report')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Báo cáo sự cố thông báo hoặc lỗi Tia Sáng/Ngọc cho CSKH' })
  async reportIssue(
    @CurrentUser() user: { id: string },
    @Body() dto: CreateNotificationReportDto,
  ) {
    const data = await this.notificationsService.createIssueReport(
      String(user.id),
      dto,
    );
    return {
      success: true,
      data,
      message: 'Đã gửi báo cáo sự cố tới đội ngũ CSKH.',
    };
  }

  @Get('reports')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiOperation({
    summary:
      'Admin lấy danh sách toàn bộ báo cáo lỗi (Thông báo & Tia Sáng / Ngọc Tri Thức)',
  })
  @ApiQuery({ name: 'type', required: false, example: 'ALL' })
  @ApiQuery({ name: 'status', required: false, example: 'ALL' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  async listIssueReports(
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const data = await this.notificationsService.listIssueReportsForAdmin({
      type,
      status,
      search,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
    return {
      success: true,
      ...data,
      data,
    };
  }

  @Patch('reports/:id/respond')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiOperation({
    summary:
      'Admin xử lý, phản hồi báo lỗi cho người dùng (kèm bù/hoàn Tia Sáng & Ngọc, gửi thông báo thật & ghi nhật ký Điều chỉnh CSKH)',
  })
  async respondIssueReport(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: RespondNotificationReportDto,
  ) {
    const result = await this.notificationsService.respondToIssueReport(
      id,
      {
        id: String(user?.id || ''),
        fullname: user?.fullname || user?.name || user?.email || 'Quản trị viên CSKH',
        email: user?.email || '',
      },
      dto,
    );
    return {
      success: true,
      ...result,
      data: result,
    };
  }

  @Patch('read-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Đánh dấu tất cả thông báo của user hiện tại là đã đọc',
  })
  async markAllRead(@CurrentUser() user: any) {
    const result = await this.notificationsService.markAllAsRead({
      id: String(user.id),
      role: String(user.role || 'STUDENT').toUpperCase(),
    });
    return {
      success: true,
      message: 'Đã đánh dấu tất cả thông báo là đã đọc',
      ...result,
      data: result,
    };
  }

  @Patch(':id/read')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Đánh dấu 1 thông báo đã đọc (Chống IDOR)' })
  async markRead(@Param('id') id: string, @CurrentUser() user: any) {
    const notification = await this.notificationsService.markAsRead(id, {
      id: String(user.id),
      role: String(user.role || 'STUDENT').toUpperCase(),
    });
    return {
      success: true,
      message: 'Đã đánh dấu thông báo đã đọc',
      notification,
      data: notification,
    };
  }

  @Delete('clear-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Xóa toàn bộ thông báo riêng của user hiện tại' })
  async clearAll(@CurrentUser() user: any) {
    const result = await this.notificationsService.clearAll({
      id: String(user.id),
      role: String(user.role || 'STUDENT').toUpperCase(),
    });
    return {
      success: true,
      message: 'Đã xóa toàn bộ thông báo của bạn',
      ...result,
      data: result,
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Xóa 1 thông báo (Chống IDOR)' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    const result = await this.notificationsService.deleteOne(id, {
      id: String(user.id),
      role: String(user.role || 'STUDENT').toUpperCase(),
    });
    return {
      success: true,
      message: 'Đã xóa thông báo',
      ...result,
      data: result,
    };
  }
}
