import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CreateOrUpdateReviewDto } from './reviews.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews (Đánh giá học viên đã thi)')
@Controller(['reviews', 'api/v1/reviews'])
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Danh sách đánh giá đã xác thực trên trang chủ' })
  async list(@CurrentUser() user: any, @Req() req: any, @Query('limit') limit?: string) {
    const userId = user?.id || (req?.headers?.['x-user-id'] as string) || null;
    const data = await this.reviewsService.listPublicReviews(userId, limit ? Number(limit) : 12);
    return { success: true, data };
  }

  @Get('eligibility')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Kiểm tra điều kiện gửi đánh giá (đã hoàn thành ít nhất 1 bài thi ngoài đánh giá năng lực)',
  })
  async checkEligibility(@CurrentUser() user: any) {
    const data = await this.reviewsService.getMyEligibility(user.id);
    return { success: true, data };
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access_token')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Gửi hoặc cập nhật đánh giá sau khi hoàn thành bài thi' })
  async submitReview(@CurrentUser() user: any, @Body() dto: CreateOrUpdateReviewDto) {
    const data = await this.reviewsService.upsertMyReview(user.id, dto);
    return { success: true, data };
  }
}
