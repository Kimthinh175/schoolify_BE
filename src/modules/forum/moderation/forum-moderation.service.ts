import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  forwardRef,
} from '@nestjs/common';
import {
  ForumCommentStatus,
  ForumPostStatus,
  ForumReportReason,
  ForumReportStatus,
  ForumTargetType,
  SystemRole,
} from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../../database/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { ForumPostsService } from '../posts/forum-posts.service';
import { GetReportsQueryDto } from './dto/get-reports-query.dto';
import { ResolveReportDto } from './dto/resolve-report.dto';

export interface ForumPostModerationState {
  is_pinned?: boolean;
  is_locked?: boolean;
  is_hidden?: boolean;
}

@Injectable()
export class ForumModerationService {
  private readonly logger = new Logger(ForumModerationService.name);
  private readonly moderationStorePath = path.resolve(
    process.cwd(),
    'data',
    'forum-moderation.json',
  );

  // Store kiểm duyệt bền vững (ghi file JSON khi DB offline)
  private readonly mockModerationStates = new Map<
    string,
    ForumPostModerationState
  >();
  private readonly mockPinnedPosts = new Set<string>();
  private readonly mockLockedPosts = new Set<string>();
  private readonly mockHiddenPosts = new Set<string>();
  private readonly mockHiddenComments = new Set<string>();
  private readonly mockReports = new Map<string, any>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(forwardRef(() => ForumPostsService))
    private readonly forumPostsService?: ForumPostsService,
    @Optional()
    private readonly notificationsService?: NotificationsService,
  ) {
    this.loadModerationStoreFromDisk();
  }

  private getReportReasonLabelVi(reason?: string): string {
    switch (String(reason || '').toUpperCase()) {
      case 'SPAM':
        return 'Spam / Quảng cáo';
      case 'OFFENSIVE_LANGUAGE':
        return 'Ngôn từ thiếu chuẩn mực';
      case 'MISINFORMATION':
        return 'Sai kiến thức nghiêm trọng';
      case 'HARASSMENT':
        return 'Quấy rối / Công kích cá nhân';
      default:
        return 'Vi phạm quy tắc cộng đồng';
    }
  }

  private shortenText(text?: string | null, maxLen = 70): string {
    const clean = String(text || '').trim();
    if (!clean) return '';
    return clean.length > maxLen ? `${clean.slice(0, maxLen)}...` : clean;
  }

  private notifyAuthorModeration(params: {
    authorId?: string | null;
    actorId?: string | null;
    type: 'success' | 'info' | 'warning' | 'error';
    title: string;
    message: string;
    link?: string;
  }) {
    const targetUserId = String(params.authorId || '').trim();
    if (!targetUserId) return;
    if (
      params.actorId &&
      String(params.actorId).trim() === targetUserId
    ) {
      return;
    }
    void this.notificationsService
      ?.createForUser({
        userId: targetUserId,
        type: params.type,
        category: 'COMMUNITY',
        title: params.title,
        message: params.message,
        link: params.link || '/forum',
      })
      .catch((err) => {
        this.logger.warn(
          `[ForumModeration] Không thể gửi thông báo kiểm duyệt tới user "${targetUserId}": ${err}`,
        );
      });
  }

  private loadModerationStoreFromDisk() {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    try {
      if (!fs.existsSync(this.moderationStorePath)) return;
      const raw = fs.readFileSync(this.moderationStorePath, 'utf-8');
      const parsed = JSON.parse(raw) as {
        states?: Record<string, ForumPostModerationState>;
      };
      if (parsed?.states && typeof parsed.states === 'object') {
        for (const [k, st] of Object.entries(parsed.states)) {
          if (!k || !st || typeof st !== 'object') continue;
          this.mockModerationStates.set(k, st);
          if (st.is_pinned === true) this.mockPinnedPosts.add(k);
          if (st.is_locked === true) this.mockLockedPosts.add(k);
          if (st.is_hidden === true) this.mockHiddenPosts.add(k);
        }
      }
    } catch (err) {
      this.logger.warn(
        `[ForumModeration] Failed to load moderation store: ${String(err)}`,
      );
    }
  }

  private persistModerationStoreToDisk() {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    try {
      const dir = path.dirname(this.moderationStorePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        this.moderationStorePath,
        JSON.stringify(
          {
            states: Object.fromEntries(this.mockModerationStates.entries()),
          },
          null,
          2,
        ),
        'utf-8',
      );
    } catch (err) {
      this.logger.warn(
        `[ForumModeration] Failed to persist moderation store: ${String(err)}`,
      );
    }
  }

  private saveOfflineStateForKeys(
    keys: string[],
    patch: ForumPostModerationState,
  ) {
    for (const k of keys) {
      const prev = this.mockModerationStates.get(k) || {};
      const next: ForumPostModerationState = { ...prev, ...patch };
      this.mockModerationStates.set(k, next);
      if (patch.is_pinned !== undefined) {
        if (patch.is_pinned) this.mockPinnedPosts.add(k);
        else this.mockPinnedPosts.delete(k);
      }
      if (patch.is_locked !== undefined) {
        if (patch.is_locked) this.mockLockedPosts.add(k);
        else this.mockLockedPosts.delete(k);
      }
      if (patch.is_hidden !== undefined) {
        if (patch.is_hidden) this.mockHiddenPosts.add(k);
        else this.mockHiddenPosts.delete(k);
      }
    }
    this.persistModerationStoreToDisk();
  }

  getAllModerationStates(): Record<string, ForumPostModerationState> {
    return Object.fromEntries(this.mockModerationStates.entries());
  }

  getOfflineModerationState(
    postIdOrSlug: string,
  ): ForumPostModerationState | null {
    const { keys } = this.resolveOfflinePostKeys(postIdOrSlug);
    for (const k of keys) {
      const st = this.mockModerationStates.get(k);
      if (st) return st;
    }
    return null;
  }

  private resolveOfflinePostKeys(
    postIdOrSlug: string,
    extraSlug?: string,
  ): {
    keys: string[];
    post: any | null;
  } {
    const clean = String(postIdOrSlug || '').trim();
    const cleanExtra = String(extraSlug || '').trim();
    const post =
      this.forumPostsService?.getOfflinePostByIdOrSlug(clean) ||
      (cleanExtra
        ? this.forumPostsService?.getOfflinePostByIdOrSlug(cleanExtra)
        : null) ||
      null;
    const keys = Array.from(
      new Set(
        [clean, cleanExtra, post?.id, post?.slug].filter(Boolean).map(String),
      ),
    );
    return { keys, post };
  }

  isPostLockedOffline(postIdOrSlug: string): boolean {
    const { keys, post } = this.resolveOfflinePostKeys(postIdOrSlug);
    for (const k of keys) {
      const st = this.mockModerationStates.get(k);
      if (st && st.is_locked !== undefined) return Boolean(st.is_locked);
    }
    if (post && post.is_locked !== undefined) {
      return Boolean(post.is_locked);
    }
    return keys.some((k) => this.mockLockedPosts.has(k));
  }

  isPostHiddenOffline(postIdOrSlug: string): boolean {
    const { keys, post } = this.resolveOfflinePostKeys(postIdOrSlug);
    for (const k of keys) {
      const st = this.mockModerationStates.get(k);
      if (st && st.is_hidden !== undefined) return Boolean(st.is_hidden);
    }
    if (post && post.status === ForumPostStatus.HIDDEN) {
      return true;
    }
    return keys.some((k) => this.mockHiddenPosts.has(k));
  }

  /**
   * Đăng ký một báo cáo mới vào kho chung (dùng khi DB offline hoặc báo cáo bài viết seed)
   */
  addFallbackReport(report: any) {
    if (!report?.id) return;
    this.mockReports.set(report.id, report);
  }

  private resolveSiblingMockReports(
    baseReport: any,
    dto: ResolveReportDto,
    resolverId: string,
  ) {
    if (!baseReport) return;
    const targetType = baseReport.target_type;
    const targetId =
      targetType === ForumTargetType.POST
        ? baseReport.post_id
        : baseReport.comment_id;
    if (!targetId) return;

    const now = new Date();
    for (const [id, item] of this.mockReports.entries()) {
      const itemTargetId =
        item.target_type === ForumTargetType.POST
          ? item.post_id
          : item.comment_id;
      if (
        item.target_type === targetType &&
        itemTargetId === targetId &&
        item.status === ForumReportStatus.PENDING
      ) {
        this.mockReports.set(id, {
          ...item,
          status: dto.status,
          moderation_action: dto.moderationAction || 'NONE',
          admin_note: dto.adminNote || null,
          resolved_by_id: resolverId,
          resolved_at: now,
        });
      }
    }
  }

  private checkSuperAdmin(currentUser?: any) {
    if (!currentUser) {
      throw new ForbiddenException(
        'Vui lòng đăng nhập tài khoản Quản trị viên (SUPER_ADMIN) để thực hiện thao tác kiểm duyệt.',
      );
    }
    const role = currentUser.role;
    const isSuperAdmin =
      role === SystemRole.SUPER_ADMIN || role === 'SUPER_ADMIN' || role === 'ADMIN';
    if (!isSuperAdmin) {
      throw new ForbiddenException(
        'Chỉ Quản trị viên cấp cao (SUPER_ADMIN) mới có quyền thực hiện thao tác kiểm duyệt này.',
      );
    }
  }

  /**
   * Ghim / Bỏ ghim bài viết (toggle is_pinned)
   */
  async togglePinPost(
    postId: string,
    currentUser?: any,
    postSlug?: string,
    explicitNextState?: boolean,
  ) {
    this.checkSuperAdmin(currentUser);

    try {
      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postId }, { slug: postId }],
          status: { not: ForumPostStatus.DELETED },
        },
      });

      if (!post) {
        throw new NotFoundException(`Không tìm thấy bài viết "${postId}".`);
      }

      const nextPinned =
        explicitNextState !== undefined ? Boolean(explicitNextState) : !post.is_pinned;
      const updated = await this.prisma.forumPost.update({
        where: { id: post.id },
        data: { is_pinned: nextPinned },
      });

      const shortTitle = this.shortenText(post.title, 70) || 'bài viết của bạn';
      const postLink = post.slug
        ? `/forum/${encodeURIComponent(post.slug)}`
        : `/forum/${encodeURIComponent(post.id)}`;
      this.notifyAuthorModeration({
        authorId: post.author_id,
        actorId: currentUser?.id,
        type: updated.is_pinned ? 'success' : 'info',
        title: updated.is_pinned
          ? 'Bài viết của bạn đã được ghim lên đầu diễn đàn'
          : 'Bài viết của bạn đã được bỏ ghim',
        message: updated.is_pinned
          ? `Chúc mừng! Quản trị viên đã ghim bài viết "${shortTitle}" lên đầu Diễn đàn học tập.`
          : `Quản trị viên đã bỏ ghim bài viết "${shortTitle}" khỏi vị trí đầu diễn đàn.`,
        link: postLink,
      });

      return {
        post_id: updated.id,
        is_pinned: updated.is_pinned,
        message: updated.is_pinned
          ? 'Đã ghim bài viết lên đầu diễn đàn thành công'
          : 'Đã bỏ ghim bài viết thành công',
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.logger.warn(`[ForumModeration] DB offline fallback togglePinPost: ${error}`);
      const { keys, post } = this.resolveOfflinePostKeys(postId, postSlug);
      const savedState = this.getOfflineModerationState(postId);
      const currentlyPinned =
        savedState?.is_pinned !== undefined
          ? Boolean(savedState.is_pinned)
          : post
            ? Boolean(post.is_pinned)
            : keys.some((k) => this.mockPinnedPosts.has(k));
      const isPinned =
        explicitNextState !== undefined
          ? Boolean(explicitNextState)
          : !currentlyPinned;
      this.saveOfflineStateForKeys(keys, { is_pinned: isPinned });
      this.forumPostsService?.applyOfflineModeration(postId, {
        is_pinned: isPinned,
      });

      if (post?.author_id) {
        const shortTitle = this.shortenText(post.title, 70) || 'bài viết của bạn';
        const slugTarget = post.slug || postSlug || post.id || postId;
        this.notifyAuthorModeration({
          authorId: post.author_id,
          actorId: currentUser?.id,
          type: isPinned ? 'success' : 'info',
          title: isPinned
            ? 'Bài viết của bạn đã được ghim lên đầu diễn đàn'
            : 'Bài viết của bạn đã được bỏ ghim',
          message: isPinned
            ? `Chúc mừng! Quản trị viên đã ghim bài viết "${shortTitle}" lên đầu Diễn đàn học tập.`
            : `Quản trị viên đã bỏ ghim bài viết "${shortTitle}" khỏi vị trí đầu diễn đàn.`,
          link: `/forum/${encodeURIComponent(String(slugTarget))}`,
        });
      }

      return {
        post_id: post?.id || postId,
        is_pinned: isPinned,
        message: isPinned
          ? 'Đã ghim bài viết thành công (Offline Mode)'
          : 'Đã bỏ ghim bài viết thành công (Offline Mode)',
      };
    }
  }

  /**
   * Khóa / Mở khóa bình luận bài viết (toggle is_locked)
   */
  async toggleLockPost(
    postId: string,
    currentUser?: any,
    postSlug?: string,
    explicitNextState?: boolean,
  ) {
    this.checkSuperAdmin(currentUser);

    try {
      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postId }, { slug: postId }],
          status: { not: ForumPostStatus.DELETED },
        },
      });

      if (!post) {
        throw new NotFoundException(`Không tìm thấy bài viết "${postId}".`);
      }

      const nextLocked =
        explicitNextState !== undefined ? Boolean(explicitNextState) : !post.is_locked;
      const updated = await this.prisma.forumPost.update({
        where: { id: post.id },
        data: { is_locked: nextLocked },
      });

      const shortTitle = this.shortenText(post.title, 70) || 'bài viết của bạn';
      const postLink = post.slug
        ? `/forum/${encodeURIComponent(post.slug)}`
        : `/forum/${encodeURIComponent(post.id)}`;
      this.notifyAuthorModeration({
        authorId: post.author_id,
        actorId: currentUser?.id,
        type: updated.is_locked ? 'warning' : 'success',
        title: updated.is_locked
          ? 'Bài viết của bạn đã bị khóa bình luận'
          : 'Bài viết của bạn đã được mở khóa bình luận',
        message: updated.is_locked
          ? `Quản trị viên đã khóa tính năng bình luận trên bài viết "${shortTitle}".`
          : `Quản trị viên đã mở khóa bình luận cho bài viết "${shortTitle}". Các thành viên đã có thể tiếp tục thảo luận.`,
        link: postLink,
      });

      return {
        post_id: updated.id,
        is_locked: updated.is_locked,
        message: updated.is_locked
          ? 'Đã khóa bình luận bài viết (ngăn chặn phản hồi mới)'
          : 'Đã mở khóa bình luận cho bài viết',
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.logger.warn(`[ForumModeration] DB offline fallback toggleLockPost: ${error}`);
      const { keys, post } = this.resolveOfflinePostKeys(postId, postSlug);
      const savedState = this.getOfflineModerationState(postId);
      const currentlyLocked =
        savedState?.is_locked !== undefined
          ? Boolean(savedState.is_locked)
          : post
            ? Boolean(post.is_locked)
            : keys.some((k) => this.mockLockedPosts.has(k));
      const isLocked =
        explicitNextState !== undefined
          ? Boolean(explicitNextState)
          : !currentlyLocked;
      this.saveOfflineStateForKeys(keys, { is_locked: isLocked });
      this.forumPostsService?.applyOfflineModeration(postId, {
        is_locked: isLocked,
      });

      if (post?.author_id) {
        const shortTitle = this.shortenText(post.title, 70) || 'bài viết của bạn';
        const slugTarget = post.slug || postSlug || post.id || postId;
        this.notifyAuthorModeration({
          authorId: post.author_id,
          actorId: currentUser?.id,
          type: isLocked ? 'warning' : 'success',
          title: isLocked
            ? 'Bài viết của bạn đã bị khóa bình luận'
            : 'Bài viết của bạn đã được mở khóa bình luận',
          message: isLocked
            ? `Quản trị viên đã khóa tính năng bình luận trên bài viết "${shortTitle}".`
            : `Quản trị viên đã mở khóa bình luận cho bài viết "${shortTitle}". Các thành viên đã có thể tiếp tục thảo luận.`,
          link: `/forum/${encodeURIComponent(String(slugTarget))}`,
        });
      }

      return {
        post_id: post?.id || postId,
        is_locked: isLocked,
        message: isLocked
          ? 'Đã khóa bài viết thành công (Offline Mode)'
          : 'Đã mở khóa bài viết thành công (Offline Mode)',
      };
    }
  }

  /**
   * Ẩn / Bỏ ẩn bài viết vi phạm (toggle status: HIDDEN <-> PUBLISHED)
   */
  async toggleHidePost(
    postId: string,
    currentUser?: any,
    postSlug?: string,
    explicitNextState?: boolean,
  ) {
    this.checkSuperAdmin(currentUser);

    try {
      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postId }, { slug: postId }],
        },
      });

      if (!post) {
        throw new NotFoundException(`Không tìm thấy bài viết "${postId}".`);
      }

      const nextHidden =
        explicitNextState !== undefined
          ? Boolean(explicitNextState)
          : post.status !== ForumPostStatus.HIDDEN;
      const nextStatus = nextHidden
        ? ForumPostStatus.HIDDEN
        : ForumPostStatus.PUBLISHED;

      const updated = await this.prisma.forumPost.update({
        where: { id: post.id },
        data: { status: nextStatus },
      });

      const isNowHidden = updated.status === ForumPostStatus.HIDDEN;
      const shortTitle = this.shortenText(post.title, 70) || 'bài viết của bạn';
      const postLink = post.slug
        ? `/forum/${encodeURIComponent(post.slug)}`
        : `/forum/${encodeURIComponent(post.id)}`;
      this.notifyAuthorModeration({
        authorId: post.author_id,
        actorId: currentUser?.id,
        type: isNowHidden ? 'warning' : 'success',
        title: isNowHidden
          ? 'Bài viết của bạn đã bị ẩn'
          : 'Bài viết của bạn đã được khôi phục hiển thị',
        message: isNowHidden
          ? `Quản trị viên đã ẩn bài viết "${shortTitle}" khỏi diễn đàn cộng đồng.`
          : `Quản trị viên đã bỏ ẩn và khôi phục hiển thị bài viết "${shortTitle}" trên diễn đàn.`,
        link: isNowHidden ? '/forum' : postLink,
      });

      return {
        post_id: updated.id,
        status: updated.status,
        is_hidden: isNowHidden,
        message: isNowHidden
          ? 'Đã ẩn bài viết vi phạm khỏi diễn đàn cộng đồng'
          : 'Đã bỏ ẩn bài viết, khôi phục hiển thị công khai',
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.logger.warn(`[ForumModeration] DB offline fallback toggleHidePost: ${error}`);
      const { keys, post } = this.resolveOfflinePostKeys(postId, postSlug);
      const savedState = this.getOfflineModerationState(postId);
      const currentlyHidden =
        savedState?.is_hidden !== undefined
          ? Boolean(savedState.is_hidden)
          : post
            ? post.status === ForumPostStatus.HIDDEN
            : keys.some((k) => this.mockHiddenPosts.has(k));
      const isHidden =
        explicitNextState !== undefined
          ? Boolean(explicitNextState)
          : !currentlyHidden;
      this.saveOfflineStateForKeys(keys, { is_hidden: isHidden });
      const nextStatus = isHidden
        ? ForumPostStatus.HIDDEN
        : ForumPostStatus.PUBLISHED;
      this.forumPostsService?.applyOfflineModeration(postId, {
        status: nextStatus,
      });

      if (post?.author_id) {
        const shortTitle = this.shortenText(post.title, 70) || 'bài viết của bạn';
        const slugTarget = post.slug || postSlug || post.id || postId;
        this.notifyAuthorModeration({
          authorId: post.author_id,
          actorId: currentUser?.id,
          type: isHidden ? 'warning' : 'success',
          title: isHidden
            ? 'Bài viết của bạn đã bị ẩn'
            : 'Bài viết của bạn đã được khôi phục hiển thị',
          message: isHidden
            ? `Quản trị viên đã ẩn bài viết "${shortTitle}" khỏi diễn đàn cộng đồng.`
            : `Quản trị viên đã bỏ ẩn và khôi phục hiển thị bài viết "${shortTitle}" trên diễn đàn.`,
          link: isHidden
            ? '/forum'
            : `/forum/${encodeURIComponent(String(slugTarget))}`,
        });
      }

      return {
        post_id: post?.id || postId,
        status: nextStatus,
        is_hidden: isHidden,
        message: isHidden
          ? 'Đã ẩn bài viết thành công (Offline Mode)'
          : 'Đã khôi phục hiển thị bài viết thành công (Offline Mode)',
      };
    }
  }

  /**
   * Ẩn / Bỏ ẩn lời giải/bình luận vi phạm (toggle status: HIDDEN <-> ACTIVE)
   */
  async toggleHideComment(commentId: string, currentUser?: any) {
    this.checkSuperAdmin(currentUser);

    try {
      const comment = await this.prisma.forumComment.findUnique({
        where: { id: commentId },
        include: {
          post: { select: { slug: true, title: true } },
        },
      });

      if (!comment) {
        throw new NotFoundException(`Không tìm thấy bình luận với ID "${commentId}".`);
      }

      const nextStatus =
        comment.status === ForumCommentStatus.HIDDEN
          ? ForumCommentStatus.ACTIVE
          : ForumCommentStatus.HIDDEN;

      const updated = await this.prisma.forumComment.update({
        where: { id: comment.id },
        data: { status: nextStatus },
      });

      const isNowHidden = updated.status === ForumCommentStatus.HIDDEN;
      const snippet = this.shortenText(comment.content, 60) || 'của bạn';
      const postLink = comment.post?.slug
        ? `/forum/${encodeURIComponent(comment.post.slug)}`
        : '/forum';
      this.notifyAuthorModeration({
        authorId: comment.author_id,
        actorId: currentUser?.id,
        type: isNowHidden ? 'warning' : 'success',
        title: isNowHidden
          ? 'Bình luận của bạn đã bị ẩn'
          : 'Bình luận của bạn đã được khôi phục hiển thị',
        message: isNowHidden
          ? `Quản trị viên đã ẩn bình luận "${snippet}" khỏi cuộc thảo luận.`
          : `Quản trị viên đã bỏ ẩn và khôi phục hiển thị bình luận "${snippet}".`,
        link: postLink,
      });

      return {
        comment_id: updated.id,
        status: updated.status,
        is_hidden: isNowHidden,
        message: isNowHidden
          ? 'Đã ẩn bình luận vi phạm khỏi cuộc thảo luận'
          : 'Đã bỏ ẩn bình luận, khôi phục hiển thị công khai',
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.logger.warn(
        `[ForumModeration] DB offline fallback toggleHideComment: ${error}`,
      );
      const isHidden = !this.mockHiddenComments.has(commentId);
      if (isHidden) {
        this.mockHiddenComments.add(commentId);
      } else {
        this.mockHiddenComments.delete(commentId);
      }
      return {
        comment_id: commentId,
        status: isHidden ? ForumCommentStatus.HIDDEN : ForumCommentStatus.ACTIVE,
        is_hidden: isHidden,
        message: isHidden
          ? 'Đã ẩn bình luận thành công (Offline Mode)'
          : 'Đã khôi phục hiển thị bình luận thành công (Offline Mode)',
      };
    }
  }

  /**
   * Lấy danh sách báo cáo vi phạm quy tắc cộng đồng
   */
  async getReports(query: GetReportsQueryDto, currentUser?: any) {
    this.checkSuperAdmin(currentUser);

    const page = Math.max(1, query.page || 1);
    const limit = Math.max(1, Math.min(100, query.limit || 20));
    const skip = (page - 1) * limit;

    try {
      const where: any = {};
      if (query.status) where.status = query.status;
      if (query.targetType) where.target_type = query.targetType;

      const [reports, total] = await Promise.all([
        this.prisma.forumReport.findMany({
          where,
          skip,
          take: limit,
          orderBy: { created_at: 'desc' },
          include: {
            reporter: {
              select: {
                id: true,
                fullname: true,
                avatar_url: true,
                role: true,
              },
            },
            resolved_by: {
              select: {
                id: true,
                fullname: true,
                role: true,
              },
            },
            post: {
              select: {
                id: true,
                title: true,
                slug: true,
                status: true,
              },
            },
            comment: {
              select: {
                id: true,
                content: true,
                status: true,
              },
            },
          },
        }),
        this.prisma.forumReport.count({ where }),
      ]);

      const fallbackList = Array.from(this.mockReports.values()).filter((r) => {
        if (r.id === 'mock-rep-01' && reports.length > 0) return false;
        if (query.status && r.status !== query.status) return false;
        if (query.targetType && r.target_type !== query.targetType) return false;
        return !reports.some((dbRep) => dbRep.id === r.id);
      });

      const merged = [...fallbackList, ...reports].sort(
        (a, b) =>
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime(),
      );
      const mergedTotal = total + fallbackList.length;

      return {
        data: merged,
        total: mergedTotal,
        page,
        limit,
        total_pages: Math.ceil(mergedTotal / limit) || 1,
      };
    } catch (error) {
      this.logger.warn(`[ForumModeration] DB offline fallback getReports: ${error}`);
      const list = Array.from(this.mockReports.values())
        .filter((r) => {
          if (query.status && r.status !== query.status) return false;
          if (query.targetType && r.target_type !== query.targetType)
            return false;
          return true;
        })
        .sort(
          (a, b) =>
            new Date(b.created_at || 0).getTime() -
            new Date(a.created_at || 0).getTime(),
        );
      return {
        data: list,
        total: list.length,
        page,
        limit,
        total_pages: Math.ceil(list.length / limit) || 1,
      };
    }
  }

  /**
   * Duyệt / Xử lý báo cáo vi phạm quy tắc cộng đồng
   */
  async resolveReport(
    reportId: string,
    dto: ResolveReportDto,
    currentUser?: any,
  ) {
    this.checkSuperAdmin(currentUser);

    const resolverId = currentUser?.id || 'seed-admin-01';

    try {
      const report = await this.prisma.forumReport.findUnique({
        where: { id: reportId },
        include: {
          post: {
            select: { id: true, title: true, slug: true, author_id: true },
          },
          comment: {
            select: {
              id: true,
              content: true,
              author_id: true,
              post: { select: { slug: true, title: true } },
            },
          },
        },
      });

      if (!report) {
        if (this.mockReports.has(reportId)) {
          const existing = this.mockReports.get(reportId);
          const updated = {
            ...existing,
            status: dto.status,
            moderation_action: dto.moderationAction || 'NONE',
            admin_note: dto.adminNote || null,
            resolved_by_id: resolverId,
            resolved_at: new Date(),
          };
          this.mockReports.set(reportId, updated);
          this.resolveSiblingMockReports(existing, dto, resolverId);
          const offlinePost = existing?.post_id
            ? this.forumPostsService?.getOfflinePostByIdOrSlug(existing.post_id)
            : null;
          if (
            existing?.target_type === ForumTargetType.POST &&
            existing?.post_id
          ) {
            const { keys } = this.resolveOfflinePostKeys(existing.post_id);
            if (dto.moderationAction === 'HIDE_CONTENT') {
              this.saveOfflineStateForKeys(keys, { is_hidden: true });
              this.forumPostsService?.applyOfflineModeration(existing.post_id, {
                status: ForumPostStatus.HIDDEN,
              });
            } else if (dto.moderationAction === 'DELETE_CONTENT') {
              this.saveOfflineStateForKeys(keys, { is_hidden: true });
              this.forumPostsService?.applyOfflineModeration(existing.post_id, {
                status: ForumPostStatus.DELETED,
              });
            }
          }
          if (
            dto.status === ForumReportStatus.RESOLVED &&
            (dto.moderationAction === 'HIDE_CONTENT' ||
              dto.moderationAction === 'DELETE_CONTENT')
          ) {
            const isDelete = dto.moderationAction === 'DELETE_CONTENT';
            const isPost = existing?.target_type === ForumTargetType.POST;
            const authorId =
              existing?.target_author_id || offlinePost?.author_id || null;
            const label = this.shortenText(
              existing?.target_title || offlinePost?.title,
              65,
            );
            const reasonText = this.getReportReasonLabelVi(existing?.reason);
            const postLink = existing?.post_slug
              ? `/forum/${encodeURIComponent(existing.post_slug)}`
              : '/forum';
            this.notifyAuthorModeration({
              authorId,
              actorId: resolverId,
              type: isDelete ? 'error' : 'warning',
              title: isPost
                ? isDelete
                  ? 'Bài viết của bạn đã bị gỡ bỏ'
                  : 'Bài viết của bạn đã bị ẩn'
                : isDelete
                  ? 'Bình luận của bạn đã bị gỡ bỏ'
                  : 'Bình luận của bạn đã bị ẩn',
              message: `${isPost ? 'Bài viết' : 'Bình luận'} "${label || 'của bạn'}" đã bị quản trị viên ${isDelete ? 'gỡ bỏ' : 'ẩn'} do báo cáo vi phạm (Lý do: ${reasonText}).`,
              link: isPost ? '/forum' : postLink,
            });
          }
          return {
            report: updated,
            message:
              dto.status === ForumReportStatus.RESOLVED
                ? 'Đã duyệt và xử lý báo cáo vi phạm thành công'
                : 'Đã từ chối báo cáo vi phạm',
          };
        }
        throw new NotFoundException(`Không tìm thấy báo cáo vi phạm "${reportId}".`);
      }

      // Xử lý hành động kiểm duyệt tương ứng
      if (dto.moderationAction === 'HIDE_CONTENT') {
        if (report.target_type === ForumTargetType.POST && report.post_id) {
          await this.prisma.forumPost.update({
            where: { id: report.post_id },
            data: { status: ForumPostStatus.HIDDEN },
          });
        } else if (
          report.target_type === ForumTargetType.COMMENT &&
          report.comment_id
        ) {
          await this.prisma.forumComment.update({
            where: { id: report.comment_id },
            data: { status: ForumCommentStatus.HIDDEN },
          });
        }
      } else if (dto.moderationAction === 'DELETE_CONTENT') {
        if (report.target_type === ForumTargetType.POST && report.post_id) {
          await this.prisma.forumPost.update({
            where: { id: report.post_id },
            data: { status: ForumPostStatus.DELETED },
          });
        } else if (
          report.target_type === ForumTargetType.COMMENT &&
          report.comment_id
        ) {
          await this.prisma.forumComment.update({
            where: { id: report.comment_id },
            data: { status: ForumCommentStatus.DELETED },
          });
        }
      }

      const updatedReport = await this.prisma.forumReport.update({
        where: { id: reportId },
        data: {
          status: dto.status,
          moderation_action: dto.moderationAction || 'NONE',
          admin_note: dto.adminNote || null,
          resolved_by_id: resolverId,
          resolved_at: new Date(),
        },
      });

      // Gửi thông báo về tài khoản tác giả khi Admin duyệt & ẩn/xóa bài viết hoặc bình luận vi phạm
      if (
        dto.status === ForumReportStatus.RESOLVED &&
        (dto.moderationAction === 'HIDE_CONTENT' ||
          dto.moderationAction === 'DELETE_CONTENT')
      ) {
        const isDelete = dto.moderationAction === 'DELETE_CONTENT';
        const reasonText = this.getReportReasonLabelVi(report.reason);
        if (report.target_type === ForumTargetType.POST && report.post) {
          const shortTitle = this.shortenText(report.post.title, 65) || 'của bạn';
          this.notifyAuthorModeration({
            authorId: report.post.author_id,
            actorId: resolverId,
            type: isDelete ? 'error' : 'warning',
            title: isDelete
              ? 'Bài viết của bạn đã bị gỡ bỏ'
              : 'Bài viết của bạn đã bị ẩn',
            message: `Bài viết "${shortTitle}" đã bị quản trị viên ${isDelete ? 'gỡ bỏ' : 'ẩn'} do báo cáo vi phạm (Lý do: ${reasonText}).`,
            link: '/forum',
          });
        } else if (
          report.target_type === ForumTargetType.COMMENT &&
          report.comment
        ) {
          const snippet = this.shortenText(report.comment.content, 60) || 'của bạn';
          const postLink = report.comment.post?.slug
            ? `/forum/${encodeURIComponent(report.comment.post.slug)}`
            : '/forum';
          this.notifyAuthorModeration({
            authorId: report.comment.author_id,
            actorId: resolverId,
            type: isDelete ? 'error' : 'warning',
            title: isDelete
              ? 'Bình luận của bạn đã bị gỡ bỏ'
              : 'Bình luận của bạn đã bị ẩn',
            message: `Bình luận "${snippet}" đã bị quản trị viên ${isDelete ? 'gỡ bỏ' : 'ẩn'} do báo cáo vi phạm (Lý do: ${reasonText}).`,
            link: postLink,
          });
        }
      }

      // Đồng bộ đóng luôn các báo cáo PENDING khác nhắm vào cùng bài viết/bình luận
      const siblingWhere: any = {
        id: { not: reportId },
        target_type: report.target_type,
        status: ForumReportStatus.PENDING,
      };
      if (report.target_type === ForumTargetType.POST && report.post_id) {
        siblingWhere.post_id = report.post_id;
      } else if (
        report.target_type === ForumTargetType.COMMENT &&
        report.comment_id
      ) {
        siblingWhere.comment_id = report.comment_id;
      }
      if (siblingWhere.post_id || siblingWhere.comment_id) {
        await this.prisma.forumReport.updateMany({
          where: siblingWhere,
          data: {
            status: dto.status,
            moderation_action: dto.moderationAction || 'NONE',
            admin_note: dto.adminNote || null,
            resolved_by_id: resolverId,
            resolved_at: new Date(),
          },
        });
      }

      return {
        report: updatedReport,
        message:
          dto.status === ForumReportStatus.RESOLVED
            ? 'Đã duyệt và xử lý báo cáo vi phạm thành công'
            : 'Đã từ chối báo cáo vi phạm',
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.logger.warn(
        `[ForumModeration] DB offline fallback resolveReport: ${error}`,
      );

      const existing = this.mockReports.get(reportId) || {
        id: reportId,
        status: ForumReportStatus.PENDING,
      };

      const updated = {
        ...existing,
        status: dto.status,
        moderation_action: dto.moderationAction || 'NONE',
        admin_note: dto.adminNote || null,
        resolved_by_id: resolverId,
        resolved_at: new Date(),
      };
      this.mockReports.set(reportId, updated);
      this.resolveSiblingMockReports(existing, dto, resolverId);

      const offlinePost = existing.post_id
        ? this.forumPostsService?.getOfflinePostByIdOrSlug(existing.post_id)
        : null;

      if (existing.target_type === ForumTargetType.POST && existing.post_id) {
        const { keys } = this.resolveOfflinePostKeys(existing.post_id);
        if (dto.moderationAction === 'HIDE_CONTENT') {
          this.saveOfflineStateForKeys(keys, { is_hidden: true });
          this.forumPostsService?.applyOfflineModeration(existing.post_id, {
            status: ForumPostStatus.HIDDEN,
          });
        } else if (dto.moderationAction === 'DELETE_CONTENT') {
          this.saveOfflineStateForKeys(keys, { is_hidden: true });
          this.forumPostsService?.applyOfflineModeration(existing.post_id, {
            status: ForumPostStatus.DELETED,
          });
        }
      }

      if (
        dto.status === ForumReportStatus.RESOLVED &&
        (dto.moderationAction === 'HIDE_CONTENT' ||
          dto.moderationAction === 'DELETE_CONTENT')
      ) {
        const isDelete = dto.moderationAction === 'DELETE_CONTENT';
        const isPost = existing.target_type === ForumTargetType.POST;
        const authorId =
          existing.target_author_id || offlinePost?.author_id || null;
        const label = this.shortenText(
          existing.target_title || offlinePost?.title,
          65,
        );
        const reasonText = this.getReportReasonLabelVi(existing.reason);
        const postLink = existing.post_slug
          ? `/forum/${encodeURIComponent(existing.post_slug)}`
          : '/forum';
        this.notifyAuthorModeration({
          authorId,
          actorId: resolverId,
          type: isDelete ? 'error' : 'warning',
          title: isPost
            ? isDelete
              ? 'Bài viết của bạn đã bị gỡ bỏ'
              : 'Bài viết của bạn đã bị ẩn'
            : isDelete
              ? 'Bình luận của bạn đã bị gỡ bỏ'
              : 'Bình luận của bạn đã bị ẩn',
          message: `${isPost ? 'Bài viết' : 'Bình luận'} "${label || 'của bạn'}" đã bị quản trị viên ${isDelete ? 'gỡ bỏ' : 'ẩn'} do báo cáo vi phạm (Lý do: ${reasonText}).`,
          link: isPost ? '/forum' : postLink,
        });
      }

      return {
        report: updated,
        message:
          dto.status === ForumReportStatus.RESOLVED
            ? 'Đã duyệt và xử lý báo cáo vi phạm thành công (Offline Mode)'
            : 'Đã từ chối báo cáo vi phạm (Offline Mode)',
      };
    }
  }

  /**
   * Xóa 1 bản ghi (hoặc 1 nhóm gom) báo cáo vi phạm ĐÃ XỬ LÝ (RESOLVED / REJECTED)
   * Không cho phép xóa báo cáo đang ở trạng thái PENDING để tránh mất báo cáo chưa duyệt.
   */
  async deleteResolvedReport(reportId: string, extraIds: string[] = []) {
    const targetIds = Array.from(
      new Set([reportId, ...extraIds].map((x) => x.trim()).filter(Boolean)),
    );

    try {
      const existingRows = await this.prisma.forumReport.findMany({
        where: { id: { in: targetIds } },
        select: { id: true, status: true },
      });

      const hasPending = existingRows.some(
        (row) => row.status === ForumReportStatus.PENDING,
      );
      if (hasPending) {
        throw new BadRequestException(
          'Không thể xóa báo cáo đang chờ duyệt. Vui lòng duyệt hoặc bác bỏ trước.',
        );
      }

      const deleted = await this.prisma.forumReport.deleteMany({
        where: {
          id: { in: targetIds },
          status: {
            in: [ForumReportStatus.RESOLVED, ForumReportStatus.REJECTED],
          },
        },
      });

      for (const id of targetIds) {
        this.mockReports.delete(id);
      }

      return {
        deleted_count: deleted.count,
        deleted_ids: targetIds,
        message: 'Đã xóa lịch sử báo cáo thành công.',
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      this.logger.warn(
        `[ForumModeration] DB offline fallback deleteResolvedReport: ${error}`,
      );

      let deletedCount = 0;
      for (const id of targetIds) {
        const mock = this.mockReports.get(id);
        if (mock && mock.status === ForumReportStatus.PENDING) {
          throw new BadRequestException(
            'Không thể xóa báo cáo đang chờ duyệt. Vui lòng duyệt hoặc bác bỏ trước.',
          );
        }
        if (this.mockReports.delete(id)) {
          deletedCount += 1;
        }
      }

      return {
        deleted_count: deletedCount,
        deleted_ids: targetIds,
        message: 'Đã xóa lịch sử báo cáo thành công.',
      };
    }
  }

  /**
   * Dọn toàn bộ lịch sử báo cáo đã xử lý (RESOLVED & REJECTED), giữ nguyên các báo cáo PENDING.
   */
  async clearResolvedReports() {
    try {
      const deleted = await this.prisma.forumReport.deleteMany({
        where: {
          status: {
            in: [ForumReportStatus.RESOLVED, ForumReportStatus.REJECTED],
          },
        },
      });

      for (const [id, rep] of Array.from(this.mockReports.entries())) {
        if (rep.status !== ForumReportStatus.PENDING) {
          this.mockReports.delete(id);
        }
      }

      return {
        deleted_count: deleted.count,
        message: `Đã dọn sạch ${deleted.count} báo cáo đã xử lý.`,
      };
    } catch (error) {
      this.logger.warn(
        `[ForumModeration] DB offline fallback clearResolvedReports: ${error}`,
      );

      let deletedCount = 0;
      for (const [id, rep] of Array.from(this.mockReports.entries())) {
        if (rep.status !== ForumReportStatus.PENDING) {
          this.mockReports.delete(id);
          deletedCount += 1;
        }
      }

      return {
        deleted_count: deletedCount,
        message: `Đã dọn sạch ${deletedCount} báo cáo đã xử lý.`,
      };
    }
  }
}
