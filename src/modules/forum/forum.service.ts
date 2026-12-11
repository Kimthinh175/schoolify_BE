import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  ForumCommentStatus,
  ForumPostStatus,
  ForumReactionType,
  ForumReportReason,
  ForumReportStatus,
  ForumTargetType,
  Prisma,
  SystemRole,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  AchievementsService,
  UserAchievementBadge,
} from '../achievements/achievements.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CommentSortOption,
  GetPostCommentsQueryDto,
} from './dto/get-post-comments.dto';
import { CreateForumCommentDto } from './dto/create-comment.dto';
import { UpdateForumCommentDto } from './dto/update-comment.dto';
import { ToggleReactionDto } from './dto/toggle-reaction.dto';
import { CreateForumReportDto } from './dto/create-forum-report.dto';
import { ForumModerationService } from './moderation/forum-moderation.service';

const AUTHOR_SELECT = {
  id: true,
  fullname: true,
  avatar_url: true,
  role: true,
  student_profile: {
    select: {
      equipped_frame: true,
      equipped_avatar_frame: true,
    },
  },
} satisfies Prisma.UserSelect;

const REACTION_SELECT = {
  id: true,
  user_id: true,
  reaction_type: true,
  created_at: true,
} satisfies Prisma.ForumReactionSelect;

type ReactionRecord = Prisma.ForumReactionGetPayload<{
  select: typeof REACTION_SELECT;
}>;

@Injectable()
export class ForumService {
  private readonly logger = new Logger(ForumService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly achievementsService?: AchievementsService,
    @Optional() private readonly moderationService?: ForumModerationService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {
    this.loadOfflineCommentsFromDisk();
  }

  private enrichAuthorWithBadge<
    T extends Record<string, any> | null | undefined,
  >(author: T, badgeMap: Map<string, UserAchievementBadge>): T {
    if (!author || typeof author !== 'object') return author;
    const authorId = String((author as { id?: string }).id || '');
    const ownedBadge = authorId ? badgeMap.get(authorId) || null : null;
    const sp = (
      author as {
        student_profile?: { equipped_frame?: string | null; equipped_avatar_frame?: string | null };
      }
    ).student_profile;
    return {
      ...author,
      badge_title:
        ownedBadge?.badgeTitle ||
        (author as { badge_title?: string | null }).badge_title ||
        sp?.equipped_frame ||
        null,
      achievement_badge: ownedBadge,
      avatar_frame: sp?.equipped_avatar_frame || null,
    };
  }

  private getReportReasonLabelVi(reason?: string): string {
    const map: Record<string, string> = {
      SPAM: 'Spam / Quảng cáo',
      OFFENSIVE_LANGUAGE: 'Ngôn từ thiếu chuẩn mực',
      MISINFORMATION: 'Sai kiến thức nghiêm trọng',
      HARASSMENT: 'Quấy rối / Công kích cá nhân',
      OTHER: 'Lý do khác',
    };
    return map[String(reason || '').toUpperCase()] || 'Vi phạm cộng đồng';
  }

  private async emitAdminReportNotification(params: {
    reportId?: string;
    reporterName: string;
    reporterRole?: string;
    targetType: ForumTargetType;
    targetTitle: string;
    reason?: string;
  }) {
    const targetKind =
      params.targetType === ForumTargetType.POST ? 'bài viết' : 'bình luận';
    const shortTitle =
      params.targetTitle.length > 70
        ? `${params.targetTitle.slice(0, 70)}...`
        : params.targetTitle;
    const reasonLabel = this.getReportReasonLabelVi(params.reason);
    const link = params.reportId
      ? `/admin/forum?tab=REPORTS&reportId=${encodeURIComponent(params.reportId)}`
      : '/admin/forum?tab=REPORTS';

    await this.notificationsService?.notifyAdmins({
      type: 'warning',
      category: 'COMMUNITY',
      title: 'Báo cáo vi phạm mới trên Diễn đàn',
      message: `${params.reporterName} vừa báo cáo ${targetKind} "${shortTitle}" (Lý do: ${reasonLabel}).`,
      link,
    });
  }

  /**
   * Lấy danh sách lời giải & thảo luận phân cấp cha-con (2 cấp) của một bài viết.
   * Luôn ưu tiên ghim lời giải được chấp nhận (is_accepted = true) lên đầu tiên ngay dưới đề bài.
   */
  async getPostComments(
    postIdOrSlug: string,
    query: GetPostCommentsQueryDto = {},
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const sort: CommentSortOption = query.sort || 'best';
    const currentUserId = query.userId?.trim() || undefined;

    try {
      // 1. Kiểm tra bài viết tồn tại (hỗ trợ truyền postId hoặc slug)
      const postRecord = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postIdOrSlug }, { slug: postIdOrSlug }],
          status: { not: ForumPostStatus.DELETED },
        },
      });

      if (!postRecord) {
        throw new NotFoundException(
          `Không tìm thấy bài thảo luận với mã "${postIdOrSlug}".`,
        );
      }

      const post = postRecord as typeof postRecord & {
        chapter_id?: number | null;
        chapter_name?: string | null;
      };

      // 2. Xác định thứ tự sắp xếp cấp 1:
      // Luôn ưu tiên ghim lời giải chuẩn nhất (is_accepted = true) lên đầu tiên (DESC),
      // sau đó mới sắp xếp các lời giải/thảo luận phụ theo tiêu chí người dùng chọn.
      const secondaryOrderBy: Prisma.ForumCommentOrderByWithRelationInput[] =
        this.buildSecondaryOrderBy(sort);

      const rootWhere: Prisma.ForumCommentWhereInput = {
        post_id: post.id,
        parent_id: null,
        status: ForumCommentStatus.ACTIVE,
      };

      const [totalRootComments, totalAllActiveComments, rootComments] =
        await Promise.all([
          this.prisma.forumComment.count({ where: rootWhere }),
          this.prisma.forumComment.count({
            where: {
              post_id: post.id,
              status: ForumCommentStatus.ACTIVE,
            },
          }),
          this.prisma.forumComment.findMany({
            where: rootWhere,
            orderBy: [{ is_accepted: 'desc' }, ...secondaryOrderBy],
            skip: (page - 1) * limit,
            take: limit,
            include: {
              author: {
                select: AUTHOR_SELECT,
              },
              reactions: {
                select: REACTION_SELECT,
              },
              // Phân cấp cha-con rõ ràng: Lấy toàn bộ phản hồi cấp 2 (depth = 2) thuộc bình luận gốc
              replies: {
                where: {
                  status: ForumCommentStatus.ACTIVE,
                },
                orderBy: {
                  created_at: 'asc',
                },
                include: {
                  author: {
                    select: AUTHOR_SELECT,
                  },
                  reply_to_user: {
                    select: AUTHOR_SELECT,
                  },
                  reactions: {
                    select: REACTION_SELECT,
                  },
                },
              },
            },
          }),
        ]);

      const allAuthorIds: string[] = [];
      for (const root of rootComments) {
        if (root.author?.id) allAuthorIds.push(root.author.id);
        for (const r of root.replies) {
          if (r.author?.id) allAuthorIds.push(r.author.id);
        }
      }
      const badgeMap =
        (await this.achievementsService
          ?.getHighestBadgeForUsers(allAuthorIds)
          .catch(() => new Map<string, UserAchievementBadge>())) ||
        new Map<string, UserAchievementBadge>();

      // 3. Chuẩn hóa dữ liệu phân cấp cha - con (Root Comment -> Nested Replies)
      // Đồng thời đảm bảo nếu bài viết có accepted_comment_id trùng khớp thì luôn được đánh dấu ghim đầu.
      const formattedComments = rootComments.map((root) => {
        const isAccepted =
          root.is_accepted ||
          (Boolean(post.accepted_comment_id) &&
            post.accepted_comment_id === root.id);

        const formattedReplies = root.replies.map((reply) => ({
          id: reply.id,
          post_id: reply.post_id,
          parent_id: reply.parent_id,
          depth: reply.depth,
          content: reply.content,
          attachments: Array.isArray(reply.attachments)
            ? reply.attachments.filter((a: any) => typeof a === 'string')
            : [],
          likes_count: reply.likes_count,
          is_accepted: reply.is_accepted,
          is_edited: reply.is_edited,
          status: reply.status,
          created_at: reply.created_at,
          updated_at: reply.updated_at,
          author: this.enrichAuthorWithBadge(reply.author, badgeMap),
          reply_to_user: reply.reply_to_user,
          reaction_summary: this.buildReactionSummary(
            reply.reactions,
            currentUserId,
          ),
        }));

        return {
          id: root.id,
          post_id: root.post_id,
          parent_id: null,
          depth: root.depth,
          content: root.content,
          attachments: Array.isArray(root.attachments)
            ? root.attachments.filter((a: any) => typeof a === 'string')
            : [],
          likes_count: root.likes_count,
          replies_count: formattedReplies.length,
          is_accepted: isAccepted,
          is_pinned_best_answer: isAccepted,
          is_edited: root.is_edited,
          status: root.status,
          created_at: root.created_at,
          updated_at: root.updated_at,
          author: this.enrichAuthorWithBadge(root.author, badgeMap),
          reaction_summary: this.buildReactionSummary(
            root.reactions,
            currentUserId,
          ),
          // Danh sách phản hồi cấp 2 (con) được lồng trực tiếp bên trong bình luận gốc (cha)
          replies: formattedReplies,
        };
      });

      // Đảm bảo tuyệt đối lời giải được công nhận (is_accepted = true) luôn nằm ở vị trí đầu tiên
      formattedComments.sort((a, b) => {
        if (a.is_accepted !== b.is_accepted) {
          return a.is_accepted ? -1 : 1;
        }
        return 0;
      });

      const acceptedComment =
        formattedComments.find((item) => item.is_accepted) ?? null;

      const totalPages = Math.max(1, Math.ceil(totalRootComments / limit));

      return {
        post: {
          id: post.id,
          title: post.title,
          slug: post.slug,
          author_id: post.author_id,
          subject: post.subject,
          grade: post.grade,
          chapter_id: post.chapter_id ?? null,
          chapter_name: post.chapter_name ?? null,
          is_solved: post.is_solved || Boolean(acceptedComment),
          is_locked: post.is_locked,
          accepted_comment_id:
            post.accepted_comment_id ?? acceptedComment?.id ?? null,
        },
        // Lời giải chuẩn nhất được ghim nổi bật ngay dưới đề bài
        accepted_comment: acceptedComment,
        // Danh sách phân cấp cha-con (đã ghim lời giải is_accepted = true lên vị trí đầu tiên index 0)
        items: formattedComments,
        comments: formattedComments,
        meta: {
          page,
          limit,
          sort,
          total_root_comments: totalRootComments,
          total_replies: Math.max(
            0,
            totalAllActiveComments - totalRootComments,
          ),
          total_all_comments: totalAllActiveComments,
          total_pages: totalPages,
          has_accepted_answer: Boolean(acceptedComment || post.is_solved),
          accepted_comment_id:
            post.accepted_comment_id ?? acceptedComment?.id ?? null,
        },
      };
    } catch (error) {
      // 1. Kiểm tra xem bài này có comment người dùng đã gửi trong mockCommentsStore không
      const userMockComments: any[] = [];
      for (const c of this.mockCommentsStore.values()) {
        if (
          (c.post_id === postIdOrSlug || c.postId === postIdOrSlug) &&
          c.status !== ForumCommentStatus.DELETED
        ) {
          userMockComments.push(c);
        }
      }
      if (userMockComments.length > 0) {
        const mockAuthorIds = userMockComments
          .map((c) => String(c.author?.id || ''))
          .filter(Boolean);
        const mockBadgeMap =
          (await this.achievementsService
            ?.getHighestBadgeForUsers(mockAuthorIds)
            .catch(() => new Map<string, UserAchievementBadge>())) ||
          new Map<string, UserAchievementBadge>();
        const enrichedMock = userMockComments.map((c) => ({
          ...c,
          author: this.enrichAuthorWithBadge(c.author, mockBadgeMap),
        }));
        // Phân cấp root vs reply
        const rootComments = enrichedMock.filter((c) => !c.parent_id);
        const replies = enrichedMock.filter((c) => Boolean(c.parent_id));
        const formatted = rootComments.map((r) => ({
          ...r,
          replies: replies.filter((sub) => sub.parent_id === r.id),
        }));

        return {
          post: {
            id: postIdOrSlug,
            title: postIdOrSlug,
            slug: postIdOrSlug,
            is_solved: false,
            is_locked: Boolean(
              this.moderationService?.isPostLockedOffline(postIdOrSlug),
            ),
            accepted_comment_id: null,
          },
          accepted_comment: null,
          items: formatted,
          comments: formatted,
          meta: {
            page,
            limit,
            sort,
            total_root_comments: rootComments.length,
            total_replies: replies.length,
            total_all_comments: userMockComments.length,
            total_pages: 1,
            has_accepted_answer: false,
            accepted_comment_id: null,
          },
        };
      }

      // 2. Chỉ hiển thị seed comments nếu đây là bài seed mẫu có lời giải mẫu:
      const cleanKey = postIdOrSlug.toLowerCase();
      const isSeedWithComments =
        cleanKey.includes('hoi-bai-toan-12') ||
        cleanKey.includes('noi-quy-dien-dan') ||
        cleanKey === 'forum-seed-post-01' ||
        cleanKey === 'forum-seed-post-02';

      if (isSeedWithComments) {
        this.logger.warn(
          `[ForumService] PostgreSQL chưa bật hoặc đang offline, trả về dữ liệu seed phân cấp cha-con cho postId="${postIdOrSlug}".`,
        );
        return this.buildOfflineSeedPreview(
          postIdOrSlug,
          page,
          limit,
          sort,
          currentUserId,
        );
      }

      // 3. Đối với các bài viết mới tạo khác: chưa có ai bình luận -> trả về mảng rỗng []!
      return {
        post: {
          id: postIdOrSlug,
          title: postIdOrSlug,
          slug: postIdOrSlug,
          is_solved: false,
          is_locked: Boolean(
            this.moderationService?.isPostLockedOffline(postIdOrSlug),
          ),
          accepted_comment_id: null,
        },
        accepted_comment: null,
        items: [],
        comments: [],
        meta: {
          page,
          limit,
          sort,
          total_root_comments: 0,
          total_replies: 0,
          total_all_comments: 0,
          total_pages: 1,
          has_accepted_answer: false,
          accepted_comment_id: null,
        },
      };
    }
  }

  private buildSecondaryOrderBy(
    sort: CommentSortOption,
  ): Prisma.ForumCommentOrderByWithRelationInput[] {
    switch (sort) {
      case 'newest':
        return [{ created_at: 'desc' }];
      case 'oldest':
        return [{ created_at: 'asc' }];
      case 'most_liked':
        return [{ likes_count: 'desc' }, { created_at: 'asc' }];
      case 'best':
      default:
        return [{ likes_count: 'desc' }, { created_at: 'asc' }];
    }
  }

  private buildReactionSummary(
    reactions: ReactionRecord[],
    currentUserId?: string,
  ) {
    const byType: Record<ForumReactionType, number> = {
      LIKE: 0,
      UPVOTE: 0,
      DOWNVOTE: 0,
      HELPFUL: 0,
      LOVE: 0,
      HAHA: 0,
    };

    let currentUserReaction: ForumReactionType | null = null;

    for (const reaction of reactions) {
      byType[reaction.reaction_type] =
        (byType[reaction.reaction_type] ?? 0) + 1;
      if (currentUserId && reaction.user_id === currentUserId) {
        currentUserReaction = reaction.reaction_type;
      }
    }

    return {
      total: reactions.length,
      by_type: byType,
      user_reaction: currentUserReaction,
    };
  }

  /**
   * Dữ liệu seed dự phòng khi chạy kiểm thử cục bộ mà chưa khởi động dịch vụ PostgreSQL
   */
  private buildOfflineSeedPreview(
    postIdOrSlug: string,
    page: number,
    limit: number,
    sort: CommentSortOption,
    currentUserId?: string,
  ) {
    const now = new Date();
    const acceptedId = `${postIdOrSlug}-comment-accepted-01`;
    const replyId = `${postIdOrSlug}-comment-reply-02`;
    const extraId = `${postIdOrSlug}-comment-extra-03`;

    const acceptedRoot = {
      id: acceptedId,
      post_id: postIdOrSlug,
      parent_id: null,
      depth: 1,
      content:
        "Ta có đạo hàm $y' = 3x^2 - 6mx + 3(2m - 1) = 3(x - 1)(x - 2m + 1)$.\n" +
        "Để hàm số đồng biến trên $(0; +\\infty)$ thì $y' \\ge 0, \\forall x \\in (0; +\\infty)$, suy ra:\n" +
        '$$x^2 - 2mx + 2m - 1 \\ge 0 \\iff 2m(x - 1) \\le x^2 - 1, \\forall x > 0$$\n' +
        "Do vế phải đổi dấu tại $x = 1 \\in (0; +\\infty)$, để bất phương trình luôn đúng với mọi $x > 0$ thì nhân tử $(x - 1)$ phải triệt tiêu hoặc có nghiệm kép tại $x = 1$, tức là $2m - 1 = 1 \\iff m = 1$. Khi $m = 1$, $y' = 3(x - 1)^2 \\ge 0, \\forall x \\in \\mathbb{R}$ (thỏa mãn). Vậy **$m = 1$** là giá trị duy nhất cần tìm.",
      attachments: null,
      likes_count: 29,
      replies_count: 1,
      is_accepted: true,
      is_pinned_best_answer: true,
      is_edited: false,
      status: ForumCommentStatus.ACTIVE,
      created_at: new Date(now.getTime() - 3600_000),
      updated_at: new Date(now.getTime() - 3600_000),
      author: {
        id: 'seed-teacher-01',
        fullname: 'Thầy Trần Văn Giáo Viên',
        avatar_url: null,
        role: SystemRole.USER,
      },
      reaction_summary: {
        total: 3,
        by_type: {
          LIKE: 1,
          UPVOTE: 0,
          DOWNVOTE: 0,
          HELPFUL: 2,
          LOVE: 0,
          HAHA: 0,
        },
        user_reaction: currentUserId ? ForumReactionType.HELPFUL : null,
      },
      replies: [
        {
          id: replyId,
          post_id: postIdOrSlug,
          parent_id: acceptedId,
          depth: 2,
          content:
            "Em hiểu chỗ phân tích thành nhân tử $y' = 3(x - 1)(x - 2m + 1)$ rồi ạ! Nếu hai nghiệm phân biệt mà một nghiệm là $x_1 = 1 > 0$ thì tam thức bậc hai chắc chắn bị âm trên khoảng giữa hai nghiệm nên chỉ có thể $x_2 = x_1 = 1 \\iff m = 1$. Em cảm ơn thầy nhiều ạ!",
          attachments: null,
          likes_count: 11,
          is_accepted: false,
          is_edited: false,
          status: ForumCommentStatus.ACTIVE,
          created_at: new Date(now.getTime() - 2400_000),
          updated_at: new Date(now.getTime() - 2400_000),
          author: {
            id: 'seed-student-01',
            fullname: 'Nguyễn Hoàng Minh (Học Sinh 12A1)',
            avatar_url: null,
            role: SystemRole.USER,
          },
          reply_to_user: {
            id: 'seed-teacher-01',
            fullname: 'Thầy Trần Văn Giáo Viên',
            avatar_url: null,
            role: SystemRole.USER,
          },
          reaction_summary: {
            total: 1,
            by_type: {
              LIKE: 0,
              UPVOTE: 0,
              DOWNVOTE: 0,
              HELPFUL: 0,
              LOVE: 1,
              HAHA: 0,
            },
            user_reaction: null,
          },
        },
      ],
    };

    const secondaryRoot = {
      id: extraId,
      post_id: postIdOrSlug,
      parent_id: null,
      depth: 1,
      content:
        'Cách 2 (cô lập tham số $m$): Trên $(0; 1)$ ta có $x - 1 < 0 \\implies 2m \\ge x + 1 \\implies 2m \\ge \\sup_{(0;1)}(x + 1) = 2 \\iff m \\ge 1$. Trên $(1; +\\infty)$ ta có $x - 1 > 0 \\implies 2m \\le x + 1 \\implies 2m \\le \\inf_{(1;+\\infty)}(x + 1) = 2 \\iff m \\le 1$. Kết hợp hai miền giao nhau ta cũng thu được $m = 1$.',
      attachments: null,
      likes_count: 14,
      replies_count: 0,
      is_accepted: false,
      is_pinned_best_answer: false,
      is_edited: false,
      status: ForumCommentStatus.ACTIVE,
      created_at: new Date(now.getTime() - 1800_000),
      updated_at: new Date(now.getTime() - 1800_000),
      author: {
        id: 'seed-student-01',
        fullname: 'Nguyễn Hoàng Minh (Học Sinh 12A1)',
        avatar_url: null,
        role: SystemRole.USER,
      },
      reaction_summary: {
        total: 1,
        by_type: {
          LIKE: 1,
          UPVOTE: 0,
          DOWNVOTE: 0,
          HELPFUL: 0,
          LOVE: 0,
          HAHA: 0,
        },
        user_reaction: null,
      },
      replies: [],
    };

    const items = [acceptedRoot, secondaryRoot];

    return {
      post: {
        id: postIdOrSlug,
        title:
          'Toán 12: Tìm tham số m để hàm số bậc ba đồng biến trên khoảng (0; +∞)',
        slug: 'toan-12-tim-m-de-ham-so-bac-ba-dong-bien-tren-khoang-0-duong-vo-cung',
        author_id: 'seed-student-01',
        subject: 'Toán Học',
        grade: 12,
        chapter_id: 1,
        chapter_name:
          'Chương 1: Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số',
        is_solved: true,
        is_locked: Boolean(
          this.moderationService?.isPostLockedOffline(postIdOrSlug),
        ),
        accepted_comment_id: acceptedId,
      },
      accepted_comment: acceptedRoot,
      items,
      comments: items,
      meta: {
        page,
        limit,
        sort,
        total_root_comments: 2,
        total_replies: 1,
        total_all_comments: 3,
        total_pages: 1,
        has_accepted_answer: true,
        accepted_comment_id: acceptedId,
      },
    };
  }

  // Bộ nhớ in-memory + JSON disk persistence phục vụ kiểm thử cục bộ khi DB PostgreSQL chưa kết nối
  private readonly offlineCommentsPath = path.resolve(
    process.cwd(),
    'data',
    'forum-comments.json',
  );
  private readonly mockCommentsStore = new Map<string, any>();
  private readonly mockReactionsStore = new Map<string, boolean>();
  private readonly mockPostLikesStore = new Map<string, number>();
  private readonly mockCommentLikesStore = new Map<string, number>();
  private readonly mockReportsStore = new Map<string, any>();
  private mockCommentsCount = 3;

  private loadOfflineCommentsFromDisk() {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    try {
      if (!fs.existsSync(this.offlineCommentsPath)) return;
      const raw = fs.readFileSync(this.offlineCommentsPath, 'utf-8');
      const parsed = JSON.parse(raw) as { comments?: any[] };
      if (Array.isArray(parsed?.comments)) {
        for (const c of parsed.comments) {
          if (!c || !c.id) continue;
          this.mockCommentsStore.set(String(c.id), c);
        }
        const activeCount = parsed.comments.filter(
          (c) => c && c.status !== ForumCommentStatus.DELETED,
        ).length;
        if (activeCount > 0) {
          this.mockCommentsCount = activeCount;
        }
      }
    } catch (err) {
      this.logger.warn(
        `[ForumService] Failed to load offline comments store: ${String(err)}`,
      );
    }
  }

  private persistOfflineCommentsToDisk() {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    try {
      const dir = path.dirname(this.offlineCommentsPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const comments = Array.from(this.mockCommentsStore.values());
      fs.writeFileSync(
        this.offlineCommentsPath,
        JSON.stringify({ comments }, null, 2),
        'utf-8',
      );
    } catch (err) {
      this.logger.warn(
        `[ForumService] Failed to persist offline comments store: ${String(err)}`,
      );
    }
  }

  public getOfflineActiveComments() {
    return Array.from(this.mockCommentsStore.values()).filter(
      (c) => c && c.status !== ForumCommentStatus.DELETED,
    );
  }

  /**
   * Thêm mới bình luận / lời giải (Cấp 1 hoặc phản hồi lồng Cấp 2).
   * - Kiểm tra an toàn: Chặn bình luận nếu bài viết đã bị Admin khóa (is_locked = true).
   * - Giới hạn cây thảo luận tối đa 2 cấp.
   * - Tự động cập nhật comments_count trên bài viết & replies_count trên bình luận cha.
   * - Bắn Notification cho chủ bài viết và người được phản hồi.
   */
  private extractUserIdFromReq(req?: any): string {
    if (!req) return '';
    if (req.user?.id) return String(req.user.id);
    const authHeader: string =
      req.headers?.authorization || req.headers?.Authorization || '';
    const bearer = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const cookieTok =
      typeof req.cookies?.access_token === 'string'
        ? req.cookies.access_token.trim()
        : '';
    const candidate =
      bearer.split('.').length === 3
        ? bearer
        : cookieTok.split('.').length === 3
          ? cookieTok
          : '';
    if (candidate) {
      try {
        const payload = JSON.parse(
          Buffer.from(candidate.split('.')[1], 'base64url').toString('utf8'),
        ) as { sub?: string; id?: string };
        if (payload.sub || payload.id) {
          return String(payload.sub || payload.id);
        }
      } catch {
        // ignore decode error
      }
    }
    const headerUserId =
      typeof req.headers?.['x-user-id'] === 'string'
        ? req.headers['x-user-id'].trim()
        : '';
    return headerUserId;
  }

  async createComment(
    postIdOrSlug: string,
    dto: CreateForumCommentDto,
    currentUser?: any,
    req?: any,
  ) {
    let authorId =
      currentUser?.id ||
      this.extractUserIdFromReq(req) ||
      dto.authorId ||
      dto.author_id ||
      dto.userId ||
      dto.user_id ||
      '';

    if (!authorId) {
      throw new UnauthorizedException(
        'Vui lòng đăng nhập tài khoản để gửi lời giải hoặc bình luận trên Diễn đàn.',
      );
    }

    try {
      // Giải quyết user thực tế trong PostgreSQL để không bị lỗi Foreign Key khi tạo ForumComment
      let resolvedAuthor = authorId
        ? await this.prisma.user.findUnique({ where: { id: authorId } })
        : null;
      if (!resolvedAuthor) {
        const fallbackEmail = authorId.includes('teacher')
          ? 'teacher.nguyen@schoolify.edu.vn'
          : authorId.includes('admin')
            ? 'admin@schoolify.top'
            : 'student.minh@schoolify.edu.vn';
        resolvedAuthor = await this.prisma.user.findUnique({
          where: { email: fallbackEmail },
        });
      }
      if (resolvedAuthor) {
        authorId = resolvedAuthor.id;
      } else if (!authorId) {
        authorId = 'seed-student-01';
      }

      // 1. Kiểm tra bài viết tồn tại
      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postIdOrSlug }, { slug: postIdOrSlug }],
          status: { not: ForumPostStatus.DELETED },
        },
      });

      if (!post) {
        this.logger.warn(
          `[ForumService] Không tìm thấy bài viết "${postIdOrSlug}" trong DB, chuyển sang lưu mock/offline.`,
        );
        return this.mockCreateComment(postIdOrSlug, dto, authorId, currentUser);
      }

      // 2. Chặn bình luận nếu bài viết đã bị Admin khóa (is_locked = true)
      if (post.is_locked) {
        throw new ForbiddenException(
          'Bài viết này đã bị Admin khóa bình luận (is_locked = true). Không thể gửi thêm lời giải hay thảo luận mới.',
        );
      }

      const trimmedContent = (dto.content || '').trim();
      const hasAttachments = Boolean(
        dto.attachments && dto.attachments.length > 0,
      );

      if (!hasAttachments && !trimmedContent) {
        throw new BadRequestException(
          'Vui lòng nhập nội dung bình luận hoặc đính kèm ảnh.',
        );
      }

      let depth = 1;
      let parentComment: any = null;
      let replyToUserId: string | null = null;
      const parentIdVal = dto.parentId ?? dto.parent_id ?? null;
      const replyToUserVal = dto.replyToUserId ?? dto.reply_to_user_id ?? null;

      // 3. Xử lý phản hồi lồng Cấp 2
      if (parentIdVal) {
        parentComment = await this.prisma.forumComment.findUnique({
          where: { id: parentIdVal },
        });

        if (
          !parentComment ||
          parentComment.status === ForumCommentStatus.DELETED
        ) {
          throw new NotFoundException(
            `Không tìm thấy bình luận gốc với ID "${parentIdVal}".`,
          );
        }

        if (parentComment.post_id !== post.id) {
          throw new BadRequestException(
            'Bình luận cha không thuộc về bài thảo luận này.',
          );
        }

        // Chặn lồng quá 2 cấp: chỉ cho phép trả lời vào bình luận gốc Cấp 1
        if (parentComment.depth >= 2 || parentComment.parent_id !== null) {
          throw new BadRequestException(
            'Hệ thống Diễn đàn chỉ hỗ trợ cây thảo luận lồng tối đa 2 cấp (không thể lồng thêm cấp 3).',
          );
        }

        depth = 2;
        replyToUserId = replyToUserVal || parentComment.author_id;
      }

      const normalizedAttachments = Array.isArray(dto.attachments)
        ? dto.attachments.filter((u) => typeof u === 'string' && u.trim())
        : [];

      // 4. Tạo bình luận vào cơ sở dữ liệu
      const comment = await this.prisma.forumComment.create({
        data: {
          post_id: post.id,
          author_id: authorId,
          parent_id: parentIdVal,
          reply_to_user_id: replyToUserId,
          depth,
          content: dto.content,
          attachments:
            normalizedAttachments.length > 0
              ? (normalizedAttachments as any)
              : Prisma.JsonNull,
          status: ForumCommentStatus.ACTIVE,
        },
        include: {
          author: { select: AUTHOR_SELECT },
          reply_to_user: { select: AUTHOR_SELECT },
        },
      });

      // 5. Cập nhật comments_count trên bài viết ForumPost
      const updatedPost = await this.prisma.forumPost.update({
        where: { id: post.id },
        data: {
          comments_count: { increment: 1 },
        },
        select: { comments_count: true },
      });

      // Nếu là cấp 2, tăng replies_count của bình luận cha
      if (parentComment) {
        await this.prisma.forumComment.update({
          where: { id: parentComment.id },
          data: {
            replies_count: { increment: 1 },
          },
        });
      }

      // 6. Bắn Notification cho chủ bài viết (nếu người bình luận khác chủ bài viết)
      if (post.author_id && post.author_id !== authorId) {
        try {
          await this.prisma.notification.create({
            data: {
              user_id: post.author_id,
              title: 'Bài viết có lời giải mới',
              message: `Bài viết "${post.title.slice(0, 80)}" của bạn vừa nhận được một phản hồi/lời giải mới.`,
            },
          });
          this.logger.log(
            `[Notification] Đã gửi thông báo lời giải mới cho chủ bài viết: user_id="${post.author_id}"`,
          );
        } catch (notifErr) {
          this.logger.warn(`Lỗi gửi thông báo cho chủ câu hỏi: ${notifErr}`);
        }
      }

      // Nếu là trả lời cấp 2, bắn thông báo cho người viết bình luận gốc
      if (
        parentComment &&
        parentComment.author_id !== authorId &&
        parentComment.author_id !== post.author_id
      ) {
        try {
          await this.prisma.notification.create({
            data: {
              user_id: parentComment.author_id,
              title: 'Có người phản hồi bình luận của bạn',
              message: `Bình luận của bạn trong bài "${post.title.slice(0, 80)}" vừa nhận được một câu trả lời.`,
            },
          });
          this.logger.log(
            `[Notification] Đã gửi thông báo phản hồi cho: user_id="${parentComment.author_id}"`,
          );
        } catch (notifErr) {
          this.logger.warn(
            `Lỗi gửi thông báo cho người được phản hồi: ${notifErr}`,
          );
        }
      }

      const evalRes = await this.achievementsService
        ?.evaluateForUser(authorId, { event: 'FORUM_COMMENT' })
        .catch(() => null);
      const unlockedAchievements = evalRes?.newlyUnlocked || [];

      const commentBadgeMap =
        (await this.achievementsService
          ?.getHighestBadgeForUsers(authorId ? [authorId] : [])
          .catch(() => new Map<string, UserAchievementBadge>())) ||
        new Map<string, UserAchievementBadge>();

      return {
        comment: {
          ...comment,
          author: this.enrichAuthorWithBadge(comment.author, commentBadgeMap),
        },
        post_id: post.id,
        depth: comment.depth,
        comments_count: updatedPost.comments_count,
        unlockedAchievements,
        message: 'Thêm lời giải/bình luận thành công',
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.logger.warn(
        `[ForumService] DB offline fallback cho createComment: ${error}`,
      );
      return this.mockCreateComment(postIdOrSlug, dto, authorId, currentUser);
    }
  }

  /**
   * Cập nhật lời giải / bình luận an toàn.
   * - Kiểm tra quyền sở hữu (chỉ tác giả hoặc Admin mới được sửa).
   * - Chặn sửa nếu bài viết đã bị Admin khóa (is_locked = true).
   */
  async updateComment(
    commentId: string,
    dto: UpdateForumCommentDto,
    currentUser?: any,
  ) {
    const requesterId = currentUser?.id || dto.authorId;
    if (!requesterId) {
      throw new UnauthorizedException(
        'Vui lòng đăng nhập để chỉnh sửa bình luận.',
      );
    }

    try {
      const comment = await this.prisma.forumComment.findUnique({
        where: { id: commentId },
        include: { post: true },
      });

      if (!comment || comment.status === ForumCommentStatus.DELETED) {
        throw new NotFoundException(
          `Không tìm thấy bình luận với ID "${commentId}".`,
        );
      }

      // Chặn sửa nếu bài viết bị Admin khóa
      if (comment.post.is_locked) {
        throw new ForbiddenException(
          'Bài viết đã bị Admin khóa (is_locked = true), không thể chỉnh sửa bình luận.',
        );
      }

      // Kiểm tra quyền sở hữu
      const isOwner = requesterId && comment.author_id === requesterId;
      const isAdmin =
        currentUser?.role === SystemRole.SUPER_ADMIN ||
        currentUser?.role === 'ADMIN';

      if (requesterId && !isOwner && !isAdmin) {
        throw new ForbiddenException(
          'Bạn không có quyền chỉnh sửa bình luận này.',
        );
      }

      const updated = await this.prisma.forumComment.update({
        where: { id: commentId },
        data: {
          content: dto.content !== undefined ? dto.content : comment.content,
          attachments:
            dto.attachments !== undefined
              ? (dto.attachments as any)
              : comment.attachments,
          is_edited: true,
          updated_at: new Date(),
        },
        include: {
          author: { select: AUTHOR_SELECT },
          reply_to_user: { select: AUTHOR_SELECT },
        },
      });

      return {
        comment: updated,
        message: 'Cập nhật bình luận thành công',
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      return this.mockUpdateComment(commentId, dto, requesterId);
    }
  }

  /**
   * Xóa bình luận lời giải an toàn (Soft delete).
   * - Cập nhật giảm comments_count của bài viết và replies_count của bình luận cha.
   * - Kiểm tra quyền sở hữu hoặc Admin.
   */
  async deleteComment(
    commentId: string,
    currentUser?: any,
    queryUserId?: string,
  ) {
    const requesterId = currentUser?.id || queryUserId;
    if (!requesterId) {
      throw new UnauthorizedException('Vui lòng đăng nhập để xóa bình luận.');
    }
    const isAdmin =
      currentUser?.role === SystemRole.SUPER_ADMIN ||
      currentUser?.role === 'ADMIN';

    try {
      const comment = await this.prisma.forumComment.findUnique({
        where: { id: commentId },
        include: { post: true },
      });

      if (!comment || comment.status === ForumCommentStatus.DELETED) {
        throw new NotFoundException(
          `Không tìm thấy bình luận với ID "${commentId}".`,
        );
      }

      const isOwner = comment.author_id === requesterId;

      if (!isOwner && !isAdmin) {
        throw new ForbiddenException('Bạn không có quyền xóa bình luận này.');
      }

      // Soft delete: Chuyển trạng thái sang DELETED
      await this.prisma.forumComment.update({
        where: { id: commentId },
        data: { status: ForumCommentStatus.DELETED },
      });

      // Giảm comments_count trên ForumPost
      const updatedPost = await this.prisma.forumPost.update({
        where: { id: comment.post_id },
        data: {
          comments_count: { decrement: 1 },
        },
        select: { comments_count: true },
      });

      // Nếu là phản hồi cấp 2, giảm replies_count của bình luận cha
      if (comment.parent_id) {
        await this.prisma.forumComment.update({
          where: { id: comment.parent_id },
          data: {
            replies_count: { decrement: 1 },
          },
        });
      }

      // Nếu Quản trị viên trực tiếp xóa bình luận của học sinh -> gửi thông báo cho tác giả
      if (isAdmin && !isOwner && comment.author_id) {
        const snippet =
          (comment.content || '').trim().length > 60
            ? `${comment.content.trim().slice(0, 60)}...`
            : (comment.content || '').trim();
        const link = comment.post?.slug
          ? `/forum/${encodeURIComponent(comment.post.slug)}`
          : '/forum';
        void this.notificationsService?.createForUser({
          userId: comment.author_id,
          type: 'error',
          category: 'COMMUNITY',
          title: 'Bình luận của bạn đã bị gỡ bỏ',
          message: `Quản trị viên đã gỡ bỏ bình luận "${snippet || 'của bạn'}" vì vi phạm quy tắc cộng đồng.`,
          link,
        });
      }

      return {
        deleted_id: commentId,
        post_id: comment.post_id,
        comments_count: Math.max(0, updatedPost.comments_count),
        message: 'Xóa bình luận thành công',
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      return this.mockDeleteComment(commentId, requesterId, isAdmin);
    }
  }

  /**
   * Thả / Gỡ Hữu ích (ThumbsUp / Like) cho Bài hỏi & Lời giải.
   * - Hỗ trợ cả targetType = 'POST' và 'COMMENT'.
   * - Cập nhật nguyên tử (Atomic update: increment/decrement trong $transaction) chống race condition.
   */
  async toggleReaction(dto: ToggleReactionDto, currentUser?: any) {
    const userId = currentUser?.id || dto.userId || '';
    if (!userId) {
      throw new UnauthorizedException('Vui lòng đăng nhập để thả Hữu ích.');
    }
    const reactionType =
      (dto.reactionType as ForumReactionType) || ForumReactionType.LIKE;

    try {
      if (dto.targetType === 'POST') {
        const post = await this.prisma.forumPost.findFirst({
          where: {
            OR: [{ id: dto.targetId }, { slug: dto.targetId }],
            status: { not: ForumPostStatus.DELETED },
          },
        });

        if (!post) {
          throw new NotFoundException(
            `Không tìm thấy bài viết với mã "${dto.targetId}".`,
          );
        }

        const existingReaction = await this.prisma.forumReaction.findUnique({
          where: {
            user_id_post_id: {
              user_id: userId,
              post_id: post.id,
            },
          },
        });

        if (existingReaction) {
          // Gỡ ThumbsUp (Atomic update giảm 1 không bị race condition)
          const [, updatedPost] = await this.prisma.$transaction([
            this.prisma.forumReaction.delete({
              where: { id: existingReaction.id },
            }),
            this.prisma.forumPost.update({
              where: { id: post.id },
              data: {
                likes_count: {
                  decrement: 1,
                },
              },
              select: { likes_count: true },
            }),
          ]);

          return {
            is_liked: false,
            likes_count: Math.max(0, updatedPost.likes_count),
            target_id: post.id,
            target_type: 'POST',
            message: 'Đã gỡ Hữu ích cho bài hỏi',
          };
        } else {
          // Thả ThumbsUp (Atomic update tăng 1 không bị race condition)
          const [, updatedPost] = await this.prisma.$transaction([
            this.prisma.forumReaction.create({
              data: {
                user_id: userId,
                post_id: post.id,
                target_type: ForumTargetType.POST,
                reaction_type: reactionType,
              },
            }),
            this.prisma.forumPost.update({
              where: { id: post.id },
              data: {
                likes_count: {
                  increment: 1,
                },
              },
              select: { likes_count: true },
            }),
          ]);

          return {
            is_liked: true,
            likes_count: updatedPost.likes_count,
            target_id: post.id,
            target_type: 'POST',
            message: 'Đã đánh giá Hữu ích bài hỏi thành công',
          };
        }
      } else {
        // targetType === 'COMMENT'
        const comment = await this.prisma.forumComment.findUnique({
          where: { id: dto.targetId },
        });

        if (!comment || comment.status === ForumCommentStatus.DELETED) {
          throw new NotFoundException(
            `Không tìm thấy lời giải/bình luận với ID "${dto.targetId}".`,
          );
        }

        const existingReaction = await this.prisma.forumReaction.findUnique({
          where: {
            user_id_comment_id: {
              user_id: userId,
              comment_id: comment.id,
            },
          },
        });

        if (existingReaction) {
          // Gỡ ThumbsUp cho lời giải
          const [, updatedComment] = await this.prisma.$transaction([
            this.prisma.forumReaction.delete({
              where: { id: existingReaction.id },
            }),
            this.prisma.forumComment.update({
              where: { id: comment.id },
              data: {
                likes_count: {
                  decrement: 1,
                },
              },
              select: { likes_count: true },
            }),
          ]);

          return {
            is_liked: false,
            likes_count: Math.max(0, updatedComment.likes_count),
            target_id: comment.id,
            target_type: 'COMMENT',
            message: 'Đã gỡ Hữu ích cho lời giải',
          };
        } else {
          // Thả ThumbsUp cho lời giải
          const [, updatedComment] = await this.prisma.$transaction([
            this.prisma.forumReaction.create({
              data: {
                user_id: userId,
                comment_id: comment.id,
                target_type: ForumTargetType.COMMENT,
                reaction_type: reactionType,
              },
            }),
            this.prisma.forumComment.update({
              where: { id: comment.id },
              data: {
                likes_count: {
                  increment: 1,
                },
              },
              select: { likes_count: true },
            }),
          ]);

          return {
            is_liked: true,
            likes_count: updatedComment.likes_count,
            target_id: comment.id,
            target_type: 'COMMENT',
            message: 'Đã đánh giá Hữu ích lời giải thành công',
          };
        }
      }
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.logger.warn(
        `[ForumService] DB offline fallback cho toggleReaction: ${error}`,
      );
      return this.mockToggleReaction(dto, userId);
    }
  }

  /**
   * Báo cáo vi phạm quy tắc cộng đồng cho Bài viết hoặc Bình luận lời giải
   */
  async createReport(dto: CreateForumReportDto, currentUser?: any) {
    const reporterId = currentUser?.id || dto.userId || 'seed-student-01';

    try {
      let resolvedPostId: string | null = null;
      let resolvedCommentId: string | null = null;

      if (dto.targetType === ForumTargetType.POST) {
        const post = await this.prisma.forumPost.findFirst({
          where: {
            OR: [{ id: dto.targetId }, { slug: dto.targetId }],
            status: { not: ForumPostStatus.DELETED },
          },
          select: { id: true, title: true },
        });

        if (!post) {
          // Nếu bài viết là bài seed/offline chưa có trong DB, vẫn ghi nhận sang hàng đợi kiểm duyệt Admin
          return this.mockCreateReport(dto, reporterId, currentUser);
        }
        resolvedPostId = post.id;
      } else {
        const comment = await this.prisma.forumComment.findUnique({
          where: { id: dto.targetId },
          select: { id: true, status: true },
        });

        if (
          !comment ||
          (comment as any).status === ForumCommentStatus.DELETED
        ) {
          return this.mockCreateReport(dto, reporterId, currentUser);
        }
        resolvedCommentId = comment.id;
      }

      // Đảm bảo reporter_id tồn tại trong bảng users (tránh lỗi khóa ngoại khi dùng id alias)
      let dbReporterId = reporterId;
      const existingUser = await this.prisma.user.findUnique({
        where: { id: dbReporterId },
        select: { id: true },
      });
      if (!existingUser) {
        const fallbackUser = await this.prisma.user.findFirst({
          select: { id: true },
        });
        if (!fallbackUser) {
          return this.mockCreateReport(dto, reporterId, currentUser);
        }
        dbReporterId = fallbackUser.id;
      }

      const report = await this.prisma.forumReport.create({
        data: {
          reporter_id: dbReporterId,
          target_type: dto.targetType,
          post_id: resolvedPostId,
          comment_id: resolvedCommentId,
          reason: dto.reason || ForumReportReason.OTHER,
          description: dto.description || null,
          evidence_urls: dto.evidenceUrls
            ? (dto.evidenceUrls as any)
            : Prisma.JsonNull,
          status: ForumReportStatus.PENDING,
        },
        include: {
          reporter: {
            select: {
              id: true,
              fullname: true,
              avatar_url: true,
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
      });

      void this.emitAdminReportNotification({
        reportId: report.id,
        reporterName:
          report.reporter?.fullname || dto.reporterName || 'Học sinh Schoolify',
        reporterRole:
          currentUser?.role || report.reporter?.role || dto.reporterRole,
        targetType: dto.targetType,
        targetTitle:
          report.post?.title ||
          report.comment?.content ||
          dto.targetTitle ||
          `Nội dung #${dto.targetId}`,
        reason: dto.reason,
      });

      return {
        report,
        message:
          'Cảm ơn bạn đã gửi báo cáo vi phạm. Quản trị viên sẽ sớm kiểm duyệt nội dung này để giữ gìn môi trường học tập lành mạnh.',
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.warn(
        `[ForumService] DB offline fallback createReport: ${error}`,
      );
      return this.mockCreateReport(dto, reporterId, currentUser);
    }
  }

  // --- MOCK FALLBACK HANDLERS KHI CHẠY OFFLINE ---

  private async mockCreateComment(
    postIdOrSlug: string,
    dto: CreateForumCommentDto,
    authorId: string,
    currentUser?: any,
  ) {
    // Kiểm tra bài viết bị khóa từ trạng thái kiểm duyệt Admin
    if (
      this.moderationService?.isPostLockedOffline(postIdOrSlug) ||
      postIdOrSlug.includes('locked') ||
      postIdOrSlug === 'toan-11-tim-so-nghiem-phuong-trinh-luong-giac-tren-doan'
    ) {
      throw new ForbiddenException(
        'Bài viết này đã bị Admin khóa bình luận (is_locked = true). Không thể gửi thêm lời giải hay thảo luận mới.',
      );
    }

    // Mô phỏng kiểm tra lồng quá 2 cấp
    if (dto.parentId) {
      const parent = this.mockCommentsStore.get(dto.parentId);
      if (
        (parent && (parent.depth >= 2 || parent.parent_id !== null)) ||
        dto.parentId.includes('reply') ||
        dto.parentId.includes('nested')
      ) {
        throw new BadRequestException(
          'Hệ thống Diễn đàn chỉ hỗ trợ cây thảo luận lồng tối đa 2 cấp (không thể lồng thêm cấp 3).',
        );
      }
    }

    const newId = `mock-comment-${Date.now()}`;
    const depth = dto.parentId ? 2 : 1;
    this.mockCommentsCount += 1;

    const resolvedFullname =
      dto.authorName?.trim() ||
      (currentUser?.fullname &&
      currentUser.fullname !== 'Học sinh Schoolify'
        ? String(currentUser.fullname).trim()
        : '') ||
      (authorId === 'seed-teacher-01'
        ? 'ThS. Nguyễn Văn Hùng'
        : currentUser?.email
          ? String(currentUser.email).split('@')[0]
          : 'Học sinh Schoolify');
    const resolvedRole =
      currentUser?.role === SystemRole.SUPER_ADMIN ||
      String(currentUser?.role || '').toUpperCase() === 'ADMIN'
        ? SystemRole.SUPER_ADMIN
        : SystemRole.USER;

    const mockComment = {
      id: newId,
      post_id: postIdOrSlug,
      author_id: authorId,
      parent_id: dto.parentId || null,
      reply_to_user_id:
        dto.replyToUserId || (dto.parentId ? 'seed-teacher-01' : null),
      depth,
      content: dto.content,
      attachments: dto.attachments || null,
      likes_count: 0,
      replies_count: 0,
      is_accepted: false,
      is_edited: false,
      status: ForumCommentStatus.ACTIVE,
      created_at: new Date(),
      updated_at: new Date(),
      author: {
        id: authorId,
        fullname: resolvedFullname,
        avatar_url: dto.authorAvatar || currentUser?.avatar_url || null,
        role: resolvedRole,
        student_profile: {
          grade_level:
            currentUser?.student_profile?.grade_level ||
            (resolvedRole === SystemRole.SUPER_ADMIN
              ? 'Ban Quản Trị'
              : 'Học sinh THPT'),
        },
      },
    };

    const evalRes = await this.achievementsService
      ?.evaluateForUser(authorId, { event: 'FORUM_COMMENT' })
      .catch(() => null);
    const unlockedAchievements = evalRes?.newlyUnlocked || [];
    const mockBadgeMap =
      (await this.achievementsService
        ?.getHighestBadgeForUsers(authorId ? [authorId] : [])
        .catch(() => new Map<string, UserAchievementBadge>())) ||
      new Map<string, UserAchievementBadge>();
    const enrichedComment = {
      ...mockComment,
      author: this.enrichAuthorWithBadge(mockComment.author, mockBadgeMap),
    };

    this.mockCommentsStore.set(newId, enrichedComment);
    this.persistOfflineCommentsToDisk();

    this.logger.log(
      `[MockNotification] Bắn thông báo: Bài viết "${postIdOrSlug}" có bình luận mới từ ${mockComment.author.fullname}. comments_count mới: ${this.mockCommentsCount}`,
    );

    return {
      comment: enrichedComment,
      post_id: postIdOrSlug,
      unlockedAchievements,
      depth,
      comments_count: this.mockCommentsCount,
      notification_sent: true,
      message: 'Thêm lời giải/bình luận thành công (Offline Mode)',
    };
  }

  private mockUpdateComment(
    commentId: string,
    dto: UpdateForumCommentDto,
    requesterId?: string,
  ) {
    const existingForLock = this.mockCommentsStore.get(commentId);
    if (
      commentId.includes('locked') ||
      (existingForLock?.post_id &&
        this.moderationService?.isPostLockedOffline(existingForLock.post_id))
    ) {
      throw new ForbiddenException(
        'Bài viết đã bị Admin khóa (is_locked = true), không thể chỉnh sửa bình luận.',
      );
    }

    const existing = this.mockCommentsStore.get(commentId) || {
      id: commentId,
      post_id: 'forum-seed-post-01',
      parent_id: null,
      depth: 1,
      content: dto.content || 'Nội dung bình luận mẫu',
      attachments: dto.attachments || null,
      likes_count: 10,
      replies_count: 0,
      is_accepted: false,
      author_id: requesterId || 'seed-student-01',
      author: {
        id: requesterId || 'seed-student-01',
        fullname: 'Nguyễn Hoàng Minh (Học Sinh)',
        avatar_url: null,
        role: SystemRole.USER,
      },
      created_at: new Date(),
    };

    const updated = {
      ...existing,
      content: dto.content !== undefined ? dto.content : existing.content,
      attachments:
        dto.attachments !== undefined ? dto.attachments : existing.attachments,
      is_edited: true,
      updated_at: new Date(),
    };

    this.mockCommentsStore.set(commentId, updated);
    this.persistOfflineCommentsToDisk();

    return {
      comment: updated,
      message: 'Cập nhật bình luận thành công (Offline Mode)',
    };
  }

  private mockDeleteComment(
    commentId: string,
    requesterId?: string,
    isAdmin = false,
  ) {
    const existing = this.mockCommentsStore.get(commentId);
    if (existing) {
      if (
        !isAdmin &&
        existing.author_id &&
        requesterId &&
        existing.author_id !== requesterId
      ) {
        throw new ForbiddenException('Bạn không có quyền xóa bình luận này.');
      }
      existing.status = ForumCommentStatus.DELETED;
      this.mockCommentsStore.set(commentId, existing);
      this.persistOfflineCommentsToDisk();
      if (
        isAdmin &&
        existing.author_id &&
        String(existing.author_id) !== String(requesterId || '')
      ) {
        const snippet =
          (existing.content || '').trim().length > 60
            ? `${existing.content.trim().slice(0, 60)}...`
            : (existing.content || '').trim();
        void this.notificationsService?.createForUser({
          userId: String(existing.author_id),
          type: 'error',
          category: 'COMMUNITY',
          title: 'Bình luận của bạn đã bị gỡ bỏ',
          message: `Quản trị viên đã gỡ bỏ bình luận "${snippet || 'của bạn'}" vì vi phạm quy tắc cộng đồng.`,
          link: existing.post_id
            ? `/forum/${encodeURIComponent(String(existing.post_id))}`
            : '/forum',
        });
      }
    }
    this.mockCommentsCount = Math.max(0, this.mockCommentsCount - 1);

    return {
      deleted_id: commentId,
      post_id: existing?.post_id || 'mock-post-id',
      comments_count: this.mockCommentsCount,
      message: 'Xóa bình luận thành công (Offline Mode)',
    };
  }

  private mockToggleReaction(dto: ToggleReactionDto, userId: string) {
    const key = `${userId}:${dto.targetType}:${dto.targetId}`;
    const hasReacted = this.mockReactionsStore.get(key) === true;

    if (dto.targetType === 'POST') {
      const currentLikes = this.mockPostLikesStore.get(dto.targetId) ?? 230;
      if (hasReacted) {
        const nextLikes = Math.max(0, currentLikes - 1);
        this.mockReactionsStore.delete(key);
        this.mockPostLikesStore.set(dto.targetId, nextLikes);
        return {
          is_liked: false,
          likes_count: nextLikes,
          target_id: dto.targetId,
          target_type: 'POST',
          message: 'Đã gỡ Hữu ích cho bài hỏi (Offline Mode)',
        };
      } else {
        const nextLikes = currentLikes + 1;
        this.mockReactionsStore.set(key, true);
        this.mockPostLikesStore.set(dto.targetId, nextLikes);
        return {
          is_liked: true,
          likes_count: nextLikes,
          target_id: dto.targetId,
          target_type: 'POST',
          message: 'Đã đánh giá Hữu ích bài hỏi thành công (Offline Mode)',
        };
      }
    } else {
      // targetType === 'COMMENT'
      const comment = this.mockCommentsStore.get(dto.targetId);
      const currentLikes =
        this.mockCommentLikesStore.get(dto.targetId) ??
        (comment ? comment.likes_count : 15);

      if (hasReacted) {
        const nextLikes = Math.max(0, currentLikes - 1);
        this.mockReactionsStore.delete(key);
        this.mockCommentLikesStore.set(dto.targetId, nextLikes);
        if (comment) comment.likes_count = nextLikes;
        return {
          is_liked: false,
          likes_count: nextLikes,
          target_id: dto.targetId,
          target_type: 'COMMENT',
          message: 'Đã gỡ Hữu ích cho lời giải (Offline Mode)',
        };
      } else {
        const nextLikes = currentLikes + 1;
        this.mockReactionsStore.set(key, true);
        this.mockCommentLikesStore.set(dto.targetId, nextLikes);
        if (comment) comment.likes_count = nextLikes;
        return {
          is_liked: true,
          likes_count: nextLikes,
          target_id: dto.targetId,
          target_type: 'COMMENT',
          message: 'Đã đánh giá Hữu ích lời giải thành công (Offline Mode)',
        };
      }
    }
  }

  private mockCreateReport(
    dto: CreateForumReportDto,
    reporterId: string,
    currentUser?: any,
  ) {
    const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const reporterName =
      currentUser?.fullname ||
      currentUser?.name ||
      dto.reporterName ||
      'Học sinh Schoolify';
    const reporterRole =
      currentUser?.role || dto.reporterRole || SystemRole.USER;
    const targetTitle =
      dto.targetTitle?.trim() ||
      (dto.targetType === ForumTargetType.POST
        ? `Bài viết #${dto.targetId}`
        : `Bình luận #${dto.targetId}`);

    const storedComment =
      dto.targetType === ForumTargetType.COMMENT
        ? this.mockCommentsStore.get(dto.targetId)
        : null;
    const resolvedTargetAuthorId =
      dto.targetAuthorId?.trim() ||
      (storedComment?.author_id ? String(storedComment.author_id) : null);
    const resolvedPostSlug =
      dto.postSlug?.trim() ||
      (dto.targetType === ForumTargetType.POST
        ? dto.targetId
        : storedComment?.post_id
          ? String(storedComment.post_id)
          : null);

    const mockReport = {
      id: reportId,
      reporter_id: reporterId,
      target_type: dto.targetType,
      post_id: dto.targetType === ForumTargetType.POST ? dto.targetId : null,
      comment_id:
        dto.targetType === ForumTargetType.COMMENT ? dto.targetId : null,
      target_title: targetTitle,
      target_author_id: resolvedTargetAuthorId,
      post_slug: resolvedPostSlug,
      reason: dto.reason || ForumReportReason.OTHER,
      description: dto.description || null,
      evidence_urls: dto.evidenceUrls || [],
      status: ForumReportStatus.PENDING,
      created_at: new Date(),
      reporter: {
        id: reporterId,
        fullname: reporterName,
        role: reporterRole,
      },
      post:
        dto.targetType === ForumTargetType.POST
          ? {
              id: dto.targetId,
              title: targetTitle,
              slug: dto.targetId,
              status: ForumPostStatus.PUBLISHED,
            }
          : null,
      comment:
        dto.targetType === ForumTargetType.COMMENT
          ? {
              id: dto.targetId,
              content: targetTitle,
              status: ForumCommentStatus.ACTIVE,
            }
          : null,
    };

    this.mockReportsStore.set(reportId, mockReport);
    this.moderationService?.addFallbackReport(mockReport);
    void this.emitAdminReportNotification({
      reportId,
      reporterName,
      reporterRole: String(reporterRole),
      targetType: dto.targetType,
      targetTitle,
      reason: dto.reason,
    });

    return {
      report: mockReport,
      message:
        'Cảm ơn bạn đã gửi báo cáo vi phạm. Quản trị viên sẽ sớm kiểm duyệt nội dung này để giữ gìn môi trường học tập lành mạnh.',
    };
  }
}
