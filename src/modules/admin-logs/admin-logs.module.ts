import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AdminLogsService } from './admin-logs.service';
import { AdminLogsController } from './admin-logs.controller';
import { AdminAuditInterceptor } from './admin-audit.interceptor';

@Global()
@Module({
  controllers: [AdminLogsController],
  providers: [
    AdminLogsService,
    {
      provide: APP_INTERCEPTOR,
      useClass: AdminAuditInterceptor,
    },
  ],
  exports: [AdminLogsService],
})
export class AdminLogsModule {}
