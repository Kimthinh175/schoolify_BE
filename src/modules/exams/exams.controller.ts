import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SystemRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ExamsService } from './exams.service';
import {
  AdminAdjustPointsDto,
  CreateQuestionBugReportDto,
  DailyClaimPointsDto,
  GenerateMatrixExamDto,
  RecordQuickDrillBehaviorDto,
  SettleExamPointsDto,
  StartExamWithPointsDto,
  SubmitExamDto,
  SubmitRemediationDto,
  SyncGuestOnboardingDto,
  SyncOfflineSubmissionsDto,
  UnlockChapterJumpDto,
  UpdateQuestionBugReportStatusDto,
} from './dto/exam.dto';

@ApiTags('Exams & Practice (Khảo thí & Luyện thi)')
@Controller(['exams', 'api/v1/exams'])
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Post('matrix-generate')
  @ApiOperation({
    summary:
      'Sinh đề thi ngẫu nhiên theo ma trận Bloom & Chương (Kiểm tra điểm năng lượng tại Backend - Chống 0đ tạo đề)',
  })
  @ApiResponse({ status: 200, description: 'Tạo đề thi thành công' })
  @ApiResponse({
    status: 400,
    description: 'Không đủ điểm làm đề thi (INSUFFICIENT_EXAM_POINTS) hoặc dữ liệu không hợp lệ',
  })
  async generateMatrixExam(@Req() req: any, @Body() dto: GenerateMatrixExamDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const userRole = authUser?.role;
    const data = await this.examsService.generateMatrixExam(userId, dto, userRole);
    return {
      success: true,
      message: 'Sinh đề thi ma trận thành công',
      data,
    };
  }

  @Post('admin-matrix-generate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Admin sinh N mã đề từ Ngân hàng câu hỏi PostgreSQL theo ma trận Blueprint GDPT 2018',
  })
  async generateAdminMatrixBlueprint(@Body() body: any) {
    return this.examsService.generateAdminMatrixBlueprint(body);
  }

  /**
   * A. API Nộp bài thi bảo mật (POST /api/v1/exams/submissions)
   * - Yêu cầu Authorization: Bearer <access_token> (hoặc Cookie access_token)
   * - Trả về 201 Created kèm attemptToken (CSPRNG att_[a-f0-9]{32}), điểm số, số câu đúng/sai
   */
  @Post('submissions')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Nộp bài thi bảo mật (sinh attemptToken CSPRNG att_[32 hex], gắn chặt quyền sở hữu userId chống IDOR)',
  })
  @ApiResponse({ status: 201, description: 'Nộp bài thành công, trả về attemptToken, điểm số, số câu đúng/sai' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập hoặc token hết hạn' })
  async createExamSubmission(@Req() req: any, @Body() dto: SubmitExamDto) {
    const currentUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.submitExam(currentUser!.id, dto, currentUser!.role);
    return {
      success: true,
      message: 'Nộp bài thi và chấm điểm thành công',
      attemptToken: data.attemptToken,
      submissionId: data.submissionId,
      score: data.score,
      maxScore: data.maxScore,
      correctCount: data.correctCount,
      wrongCount: data.wrongCount,
      totalQuestions: data.totalQuestions,
      knowledgeUpdate: data.knowledgeUpdate,
      chapterProgressUpdate: data.chapterProgressUpdate,
      diagnosticUpdate: data.diagnosticUpdate,
      data,
    };
  }

  /**
   * B. API Lấy kết quả bài thi theo Token (GET /api/v1/exams/results/:attemptToken)
   * - Kiểm tra phân quyền RBAC / Ownership (Chống IDOR):
   *   1. Chưa đăng nhập / token hết hạn -> 401 Unauthorized
   *   2. Học sinh khác không phải chủ sở hữu -> 403 Forbidden
   *   3. Đúng chủ sở hữu HOẶC Giáo viên / Phụ huynh liên kết / Admin -> 200 OK
   *   4. Token không tồn tại -> 404 Not Found
   */
  @Get('results/:attemptToken')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Lấy kết quả bài thi theo attemptToken (Bắt buộc phân quyền RBAC / Ownership chống IDOR: 401 / 403 / 404 / 200)',
  })
  @ApiResponse({ status: 200, description: 'Lấy chi tiết kết quả bài thi thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập hoặc token hết hạn' })
  @ApiResponse({ status: 403, description: 'Truy cập bị từ chối (IDOR Protection - Không phải chủ sở hữu bài thi)' })
  @ApiResponse({ status: 404, description: 'attemptToken không tồn tại' })
  async getExamResultByAttemptToken(
    @Req() req: any,
    @Param('attemptToken') attemptToken: string,
  ) {
    const currentUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.getResultByAttemptToken(attemptToken, currentUser);
    return {
      success: true,
      message: 'Lấy kết quả bài thi thành công',
      attemptToken: data.attemptToken,
      data,
    };
  }

  @Get('submissions/:attemptToken')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Alias: Lấy kết quả bài thi theo attemptToken (Chống IDOR)' })
  async getSubmissionByAttemptToken(
    @Req() req: any,
    @Param('attemptToken') attemptToken: string,
  ) {
    const currentUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.getResultByAttemptToken(attemptToken, currentUser);
    return {
      success: true,
      message: 'Lấy kết quả bài thi thành công',
      attemptToken: data.attemptToken,
      data,
    };
  }

  @Post('grade-preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Chấm điểm & giải phóng lời giải CHỈ SAU KHI NỘP BÀI cho Khách hoặc bài Test đầu vào (không ghi nhận thưởng Ngọc)',
  })
  async gradeExamPreview(@Body() dto: SubmitExamDto) {
    const data = await this.examsService.gradeExamPreview(dto);
    return {
      success: true,
      message: 'Chấm điểm bài thi thành công',
      data,
    };
  }

  @Post('submit')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Nộp bài thi, chấm điểm, lưu kết quả và tự động tính thưởng/phạt điểm làm đề' })
  @ApiResponse({ status: 201, description: 'Chấm điểm và nộp bài thành công' })
  async submitExam(@Req() req: any, @Body() dto: SubmitExamDto) {
    const currentUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.submitExam(currentUser!.id, dto, currentUser!.role);
    return {
      success: true,
      message: 'Nộp bài thi và chấm điểm thành công',
      attemptToken: data.attemptToken,
      submissionId: data.submissionId,
      score: data.score,
      correctCount: data.correctCount,
      wrongCount: data.wrongCount,
      totalQuestions: data.totalQuestions,
      knowledgeUpdate: data.knowledgeUpdate,
      chapterProgressUpdate: data.chapterProgressUpdate,
      diagnosticUpdate: data.diagnosticUpdate,
      data,
    };
  }

  // ==========================================================================
  // CÁC API HỆ THỐNG ĐIỂM NĂNG LƯỢNG LÀM ĐỀ THI (/exams/points/*)
  // ==========================================================================

  @Get('points/rules')
  @ApiOperation({
    summary: 'Lấy quy tắc hệ thống điểm làm đề (9đ/ngày, Cơ bản 3đ, Trung bình 4đ, Giỏi 9đ, <5đ: -1đ, 5-8.5đ: 0đ, 8.5-9.9đ: +1đ, 10đ: +2đ)',
  })
  async getExamPointsRules() {
    const data = this.examsService.getExamPointsRules();
    return {
      success: true,
      message: 'Lấy quy tắc hệ thống điểm làm đề thành công',
      data,
    };
  }

  @Get('points/balance')
  @ApiOperation({
    summary: 'Lấy số dư điểm làm đề hôm nay (tự động cấp 9 điểm nếu sang ngày mới) & số bài có thể làm theo từng cấp độ',
  })
  async getExamPointBalance(@Req() req: any) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.getExamPointBalance(userId);
    return {
      success: true,
      message: 'Lấy số dư điểm làm đề thành công',
      data,
    };
  }

  @Post('points/daily-claim')
  @ApiOperation({
    summary: 'Nhận / Reset 9 điểm làm đề hàng ngày (đủ làm 3 bài Cơ bản, hoặc 2 bài Trung bình, hoặc 1 bài Giỏi)',
  })
  async claimDailyExamPoints(@Req() req: any, @Body() dto: DailyClaimPointsDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.claimDailyExamPoints(userId, dto || {});
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @Post('points/start-exam')
  @ApiOperation({
    summary: 'Kiểm tra và trừ điểm khi bắt đầu làm đề thi (Cơ bản: -3đ, Trung bình: -4đ, Giỏi: -9đ)',
  })
  async startExamWithPoints(@Req() req: any, @Body() dto: StartExamWithPointsDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.startExamWithPoints(userId, dto);
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @Post('points/settle-submission')
  @ApiOperation({
    summary: 'Tính thưởng / phạt điểm sau khi làm đề xong (< 5đ: -1đ | 5 - 8.5đ: 0đ | 8.5 - 9.9đ: +1đ | 10đ: +2đ)',
  })
  async settleExamSubmissionPoints(@Req() req: any, @Body() dto: SettleExamPointsDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.settleExamSubmissionPoints(userId, dto, {
      evaluateAchievements: !dto.submissionId,
    });
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @Post('points/admin-adjust')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Dành riêng cho ADMIN: Điều chỉnh trực tiếp số điểm Tia Sáng và Ngọc Tri Thức của bản thân hoặc học sinh',
  })
  async adminAdjustPoints(@Req() req: any, @Body() dto: AdminAdjustPointsDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const userRole = authUser!.role;
    const userId = authUser!.id;

    const data = await this.examsService.adminAdjustPoints(userId, userRole, dto);
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @Get('points/admin-adjustments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Dành riêng cho SUPER_ADMIN: Tra cứu nhật ký bù / hoàn Tia Sáng & Ngọc Tri Thức (CSKH) kèm thống kê tổng hợp',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'currency', required: false, enum: ['ALL', 'TIA_SANG', 'NGOC_TRI_THUC'] })
  @ApiQuery({ name: 'direction', required: false, enum: ['ALL', 'CREDIT', 'DEBIT'] })
  async getAdminPointAdjustments(
    @Query('page') page = '1',
    @Query('limit') limit = '20',
    @Query('search') search?: string,
    @Query('userId') userId?: string,
    @Query('currency') currency?: string,
    @Query('direction') direction?: string,
  ) {
    const data = await this.examsService.getAdminPointAdjustments({
      page: parseInt(page, 10) || 1,
      limit: parseInt(limit, 10) || 20,
      search,
      userId,
      currency,
      direction,
    });
    return {
      success: true,
      message: 'Lấy nhật ký bù / hoàn điểm CSKH thành công',
      data,
    };
  }

  @Get('points/history')
  @ApiOperation({ summary: 'Lịch sử biến động điểm làm đề của học sinh (Phân trang)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'actionType', required: false })
  async getExamPointHistory(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
    @Query('actionType') actionType?: string,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.getExamPointHistory(
      userId,
      parseInt(page, 10),
      parseInt(limit, 10),
      actionType,
    );
    return {
      success: true,
      message: 'Lấy lịch sử điểm làm đề thành công',
      data,
    };
  }

  @Get('snapshots/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy chi tiết bài thi đã làm (Snapshot) để xem lại bài (Chống IDOR)' })
  @ApiResponse({ status: 200, description: 'Chi tiết bài thi snapshot' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Không phải chủ sở hữu bài thi' })
  async getSnapshotById(@Req() req: any, @Param('id') id: string) {
    const currentUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.getSnapshotById(id, currentUser!);
    return {
      success: true,
      message: 'Lấy snapshot bài thi thành công',
      data,
    };
  }

  @Get('history')
  @ApiOperation({ summary: 'Lấy danh sách lịch sử luyện đề của người dùng đang đăng nhập' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiResponse({ status: 200, description: 'Danh sách bài thi đã làm' })
  async getPracticeHistory(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '10',
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.getPracticeHistory(
      userId,
      parseInt(page, 10),
      parseInt(limit, 10),
    );
    return {
      success: true,
      data,
    };
  }

  @Post('sync-offline')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đồng bộ hàng đợi các bài thi làm khi mất mạng (Offline Sync)' })
  @ApiResponse({ status: 200, description: 'Đồng bộ thành công' })
  async syncOfflineSubmissions(@Req() req: any, @Body() dto: SyncOfflineSubmissionsDto) {
    const currentUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.syncOfflineSubmissions(currentUser!.id, dto);
    return {
      success: true,
      ...data,
    };
  }

  @Get('questions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Danh sách câu hỏi trong Ngân hàng đề (Chỉ Admin — phân trang & lọc)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'subject', required: false })
  @ApiQuery({ name: 'grade', required: false })
  @ApiQuery({ name: 'bloomLevel', required: false })
  @ApiQuery({ name: 'search', required: false })
  async listQuestions(
    @Query('page') page = '1',
    @Query('limit') limit = '20',
    @Query('subject') subject?: string,
    @Query('grade') grade?: string,
    @Query('bloomLevel') bloomLevel?: string,
    @Query('search') search?: string,
  ) {
    const data = await this.examsService.listQuestions({
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      subject,
      grade: grade ? parseInt(grade, 10) : undefined,
      bloomLevel,
      search,
    });
    return {
      success: true,
      data,
    };
  }

  @Post('questions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thêm câu hỏi mới vào Ngân hàng đề' })
  async createQuestion(@Body() body: any) {
    const data = await this.examsService.createQuestion(body);
    return {
      success: true,
      message: 'Tạo câu hỏi mới thành công',
      data,
    };
  }

  @Post('questions/by-ids')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lấy danh sách câu hỏi đã chỉnh sửa theo danh sách ID từ PostgreSQL' })
  async getQuestionsByIds(@Body() body: { ids?: string[] }) {
    const data = await this.examsService.getQuestionsByIds(
      Array.isArray(body?.ids) ? body.ids : [],
    );
    return {
      success: true,
      data,
    };
  }

  @Patch('questions/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật hoặc chỉnh sửa trực tiếp câu hỏi & câu trả lời trong Ngân hàng đề (PostgreSQL)' })
  async updateQuestion(@Param('id') id: string, @Body() body: any) {
    const data = await this.examsService.updateQuestion(id, body);
    return {
      success: true,
      message: 'Cập nhật câu hỏi và đáp án vào PostgreSQL thành công',
      data,
    };
  }

  @Post('questions/:id/direct-edit')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Chỉnh sửa trực tiếp câu hỏi / đáp án ngay trong phòng thi (dành cho Admin)' })
  async directEditQuestion(@Param('id') id: string, @Body() body: any) {
    const data = await this.examsService.updateQuestion(id, body);
    return {
      success: true,
      message: 'Đã lưu chỉnh sửa câu hỏi & đáp án vào PostgreSQL',
      data,
    };
  }

  @Delete('questions/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa câu hỏi khỏi Ngân hàng đề' })
  async deleteQuestion(@Param('id') id: string) {
    const data = await this.examsService.deleteQuestion(id);
    return {
      success: true,
      message: 'Xóa câu hỏi thành công',
      data,
    };
  }

  @Get('templates')
  @ApiOperation({ summary: 'Danh sách bộ đề thi mẫu (Exam Templates)' })
  async listTemplates() {
    const data = await this.examsService.listTemplates();
    return {
      success: true,
      data,
    };
  }

  // ==========================================================================
  // HỒ SƠ KIẾN THỨC & LỘ TRÌNH HỌC TẬP CÁ NHÂN HÓA (POSTGRESQL + PRISMA)
  // ==========================================================================

  @Get('knowledge-profile')
  @ApiOperation({
    summary:
      'Lấy Hồ sơ Kiến thức & Bản đồ Lỗ hổng của học sinh (tự động tổng hợp từ các bài thi đã nộp trong PostgreSQL)',
  })
  @ApiQuery({ name: 'subject', required: false, example: 'toan-hoc' })
  @ApiQuery({ name: 'grade', required: false, example: 12 })
  async getKnowledgeProfile(
    @Req() req: any,
    @Query('subject') subject?: string,
    @Query('grade') grade?: string,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.getKnowledgeProfile(
      userId,
      subject,
      grade ? parseInt(grade, 10) : 12,
    );
    return {
      success: true,
      message: 'Lấy hồ sơ kiến thức và bản đồ lỗ hổng thành công',
      data,
    };
  }

  @Get('personalized-roadmap')
  @ApiOperation({
    summary:
      'Lấy Lộ trình Học tập Cá nhân hóa 3 Chặng của học sinh dựa trên tỉ lệ đúng/sai & cấp độ Bloom',
  })
  @ApiQuery({ name: 'subject', required: false, example: 'toan-hoc' })
  @ApiQuery({ name: 'grade', required: false, example: 12 })
  async getPersonalizedRoadmap(
    @Req() req: any,
    @Query('subject') subject?: string,
    @Query('grade') grade?: string,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.getPersonalizedRoadmap(
      userId,
      subject,
      grade ? parseInt(grade, 10) : 12,
    );
    return {
      success: true,
      message: 'Lấy lộ trình cá nhân hóa thành công',
      data,
    };
  }

  @Post('remediation-submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Nộp kết quả bài Luyện bù biến thể (Remediation), cộng điểm phục hồi năng lực và cập nhật lộ trình cá nhân hóa',
  })
  async submitRemediationResult(@Req() req: any, @Body() dto: SubmitRemediationDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.submitRemediationResult(userId, dto);
    return {
      success: true,
      message: 'Đã lưu kết quả luyện bù và cập nhật hồ sơ năng lực thành công',
      data,
    };
  }

  @Post('quick-drill-behavior')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Lưu lịch sử hành vi khi Luyện lại nhanh 3 câu cùng dạng (Không tính điểm học vụ, gắn Tag đặc biệt đánh giá Tinh thần học tập & Trí thông minh để thiết kế lại lộ trình)',
  })
  async recordQuickDrillBehavior(
    @Req() req: any,
    @Body() dto: RecordQuickDrillBehaviorDto,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.recordQuickDrillBehavior(userId, dto);
    return {
      success: true,
      message: 'Đã lưu lịch sử hành vi luyện tập và cập nhật lộ trình cá nhân hóa',
      data,
    };
  }

  @Get('behavior-history')
  @ApiOperation({
    summary:
      'Lấy lịch sử hành vi luyện lại 3 câu cùng dạng và đánh giá Tinh thần học tập & Trí thông minh từ PostgreSQL',
  })
  @ApiQuery({ name: 'subject', required: false, example: 'toan-hoc' })
  @ApiQuery({ name: 'grade', required: false, example: 12 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  async getBehaviorHistory(
    @Req() req: any,
    @Query('subject') subject?: string,
    @Query('grade') grade?: string,
    @Query('limit') limit?: string,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.getBehaviorHistory(
      userId,
      subject,
      grade ? parseInt(grade, 10) : undefined,
      limit ? parseInt(limit, 10) : 20,
    );
    return {
      success: true,
      message: 'Lấy lịch sử hành vi học tập thành công',
      data,
    };
  }

  // ==========================================================================
  // LỘ TRÌNH CHƯƠNG KIỂU DUOLINGO (3 VƯƠNG MIỆN ⭐ & TÁCH TOÁN SỐ / HÌNH)
  // ==========================================================================

  @Get('diagnostic-status')
  @ApiOperation({
    summary: 'Kiểm tra trạng thái bài Test Đánh giá năng lực bắt buộc theo (subject, grade)',
  })
  @ApiQuery({ name: 'subject', required: false, example: 'toan-hoc' })
  @ApiQuery({ name: 'grade', required: false, example: '12' })
  async getDiagnosticStatus(
    @Req() req: any,
    @Query('subject') subject?: string,
    @Query('grade') grade?: string,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const userRole = authUser?.role;
    const parsedGrade = grade ? Number(grade) : undefined;
    const data = await this.examsService.getDiagnosticStatus(
      userId,
      subject,
      parsedGrade,
      userRole,
    );
    return {
      success: true,
      message: 'Lấy trạng thái đánh giá năng lực thành công',
      data,
    };
  }

  @Get('chapter-roadmap')
  @ApiOperation({
    summary:
      'Lấy bản đồ lộ trình từng chương kiểu Duolingo (Tách Toán Số & Toán Hình, Lớp 10-11-12, Học kỳ thời gian thực & 3 Vương miện)',
  })
  @ApiQuery({ name: 'subject', required: false, example: 'toan-hoc' })
  @ApiQuery({ name: 'grade', required: false, example: 10 })
  async getChapterRoadmap(
    @Req() req: any,
    @Query('subject') subject?: string,
    @Query('grade') grade?: string,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || req.user?.id || null;
    const parsedGrade = grade ? parseInt(grade, 10) : undefined;
    const data = await this.examsService.getChapterRoadmap(
      userId,
      subject,
      parsedGrade,
    );
    return {
      success: true,
      message: 'Lấy lộ trình chương kiểu Duolingo thành công',
      data,
    };
  }

  @Post('chapter-roadmap/jump')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Mở khóa nhảy cóc tới chương học sinh đang học thực tế trên lớp',
  })
  async unlockChapterJump(@Req() req: any, @Body() dto: UnlockChapterJumpDto) {
    const currentUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.unlockChapterJump(currentUser!.id, dto);
    return {
      success: true,
      message: 'Đã mở khóa chương thành công',
      data,
    };
  }

  @Post('sync-guest-onboarding')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Đồng bộ Tên, Lớp đang học và Chương đã làm thử của Khách sang PostgreSQL ngay sau khi đăng nhập',
  })
  async syncGuestOnboarding(@Req() req: any, @Body() dto: SyncGuestOnboardingDto) {
    const currentUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.syncGuestOnboarding(currentUser!.id, dto);
    return {
      success: true,
      message: 'Đã đồng bộ thông tin lớp học và tiến độ làm thử vào tài khoản',
      data,
    };
  }

  // ==========================================================================
  // BÁO CÁO SAI SÓT CÂU HỎI TỪ PHÒNG THI (QUESTION BUG REPORTS - POSTGRESQL)
  // ==========================================================================

  @Post('question-reports')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Học sinh gửi báo cáo sai sót câu hỏi cho Ban Khảo thí' })
  @ApiResponse({ status: 201, description: 'Gửi báo cáo sai sót câu hỏi thành công' })
  async createQuestionBugReport(@Req() req: any, @Body() dto: CreateQuestionBugReportDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const data = await this.examsService.createQuestionBugReport(authUser, dto);
    return {
      success: true,
      message: 'Đã gửi báo cáo sai sót câu hỏi cho Ban Khảo thí thành công!',
      data,
    };
  }

  @Get('question-reports')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Danh sách báo cáo sai sót câu hỏi (Admin)' })
  @ApiQuery({ name: 'status', required: false, enum: ['ALL', 'PENDING', 'RESOLVED'] })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 100 })
  async listQuestionBugReports(
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '100',
  ) {
    const data = await this.examsService.listQuestionBugReports({
      status,
      search,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
    });
    return {
      success: true,
      data,
    };
  }

  @Patch('question-reports/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin đánh dấu đã xử lý hoặc mở lại báo cáo câu hỏi' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái báo cáo thành công' })
  async updateQuestionBugReportStatus(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateQuestionBugReportStatusDto,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.updateQuestionBugReportStatus(id, authUser, dto);
    return {
      success: true,
      message:
        dto.status === 'RESOLVED'
          ? 'Đã đánh dấu báo cáo là đã xử lý!'
          : 'Đã mở lại báo cáo để kiểm tra thêm!',
      data,
    };
  }

  @Delete('question-reports/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa báo cáo sai sót câu hỏi' })
  @ApiResponse({ status: 200, description: 'Xóa báo cáo thành công' })
  async deleteQuestionBugReport(@Req() req: any, @Param('id') id: string) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, true);
    const data = await this.examsService.deleteQuestionBugReport(id, authUser);
    return {
      success: true,
      message: 'Đã xóa báo cáo sai sót câu hỏi thành công!',
      data,
    };
  }
}

@ApiTags('Exam Points System (Hệ thống Điểm làm đề thi)')
@Controller('points')
export class ExamPointsController {
  constructor(private readonly examsService: ExamsService) {}

  @Get('rules')
  @ApiOperation({
    summary: 'Quy tắc điểm làm đề: 9đ/ngày (3 Cơ bản / 2 Trung bình / 1 Giỏi), <5đ: -1đ, 5-8.5đ: 0đ, 8.5-9.9đ: +1đ, 10đ: +2đ',
  })
  async getRules() {
    return {
      success: true,
      message: 'Lấy quy tắc hệ thống điểm làm đề thành công',
      data: this.examsService.getExamPointsRules(),
    };
  }

  @Get('balance')
  @ApiOperation({ summary: 'Lấy số dư điểm làm đề hôm nay & hạn mức bài thi theo từng cấp độ' })
  async getBalance(@Req() req: any) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.getExamPointBalance(userId);
    return {
      success: true,
      message: 'Lấy số dư điểm làm đề thành công',
      data,
    };
  }

  @Post('daily-claim')
  @ApiOperation({ summary: 'Phát / Reset 9 điểm làm đề hàng ngày' })
  async claimDaily(@Req() req: any, @Body() dto: DailyClaimPointsDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.claimDailyExamPoints(userId, dto || {});
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @Post('start-exam')
  @ApiOperation({ summary: 'Kiểm tra và trừ điểm khi bắt đầu làm đề (Cơ bản: -3đ, Trung bình: -4đ, Giỏi: -9đ)' })
  async startExam(@Req() req: any, @Body() dto: StartExamWithPointsDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.startExamWithPoints(userId, dto);
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @Post('settle-submission')
  @ApiOperation({ summary: 'Tính thưởng / phạt điểm sau khi hoàn thành đề (< 5đ: -1đ | 5 - 8.5đ: 0đ | 8.5 - 9.9đ: +1đ | 10đ: +2đ)' })
  async settleSubmission(@Req() req: any, @Body() dto: SettleExamPointsDto) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.settleExamSubmissionPoints(userId, dto, {
      evaluateAchievements: !dto.submissionId,
    });
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @Get('history')
  @ApiOperation({ summary: 'Lịch sử biến động điểm làm đề' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'actionType', required: false })
  async getHistory(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
    @Query('actionType') actionType?: string,
  ) {
    const authUser = await this.examsService.resolveAuthenticatedUser(req, false);
    const userId = authUser?.id || null;
    const data = await this.examsService.getExamPointHistory(
      userId,
      parseInt(page, 10),
      parseInt(limit, 10),
      actionType,
    );
    return {
      success: true,
      message: 'Lấy lịch sử điểm làm đề thành công',
      data,
    };
  }
}


