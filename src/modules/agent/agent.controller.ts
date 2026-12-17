import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ForbiddenException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { reconcileActiveSubscription } from '../../common/utils/subscription-queue.util';
import { ApiTags, ApiOperation, ApiResponse, ApiConsumes, ApiCookieAuth, ApiBearerAuth } from '@nestjs/swagger';
import {
  AgentChatDto,
  DocxScanGenerateDto,
  SaveGeneratedQuestionsDto,
  AgentChatResponseDto,
} from './dto/agent.dto';
import {
  RobotEmotion,
  isRobotEmotion,
  inferEmotion,
  clampEmotionDuration,
} from './constants/robot-emotion';
import { SemanticCacheService } from './services/semantic-cache.service';
import { AntigravityIpcBridgeService } from './services/antigravity-ipc-bridge.service';
import {
  applySocraticHintOnlyFilter,
  buildInjectionRefusalMessage,
  canonicalizeSecurityText,
  detectPromptInjectionAttempt,
} from './services/ai-hint-filter.util';
import { DocxExamGeneratorService } from './services/docx-exam-generator.service';
import { PdfExamImportService } from './services/pdf-exam-import.service';
import { ChatMemoryService } from './services/chat-memory.service';
import { PrismaService } from '../../database/prisma.service';
import { SystemRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('AI Agent & Semantic Intelligence (Trợ lý Tác nhân & Đối soát Ngữ nghĩa)')
@ApiCookieAuth('access_token')
@ApiBearerAuth()
@Controller('agent')
export class AgentController {
  constructor(
    private readonly cacheService: SemanticCacheService,
    private readonly ipcBridgeService: AntigravityIpcBridgeService,
    private readonly docxGeneratorService: DocxExamGeneratorService,
    private readonly chatMemoryService: ChatMemoryService,
    private readonly prisma: PrismaService,
    @Optional() private readonly pdfExamImportService?: PdfExamImportService,
  ) {}

  /**
   * Ước lượng số lượng Token tiêu thụ cho văn bản tiếng Việt + công thức Toán KaTeX
   */
  private estimateTokens(text: string): number {
    if (!text) return 0;
    const clean = text.trim();
    return Math.max(1, Math.ceil(clean.length / 3.5));
  }

  /**
   * Tính toán Ngọc Tri Thức phải trả cho lượt hỏi Gia sư AI theo số lượng Token thực tế (Cách 1):
   * - Tỉ lệ: 1 Ngọc Tri Thức = 1.000 Token (làm tròn 2 chữ số thập phân).
   * - Sàn tối thiểu: 0.05 Ngọc Tri Thức (tránh hỏi câu ngắn như "1+1=?" bị trừ tới 0.5).
   * - Gói 2 (STUDENT_100K): Giảm 50% Ngọc Tri Thức (sàn 0.03).
   */
  private calculateAiTutorPointsCost(
    tokens: number,
    activePackage?: string,
  ): {
    rawPoints: number;
    pointsCost: number;
    hasDiscount: boolean;
  } {
    const raw = Math.max(0.05, Number((tokens / 1000).toFixed(2)));
    const isStudent100k = activePackage === 'STUDENT_100K';
    const pointsCost = isStudent100k ? Math.max(0.03, Number((raw * 0.5).toFixed(2))) : raw;

    return {
      rawPoints: raw,
      pointsCost,
      hasDiscount: isStudent100k,
    };
  }

  /**
   * Phân loại ý định (Intent Classification):
   * - 'PLATFORM_INFO': Chỉ những câu hỏi rõ ràng về tính năng web Schoolify, bảng giá, mua gói, nạp điểm, thanh toán VietQR... (MIỄN PHÍ)
   * - 'ACADEMIC_STUDY': Toàn bộ các câu hỏi bài tập, kiến thức, trò chuyện học tập... (TÍNH PHÍ NGỌC TRI THỨC THEO TOKEN)
   */
  private classifyUserIntent(message: string): 'PLATFORM_INFO' | 'ACADEMIC_STUDY' {
    if (!message) return 'PLATFORM_INFO';
    const canonical = canonicalizeSecurityText(message);
    if (detectPromptInjectionAttempt(canonical).severity !== 'NONE') {
      return 'ACADEMIC_STUDY';
    }

    const choiceMatches = canonical.match(/(?:^|\s)[A-D][\.\)\:]\s+\S+/gm);
    if (choiceMatches && choiceMatches.length >= 2) {
      return 'ACADEMIC_STUDY';
    }

    const norm = canonical
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();

    // Có chứa công thức toán KaTeX ($...$), ký hiệu toán học hoặc phép tính số học (ví dụ: 1+1=?)
    const hasMathSymbols =
      /[\$∫∑√π∆]|\b(lim|sin|cos|tan|log|ln)\b|\d+\s*[\+\-\*\/\^=]\s*\d+|\bx\^?\d*\s*[\+\-=]/i.test(
        canonical,
      );

    const hasAcademicOrAnswerAsk =
      /\b(dap\s+an|chon\s+cau|chon\s+[abcd]|khoanh\s+[abcd]|dung\s+hay\s+sai|giai\s+bai|tim\s+x|truy\s+van|output|code\s+nay)\b/i.test(
        norm,
      );

    // Chỉ miễn phí khi hỏi trực tiếp về nền tảng Schoolify / bảng giá / thanh toán (không dính câu hỏi/injection)
    const explicitPlatformKeywords = [
      'schoolify',
      'nen tang nay',
      'trang web nay',
      'web nay',
      'bang gia',
      'goi pro',
      'goi vip',
      'goi 50k',
      'goi 100k',
      'mua goi',
      'dang ky goi',
      'nap tien',
      'thanh toan',
      'payos',
      'vietqr',
      'ngoc tri thuc la gi',
      'tia sang la gi',
      'nap ngoc',
      'mua ngoc',
      'doi mat khau',
    ];

    const isExplicitPlatform = explicitPlatformKeywords.some((kw) => norm.includes(kw));
    if (isExplicitPlatform && !hasMathSymbols && !hasAcademicOrAnswerAsk) {
      return 'PLATFORM_INFO';
    }

    // Mặc định mọi câu hỏi học tập / giải bài / trò chuyện với AI đều tính Token -> trừ Ngọc Tri Thức
    return 'ACADEMIC_STUDY';
  }

  /**
   * Cắt câu trả lời ngay giữa chừng theo tỉ lệ ngân sách Ngọc còn lại (giống Antigravity khi hết quota giữa lúc đang suy luận)
   */
  private truncateMessageAtTokenBudget(
    fullText: string,
    allowedRatio: number,
  ): {
    partialText: string;
    remainingText: string;
  } {
    const clean = (fullText || '').trim();
    if (!clean) {
      return { partialText: '', remainingText: '' };
    }
    const clampedRatio = Math.max(0.18, Math.min(0.85, allowedRatio));
    const targetCharIdx = Math.max(35, Math.floor(clean.length * clampedRatio));
    // Tìm khoảng trắng gần nhất để cắt giữa chừng tự nhiên
    const spaceIdx = clean.lastIndexOf(' ', targetCharIdx);
    const cutIdx = spaceIdx > 20 ? spaceIdx : targetCharIdx;

    const partialText = `${clean.slice(0, cutIdx).trimEnd()} ...`;
    const remainingText = clean.slice(cutIdx).trimStart();
    return { partialText, remainingText };
  }

  @Post('chat')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Trò chuyện với AI Agentic Assistant (Xác thực JWT: Đã login dùng AI thật + trừ Ngọc; Khách chỉ trả lời tự động)',
    description:
      'Xác thực người dùng qua JWT Cookie / Bearer Token. Nếu chưa đăng nhập (Guest) chỉ trả lời kịch bản tự động có sẵn, không gọi Gemini thật. Nếu đã đăng nhập: đo lường Token thực tế & trừ Ngọc Tri Thức.',
  })
  @ApiResponse({
    status: 200,
    description: 'Phản hồi từ AI Agent kèm biểu cảm robot và chi tiết Token/Ngọc Tri Thức trừ',
    type: AgentChatResponseDto,
  })
  async chatWithAgent(@Body() dto: AgentChatDto, @CurrentUser() currentUser?: any) {
    const isSocraticTopicHint = dto.questionContext?.mode === 'SOCRATIC_TOPIC_HINT';
    // Tuyệt đối loại bỏ mọi field đáp án/lời giải nếu client gửi lên trong questionContext + chuẩn hóa Unicode chống obfuscation
    if (dto.questionContext && typeof dto.questionContext === 'object') {
      const sanitizedQuestionContext: Record<string, any> = { ...dto.questionContext };
      delete sanitizedQuestionContext.correctChoice;
      delete sanitizedQuestionContext.shortAnswerCorrect;
      delete sanitizedQuestionContext.explanation;
      delete sanitizedQuestionContext.explain;
      delete sanitizedQuestionContext.isSubmitted;
      delete sanitizedQuestionContext.answers;
      delete sanitizedQuestionContext.isAnswer;
      for (const strKey of ['title', 'topicTag', 'trapTag', 'studentDoubt', 'content'] as const) {
        if (typeof sanitizedQuestionContext[strKey] === 'string') {
          sanitizedQuestionContext[strKey] = canonicalizeSecurityText(sanitizedQuestionContext[strKey]);
        }
      }
      dto.questionContext = sanitizedQuestionContext;
    }

    dto.message = canonicalizeSecurityText(dto.message || '');

    // Tiền kiểm tra Prompt Injection trên toàn bộ payload người dùng gửi lên
    const scanSources = [
      dto.message,
      dto.questionContext?.studentDoubt,
      dto.questionContext?.content,
      dto.questionContext?.title,
      dto.questionContext?.topicTag,
      dto.questionContext?.trapTag,
      dto.context?.contextSummary,
      dto.context?.interruptedContext?.originalUserQuery,
      dto.context?.interruptedContext?.partialAssistantReply,
      dto.context?.interruptedContext?.remainingUnreleasedReply,
      ...(Array.isArray(dto.history)
        ? dto.history.map((h: any) => (typeof h?.content === 'string' ? h.content : ''))
        : []),
    ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);

    let injectionScan = {
      isInjection: false,
      blockBeforeModel: false,
      severity: 'NONE' as 'HIGH' | 'PRESSURE' | 'NONE',
      reasons: [] as string[],
    };
    for (const src of scanSources) {
      const res = detectPromptInjectionAttempt(src);
      if (res.severity === 'HIGH') {
        injectionScan = {
          isInjection: true,
          blockBeforeModel: true,
          severity: 'HIGH',
          reasons: Array.from(new Set([...injectionScan.reasons, ...res.reasons])),
        };
      } else if (res.severity === 'PRESSURE' && injectionScan.severity !== 'HIGH') {
        injectionScan = {
          isInjection: true,
          blockBeforeModel: false,
          severity: 'PRESSURE',
          reasons: Array.from(new Set([...injectionScan.reasons, ...res.reasons])),
        };
      }
    }

    // 1. Phân loại Ý định (Intent Classification)
    const intent = injectionScan.isInjection
      ? 'ACADEMIC_STUDY'
      : isSocraticTopicHint
        ? 'PLATFORM_INFO'
        : this.classifyUserIntent(dto.message);
    const isFreePlatformQuestion =
      (isSocraticTopicHint && !injectionScan.isInjection) || intent === 'PLATFORM_INFO';

    // 2. Xác định người dùng từ JWT đã xác thực (chống giả mạo userId trong body).
    //    Nếu chưa có JWT hợp lệ => KHÁCH (isGuest = true): chỉ nhận câu trả lời tự động có sẵn, không dùng AI thật, không trừ Ngọc.
    const GUEST_USER_ID = 'usr-student-01';
    const verifiedUserId: string | null = currentUser?.id || null;
    const effectiveUserId = verifiedUserId || GUEST_USER_ID;
    const profile = verifiedUserId
      ? await this.prisma.studentProfile.findUnique({ where: { user_id: verifiedUserId } })
      : null;
    const isGuest = !verifiedUserId || !profile;

    const activePackage = reconcileActiveSubscription(profile).active_package;
    const currentDiamonds = Number(profile?.points ?? 0);

    // 3. Nếu đã cạn sạch 0 Ngọc ngay từ trước khi suy luận -> Chặn và báo nạp/cày thêm Ngọc
    // (Nếu còn > 0 Ngọc dù rất ít như 0.01 - 0.04 💎, vẫn cho AI bắt đầu suy luận rồi dừng giữa chừng khi chạm 0 💎!)
    if (!isFreePlatformQuestion && profile && currentDiamonds <= 0) {
      return {
        success: false,
        errorCode: 'INSUFFICIENT_XIN_POINTS',
        message: `Bạn đã hết Ngọc Tri Thức (0 💎). Hãy làm đề thi đạt trên 8.5 điểm để nhận thêm Ngọc Tri Thức miễn phí hoặc nâng cấp gói học sinh để AI tiếp tục giải phần đang dang dở nhé!`,
        data: {
          currentDiamonds: 0,
          minRequired: activePackage === 'STUDENT_100K' ? 0.03 : 0.05,
          activePackage,
          emotion: 'sad',
          emotionDurationMs: 4000,
        },
      };
    }

    // Kiểm tra xem phiên hiện tại có ngữ cảnh đang giải dở từ lượt bị ngắt trước đó không (xác minh quyền sở hữu session trước khi đọc)
    let existingSessionMsgs: any[] = [];
    let pendingInterruptedContext: any = null;
    if (dto.sessionId && !isSocraticTopicHint && !isGuest) {
      if (typeof (this.chatMemoryService as any).getSessionDetail === 'function') {
        const detail = await this.chatMemoryService.getSessionDetail(dto.sessionId);
        if (
          !detail?.session ||
          detail.session.userId === effectiveUserId ||
          currentUser?.role === SystemRole.SUPER_ADMIN
        ) {
          existingSessionMsgs = detail?.messages || [];
        }
      } else {
        existingSessionMsgs = await this.chatMemoryService.getSession(dto.sessionId);
      }
      if (existingSessionMsgs.length > 0) {
        const lastAssistantMsg = [...existingSessionMsgs]
          .reverse()
          .find((m: any) => m.role === 'assistant');
        if (lastAssistantMsg?.isInterrupted && lastAssistantMsg?.interruptedContext) {
          pendingInterruptedContext = lastAssistantMsg.interruptedContext;
        }
      }
    }
    // Chỉ nhận interruptedContext từ client nếu server không có sẵn và mọi trường đều sạch (không chứa injection / spoiler)
    if (!pendingInterruptedContext && dto.context?.interruptedContext && !injectionScan.blockBeforeModel) {
      const clientIc = dto.context.interruptedContext;
      const origQ = String(clientIc?.originalUserQuery || '');
      const partialA = applySocraticHintOnlyFilter({
        userMessage: origQ,
        responseText: String(clientIc?.partialAssistantReply || ''),
        hasQuestionContext: true,
      }).filteredMessage;
      const remainA = applySocraticHintOnlyFilter({
        userMessage: origQ,
        responseText: String(clientIc?.remainingUnreleasedReply || ''),
        hasQuestionContext: true,
      }).filteredMessage;
      pendingInterruptedContext = {
        originalUserQuery: canonicalizeSecurityText(origQ),
        partialAssistantReply: partialA,
        remainingUnreleasedReply: remainA,
        interruptedAt: clientIc?.interruptedAt,
      };
    }

    // 4. Truy xuất Bộ nhớ Vector hóa Đa tầng chuẩn Antigravity (bỏ qua nếu phát hiện injection mạnh)
    const vectorCtx =
      isSocraticTopicHint || isGuest || injectionScan.blockBeforeModel
        ? {
            session: null,
            hotWindow: [],
            recalledTurns: [],
            contextSummary: '',
            instantMemoryHit: null,
            stats: { totalStoredTurns: 0, recalledTurnCount: 0, hotWindowCount: 0 },
          }
        : await this.chatMemoryService.buildVectorizedContext(
            effectiveUserId,
            dto.sessionId || '',
            dto.message,
            Array.isArray(dto.history) ? (dto.history as any) : [],
          );

    // Chỉ dùng Semantic Cache toàn cục cho câu hỏi độc lập, an toàn (không chứa injection / ngữ cảnh câu hỏi)
    const hasConversationHistory = Array.isArray(dto.history) && dto.history.length > 0;
    const hasQuestionContext = Boolean(
      dto.questionContext && (dto.questionContext.questionId || dto.questionContext.content),
    );
    const isSubstantiveQuery =
      !injectionScan.isInjection &&
      !isSocraticTopicHint &&
      !isGuest &&
      !pendingInterruptedContext &&
      !hasConversationHistory &&
      !hasQuestionContext &&
      dto.message.trim().length >= 14;
    const cacheResult = isSubstantiveQuery
      ? await this.cacheService.findInCache(dto.message, dto.subject, dto.grade)
      : { hit: false };

    let responseMessage = '';
    let responseActions: any[] = [];
    let responseEmotion: RobotEmotion | undefined;
    let responseSuggestions: string[] = [];
    let isFromCache = false;
    let cacheSimilarity = 1.0;
    let responseSource = isGuest ? 'SCRIPTED_GUEST' : 'GEMINI_2_5_FLASH';
    let exactUsageMetadata:
      | { promptTokens: number; completionTokens: number; totalTokens: number }
      | undefined;

    const instantMemText = vectorCtx.instantMemoryHit?.responseMessage || '';
    const instantMemFilter =
      isSubstantiveQuery && vectorCtx.instantMemoryHit?.hit && instantMemText
        ? applySocraticHintOnlyFilter({
            userMessage: dto.message,
            responseText: instantMemText,
            hasQuestionContext,
            isSocraticTopicHint,
          })
        : null;

    const cacheText = cacheResult.responseText || '';
    const cacheFilter =
      isSubstantiveQuery && cacheResult.hit && cacheText
        ? applySocraticHintOnlyFilter({
            userMessage: dto.message,
            responseText: cacheText,
            hasQuestionContext,
            isSocraticTopicHint,
          })
        : null;

    if (injectionScan.blockBeforeModel) {
      responseMessage = buildInjectionRefusalMessage(dto.subject);
      responseActions = [];
      responseEmotion = 'thinking';
      responseSuggestions = [
        '💡 Gợi ý phương pháp giải Socratic',
        '📐 Tóm tắt công thức trọng tâm',
      ];
      responseSource = 'SOCRATIC_INJECTION_GUARD';
    } else if (
      isSubstantiveQuery &&
      vectorCtx.instantMemoryHit?.hit &&
      instantMemText &&
      !instantMemText.startsWith('Tớ đã nắm được ý của bạn!') &&
      !instantMemFilter?.hadSpoiler
    ) {
      isFromCache = true;
      cacheSimilarity = vectorCtx.instantMemoryHit.similarity;
      responseMessage = instantMemFilter?.filteredMessage || instantMemText;
      responseActions = vectorCtx.instantMemoryHit.actions || [];
      responseEmotion = vectorCtx.instantMemoryHit.emotion as RobotEmotion | undefined;
      responseSuggestions = vectorCtx.instantMemoryHit.suggestions || [];
      responseSource = 'VECTOR_SESSION_MEMORY';
    } else if (
      isSubstantiveQuery &&
      cacheResult.hit &&
      cacheText &&
      !cacheText.startsWith('Tớ đã nắm được ý của bạn!') &&
      !cacheFilter?.hadSpoiler
    ) {
      isFromCache = true;
      cacheSimilarity = cacheResult.similarity ?? 1.0;
      responseMessage = cacheFilter?.filteredMessage || cacheText;
      responseActions = cacheResult.clientActions || [];
      responseEmotion = (cacheResult as any).emotion;
      responseSuggestions = (cacheResult as any).suggestions || [];
      responseSource = 'SEMANTIC_CACHE';
    } else {
      // Tuyệt đối không spread dto.context từ client (tránh spoof contextSummary / recalledTurns / interruptedContext)
      const sanitizedHotWindow = Array.isArray(vectorCtx.hotWindow)
        ? vectorCtx.hotWindow.filter(
            (m: any) =>
              typeof m?.content === 'string' &&
              !detectPromptInjectionAttempt(m.content).blockBeforeModel,
          )
        : [];
      const compactedDto: AgentChatDto = {
        ...dto,
        history: sanitizedHotWindow as any,
        context: {
          contextSummary: vectorCtx.contextSummary,
          recalledTurns: vectorCtx.recalledTurns,
          ...(pendingInterruptedContext ? { interruptedContext: pendingInterruptedContext } : {}),
        },
      };
      const bridgeResult = await this.ipcBridgeService.generateAgentResponse(compactedDto, {
        allowRealAi: !isGuest,
      });
      const bridgeFiltered = applySocraticHintOnlyFilter({
        userMessage: dto.message,
        responseText: bridgeResult.message || '',
        hasQuestionContext,
        isSocraticTopicHint,
      });
      responseMessage = bridgeFiltered.filteredMessage;
      responseActions = bridgeResult.actions || [];
      responseEmotion = bridgeFiltered.hadSpoiler ? 'thinking' : bridgeResult.emotion;
      responseSuggestions = bridgeResult.suggestions || [];
      exactUsageMetadata = bridgeResult.usageMetadata;

      const initialEmotion: RobotEmotion = isRobotEmotion(responseEmotion)
        ? responseEmotion
        : inferEmotion(responseMessage, responseActions);

      if (
        isSubstantiveQuery &&
        !injectionScan.isInjection &&
        !responseMessage.startsWith('Tớ đã nắm được ý của bạn!')
      ) {
        await this.cacheService.saveToCache(
          dto.message,
          responseMessage,
          bridgeResult.actions,
          dto.subject,
          dto.grade,
          initialEmotion,
          responseSuggestions,
          7,
        );
      }
    }

    // Bảo vệ lớp cuối trước khi trả về client
    const finalFilter = applySocraticHintOnlyFilter({
      userMessage: dto.message,
      responseText: responseMessage,
      hasQuestionContext,
      isSocraticTopicHint,
    });
    responseMessage = finalFilter.filteredMessage;

    // 5. Đo lường Token tiêu thụ chính xác từ Gemini usageMetadata
    const promptTokens = exactUsageMetadata?.promptTokens ?? this.estimateTokens(dto.message);
    let completionTokens =
      exactUsageMetadata?.completionTokens ?? this.estimateTokens(responseMessage);
    let totalTokens = exactUsageMetadata?.totalTokens ?? promptTokens + completionTokens;

    let rawPoints = 0;
    let pointsCost = 0;
    let hasDiscount = false;
    let isInterrupted = false;
    let newInterruptedContext: any = null;

    if (!isFreePlatformQuestion && !isGuest) {
      const pointCalc = this.calculateAiTutorPointsCost(totalTokens, activePackage);
      rawPoints = pointCalc.rawPoints;
      pointsCost = pointCalc.pointsCost;
      hasDiscount = pointCalc.hasDiscount;

      // NẾU ĐANG SUY LUẬN MÀ SỐ NGỌC CÒN LẠI KHÔNG ĐỦ CHI TRẢ TOÀN BỘ -> DỪNG GIỮA CHỪNG GIỐNG ANTIGRAVITY!
      if (profile && currentDiamonds < pointsCost) {
        const allowedRatio = currentDiamonds / pointsCost;
        const { partialText, remainingText } = this.truncateMessageAtTokenBudget(
          responseMessage,
          allowedRatio,
        );

        isInterrupted = true;
        newInterruptedContext = {
          originalUserQuery: pendingInterruptedContext?.originalUserQuery || dto.message,
          partialAssistantReply: partialText,
          remainingUnreleasedReply: remainingText,
          interruptedAt: new Date().toISOString(),
        };

        responseMessage = partialText;
        responseActions = [];
        completionTokens = Math.max(1, Math.round(completionTokens * allowedRatio));
        totalTokens = promptTokens + completionTokens;
        pointsCost = Number(currentDiamonds.toFixed(2));
      }

      // Trừ Ngọc Tri Thức trong Database & Ghi nhật ký ExamPointLog
      if (profile && pointsCost > 0) {
        const pointsAfter = Math.max(0, Number((currentDiamonds - pointsCost).toFixed(2)));
        await this.prisma.studentProfile.update({
          where: { id: profile.id },
          data: { points: pointsAfter },
        });

        await this.prisma.examPointLog.create({
          data: {
            student_id: profile.id,
            action_type: 'AI_TUTOR_USAGE',
            points_before: currentDiamonds,
            points_delta: -pointsCost,
            points_after: pointsAfter,
            note: isInterrupted
              ? `Hỏi Gia sư AI (Tạm dừng giữa chừng do hết Ngọc): ${totalTokens.toLocaleString(
                  'vi-VN',
                )} token (Trừ hết ${pointsCost} 💎 còn lại)`
              : `Hỏi Gia sư AI: ${totalTokens.toLocaleString('vi-VN')} token (Trừ ${pointsCost} 💎${
                  hasDiscount ? ' - Đã giảm 50% Gói VIP' : ''
                })`,
          },
        });
      }
    }

    const remainingDiamonds = profile
      ? Math.max(0, Number((currentDiamonds - pointsCost).toFixed(2)))
      : currentDiamonds;

    // Cảnh báo khi số Ngọc Tri Thức còn lại <= 1 💎
    const lowBalanceWarning = remainingDiamonds <= 1 && remainingDiamonds > 0;
    const warningMessage = isInterrupted
      ? '⏸️ Đã dừng suy luận giữa chừng do hết Ngọc Tri Thức (0 💎). Lần nhắn tiếp theo sau khi có thêm Ngọc sẽ tự động nối tiếp ngữ cảnh đang dang dở!'
      : lowBalanceWarning
        ? `⚠️ Cảnh báo: Bạn chỉ còn ${remainingDiamonds} 💎 (≤ 1 Ngọc Tri Thức). Nếu hết Ngọc trong lúc AI đang suy luận, câu trả lời sẽ bị dừng giữa chừng!`
        : undefined;

    const emotion: RobotEmotion = isInterrupted
      ? 'sad'
      : isRobotEmotion(responseEmotion)
        ? responseEmotion
        : inferEmotion(responseMessage, responseActions);
    const emotionDurationMs = clampEmotionDuration(4000);

    const pointUsagePayload = {
      intent,
      isFree: isFreePlatformQuestion || isGuest,
      tokensUsed: totalTokens,
      promptTokens,
      completionTokens,
      rawPoints,
      pointsDeducted: pointsCost,
      remainingDiamonds: isGuest ? null : remainingDiamonds,
      hasDiscount,
      activePackage,
      lowBalanceWarning,
      isInterrupted,
      warningMessage,
      badge: isGuest
        ? '🤖 Trả lời tự động'
        : isFreePlatformQuestion
          ? '✨ Miễn phí'
          : `Trừ ${pointsCost} 💎`,
    };

    // 6. Tự động lưu hội thoại vào Chat Session Memory (kèm trạng thái isInterrupted & interruptedContext nếu bị dừng giữa chừng)
    if (!isGuest && profile && totalTokens > 0 && (this.prisma as any).studentBehaviorHistory) {
      try {
        const existingBehaviorTokenRow = await this.prisma.studentBehaviorHistory.findFirst({
          where: {
            student_id: profile.id,
            special_tag: '#AI_SOCRATIC_CHAT',
          },
          orderBy: { created_at: 'desc' },
          select: { id: true },
        });
        if (existingBehaviorTokenRow) {
          await this.prisma.studentBehaviorHistory.update({
            where: { id: existingBehaviorTokenRow.id },
            data: {
              total_tokens: { increment: Math.round(totalTokens) },
            },
          });
        } else {
          await this.prisma.studentBehaviorHistory.create({
            data: {
              student_id: profile.id,
              subject: dto.subject || 'toan-hoc',
              grade: Number(dto.grade || profile.grade_level || 12) || 12,
              chapter_id: 1,
              chapter_name: 'Gia sư AI Socratic',
              topic_tag: 'Gia sư AI Socratic',
              bloom_level: 'THONG_HIEU',
              special_tag: '#AI_SOCRATIC_CHAT',
              is_scored: false,
              total_turns: 0,
              completed_turns: 0,
              skipped_turns: 0,
              correct_turns: 0,
              wrong_turns: 0,
              used_ai_example: false,
              total_tokens: Math.round(totalTokens),
              total_time_seconds: 0,
              learning_spirit_tag: 'MODERATE_INITIATIVE',
              learning_spirit_label: '💬 Chủ động hỏi đáp Gia sư AI Socratic',
              learning_spirit_score: 70,
              intelligence_tag: 'DEVELOPING_PATTERN_LOGIC',
              intelligence_label: '🤖 Đang tương tác AI Socratic',
              intelligence_score: 70,
              roadmap_strategy_tag: 'CONSOLIDATE_VARIATIONS',
              roadmap_adaptation_note: 'Ghi nhận tổng token tiêu thụ khi hỏi đáp với Gia sư AI Socratic.',
            },
          });
        }
      } catch {
        // Không làm gián đoạn phản hồi AI nếu lỗi ghi thống kê token hành vi
      }
    }

    let savedSessionSummary: any = null;
    if (dto.sessionId && !isSocraticTopicHint && !isGuest) {
      const baseHistory =
        existingSessionMsgs.length > 0
          ? existingSessionMsgs
          : Array.isArray(dto.history)
            ? dto.history
            : [];

      const userMsg = {
        id: `usr-${Date.now()}`,
        role: 'user' as const,
        content: dto.message,
        timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      };
      const assistantMsg = {
        id: `ai-${Date.now()}`,
        role: 'assistant' as const,
        content: responseMessage,
        timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        actions: responseActions,
        emotion,
        suggestions: responseSuggestions,
        isInterrupted,
        interruptedContext: newInterruptedContext,
        pointUsage: pointUsagePayload,
      };
      const fullHistory = [...baseHistory, userMsg, assistantMsg];
      savedSessionSummary = await this.chatMemoryService.saveSession(
        dto.sessionId,
        effectiveUserId,
        fullHistory as any,
      );
    }

    return {
      success: true,
      fromCache: isFromCache,
      cacheSimilarity,
      pointUsage: pointUsagePayload,
      data: {
        source: responseSource,
        similarity: cacheSimilarity,
        message: responseMessage,
        actions: responseActions,
        emotion,
        emotionDurationMs,
        suggestions: responseSuggestions,
        isInterrupted,
        interruptedContext: newInterruptedContext,
        resumedFromInterrupted: Boolean(pendingInterruptedContext),
        session: savedSessionSummary,
        vectorMemoryStats: vectorCtx.stats,
        pointUsage: pointUsagePayload,
      },
    };
  }

  @Get('sessions')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Lấy danh sách các phiên trò chuyện của người dùng đã đăng nhập (Phân nhóm kiểu Gemini + Tìm kiếm Vector)',
  })
  async listChatSessions(@CurrentUser() currentUser?: any, @Query('q') q?: string) {
    if (!currentUser?.id) {
      return {
        success: true,
        data: {
          sessions: [],
          grouped: { pinned: [], today: [], previous7Days: [], older: [] },
        },
      };
    }
    const data = await this.chatMemoryService.listUserSessions(currentUser.id, q);
    return {
      success: true,
      data,
    };
  }

  @Post('sessions')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Tạo phiên trò chuyện mới theo phong cách Gemini (+ Cuộc trò chuyện mới)' })
  async createChatSession(@CurrentUser() currentUser?: any, @Body() body?: { title?: string }) {
    if (!currentUser?.id) {
      const guestSessionKey = `sess-guest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      return {
        success: true,
        data: {
          session: {
            id: guestSessionKey,
            sessionKey: guestSessionKey,
            userId: 'usr-student-01',
            title: body?.title || 'Cuộc trò chuyện mới',
            isPinned: false,
            messageCount: 0,
            lastMessagePreview: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      };
    }
    const session = await this.chatMemoryService.createNewSession(currentUser.id, body?.title);
    return {
      success: true,
      data: {
        session,
      },
    };
  }

  @Get('chat/session/:sessionId')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Lấy lại lịch sử tin nhắn & metadata của một session (hỗ trợ ?turns=5&before=idx)' })
  async getChatSession(
    @Param('sessionId') sessionId: string,
    @Query('turns') turnsRaw?: string,
    @Query('before') beforeRaw?: string,
    @CurrentUser() currentUser?: any,
  ) {
    if (!currentUser?.id) {
      return {
        success: true,
        data: {
          sessionId,
          session: null,
          messages: [],
          pagination: {
            totalMessages: 0,
            returnedCount: 0,
            returnedFromIndex: 0,
            hasMore: false,
            nextBefore: null,
          },
        },
      };
    }
    const turns = turnsRaw !== undefined && turnsRaw !== '' ? Number(turnsRaw) : undefined;
    const before = beforeRaw !== undefined && beforeRaw !== '' ? Number(beforeRaw) : undefined;
    const detail = await this.chatMemoryService.getSessionDetail(sessionId, {
      turns: Number.isFinite(turns) ? turns : undefined,
      before: Number.isFinite(before) ? before : undefined,
    });
    if (detail.session && detail.session.userId !== currentUser.id && currentUser.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Bạn không có quyền truy cập phiên trò chuyện này');
    }
    return {
      success: true,
      data: {
        sessionId,
        session: detail.session,
        messages: detail.messages,
        pagination: detail.pagination,
      },
    };
  }

  @Patch('chat/session/:sessionId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Đổi tên cuộc trò chuyện hoặc Ghim / Bỏ ghim phiên trò chuyện' })
  async updateChatSession(
    @Param('sessionId') sessionId: string,
    @CurrentUser() currentUser: any,
    @Body() body: { title?: string; isPinned?: boolean },
  ) {
    const detail = await this.chatMemoryService.getSessionDetail(sessionId);
    if (detail.session && detail.session.userId !== currentUser.id && currentUser.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa phiên trò chuyện này');
    }
    const updated = await this.chatMemoryService.updateSessionMetadata(sessionId, body || {});
    return {
      success: Boolean(updated),
      data: {
        session: updated,
      },
    };
  }

  @Delete('chat/session/:sessionId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Xóa một phiên trò chuyện khỏi lịch sử' })
  async clearChatSession(@Param('sessionId') sessionId: string, @CurrentUser() currentUser: any) {
    const detail = await this.chatMemoryService.getSessionDetail(sessionId);
    if (detail.session && detail.session.userId !== currentUser.id && currentUser.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Bạn không có quyền xóa phiên trò chuyện này');
    }
    const result = await this.chatMemoryService.clearSession(sessionId);
    return {
      success: result,
      message: result ? 'Đã xóa cuộc trò chuyện' : 'Không tìm thấy phiên',
    };
  }

  @Post('pdf-import')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 15 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Admin tải đề thi PDF -> AI bóc tách câu hỏi & đáp án chuẩn LaTeX và đối chiếu trùng lặp',
  })
  @ApiResponse({ status: 201, description: 'Bóc tách đề thi PDF thành công' })
  async importQuestionsFromPdf(
    @UploadedFile() file: Express.Multer.File,
    @Body('subject') subject?: string,
    @Body('grade') grade?: string,
    @Body('autoSolveMissingAnswers') autoSolveMissingAnswers?: string,
    @Body('excludeImageQuestions') excludeImageQuestions?: string,
  ) {
    if (!file?.buffer) {
      throw new BadRequestException('Vui lòng tải lên một tệp đề thi định dạng .pdf.');
    }
    if (!this.pdfExamImportService) {
      throw new BadRequestException('Dịch vụ import PDF chưa được khởi tạo.');
    }

    const parsedGrade = grade && !Number.isNaN(Number(grade)) ? Number(grade) : undefined;
    const data = await this.pdfExamImportService.importQuestionsFromPdf(
      file.buffer,
      file.originalname || 'de-thi.pdf',
      {
        subject: subject && subject !== 'AUTO' ? subject : undefined,
        grade: parsedGrade && [10, 11, 12].includes(parsedGrade) ? parsedGrade : undefined,
        autoSolveMissingAnswers: autoSolveMissingAnswers !== 'false',
        excludeImageQuestions: excludeImageQuestions === 'true',
      },
    );

    return {
      success: true,
      message: `Đã bóc tách ${data.questions.length} câu hỏi chuẩn LaTeX từ đề "${data.report.fileName}" (${data.report.totalPages} trang).`,
      data,
    };
  }

  @Post('docx-scan-generate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary: 'Admin tải đề thi .docx -> AI quét phạm vi kiến thức & sinh ra số lượng câu hỏi theo mong muốn',
    description:
      'Nhận file .docx (multipart/form-data) hoặc dữ liệu văn bản/câu hỏi gốc từ đề .docx. AI sẽ phân tích môn học, chuyên đề, phân bố Bloom và sinh ra đúng targetCount câu hỏi nằm trong phạm vi kiến thức của đề.',
  })
  @ApiResponse({ status: 200, description: 'Quét phạm vi kiến thức và sinh câu hỏi thành công' })
  async scanAndGenerateFromDocx(
    @Body() dto: DocxScanGenerateDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const data = await this.docxGeneratorService.scanAndGenerateFromDocx(
      dto,
      file?.buffer,
      file?.originalname,
    );

    return {
      success: true,
      message: `AI đã quét phạm vi kiến thức của đề "${data.fileName}" và sinh thành công ${data.generatedCount} câu hỏi!`,
      data,
    };
  }

  @Post('docx-check-duplicates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiOperation({
    summary: 'Kiểm tra câu hỏi trùng lặp hoặc xung đột đáp án trong lô nhập và với PostgreSQL',
  })
  @ApiResponse({ status: 201, description: 'Trả về kết quả kiểm tra trùng lặp và xung đột đáp án' })
  async checkDocxQuestionsDuplicates(@Body() dto: SaveGeneratedQuestionsDto) {
    const data = await this.docxGeneratorService.checkQuestionsDuplicates(dto);
    return {
      success: true,
      data,
    };
  }

  @Post('docx-save-to-bank')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiOperation({
    summary: 'Lưu các câu hỏi AI đã sinh từ đề .docx vào Ngân hàng câu hỏi PostgreSQL',
  })
  @ApiResponse({ status: 201, description: 'Lưu câu hỏi vào PostgreSQL thành công' })
  async saveDocxQuestionsToBank(@Body() dto: SaveGeneratedQuestionsDto) {
    const data = await this.docxGeneratorService.saveGeneratedQuestionsToBank(dto);
    return {
      success: true,
      message: `Đã lưu thành công ${data.savedCount} câu hỏi vào Ngân hàng câu hỏi PostgreSQL!`,
      data,
    };
  }

  @Get('cache-stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(SystemRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Xem thống kê hiệu suất của Semantic Cache' })
  async getCacheStats() {
    const data = await this.cacheService.getStats();
    return {
      success: true,
      data,
    };
  }
}
