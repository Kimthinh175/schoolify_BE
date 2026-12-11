import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SystemRole } from '@prisma/client';
import { AdminLogsService } from './admin-logs.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Admin Audit Logs')
@ApiCookieAuth('access_token')
@ApiBearerAuth()
@Controller(['admin/logs', 'api/v1/admin/logs'])
export class AdminLogsController {
  constructor(private readonly adminLogsService: AdminLogsService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Danh sách nhật ký thao tác của Admin (Chỉ SUPER_ADMIN)' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'module', required: false })
  @ApiQuery({ name: 'action', required: false })
  @ApiQuery({ name: 'adminId', required: false })
  @ApiQuery({ name: 'statusGroup', required: false, enum: ['ALL', 'SUCCESS', 'ERROR'] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('module') module?: string,
    @Query('action') action?: string,
    @Query('adminId') adminId?: string,
    @Query('statusGroup') statusGroup?: 'ALL' | 'SUCCESS' | 'ERROR',
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const result = await this.adminLogsService.findAll({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      search,
      module,
      action,
      adminId,
      statusGroup,
      from,
      to,
    });
    return {
      success: true,
      ...result,
    };
  }
}
