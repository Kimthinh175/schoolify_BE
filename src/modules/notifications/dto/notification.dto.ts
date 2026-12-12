import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateNotificationDto {
  @ApiPropertyOptional({
    description: 'UUID của user nhận thông báo hoặc "ALL" cho toàn hệ thống',
    example: 'ALL',
  })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({
    description: 'Alias snake_case cho userId',
    example: 'ALL',
  })
  @IsOptional()
  @IsString()
  user_id?: string | null;

  @ApiPropertyOptional({
    description: 'Chế độ gửi thông báo: BROADCAST_ALL | SINGLE_USER',
    example: 'BROADCAST_ALL',
  })
  @IsOptional()
  @IsString()
  target?: 'BROADCAST_ALL' | 'SINGLE_USER';

  @ApiPropertyOptional({
    description: 'Loại thông báo (INFO | SUCCESS | WARNING | ERROR | SYSTEM)',
    example: 'INFO',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  type?: string;

  @ApiPropertyOptional({
    description: 'Danh mục thông báo (SYSTEM | LEARNING | REWARD | COMMUNITY)',
    example: 'SYSTEM',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string;

  @ApiProperty({
    description: 'Tiêu đề thông báo',
    example: 'Bảo trì hệ thống định kỳ',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @ApiProperty({
    description: 'Nội dung thông báo',
    example: 'Hệ thống sẽ nâng cấp lúc 23:00 tối nay.',
  })
  @IsString()
  @MinLength(1)
  message!: string;

  @ApiPropertyOptional({
    description: 'Đường dẫn liên kết khi bấm vào thông báo',
    example: '/student/practice',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  link?: string;
}

export class UpdateNotificationPreferencesDto {
  @ApiProperty({
    description: 'Danh sách nhóm thông báo đã tắt',
    example: ['COMMUNITY'],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  mutedCategories!: string[];
}

export class CreateNotificationReportDto {
  @ApiProperty({
    description: 'ID thông báo bị báo cáo',
    example: 'notif-123',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  notificationId!: string;

  @ApiProperty({
    description: 'Tiêu đề thông báo',
    example: 'Kết quả bài thi',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  notificationTitle!: string;

  @ApiPropertyOptional({ description: 'Nội dung thông báo' })
  @IsOptional()
  @IsString()
  notificationMessage?: string;

  @ApiPropertyOptional({
    description: 'Nhóm thông báo',
    example: 'LEARNING',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  notificationCategory?: string;

  @ApiProperty({
    description: 'Loại sự cố',
    example: 'Nhấn vào thông báo bị chuyển sai trang / mục',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  issueType!: string;

  @ApiPropertyOptional({ description: 'Mô tả chi tiết sự cố' })
  @IsOptional()
  @IsString()
  details?: string;

  @ApiPropertyOptional({ description: 'Thời điểm báo cáo ISO string' })
  @IsOptional()
  @IsString()
  reportedAt?: string;
}

export class RespondNotificationReportDto {
  @ApiProperty({
    description: 'Trạng thái xử lý mới (OPEN | IN_PROGRESS | RESOLVED | REJECTED)',
    example: 'RESOLVED',
  })
  @IsString()
  @IsIn(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'])
  status!: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED';

  @ApiProperty({
    description: 'Nội dung phản hồi CSKH gửi tới người dùng',
    example: 'CSKH đã đối soát và hoàn lại +3 Tia Sáng vào tài khoản của bạn.',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  adminReply!: string;

  @ApiPropertyOptional({
    description: 'Số Tia Sáng bù/hoàn (+) hoặc thu hồi (-)',
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(-5000)
  @Max(5000)
  deltaExamPoints?: number;

  @ApiPropertyOptional({
    description: 'Số Ngọc Tri Thức bù/hoàn (+) hoặc thu hồi (-)',
    example: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(-5000)
  @Max(5000)
  deltaDiamonds?: number;
}
