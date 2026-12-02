import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export type AchievementRewardType = 'LIGHTNING' | 'GEM' | 'BOTH';

export class AchievementConditionDto {
  @ApiProperty({ example: 'EXAM_COUNT' })
  @IsString()
  @IsNotEmpty()
  ruleType: string;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(1)
  threshold: number;

  @ApiPropertyOptional({ example: 'Hoàn thành 5 bài luyện thi' })
  @IsOptional()
  @IsString()
  label?: string;
}

export class CreateAchievementDto {
  @ApiProperty({
    example: 'QUIZ_MASTER_10',
    description: 'Mã định danh duy nhất (in hoa)',
  })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({
    example: 'Bậc Thầy Luyện Đề',
    description: 'Tên hiển thị thành tựu',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({
    example: 'Hoàn thành 10 bài luyện thi đạt từ 8 điểm trở lên.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: '🏆' })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({ example: 'EXAM' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: 'EXAM_COUNT' })
  @IsOptional()
  @IsString()
  rule_type?: string;

  @ApiPropertyOptional({ example: 'EXAM_COUNT' })
  @IsOptional()
  @IsString()
  ruleType?: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  threshold?: number;

  @ApiPropertyOptional({
    type: [AchievementConditionDto],
    description: 'Danh sách 1 hoặc nhiều điều kiện mở khóa',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AchievementConditionDto)
  conditions?: AchievementConditionDto[];

  @ApiPropertyOptional({ enum: ['LIGHTNING', 'GEM', 'BOTH'], default: 'GEM' })
  @IsOptional()
  @IsIn(['LIGHTNING', 'GEM', 'BOTH'])
  reward_type?: AchievementRewardType;

  @ApiPropertyOptional({ enum: ['LIGHTNING', 'GEM', 'BOTH'], default: 'GEM' })
  @IsOptional()
  @IsIn(['LIGHTNING', 'GEM', 'BOTH'])
  rewardType?: AchievementRewardType;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  reward_value?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  rewardValue?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  rewardAmount?: number;

  @ApiPropertyOptional({ example: 2, description: 'Số Sét (⚡) thưởng thêm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  rewardLightning?: number;

  @ApiPropertyOptional({ example: 2, description: 'Số Sét (⚡) thưởng thêm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  reward_lightning?: number;

  @ApiPropertyOptional({ example: 5, description: 'Số Ngọc (💎) thưởng thêm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  rewardGem?: number;

  @ApiPropertyOptional({ example: 5, description: 'Số Ngọc (💎) thưởng thêm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  reward_gem?: number;

  @ApiPropertyOptional({ example: 'Tân Binh Học Đường' })
  @IsOptional()
  @IsString()
  badgeTitle?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateAchievementDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rule_type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ruleType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  threshold?: number;

  @ApiPropertyOptional({
    type: [AchievementConditionDto],
    description: 'Danh sách 1 hoặc nhiều điều kiện mở khóa',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AchievementConditionDto)
  conditions?: AchievementConditionDto[];

  @ApiPropertyOptional({ enum: ['LIGHTNING', 'GEM', 'BOTH'] })
  @IsOptional()
  @IsIn(['LIGHTNING', 'GEM', 'BOTH'])
  reward_type?: AchievementRewardType;

  @ApiPropertyOptional({ enum: ['LIGHTNING', 'GEM', 'BOTH'] })
  @IsOptional()
  @IsIn(['LIGHTNING', 'GEM', 'BOTH'])
  rewardType?: AchievementRewardType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  reward_value?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  rewardValue?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  rewardAmount?: number;

  @ApiPropertyOptional({ example: 2, description: 'Số Sét (⚡) thưởng thêm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  rewardLightning?: number;

  @ApiPropertyOptional({ example: 2, description: 'Số Sét (⚡) thưởng thêm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  reward_lightning?: number;

  @ApiPropertyOptional({ example: 5, description: 'Số Ngọc (💎) thưởng thêm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  rewardGem?: number;

  @ApiPropertyOptional({ example: 5, description: 'Số Ngọc (💎) thưởng thêm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  reward_gem?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  badgeTitle?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AwardAchievementDto {
  @ApiProperty({ example: 'usr-student-01' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({ example: 'ach-1' })
  @IsString()
  @IsNotEmpty()
  achievementId: string;
}
