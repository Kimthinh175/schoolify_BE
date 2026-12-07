import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiCookieAuth,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SystemRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AchievementsService } from './achievements.service';
import {
  AwardAchievementDto,
  CreateAchievementDto,
  UpdateAchievementDto,
} from './dto/achievement.dto';

interface RequestUser {
  id?: string;
  role?: string;
}

interface RequestWithHeaders {
  headers?: Record<string, string | string[] | undefined>;
}

@ApiTags('Achievements (Thành tựu & Huy hiệu)')
@Controller(['achievements', 'api/v1/achievements'])
export class AchievementsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get('rules')
  @ApiOperation({
    summary:
      'Danh mục quy tắc điều kiện tự động mở khóa, phân loại và loại quà thưởng (API-driven)',
  })
  getRuleCatalog() {
    const data = this.achievementsService.getRuleCatalog();
    return { success: true, data };
  }

  @Get('badges')
  @ApiOperation({
    summary:
      'Lấy huy hiệu thành tựu cao nhất (Đồng/Bạc/Vàng/Bạch Kim/Huyền Thoại) theo danh sách userIds',
  })
  async getBadgesForUsers(@Query('userIds') userIdsRaw?: string) {
    const userIds = String(userIdsRaw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const badgeMap =
      await this.achievementsService.getHighestBadgeForUsers(userIds);
    return {
      success: true,
      data: Object.fromEntries(badgeMap.entries()),
    };
  }

  @Post('evaluate')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Đánh giá và tự động mở khóa thành tựu theo tiến độ thực hành hiện tại của học sinh',
  })
  async evaluateMine(@CurrentUser() user: RequestUser) {
    const userId = user?.id || '';
    const evalRes = await this.achievementsService.evaluateForUser(userId);
    const listRes = await this.achievementsService.listAchievements(userId);
    return {
      success: true,
      data: {
        newlyUnlocked: evalRes.newlyUnlocked,
        summary: listRes.summary,
      },
    };
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Danh sách thành tựu toàn hệ thống (kèm tiến độ nếu đã đăng nhập)',
  })
  async list(
    @CurrentUser() user: RequestUser | undefined,
    @Req() req: RequestWithHeaders,
  ) {
    const rawHeaderUserId = req?.headers?.['x-user-id'];
    const headerUserId = Array.isArray(rawHeaderUserId)
      ? rawHeaderUserId[0]
      : rawHeaderUserId;
    const userId = user?.id || headerUserId || null;
    const data = await this.achievementsService.listAchievements(userId);
    return { success: true, data };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Kiểm tra và lấy thành tựu của bản thân' })
  async myAchievements(@CurrentUser() user: RequestUser) {
    const data = await this.achievementsService.listAchievements(
      user?.id || null,
    );
    return { success: true, data };
  }

  @Get('admin/stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thống kê tổng quan Thành tựu & Danh hiệu (Admin)' })
  async getAdminStats() {
    const data = await this.achievementsService.getAdminStats();
    return { success: true, data };
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tạo mốc thành tựu mới (Admin)' })
  async create(@Body() body: CreateAchievementDto) {
    const data = await this.achievementsService.createAchievement(body);
    return { success: true, data };
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật thành tựu (Admin)' })
  async update(@Param('id') id: string, @Body() body: UpdateAchievementDto) {
    const data = await this.achievementsService.updateAchievement(id, body);
    return { success: true, data };
  }

  @Patch(':id/toggle')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Bật / Tắt trạng thái kích hoạt thành tựu (Admin)' })
  async toggle(@Param('id') id: string) {
    const data = await this.achievementsService.toggleAchievement(id);
    return { success: true, data };
  }

  @Post('admin/award')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Trao tặng thành tựu thủ công cho học sinh (Admin)',
  })
  async award(@Body() body: AwardAchievementDto) {
    const data = await this.achievementsService.awardAchievement(
      body.userId,
      body.achievementId,
    );
    return { success: true, data };
  }

  @Post('admin/seed-defaults')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Khôi phục / Nạp lại 5 cấp danh hiệu chuẩn (Admin)',
  })
  async seedDefaults() {
    await this.achievementsService.ensureSeedCatalog(true);
    return {
      success: true,
      message: 'Đã nạp và đồng bộ danh mục thành tựu thành công',
    };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa thành tựu (Admin)' })
  async remove(@Param('id') id: string) {
    const data = await this.achievementsService.deleteAchievement(id);
    return { success: true, data };
  }
}
