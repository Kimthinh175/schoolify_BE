import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnauthorizedException,
  forwardRef,
} from '@nestjs/common';
import {
  ForumPostStatus,
  ForumReactionType,
  ForumTargetType,
  Prisma,
  SystemRole,
} from '@prisma/client';
import { getJwtSecret } from '../../auth/jwt-secret.util';
// Tải động Cloudinary & Streamifier nếu có trong node_modules

let cloudinary: any = null;

let streamifier: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  cloudinary = require('cloudinary')?.v2;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  streamifier = require('streamifier');
} catch {
  // Fallback sang lưu file tĩnh local
}
import { createHmac, randomBytes } from 'crypto';
import {
  AchievementsService,
  UserAchievementBadge,
} from '../../achievements/achievements.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { ForumModerationService } from '../moderation/forum-moderation.service';
import { ForumService } from '../forum.service';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../../database/prisma.service';
import {
  CreateForumPostDto,
  ForumPostSortOption,
  GetForumPostsQueryDto,
  ToggleForumBookmarkDto,
  ToggleForumLikeDto,
  UpdateForumPostDto,
} from '../dto/forum-post.dto';

export interface AuthenticatedForumUser {
  id: string;
  email?: string;
  fullname?: string;
  role: string;
}

const AUTHOR_SELECT = {
  id: true,
  fullname: true,
  avatar_url: true,
  role: true,
} satisfies Prisma.UserSelect;

const SUBJECT_CATALOG: ReadonlyArray<{
  display: string;
  slug: string;
  aliases: string[];
}> = [
  {
    display: 'Hệ Thống',
    slug: 'he-thong',
    aliases: ['Hệ Thống', 'he-thong', 'Nội quy', 'nội quy'],
  },
  {
    display: 'Toán Học',
    slug: 'toan-hoc',
    aliases: ['Toán Học', 'toan-hoc', 'Toán', 'Toan Hoc'],
  },
  {
    display: 'Vật Lý',
    slug: 'vat-ly',
    aliases: ['Vật Lý', 'vat-ly', 'Vật Lí', 'Lý', 'Vat Ly'],
  },
  {
    display: 'Hóa Học',
    slug: 'hoa-hoc',
    aliases: ['Hóa Học', 'hoa-hoc', 'Hoá Học', 'Hóa', 'Hoa Hoc'],
  },
  {
    display: 'Tin Học',
    slug: 'tin-hoc',
    aliases: ['Tin Học', 'tin-hoc', 'Tin', 'Tin Hoc'],
  },
  {
    display: 'Tiếng Anh',
    slug: 'tieng-anh',
    aliases: ['Tiếng Anh', 'tieng-anh', 'Anh Văn', 'Anh', 'Tieng Anh'],
  },
  {
    display: 'Sinh Học',
    slug: 'sinh-hoc',
    aliases: ['Sinh Học', 'sinh-hoc', 'Sinh', 'Sinh Hoc'],
  },
  {
    display: 'Ngữ Văn',
    slug: 'ngu-van',
    aliases: ['Ngữ Văn', 'ngu-van', 'Văn', 'Ngu Van'],
  },
];

const SUBJECT_ALIAS_MAP: Record<string, string[]> = {};
const CANONICAL_SUBJECT_DISPLAY: Record<string, string> = {};
const CANONICAL_SUBJECT_SLUG: Record<string, string> = {};

for (const item of SUBJECT_CATALOG) {
  CANONICAL_SUBJECT_SLUG[item.display] = item.slug;
  for (const alias of item.aliases) {
    const key = alias.toLowerCase();
    SUBJECT_ALIAS_MAP[key] = item.aliases;
    CANONICAL_SUBJECT_DISPLAY[key] = item.display;
  }
}

@Injectable()
export class ForumPostsService {
  private readonly logger = new Logger(ForumPostsService.name);

  /**
   * In-memory mock posts store phục vụ kiểm thử và hoạt động khi DB PostgreSQL offline
   */
  private readonly offlinePostsPath = path.resolve(
    process.cwd(),
    'data',
    'forum-store.json',
  );
  private readonly offlineBookmarksPath = path.resolve(
    process.cwd(),
    'data',
    'forum-bookmarks.json',
  );
  private readonly mockPostsStore = new Map<string, any>();
  // Lưu bookmark & ghi chú cá nhân tách biệt tuyệt đối theo từng userId -> (postKey -> record)
  private readonly offlineBookmarksStore = new Map<
    string,
    Map<
      string,
      {
        bookmark_id: string;
        post_id: string;
        slug?: string;
        note: string | null;
        created_at: string;
      }
    >
  >();

  private loadOfflineBookmarksFromDisk() {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    try {
      if (!fs.existsSync(this.offlineBookmarksPath)) return;
      const raw = fs.readFileSync(this.offlineBookmarksPath, 'utf-8');
      const parsed = JSON.parse(raw) as {
        byUser?: Record<
          string,
          Array<{
            bookmark_id: string;
            post_id: string;
            slug?: string;
            note: string | null;
            created_at: string;
          }>
        >;
      };
      if (parsed?.byUser && typeof parsed.byUser === 'object') {
        for (const [uid, list] of Object.entries(parsed.byUser)) {
          if (!uid || !Array.isArray(list)) continue;
          const userMap = new Map<
            string,
            {
              bookmark_id: string;
              post_id: string;
              slug?: string;
              note: string | null;
              created_at: string;
            }
          >();
          for (const item of list) {
            if (item?.post_id) {
              userMap.set(String(item.post_id), item);
            }
          }
          this.offlineBookmarksStore.set(uid, userMap);
        }
      }
    } catch (err) {
      this.logger.warn(
        `[ForumPostsService] Failed to load offline bookmarks store: ${String(err)}`,
      );
    }
  }

  private persistOfflineBookmarksToDisk() {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    try {
      const dir = path.dirname(this.offlineBookmarksPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const byUser: Record<string, any[]> = {};
      for (const [uid, userMap] of this.offlineBookmarksStore.entries()) {
        byUser[uid] = Array.from(userMap.values());
      }
      fs.writeFileSync(
        this.offlineBookmarksPath,
        JSON.stringify({ byUser }, null, 2),
        'utf-8',
      );
    } catch (err) {
      this.logger.warn(
        `[ForumPostsService] Failed to persist offline bookmarks store: ${String(err)}`,
      );
    }
  }

  private loadOfflinePostsFromDisk() {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    try {
      if (!fs.existsSync(this.offlinePostsPath)) return;
      const raw = fs.readFileSync(this.offlinePostsPath, 'utf-8');
      const parsed = JSON.parse(raw) as { posts?: any[] };
      if (Array.isArray(parsed?.posts)) {
        for (const p of parsed.posts) {
          if (!p || p.status === ForumPostStatus.DELETED) continue;
          if (p.id) this.mockPostsStore.set(p.id, p);
          if (p.slug) this.mockPostsStore.set(p.slug, p);
        }
      }
    } catch (err) {
      this.logger.warn(
        `[ForumPostsService] Failed to load offline posts store: ${String(err)}`,
      );
    }
  }

  private persistOfflinePostsToDisk() {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    try {
      const dir = path.dirname(this.offlinePostsPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const uniquePosts = Array.from(new Set(this.mockPostsStore.values())).filter(
        (p) => p && p.status !== ForumPostStatus.DELETED,
      );
      fs.writeFileSync(
        this.offlinePostsPath,
        JSON.stringify({ posts: uniquePosts }, null, 2),
        'utf-8',
      );
    } catch (err) {
      this.logger.warn(
        `[ForumPostsService] Failed to persist offline posts store: ${String(err)}`,
      );
    }
  }

  /**
   * Tra cứu bài viết trong bộ nhớ offline theo id hoặc slug (phục vụ đồng bộ kiểm duyệt Admin ↔ User)
   */
  getOfflinePostByIdOrSlug(idOrSlug: string): any | null {
    const clean = String(idOrSlug || '').trim();
    if (!clean) return null;
    const direct = this.mockPostsStore.get(clean);
    if (direct) return direct;
    for (const post of this.mockPostsStore.values()) {
      if (post && (post.id === clean || post.slug === clean)) {
        return post;
      }
    }
    return null;
  }

  /**
   * Áp dụng trạng thái kiểm duyệt (ghim / khóa / ẩn / xóa) trực tiếp lên bài viết trong kho offline
   */
  applyOfflineModeration(
    idOrSlug: string,
    patch: {
      is_pinned?: boolean;
      is_locked?: boolean;
      status?: ForumPostStatus;
    },
  ): any | null {
    const post = this.getOfflinePostByIdOrSlug(idOrSlug);
    if (!post) return null;
    if (patch.is_pinned !== undefined) post.is_pinned = patch.is_pinned;
    if (patch.is_locked !== undefined) post.is_locked = patch.is_locked;
    if (patch.status !== undefined) post.status = patch.status;
    post.updated_at = new Date();
    if (post.id) this.mockPostsStore.set(post.id, post);
    if (post.slug) this.mockPostsStore.set(post.slug, post);
    this.persistOfflinePostsToDisk();
    return post;
  }

  getAllModerationStates() {
    return this.moderationService?.getAllModerationStates() || {};
  }

  /**
   * Bộ nhớ chống spam tăng view (Anti-Spam Smart View Counter):
   * Key: `${postId}:${viewerFingerprint}` -> Timestamp lần tăng view gần nhất.
   * Cooldown: 15 phút (900_000 ms) cho mỗi (viewer, post).
   */
  private readonly viewDedupeCache = new Map<string, number>();
  private readonly VIEW_COOLDOWN_MS = 15 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly achievementsService?: AchievementsService,
    @Optional()
    @Inject(forwardRef(() => ForumModerationService))
    private readonly moderationService?: ForumModerationService,
    @Optional()
    @Inject(forwardRef(() => ForumService))
    private readonly forumService?: ForumService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {
    this.loadOfflinePostsFromDisk();
    this.loadOfflineBookmarksFromDisk();
  }

  // =========================================================================
  // 1. HELPER: XÁC THỰC NGƯỜI DÙNG, SLUG TIẾNG VIỆT & XỬ LÝ CÔNG THỨC LATEX
  // =========================================================================

  /**
   * Chuyển tiêu đề tiếng Việt (kể cả ký hiệu toán học phổ biến) thành chuỗi URL slug chuẩn SEO:
   * - Chuyển `đ/Đ` -> `d`, bỏ dấu thanh tiếng Việt (NFD normalization).
   * - Thay ký hiệu toán học như `+\infty` -> `duong-vo-cung`, `\infty` -> `vo-cung`.
   * - Chỉ giữ `[a-z0-9-]`, cắt gọn tối đa 110 ký tự.
   */
  public slugifyVietnamese(rawText: string): string {
    if (!rawText) return 'cau-hoi-dien-dan';

    const mathNormalized = rawText
      .replace(/\+\s*\\infty/gi, ' duong vo cung ')
      .replace(/-\s*\\infty/gi, ' am vo cung ')
      .replace(/\\infty/gi, ' vo cung ')
      .replace(/\$\$?/g, ' ')
      .replace(/\\[a-zA-Z]+/g, ' ');

    const slug = mathNormalized
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .trim()
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 110)
      .replace(/-+$/g, '');

    return slug || `cau-hoi-${Date.now()}`;
  }

  /**
   * Đảm bảo slug là duy nhất trong bảng `forum_posts`.
   * Nếu slug gốc đã tồn tại (của bài khác), tự động nối hậu tố `-2`, `-3`... hoặc mã ngắn.
   */
  public async generateUniqueSlug(
    title: string,
    excludePostId?: string,
  ): Promise<string> {
    const baseSlug = this.slugifyVietnamese(title);
    let candidate = baseSlug;
    let attempt = 1;

    try {
      while (attempt <= 25) {
        const existing = await this.prisma.forumPost.findUnique({
          where: { slug: candidate },
          select: { id: true },
        });

        if (!existing || (excludePostId && existing.id === excludePostId)) {
          return candidate;
        }

        attempt += 1;
        candidate = `${baseSlug}-${attempt}`;
      }
    } catch {
      return `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    return `${baseSlug}-${randomBytes(3).toString('hex')}`;
  }

  /**
   * Nhận diện công thức Toán/Lý/Hóa LaTeX ($...$, $$...$$, \(...\), \[...\], \frac, \int, \sqrt...)
   */
  public detectLatexMath(content: string): boolean {
    if (!content) return false;
    return /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\begin\{|\\frac|\\sqrt|\\int|\\sum|\\Delta|\\alpha|\\beta|\\omega|\\vec|\\overrightarrow)/.test(
      content,
    );
  }

  /**
   * Tạo bản `content_plain` đã lược bỏ cú pháp Markdown & LaTeX để phục vụ tìm kiếm / preview / SEO
   */
  public buildPlainTextSummary(content: string): string {
    if (!content) return '';
    return content
      .replace(/\$\$([\s\S]*?)\$\$/g, ' $1 ')
      .replace(/\$([^$\n]*?)\$/g, ' $1 ')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\[a-zA-Z]+/g, ' ')
      .replace(/[{}_^#*`~>]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1000);
  }

  /**
   * Chuẩn hóa tên môn học về định dạng chuẩn hiển thị ("Toán Học", "Vật Lý"...)
   */
  public normalizeSubjectDisplay(subject?: string): string {
    if (!subject || !subject.trim()) return 'Toán Học';
    const key = subject.trim().toLowerCase();
    return CANONICAL_SUBJECT_DISPLAY[key] || subject.trim();
  }

  /**
   * Trích xuất và xác thực người dùng từ Request (Hỗ trợ JWT Cookie, Authorization Bearer,
   * Mock Token của Frontend, Header `x-user-id` và fallback user khi test Swagger).
   */
  public async resolveRequester(
    req: any,
    currentUser?: any,
    fallbackUserId?: string,
    requireAuth = false,
  ): Promise<AuthenticatedForumUser | null> {
    if (currentUser?.id) {
      return {
        id: String(currentUser.id),
        email: currentUser.email,
        fullname: currentUser.fullname,
        role: String(currentUser.role || SystemRole.USER),
      };
    }

    if (req?.user?.id) {
      return {
        id: String(req.user.id),
        email: req.user.email,
        fullname: req.user.fullname,
        role: String(req.user.role || SystemRole.USER),
      };
    }

    // 1. Kiểm tra Authorization Bearer hoặc Cookie access_token
    const authHeader: string | undefined =
      req?.headers?.authorization || req?.headers?.Authorization;
    let token: string | null = null;
    let tokenFromCookie = false;
    if (typeof authHeader === 'string' && authHeader.trim().length > 0) {
      token = authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : authHeader.trim();
    }
    if (!token && req?.cookies?.access_token) {
      token = req.cookies.access_token;
      tokenFromCookie = true;
    }

    const headerUserId =
      (req?.headers?.['x-user-id'] as string | undefined)?.trim() || undefined;
    const headerUserRole =
      (req?.headers?.['x-user-role'] as string | undefined)
        ?.trim()
        ?.toUpperCase() || undefined;

    if (token) {
      const mockTokenMap: Record<string, { email: string; role: string }> = {
        'mock-student-token': {
          email: 'student.minh@schoolify.edu.vn',
          role: 'USER',
        },
        'mock-google-student-token': {
          email: 'student.minh@schoolify.edu.vn',
          role: 'USER',
        },
        'mock-jwt-token': {
          email: 'student.minh@schoolify.edu.vn',
          role: 'USER',
        },
        'mock-super-admin-token-2026': {
          email: 'admin@schoolify.top',
          role: 'SUPER_ADMIN',
        },
      };

      if (mockTokenMap[token]) {
        const mapped = mockTokenMap[token];
        try {
          const dbUser = headerUserId
            ? await this.prisma.user.findUnique({ where: { id: headerUserId } })
            : await this.prisma.user.findUnique({
                where: { email: mapped.email },
              });
          if (dbUser) {
            return {
              id: dbUser.id,
              email: dbUser.email,
              fullname: dbUser.fullname,
              role: headerUserRole || dbUser.role,
            };
          }
        } catch {
          // DB offline fallback
        }
        return {
          id: headerUserId || 'student-minh-id',
          email: mapped.email,
          fullname:
            mapped.role === 'SUPER_ADMIN'
              ? 'Ban Quản Trị Schoolify'
              : 'Nguyễn Hoàng Minh (Học Sinh 12A1)',
          role: headerUserRole || mapped.role,
        };
      }

      const jwtPayload = this.verifyJwt(token);
      if (jwtPayload) {
        const uid = String(
          jwtPayload.sub || jwtPayload.id || jwtPayload.userId || '',
        );
        // Nếu token lấy từ cookie cũ bị lệch với x-user-id hiện tại của phiên FE -> ưu tiên x-user-id bên dưới
        if (uid && !(tokenFromCookie && headerUserId && headerUserId !== uid)) {
          try {
            const dbUser = await this.prisma.user.findUnique({
              where: { id: uid },
            });
            if (dbUser) {
              return {
                id: dbUser.id,
                email: dbUser.email,
                fullname: dbUser.fullname,
                role: String(jwtPayload.role || dbUser.role),
              };
            }
          } catch {
            // DB offline fallback
          }
          return {
            id: uid,
            email: jwtPayload.email,
            role: String(jwtPayload.role || headerUserRole || SystemRole.USER),
          };
        }
      }
    }

    // 2. Hỗ trợ truyền x-user-id hoặc fallbackUserId (phục vụ tích hợp FE & Swagger testing)
    const candidateId = headerUserId || fallbackUserId?.trim();
    if (candidateId) {
      try {
        const byId = await this.prisma.user.findUnique({
          where: { id: candidateId },
        });
        if (byId) {
          return {
            id: byId.id,
            email: byId.email,
            fullname: byId.fullname,
            role: headerUserRole || byId.role,
          };
        }

        // Hỗ trợ alias quen thuộc khi test: 'seed-student-01', 'seed-teacher-01', 'seed-admin-01'
        const aliasEmail = candidateId.includes('teacher')
          ? 'teacher.nguyen@schoolify.edu.vn'
          : candidateId.includes('admin')
            ? 'admin@schoolify.top'
            : candidateId.includes('student')
              ? 'student.minh@schoolify.edu.vn'
              : null;
        if (aliasEmail) {
          const aliasUser = await this.prisma.user.findUnique({
            where: { email: aliasEmail },
          });
          if (aliasUser) {
            return {
              id: aliasUser.id,
              email: aliasUser.email,
              fullname: aliasUser.fullname,
              role: aliasUser.role,
            };
          }
        }
      } catch {
        // DB offline fallback
      }

      // Nếu là một ID khác không tồn tại trong bảng users (ví dụ khi test IDOR với hacker-id),
      // vẫn trả về đối tượng requester để tầng kiểm tra quyền sở hữu bắn 403 Forbidden chuẩn xác.
      return {
        id: candidateId,
        role: headerUserRole || SystemRole.USER,
      };
    }

    if (requireAuth) {
      throw new UnauthorizedException(
        'Vui lòng đăng nhập hoặc cung cấp thông tin xác thực để thực hiện thao tác này.',
      );
    }

    return null;
  }

  private verifyJwt(token: string): Record<string, any> | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const [headerB64, payloadB64, signatureB64] = parts;
      const secret = getJwtSecret();
      const expectedSig = createHmac('sha256', secret)
        .update(`${headerB64}.${payloadB64}`)
        .digest('base64url');
      if (signatureB64 !== expectedSig) return null;
      const payload = JSON.parse(
        Buffer.from(payloadB64, 'base64url').toString('utf8'),
      );
      if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) {
        return null;
      }
      return payload;
    } catch {
      return null;
    }
  }

  private formatRelativeTimeVi(dateInput?: Date | string | null): string {
    if (!dateInput) return 'Gần đây';
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (diffSec < 60) return 'Vừa xong';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} phút trước`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} giờ trước`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 30) return `${diffDay} ngày trước`;
    return d.toLocaleDateString('vi-VN');
  }

  /**
   * Chuẩn hóa đối tượng ForumPost trả về cho cả Frontend (camelCase + snake_case đầy đủ)
   */
  private formatPostResponse(
    post: any,
    bookmarkedSet: Set<string>,
    reactionMap: Map<string, ForumReactionType>,
    badgeMap?: Map<string, UserAchievementBadge>,
  ) {
    const subjectDisplay = this.normalizeSubjectDisplay(post.subject);
    const subjectSlug =
      CANONICAL_SUBJECT_SLUG[subjectDisplay] ||
      this.slugifyVietnamese(subjectDisplay);
    const tagsArray: string[] = Array.isArray(post.tags)
      ? post.tags.map((t: any) => String(t))
      : [];

    const isBookmarked = bookmarkedSet.has(post.id);
    const myReaction = reactionMap.get(post.id) || null;
    const isLiked = Boolean(myReaction);
    const timeAgo = post.is_pinned
      ? 'Đã ghim'
      : this.formatRelativeTimeVi(post.created_at);

    const rawAttachments = Array.isArray(post.attachments)
      ? post.attachments.filter((a: any) => typeof a === 'string')
      : [];

    const authorRoleCode =
      post.author?.role === SystemRole.SUPER_ADMIN
        ? 'SUPER_ADMIN'
        : post.author?.teacher_profile
          ? 'TEACHER'
          : 'STUDENT';

    const authorRoleLabel =
      post.author?.role === SystemRole.SUPER_ADMIN
        ? 'Admin Diễn Đàn'
        : 'Học sinh';

    const authorGradeLabel =
      post.author?.role === SystemRole.SUPER_ADMIN
        ? 'Hệ Thống'
        : post.author?.student_profile?.grade_level ||
          `Lớp ${post.grade || 12}`;

    return {
      id: post.id,
      slug: post.slug,
      title: post.title,
      content: post.content,
      content_plain: post.content_plain || null,
      has_math: Boolean(post.has_math),
      subject: subjectDisplay,
      subject_slug: subjectSlug,
      grade: post.grade ?? 12,
      grade_level: post.grade ?? 12,
      chapter_id: post.chapter_id ?? null,
      chapter_name: post.chapter_name ?? null,
      tags: tagsArray,
      thumbnail_url: post.thumbnail_url ?? null,
      attachments: rawAttachments,
      views_count: post.views_count ?? 0,
      likes_count: post.likes_count ?? 0,
      comments_count: post.comments_count ?? 0,
      bookmarks_count: post.bookmarks_count ?? 0,
      is_solved: Boolean(post.is_solved),
      is_pinned: Boolean(post.is_pinned),
      is_locked: Boolean(post.is_locked),
      is_hidden: post.status === ForumPostStatus.HIDDEN,
      is_liked: isLiked,
      is_bookmarked: isBookmarked,
      my_reaction: myReaction,
      accepted_comment_id: post.accepted_comment_id ?? null,
      status: post.status,
      author_id: post.author_id,
      created_at: post.created_at,
      updated_at: post.updated_at,
      time_ago: timeAgo,
      timeAgo,
      author: post.author
        ? (() => {
            const authorIdStr = String(post.author.id || post.author_id || '');
            const ownedBadge = badgeMap?.get(authorIdStr) || null;
            return {
              id: post.author.id,
              fullname: post.author.fullname,
              avatar_url:
                post.author.avatar_url ||
                'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80',
              role: authorRoleCode,
              role_label: authorRoleLabel,
              grade: authorGradeLabel,
              grade_level:
                post.author.student_profile?.grade_level || authorGradeLabel,
              school_name: post.author.student_profile?.school_name || null,
              equipped_frame:
                post.author.student_profile?.equipped_frame || null,
              equipped_avatar_frame:
                post.author.student_profile?.equipped_avatar_frame || null,
              badge_title:
                ownedBadge?.badgeTitle ||
                post.author.student_profile?.equipped_frame ||
                null,
              achievement_badge: ownedBadge,
            };
          })()
        : null,
    };
  }

  // =========================================================================
  // 2. TASK #17: API GET /api/v1/forum/posts LỌC ĐA TIÊU CHÍ, TÌM KIẾM & SẮP XẾP
  // =========================================================================

  async getPosts(query: GetForumPostsQueryDto = {}, currentUser?: any) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;
    const viewerId =
      currentUser?.id ||
      query.userId?.trim() ||
      query.user_id?.trim() ||
      undefined;

    const isAdminViewer =
      String(currentUser?.role || '').toUpperCase() === 'SUPER_ADMIN' ||
      String(currentUser?.role || '').toUpperCase() === 'ADMIN';
    const includeHidden = Boolean(isAdminViewer && query.includeHidden);

    const andConditions: Prisma.ForumPostWhereInput[] = [
      includeHidden
        ? {
            status: {
              in: [ForumPostStatus.PUBLISHED, ForumPostStatus.HIDDEN],
            },
          }
        : { status: ForumPostStatus.PUBLISHED },
    ];

    // 1. Lọc theo Môn học (chấp nhận cả "Toán Học" lẫn "toan-hoc", bỏ qua nếu là "Tất cả" / "all")
    // Khi chọn một môn học cụ thể, chỉ hiển thị đúng các câu hỏi thuộc môn đó (loại bài Nội quy Hệ Thống ra khỏi bộ lọc môn)
    if (query.subject && query.subject.trim()) {
      const rawSubject = query.subject.trim();
      const lowerSubject = rawSubject.toLowerCase();
      if (lowerSubject !== 'tất cả' && lowerSubject !== 'all') {
        const aliases = SUBJECT_ALIAS_MAP[lowerSubject] || [rawSubject];
        andConditions.push({
          is_pinned: false,
          OR: aliases.map((alias) => ({
            subject: { equals: alias, mode: 'insensitive' },
          })),
        });
      }
    }

    // 2. Lọc theo Khối lớp (grade / grade_level: 10, 11, 12)
    const gradeVal = query.grade ?? query.grade_level;
    if (gradeVal !== undefined && gradeVal !== null) {
      andConditions.push({ grade: Number(gradeVal) });
    }

    // 3. Lọc theo Chương SGK (chapterId / chapter_id)
    const chapterVal = query.chapterId ?? query.chapter_id;
    if (chapterVal !== undefined && chapterVal !== null) {
      andConditions.push({ chapter_id: Number(chapterVal) });
    }

    // 3b. Lọc theo câu hỏi chứa công thức KaTeX (hasMath / has_math)
    const hasMathVal = query.hasMath ?? query.has_math;
    if (hasMathVal !== undefined && hasMathVal !== null) {
      andConditions.push({ has_math: Boolean(hasMathVal) });
    }

    // 4. Lọc theo Tab nhanh (ALL | HOT | UNSOLVED | SOLVED | SAVED | BOOKMARKED) & trạng thái isSolved
    const rawTab = (query.tab || query.status || '').toUpperCase();
    const tab = (rawTab || undefined) as
      | 'ALL'
      | 'DAY'
      | 'WEEK'
      | 'MONTH'
      | 'HOT'
      | 'UNSOLVED'
      | 'SOLVED'
      | 'SAVED'
      | 'BOOKMARKED'
      | undefined;
    const isSolvedVal = query.isSolved ?? query.is_solved;

    const timeVal = Math.max(1, Number(query.timeValue ?? query.time_value ?? 1));
    if (isSolvedVal !== undefined) {
      andConditions.push({ is_solved: isSolvedVal });
    } else if (tab === 'DAY') {
      const dayAgo = new Date(Date.now() - timeVal * 24 * 3600 * 1000);
      andConditions.push({ created_at: { gte: dayAgo } });
    } else if (tab === 'WEEK') {
      const weekAgo = new Date(Date.now() - timeVal * 7 * 24 * 3600 * 1000);
      andConditions.push({ created_at: { gte: weekAgo } });
    } else if (tab === 'MONTH') {
      const monthAgo = new Date(Date.now() - timeVal * 30 * 24 * 3600 * 1000);
      andConditions.push({ created_at: { gte: monthAgo } });
    } else if (tab === 'SOLVED') {
      andConditions.push({ is_solved: true });
    } else if (tab === 'UNSOLVED') {
      andConditions.push({ is_solved: false });
    } else if (tab === 'HOT') {
      andConditions.push({
        OR: [
          { likes_count: { gte: 15 } },
          { views_count: { gte: 180 } },
          { comments_count: { gte: 2 } },
        ],
      });
    }

    // 5. Lọc theo bài viết đã Bookmark của người dùng (hỗ trợ cả bookmarked, bookmarkedOnly, bookmarked_only, status=SAVED/BOOKMARKED)
    const bookmarkedOnlyVal =
      query.bookmarked ?? query.bookmarkedOnly ?? query.bookmarked_only;
    if (bookmarkedOnlyVal || tab === 'BOOKMARKED' || tab === 'SAVED') {
      if (viewerId) {
        andConditions.push({
          bookmarks: {
            some: { user_id: viewerId },
          },
        });
      } else {
        andConditions.push({ id: { in: [] } });
      }
    }

    // 6. Lọc theo Tác giả
    const authorIdVal = (query.authorId || query.author_id || '').trim();
    if (authorIdVal) {
      andConditions.push({ author_id: authorIdVal });
    }

    // 7. Tìm kiếm đa trường (title, content LaTeX, content_plain, chapter_name)
    const keyword = (query.search || query.q || '').trim();
    if (keyword) {
      andConditions.push({
        OR: [
          { title: { contains: keyword, mode: 'insensitive' } },
          { content: { contains: keyword, mode: 'insensitive' } },
          { content_plain: { contains: keyword, mode: 'insensitive' } },
          { chapter_name: { contains: keyword, mode: 'insensitive' } },
          { slug: { contains: this.slugifyVietnamese(keyword) } },
        ],
      });
    }

    // 8. Lọc theo Tag (Json array)
    if (query.tag && query.tag.trim()) {
      andConditions.push({
        tags: {
          array_contains: [query.tag.trim()],
        },
      });
    }

    const where: Prisma.ForumPostWhereInput =
      andConditions.length === 1 ? andConditions[0] : { AND: andConditions };

    // 9. Xác định thứ tự sắp xếp (Luôn ưu tiên bài Nội quy ghim đầu trang is_pinned = true)
    const sortOption: ForumPostSortOption =
      tab === 'HOT' && (!query.sort || query.sort === 'latest')
        ? 'hot'
        : query.sort || 'latest';

    const orderBy = this.buildPostOrderBy(sortOption);

    let totalItems = 0;
    let posts: any[] = [];
    let source: 'database' | 'offline' = 'database';
    const bookmarkedSet = new Set<string>();
    const reactionMap = new Map<string, ForumReactionType>();

    try {
      const [dbTotal, dbPosts] = await Promise.all([
        this.prisma.forumPost.count({ where }),
        this.prisma.forumPost.findMany({
          where,
          orderBy,
          skip,
          take: limit,
          include: {
            author: {
              select: {
                ...AUTHOR_SELECT,
                student_profile: {
                  select: { grade_level: true, school_name: true, equipped_frame: true, equipped_avatar_frame: true },
                },
              },
            },
          },
        }),
      ]);
      totalItems = dbTotal;
      posts = dbPosts;

      // 10. Kiểm tra trạng thái Bookmark & Reaction của người dùng hiện tại (nếu có viewerId)
      const postIds = posts.map((p) => p.id);
      if (viewerId && postIds.length > 0) {
        const [userBookmarks, userReactions] = await Promise.all([
          this.prisma.forumBookmark.findMany({
            where: { user_id: viewerId, post_id: { in: postIds } },
            select: { post_id: true },
          }),
          this.prisma.forumReaction.findMany({
            where: { user_id: viewerId, post_id: { in: postIds } },
            select: { post_id: true, reaction_type: true },
          }),
        ]);

        for (const b of userBookmarks) bookmarkedSet.add(b.post_id);
        for (const r of userReactions) {
          if (r.post_id) reactionMap.set(r.post_id, r.reaction_type);
        }
      }
    } catch (err) {
      source = 'offline';
      this.logger.warn(
        `[ForumPostsService] DB offline fallback cho getPosts: ${err}`,
      );
      let mockList = Array.from(new Set(this.mockPostsStore.values())).filter(
        (p) =>
          p &&
          p.status !== ForumPostStatus.DELETED &&
          (includeHidden || p.status !== ForumPostStatus.HIDDEN),
      );
      if (tab === 'DAY') {
        const dayAgo = Date.now() - timeVal * 24 * 3600 * 1000;
        mockList = mockList.filter(
          (p) => new Date(p.created_at || Date.now()).getTime() >= dayAgo,
        );
      } else if (tab === 'WEEK') {
        const weekAgo = Date.now() - timeVal * 7 * 24 * 3600 * 1000;
        mockList = mockList.filter(
          (p) => new Date(p.created_at || Date.now()).getTime() >= weekAgo,
        );
      } else if (tab === 'MONTH') {
        const monthAgo = Date.now() - timeVal * 30 * 24 * 3600 * 1000;
        mockList = mockList.filter(
          (p) => new Date(p.created_at || Date.now()).getTime() >= monthAgo,
        );
      }
      mockList.sort((a, b) => {
        if (sortOption === 'most_liked') {
          const diff = (b.likes_count || 0) - (a.likes_count || 0);
          if (diff !== 0) return diff;
        } else if (sortOption === 'most_commented') {
          const diff = (b.comments_count || 0) - (a.comments_count || 0);
          if (diff !== 0) return diff;
        } else if (sortOption === 'most_viewed') {
          const diff = (b.views_count || 0) - (a.views_count || 0);
          if (diff !== 0) return diff;
        } else {
          const pinDiff = (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0);
          if (pinDiff !== 0) return pinDiff;
        }
        return (
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime()
        );
      });
      totalItems = mockList.length;
      posts = mockList.slice(skip, skip + limit);
    }

    const postAuthorIds = posts
      .map((p) => String(p.author?.id || p.author_id || ''))
      .filter(Boolean);
    const badgeMap =
      (await this.achievementsService
        ?.getHighestBadgeForUsers(postAuthorIds)
        .catch(() => new Map<string, UserAchievementBadge>())) ||
      new Map<string, UserAchievementBadge>();

    const items = posts.map((post) =>
      this.formatPostResponse(post, bookmarkedSet, reactionMap, badgeMap),
    );

    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    return {
      items,
      source,
      moderation_states: this.getAllModerationStates(),
      pagination: {
        page,
        limit,
        total: totalItems,
        totalPages,
        total_items: totalItems,
        total_pages: totalPages,
        has_next_page: page < totalPages,
        has_prev_page: page > 1,
      },
      filters_applied: {
        subject: query.subject || 'ALL',
        grade: query.grade ?? null,
        chapter_id: query.chapterId ?? null,
        tag: query.tag ?? null,
        tab: tab || 'ALL',
        is_solved: query.isSolved ?? null,
        search: keyword || null,
        sort: sortOption,
      },
    };
  }

  private buildPostOrderBy(
    sort: ForumPostSortOption,
  ): Prisma.ForumPostOrderByWithRelationInput[] {
    const pinnedFirst: Prisma.ForumPostOrderByWithRelationInput = {
      is_pinned: 'desc',
    };

    switch (sort) {
      case 'hot':
      case 'popular':
        return [
          pinnedFirst,
          { likes_count: 'desc' },
          { comments_count: 'desc' },
          { views_count: 'desc' },
          { created_at: 'desc' },
        ];
      case 'most_viewed':
        return [{ views_count: 'desc' }, { created_at: 'desc' }];
      case 'most_liked':
        return [{ likes_count: 'desc' }, { created_at: 'desc' }];
      case 'most_commented':
        return [{ comments_count: 'desc' }, { created_at: 'desc' }];
      case 'unsolved':
        return [pinnedFirst, { is_solved: 'asc' }, { created_at: 'desc' }];
      case 'oldest':
        return [pinnedFirst, { created_at: 'asc' }];
      case 'latest':
      case 'newest':
      default:
        return [pinnedFirst, { created_at: 'desc' }];
    }
  }

  // =========================================================================
  // 3. TASK #16: CHI TIẾT BÀI VIẾT THEO SLUG (TĂNG VIEW THÔNG MINH) & CRUD CHỐNG IDOR
  // =========================================================================

  /**
   * Lấy chi tiết câu hỏi theo `slug` (hoặc `id`) kèm cơ chế tăng `views_count` thông minh:
   * - Nhận diện người xem qua `userId` hoặc địa chỉ IP + User-Agent.
   * - Trong vòng 15 phút, cùng một người xem F5 liên tục sẽ không bị cộng dồn view ảo.
   * - Không tự tăng view nếu tác giả tự mở lại bài viết của chính mình ngay sau khi đăng.
   */
  async getPostDetailBySlug(
    slugOrId: string,
    options: {
      viewerId?: string;
      viewerIp?: string;
      userAgent?: string;
      trackView?: boolean;
    } = {},
  ) {
    const cleanKey = decodeURIComponent(slugOrId || '').trim();
    if (!cleanKey) {
      throw new BadRequestException(
        'Slug hoặc ID bài viết không được để trống.',
      );
    }

    let post: any = null;
    try {
      post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ slug: cleanKey }, { id: cleanKey }],
          status: { not: ForumPostStatus.DELETED },
        },
        include: {
          author: {
            select: {
              ...AUTHOR_SELECT,
              student_profile: {
                select: { grade_level: true, school_name: true, equipped_frame: true, equipped_avatar_frame: true },
              },
            },
          },
          reactions: {
            select: {
              id: true,
              user_id: true,
              reaction_type: true,
            },
          },
        },
      });
    } catch (err) {
      this.logger.warn(
        `[ForumPostsService] DB offline fallback cho getPostDetailBySlug: ${err}`,
      );
      post = this.mockPostsStore.get(cleanKey);
    }

    if (!post) {
      post = this.mockPostsStore.get(cleanKey);
    }

    if (!post) {
      throw new NotFoundException(
        `Không tìm thấy câu hỏi thảo luận với đường dẫn "${cleanKey}".`,
      );
    }

    // Kiểm tra tăng view thông minh (Smart View Counter)
    const shouldAttemptView = options.trackView !== false;
    let viewIncremented = false;
    let currentViewsCount = post.views_count || 0;

    if (shouldAttemptView) {
      const fingerprint =
        options.viewerId ||
        `${options.viewerIp || 'anon-ip'}:${(options.userAgent || 'ua').slice(0, 60)}`;
      const dedupeKey = `${post.id}:${fingerprint}`;
      const now = Date.now();
      const lastViewedAt = this.viewDedupeCache.get(dedupeKey) || 0;

      // Dọn dẹp bộ nhớ nếu cache lớn hơn 5000 bản ghi
      if (this.viewDedupeCache.size > 5000) {
        for (const [k, ts] of this.viewDedupeCache.entries()) {
          if (now - ts > this.VIEW_COOLDOWN_MS) {
            this.viewDedupeCache.delete(k);
          }
        }
      }

      if (now - lastViewedAt > this.VIEW_COOLDOWN_MS) {
        this.viewDedupeCache.set(dedupeKey, now);
        try {
          const updated = await this.prisma.forumPost.update({
            where: { id: post.id },
            data: { views_count: { increment: 1 } },
            select: { views_count: true },
          });
          currentViewsCount = updated.views_count;
        } catch {
          currentViewsCount = (currentViewsCount || 0) + 1;
        }
        viewIncremented = true;
      }
    }

    // Kiểm tra trạng thái đã Bookmark & Reaction của người xem hiện tại
    const bookmarkedSet = new Set<string>();
    const reactionMap = new Map<string, ForumReactionType>();

    if (options.viewerId) {
      try {
        const existingBookmark = await this.prisma.forumBookmark.findUnique({
          where: {
            user_id_post_id: {
              user_id: options.viewerId,
              post_id: post.id,
            },
          },
        });
        if (existingBookmark) bookmarkedSet.add(post.id);
      } catch {
        // DB offline fallback
      }

      const myReaction = (post.reactions || []).find(
        (r: any) => r.user_id === options.viewerId,
      );
      if (myReaction) {
        reactionMap.set(post.id, myReaction.reaction_type);
      }
    }

    // Tổng hợp thống kê cảm xúc trên bài viết
    const reactionsBreakdown: Record<ForumReactionType, number> = {
      LIKE: 0,
      UPVOTE: 0,
      DOWNVOTE: 0,
      HELPFUL: 0,
      LOVE: 0,
      HAHA: 0,
    };
    for (const r of post.reactions || []) {
      reactionsBreakdown[r.reaction_type] =
        (reactionsBreakdown[r.reaction_type] || 0) + 1;
    }

    // Gợi ý các câu hỏi liên quan cùng Môn / Khối / Chương
    let relatedPostsRaw: any[] = [];
    try {
      relatedPostsRaw = await this.prisma.forumPost.findMany({
        where: {
          id: { not: post.id },
          status: ForumPostStatus.PUBLISHED,
          subject: post.subject,
        },
        orderBy: [{ is_solved: 'desc' }, { views_count: 'desc' }],
        take: 4,
        select: {
          id: true,
          slug: true,
          title: true,
          subject: true,
          grade: true,
          chapter_id: true,
          chapter_name: true,
          views_count: true,
          likes_count: true,
          comments_count: true,
          is_solved: true,
          has_math: true,
          created_at: true,
        },
      });
    } catch {
      relatedPostsRaw = [];
    }

    const detailAuthorId = String(post.author?.id || post.author_id || '');
    const detailBadgeMap =
      (await this.achievementsService
        ?.getHighestBadgeForUsers(detailAuthorId ? [detailAuthorId] : [])
        .catch(() => new Map<string, UserAchievementBadge>())) ||
      new Map<string, UserAchievementBadge>();

    const formattedPost = this.formatPostResponse(
      { ...post, views_count: currentViewsCount },
      bookmarkedSet,
      reactionMap,
      detailBadgeMap,
    );

    return {
      ...formattedPost,
      view_incremented: viewIncremented,
      reactions_breakdown: reactionsBreakdown,
      related_posts: relatedPostsRaw,
    };
  }

  /**
   * Đăng câu hỏi mới lên Diễn đàn (POST /api/v1/forum/posts)
   * - Tự động tạo `slug` tiếng Việt không dấu duy nhất từ `title`.
   * - Tự động phát hiện công thức KaTeX (`has_math`) và tạo bản tóm tắt `content_plain`.
   */
  async createPost(dto: CreateForumPostDto, req?: any, currentUser?: any) {
    try {
      const requester = await this.resolveRequester(
        req,
        currentUser,
        dto.authorId || dto.author_id || dto.userId || dto.user_id,
        false,
      );

      if (!requester) {
        throw new UnauthorizedException(
          'Vui lòng đăng nhập tài khoản để đăng câu hỏi lên Diễn đàn.',
        );
      }

      const title = dto.title.trim();
      const content = dto.content.trim();
      const slug = await this.generateUniqueSlug(title);
      const explicitHasMath = dto.has_math ?? dto.hasMath;
      const hasMath =
        explicitHasMath !== undefined
          ? Boolean(explicitHasMath)
          : this.detectLatexMath(content) || this.detectLatexMath(title);
      const contentPlain = this.buildPlainTextSummary(content);
      const subjectDisplay = this.normalizeSubjectDisplay(dto.subject);
      const grade = dto.grade ?? dto.grade_level ?? 12;
      const chapterId = dto.chapterId ?? dto.chapter_id ?? 1;
      const chapterName = (dto.chapterName ?? dto.chapter_name)?.trim() || null;
      const thumbnailUrl =
        (dto.thumbnailUrl ?? dto.thumbnail_url)?.trim() || null;

      const tags =
        Array.isArray(dto.tags) && dto.tags.length > 0
          ? Array.from(new Set(dto.tags.map((t) => t.trim()).filter(Boolean)))
          : [subjectDisplay, `Lớp ${grade}`];

      const created = await this.prisma.forumPost.create({
        data: {
          author_id: requester.id,
          title,
          slug,
          content,
          content_plain: contentPlain,
          has_math: hasMath,
          subject: subjectDisplay,
          grade,
          chapter_id: chapterId,
          chapter_name: chapterName,
          tags,
          thumbnail_url: thumbnailUrl,
          attachments: dto.attachments ?? [],
          views_count: 0,
          likes_count: 0,
          comments_count: 0,
          bookmarks_count: 0,
          is_solved: false,
          is_pinned: false,
          is_locked: false,
          status: ForumPostStatus.PUBLISHED,
        },
        include: {
          author: {
            select: {
              ...AUTHOR_SELECT,
              student_profile: {
                select: { grade_level: true, school_name: true, equipped_frame: true, equipped_avatar_frame: true },
              },
            },
          },
        },
      });

      let unlockedAchievements: any[] = [];
      if (created.author_id) {
        const evalRes = await this.achievementsService
          ?.evaluateForUser(created.author_id, {
            event: 'FORUM_POST',
            userName: created.author?.fullname,
            userEmail: currentUser?.email,
          })
          .catch(() => null);
        unlockedAchievements = evalRes?.newlyUnlocked || [];
      }

      const createdBadgeMap =
        (await this.achievementsService
          ?.getHighestBadgeForUsers(
            created.author_id ? [created.author_id] : [],
          )
          .catch(() => new Map<string, UserAchievementBadge>())) ||
        new Map<string, UserAchievementBadge>();
      const formatted = this.formatPostResponse(
        created,
        new Set(),
        new Map(),
        createdBadgeMap,
      );
      return {
        post: formatted,
        unlockedAchievements,
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.logger.warn(
        `[ForumPostsService] DB offline fallback cho createPost: ${error}`,
      );
      return this.mockCreatePost(dto, req, currentUser);
    }
  }

  private async mockCreatePost(
    dto: CreateForumPostDto,
    req?: any,
    currentUser?: any,
  ) {
    const title = dto.title.trim();
    const content = dto.content.trim();
    const baseSlug = this.slugifyVietnamese(title) || 'cau-hoi-thao-luan';
    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    const explicitHasMath = dto.has_math ?? dto.hasMath;
    const hasMath =
      explicitHasMath !== undefined
        ? Boolean(explicitHasMath)
        : this.detectLatexMath(content) || this.detectLatexMath(title);
    const contentPlain = this.buildPlainTextSummary(content);
    const subjectDisplay = this.normalizeSubjectDisplay(dto.subject);
    const grade = dto.grade ?? dto.grade_level ?? 12;
    const chapterId = dto.chapterId ?? dto.chapter_id ?? 1;
    const chapterName = (dto.chapterName ?? dto.chapter_name)?.trim() || null;
    const thumbnailUrl =
      (dto.thumbnailUrl ?? dto.thumbnail_url)?.trim() || null;

    const tags =
      Array.isArray(dto.tags) && dto.tags.length > 0
        ? Array.from(new Set(dto.tags.map((t) => t.trim()).filter(Boolean)))
        : [subjectDisplay, `Lớp ${grade}`];

    const resolved = await this.resolveRequester(
      req,
      currentUser,
      dto.authorId || dto.author_id || dto.userId || dto.user_id,
      false,
    ).catch(() => null);
    const headerUserId =
      typeof req?.headers?.['x-user-id'] === 'string'
        ? req.headers['x-user-id'].trim()
        : '';
    const headerUserName =
      typeof req?.headers?.['x-user-name'] === 'string'
        ? decodeURIComponent(req.headers['x-user-name']).trim()
        : '';
    const requesterId =
      currentUser?.id ||
      resolved?.id ||
      headerUserId ||
      dto.authorId ||
      dto.author_id ||
      '';
    if (!requesterId) {
      throw new UnauthorizedException(
        'Vui lòng đăng nhập tài khoản để đăng câu hỏi lên Diễn đàn.',
      );
    }
    const requesterName =
      currentUser?.fullname ||
      currentUser?.name ||
      resolved?.fullname ||
      headerUserName ||
      'Học sinh Schoolify';
    const requesterEmail = currentUser?.email || resolved?.email || undefined;
    const requesterRole =
      String(currentUser?.role || resolved?.role || '').toUpperCase() ===
      'SUPER_ADMIN'
        ? SystemRole.SUPER_ADMIN
        : SystemRole.USER;

    const mockPost = {
      id: `mock-post-${Date.now()}`,
      author_id: requesterId,
      title,
      slug,
      content,
      content_plain: contentPlain,
      has_math: hasMath,
      subject: subjectDisplay,
      grade,
      chapter_id: chapterId,
      chapter_name: chapterName,
      tags,
      thumbnail_url: thumbnailUrl,
      attachments: dto.attachments ?? [],
      views_count: 0,
      likes_count: 0,
      comments_count: 0,
      bookmarks_count: 0,
      is_solved: false,
      is_pinned: false,
      is_locked: false,
      status: ForumPostStatus.PUBLISHED,
      created_at: new Date(),
      updated_at: new Date(),
      author: {
        id: requesterId,
        fullname: requesterName,
        email: currentUser?.email || 'student.minh@schoolify.edu.vn',
        avatar_url:
          currentUser?.avatar ||
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
        role: requesterRole,
        student_profile: { grade_level: grade },
      },
    };

    this.mockPostsStore.set(mockPost.id, mockPost);
    this.mockPostsStore.set(mockPost.slug, mockPost);
    this.persistOfflinePostsToDisk();

    let unlockedAchievements: any[] = [];
    if (requesterId) {
      const evalRes = await this.achievementsService
        ?.evaluateForUser(requesterId, {
          event: 'FORUM_POST',
          userName: requesterName,
          userEmail: requesterEmail,
        })
        .catch(() => null);
      unlockedAchievements = evalRes?.newlyUnlocked || [];
    }

    const mockBadgeMap =
      (await this.achievementsService
        ?.getHighestBadgeForUsers(requesterId ? [requesterId] : [])
        .catch(() => new Map<string, UserAchievementBadge>())) ||
      new Map<string, UserAchievementBadge>();
    const formatted = this.formatPostResponse(
      mockPost,
      new Set(),
      new Map(),
      mockBadgeMap,
    );
    return {
      post: formatted,
      unlockedAchievements,
    };
  }

  /**
   * Cập nhật câu hỏi (PATCH /api/v1/forum/posts/:id)
   * - Kiểm tra nghiêm ngặt quyền sở hữu chống lỗ hổng IDOR (Insecure Direct Object Reference):
   *   Chỉ tác giả (`post.author_id === requester.id`) hoặc `SUPER_ADMIN` mới được phép chỉnh sửa.
   */
  async updatePost(
    postIdOrSlug: string,
    dto: UpdateForumPostDto,
    req?: any,
    currentUser?: any,
    queryUserId?: string,
  ) {
    try {
      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postIdOrSlug }, { slug: postIdOrSlug }],
          status: { not: ForumPostStatus.DELETED },
        },
      });

      if (!post) {
        throw new NotFoundException(
          `Không tìm thấy bài viết với mã "${postIdOrSlug}".`,
        );
      }

      const requester = await this.resolveRequester(
        req,
        currentUser,
        dto.userId || dto.user_id || dto.authorId || dto.author_id || queryUserId,
        true,
      );

      const isOwner = requester!.id === post.author_id;
      const isAdmin =
        requester!.role === SystemRole.SUPER_ADMIN || requester!.role === 'ADMIN';

      if (!isOwner && !isAdmin) {
        throw new ForbiddenException(
          'Chặn IDOR (403 Forbidden): Bạn không phải là tác giả của câu hỏi này nên không có quyền chỉnh sửa.',
        );
      }

      if (post.is_locked && !isAdmin) {
        throw new ForbiddenException(
          'Bài viết này đã bị Quản trị viên khóa (is_locked = true), không thể chỉnh sửa.',
        );
      }

      const updateData: Prisma.ForumPostUpdateInput = {};

      if (dto.title !== undefined) {
        const nextTitle = dto.title.trim();
        updateData.title = nextTitle;
        if (nextTitle !== post.title && !post.is_pinned) {
          updateData.slug = await this.generateUniqueSlug(nextTitle, post.id);
        }
      }

      if (dto.content !== undefined) {
        const nextContent = dto.content.trim();
        updateData.content = nextContent;
        updateData.content_plain = this.buildPlainTextSummary(nextContent);
        updateData.has_math =
          this.detectLatexMath(nextContent) ||
          this.detectLatexMath(dto.title ?? post.title);
      }

      if (dto.subject !== undefined) {
        updateData.subject = this.normalizeSubjectDisplay(dto.subject);
      }

      const gradeUpdate = dto.grade ?? dto.grade_level;
      if (gradeUpdate !== undefined) {
        updateData.grade = gradeUpdate;
      }

      const chapterIdUpdate = dto.chapterId ?? dto.chapter_id;
      if (chapterIdUpdate !== undefined) {
        updateData.chapter_id = chapterIdUpdate;
      }

      const chapterNameUpdate = dto.chapterName ?? dto.chapter_name;
      if (chapterNameUpdate !== undefined) {
        updateData.chapter_name = chapterNameUpdate.trim() || null;
      }

      if (dto.tags !== undefined) {
        updateData.tags = dto.tags;
      }

      const thumbnailUpdate = dto.thumbnailUrl ?? dto.thumbnail_url;
      if (thumbnailUpdate !== undefined) {
        updateData.thumbnail_url = thumbnailUpdate?.trim() || null;
      }

      if (dto.attachments !== undefined) {
        updateData.attachments = dto.attachments;
      }

      const isSolvedUpdate = dto.isSolved ?? dto.is_solved;
      if (isSolvedUpdate !== undefined) {
        updateData.is_solved = isSolvedUpdate;
      }

      const updated = await this.prisma.forumPost.update({
        where: { id: post.id },
        data: updateData,
        include: {
          author: {
            select: {
              ...AUTHOR_SELECT,
              student_profile: {
                select: { grade_level: true, school_name: true, equipped_frame: true, equipped_avatar_frame: true },
              },
            },
          },
        },
      });

      return this.formatPostResponse(updated, new Set(), new Map());
    } catch (err) {
      if (
        err instanceof BadRequestException ||
        err instanceof UnauthorizedException ||
        err instanceof ForbiddenException ||
        err instanceof NotFoundException
      ) {
        throw err;
      }

      // Offline / JSON disk store fallback khi PostgreSQL chưa chạy
      const mockTarget = this.mockPostsStore.get(postIdOrSlug);
      if (!mockTarget) {
        throw new NotFoundException(
          `Không tìm thấy bài viết với mã "${postIdOrSlug}".`,
        );
      }

      const requester = await this.resolveRequester(
        req,
        currentUser,
        dto.userId || dto.user_id || dto.authorId || dto.author_id || queryUserId,
        false,
      ).catch(() => null);

      const headerUserId =
        req?.headers?.['x-user-id'] ||
        req?.headers?.['X-User-Id'] ||
        currentUser?.id ||
        requester?.id ||
        dto.userId ||
        dto.user_id ||
        dto.authorId ||
        dto.author_id ||
        queryUserId;

      if (!headerUserId) {
        throw new UnauthorizedException(
          'Vui lòng đăng nhập tài khoản để chỉnh sửa bài viết.',
        );
      }

      const roleUpper = String(
        currentUser?.role || requester?.role || '',
      ).toUpperCase();
      const isAdmin = roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
      const isOwner =
        String(headerUserId).trim() === String(mockTarget.author_id || '').trim();

      if (!isOwner && !isAdmin) {
        throw new ForbiddenException(
          'Chặn IDOR (403 Forbidden): Bạn không phải là tác giả của câu hỏi này nên không có quyền chỉnh sửa.',
        );
      }

      if (mockTarget.is_locked && !isAdmin) {
        throw new ForbiddenException(
          'Bài viết này đã bị Quản trị viên khóa, không thể chỉnh sửa.',
        );
      }

      if (dto.title !== undefined) {
        mockTarget.title = dto.title.trim();
      }
      if (dto.content !== undefined) {
        const nextContent = dto.content.trim();
        mockTarget.content = nextContent;
        mockTarget.content_plain = this.buildPlainTextSummary(nextContent);
        mockTarget.has_math =
          this.detectLatexMath(nextContent) ||
          this.detectLatexMath(mockTarget.title || '');
      }
      if (dto.subject !== undefined) {
        mockTarget.subject = this.normalizeSubjectDisplay(dto.subject);
      }
      const gradeUpdate = dto.grade ?? dto.grade_level;
      if (gradeUpdate !== undefined) {
        mockTarget.grade = gradeUpdate;
      }
      const chapterIdUpdate = dto.chapterId ?? dto.chapter_id;
      if (chapterIdUpdate !== undefined) {
        mockTarget.chapter_id = chapterIdUpdate;
      }
      const chapterNameUpdate = dto.chapterName ?? dto.chapter_name;
      if (chapterNameUpdate !== undefined) {
        mockTarget.chapter_name = chapterNameUpdate.trim() || null;
      }
      if (dto.tags !== undefined) {
        mockTarget.tags = dto.tags;
      }
      const thumbnailUpdate = dto.thumbnailUrl ?? dto.thumbnail_url;
      if (thumbnailUpdate !== undefined) {
        mockTarget.thumbnail_url = thumbnailUpdate?.trim() || null;
      }
      if (dto.attachments !== undefined) {
        mockTarget.attachments = dto.attachments;
        mockTarget.thumbnail_url = dto.attachments[0] || mockTarget.thumbnail_url || null;
      }
      const isSolvedUpdate = dto.isSolved ?? dto.is_solved;
      if (isSolvedUpdate !== undefined) {
        mockTarget.is_solved = isSolvedUpdate;
      }
      mockTarget.updated_at = new Date();

      if (mockTarget.id) this.mockPostsStore.set(mockTarget.id, mockTarget);
      if (mockTarget.slug) this.mockPostsStore.set(mockTarget.slug, mockTarget);
      this.persistOfflinePostsToDisk();

      const mockBadgeMap =
        (await this.achievementsService
          ?.getHighestBadgeForUsers(
            mockTarget.author_id ? [String(mockTarget.author_id)] : [],
          )
          .catch(() => new Map<string, UserAchievementBadge>())) ||
        new Map<string, UserAchievementBadge>();

      return this.formatPostResponse(mockTarget, new Set(), new Map(), mockBadgeMap);
    }
  }

  /**
   * Xóa câu hỏi an toàn (DELETE /api/v1/forum/posts/:id)
   * - Kiểm tra quyền sở hữu chống IDOR: Chỉ tác giả (`post.author_id === requester.id`) hoặc `SUPER_ADMIN` được xóa.
   * - Thực hiện Soft Delete (`status = DELETED`) để bảo toàn lịch sử kiểm duyệt.
   */
  async deletePost(
    postIdOrSlug: string,
    req?: any,
    currentUser?: any,
    queryUserId?: string,
  ) {
    try {
      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postIdOrSlug }, { slug: postIdOrSlug }],
          status: { not: ForumPostStatus.DELETED },
        },
      });

      if (!post) {
        return {
          deleted_id: postIdOrSlug,
          slug: postIdOrSlug,
          status: ForumPostStatus.DELETED,
        };
      }

      const requester = await this.resolveRequester(
        req,
        currentUser,
        queryUserId,
        true,
      );

      const isOwner = requester!.id === post.author_id;
      const isAdmin =
        requester!.role === SystemRole.SUPER_ADMIN ||
        requester!.role === 'ADMIN';

      if (!isOwner && !isAdmin) {
        throw new ForbiddenException(
          'Chặn IDOR (403 Forbidden): Bạn không phải là tác giả của câu hỏi này nên không có quyền xóa.',
        );
      }

      if (post.is_pinned && !isAdmin) {
        throw new ForbiddenException(
          'Không thể xóa bài viết Nội quy đang được ghim trên diễn đàn.',
        );
      }

      await this.prisma.forumPost.update({
        where: { id: post.id },
        data: { status: ForumPostStatus.DELETED },
      });

      if (isAdmin && !isOwner && post.author_id) {
        const shortTitle =
          post.title.length > 70 ? `${post.title.slice(0, 70)}...` : post.title;
        void this.notificationsService?.createForUser({
          userId: post.author_id,
          type: 'error',
          category: 'COMMUNITY',
          title: 'Bài viết của bạn đã bị gỡ bỏ',
          message: `Quản trị viên đã gỡ bỏ bài viết "${shortTitle}" vì vi phạm quy tắc cộng đồng.`,
          link: '/forum',
        });
      }

      return {
        deleted_id: post.id,
        slug: post.slug,
        deleted_by: requester!.id,
        status: ForumPostStatus.DELETED,
      };
    } catch (err) {
      if (err instanceof ForbiddenException) throw err;
      const mockTarget = this.mockPostsStore.get(postIdOrSlug);
      if (mockTarget) {
        const requester = await this.resolveRequester(
          req,
          currentUser,
          queryUserId,
          false,
        ).catch(() => null);
        const isOwner = Boolean(
          requester?.id && String(requester.id) === String(mockTarget.author_id),
        );
        const isAdmin =
          requester?.role === SystemRole.SUPER_ADMIN ||
          requester?.role === 'ADMIN';
        if (requester && !isOwner && !isAdmin) {
          throw new ForbiddenException(
            'Chặn IDOR (403 Forbidden): Bạn không phải là tác giả của câu hỏi này nên không có quyền xóa.',
          );
        }
        if (mockTarget.id) this.mockPostsStore.delete(mockTarget.id);
        if (mockTarget.slug) this.mockPostsStore.delete(mockTarget.slug);
        this.persistOfflinePostsToDisk();

        if (isAdmin && !isOwner && mockTarget.author_id) {
          const titleText = String(mockTarget.title || 'của bạn');
          const shortTitle =
            titleText.length > 70 ? `${titleText.slice(0, 70)}...` : titleText;
          void this.notificationsService?.createForUser({
            userId: String(mockTarget.author_id),
            type: 'error',
            category: 'COMMUNITY',
            title: 'Bài viết của bạn đã bị gỡ bỏ',
            message: `Quản trị viên đã gỡ bỏ bài viết "${shortTitle}" vì vi phạm quy tắc cộng đồng.`,
            link: '/forum',
          });
        }
      }
      return {
        deleted_id: mockTarget?.id || postIdOrSlug,
        slug: mockTarget?.slug || postIdOrSlug,
        status: ForumPostStatus.DELETED,
      };
    }
  }

  /**
   * Tăng 1 lượt xem khi người dùng bấm vào xem bài viết
   */
  async incrementView(idOrSlug: string): Promise<{ views_count: number }> {
    const clean = idOrSlug.trim();
    try {
      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: clean }, { slug: clean }],
          status: { not: ForumPostStatus.DELETED },
        },
        select: { id: true, views_count: true },
      });
      if (post) {
        const updated = await this.prisma.forumPost.update({
          where: { id: post.id },
          data: { views_count: { increment: 1 } },
          select: { views_count: true },
        });
        return { views_count: updated.views_count };
      }
    } catch {
      // PostgreSQL offline / seed fallback
    }
    return { views_count: 1 };
  }

  // =========================================================================
  // 4. TASK #15: API BOOKMARK CÂU HỎI & API THỐNG KÊ CỘNG ĐỒNG (SIDEBAR PHẢI)
  // =========================================================================

  private async resolveStrictBookmarkUserId(
    req?: any,
    currentUser?: any,
    fallbackUserId?: string,
  ): Promise<string | null> {
    const resolved = await this.resolveRequester(
      req,
      currentUser,
      fallbackUserId,
      false,
    ).catch(() => null);
    const uid =
      resolved?.id ||
      currentUser?.id ||
      req?.headers?.['x-user-id'] ||
      req?.headers?.['X-User-Id'] ||
      fallbackUserId ||
      null;
    return uid ? String(uid).trim() : null;
  }

  /**
   * Lưu / Bỏ lưu câu hỏi quan tâm (POST /api/v1/forum/posts/:id/bookmark)
   * - Tách biệt nghiêm ngặt theo từng tài khoản (`user_id = requester.id`), không dùng chung giữa các tài khoản.
   * - Sử dụng Transaction nguyên tử (`$transaction`) để toggle bản ghi `ForumBookmark`
   *   và đồng bộ chính xác bộ đếm `bookmarks_count` trên `ForumPost`.
   */
  async toggleBookmark(
    postIdOrSlug: string,
    dto: ToggleForumBookmarkDto = {},
    req?: any,
    currentUser?: any,
  ) {
    const cleanNote =
      typeof dto.note === 'string' && dto.note.trim().length > 0
        ? dto.note.trim().slice(0, 300)
        : null;

    try {
      const requester = await this.resolveRequester(
        req,
        currentUser,
        dto.userId || dto.user_id,
        true,
      );

      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postIdOrSlug }, { slug: postIdOrSlug }],
          status: { not: ForumPostStatus.DELETED },
        },
        select: {
          id: true,
          slug: true,
          title: true,
          bookmarks_count: true,
        },
      });

      if (!post) {
        throw new NotFoundException(
          `Không tìm thấy bài viết với mã "${postIdOrSlug}" để lưu Bookmark.`,
        );
      }

      const existing = await this.prisma.forumBookmark.findUnique({
        where: {
          user_id_post_id: {
            user_id: requester!.id,
            post_id: post.id,
          },
        },
      });

      if (existing) {
        // Nếu đã lưu -> Bỏ lưu (Unbookmark) và giảm bookmarks_count (không âm)
        const nextCount = Math.max(0, (post.bookmarks_count || 1) - 1);
        await this.prisma.$transaction([
          this.prisma.forumBookmark.delete({
            where: { id: existing.id },
          }),
          this.prisma.forumPost.update({
            where: { id: post.id },
            data: { bookmarks_count: nextCount },
          }),
        ]);

        return {
          post_id: post.id,
          slug: post.slug,
          user_id: requester!.id,
          note: null,
          bookmarked: false,
          is_bookmarked: false,
          bookmarks_count: nextCount,
          action: 'REMOVED',
          message: 'Đã bỏ lưu câu hỏi khỏi danh sách quan tâm',
        };
      }

      // Nếu chưa lưu -> Tạo mới ForumBookmark và tăng bookmarks_count
      const [bookmark, updatedPost] = await this.prisma.$transaction([
        this.prisma.forumBookmark.create({
          data: {
            user_id: requester!.id,
            post_id: post.id,
            note: cleanNote,
          },
        }),
        this.prisma.forumPost.update({
          where: { id: post.id },
          data: { bookmarks_count: { increment: 1 } },
          select: { bookmarks_count: true },
        }),
      ]);

      return {
        bookmark_id: bookmark.id,
        post_id: post.id,
        slug: post.slug,
        user_id: requester!.id,
        note: bookmark.note,
        bookmarked: true,
        is_bookmarked: true,
        bookmarks_count: updatedPost.bookmarks_count,
        action: 'ADDED',
        message: 'Đã lưu câu hỏi vào danh sách quan tâm',
      };
    } catch (err) {
      if (
        err instanceof UnauthorizedException ||
        err instanceof ForbiddenException ||
        err instanceof NotFoundException ||
        err instanceof BadRequestException
      ) {
        throw err;
      }

      const userId = await this.resolveStrictBookmarkUserId(
        req,
        currentUser,
        dto.userId || dto.user_id,
      );
      if (!userId) {
        throw new UnauthorizedException(
          'Vui lòng đăng nhập để lưu câu hỏi quan tâm.',
        );
      }

      const offlinePost = this.getOfflinePostByIdOrSlug(postIdOrSlug);
      const canonicalPostId = String(offlinePost?.id || postIdOrSlug);
      const canonicalSlug = offlinePost?.slug ? String(offlinePost.slug) : undefined;

      let userMap = this.offlineBookmarksStore.get(userId);
      if (!userMap) {
        userMap = new Map();
        this.offlineBookmarksStore.set(userId, userMap);
      }

      const existing =
        userMap.get(canonicalPostId) ||
        (canonicalSlug ? userMap.get(canonicalSlug) : undefined) ||
        userMap.get(postIdOrSlug);

      if (existing) {
        userMap.delete(existing.post_id);
        userMap.delete(canonicalPostId);
        if (canonicalSlug) userMap.delete(canonicalSlug);
        this.persistOfflineBookmarksToDisk();
        return {
          post_id: canonicalPostId,
          slug: canonicalSlug,
          user_id: userId,
          note: null,
          bookmarked: false,
          is_bookmarked: false,
          bookmarks_count: 0,
          action: 'REMOVED',
          message: 'Đã bỏ lưu câu hỏi khỏi danh sách quan tâm',
        };
      }

      const record = {
        bookmark_id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        post_id: canonicalPostId,
        slug: canonicalSlug,
        note: cleanNote,
        created_at: new Date().toISOString(),
      };
      userMap.set(canonicalPostId, record);
      this.persistOfflineBookmarksToDisk();

      return {
        bookmark_id: record.bookmark_id,
        post_id: canonicalPostId,
        slug: canonicalSlug,
        user_id: userId,
        note: record.note,
        bookmarked: true,
        is_bookmarked: true,
        bookmarks_count: 1,
        action: 'ADDED',
        message: 'Đã lưu câu hỏi vào danh sách quan tâm',
      };
    }
  }

  /**
   * Cập nhật ghi chú cá nhân cho bài viết đã lưu (PATCH /api/v1/forum/posts/:id/bookmark)
   * - Chỉ cập nhật bản ghi thuộc đúng tài khoản đăng nhập (`user_id = requester.id`).
   * - Nếu bài chưa được lưu trước đó thì tự động lưu kèm ghi chú cho tài khoản đó.
   */
  async updateBookmarkNote(
    postIdOrSlug: string,
    dto: ToggleForumBookmarkDto = {},
    req?: any,
    currentUser?: any,
  ) {
    const cleanNote =
      typeof dto.note === 'string' && dto.note.trim().length > 0
        ? dto.note.trim().slice(0, 300)
        : null;

    try {
      const requester = await this.resolveRequester(
        req,
        currentUser,
        dto.userId || dto.user_id,
        true,
      );

      const post = await this.prisma.forumPost.findFirst({
        where: {
          OR: [{ id: postIdOrSlug }, { slug: postIdOrSlug }],
          status: { not: ForumPostStatus.DELETED },
        },
        select: { id: true, slug: true, bookmarks_count: true },
      });

      if (!post) {
        throw new NotFoundException(
          `Không tìm thấy bài viết với mã "${postIdOrSlug}".`,
        );
      }

      const existing = await this.prisma.forumBookmark.findUnique({
        where: {
          user_id_post_id: {
            user_id: requester!.id,
            post_id: post.id,
          },
        },
      });

      if (existing) {
        const updated = await this.prisma.forumBookmark.update({
          where: { id: existing.id },
          data: { note: cleanNote },
        });
        return {
          bookmark_id: updated.id,
          post_id: post.id,
          slug: post.slug,
          user_id: requester!.id,
          note: updated.note,
          bookmarked: true,
          is_bookmarked: true,
          bookmarks_count: post.bookmarks_count,
          action: 'UPDATED_NOTE',
          message: cleanNote
            ? 'Đã lưu ghi chú cá nhân cho bài viết'
            : 'Đã xóa ghi chú cá nhân',
        };
      }

      const [created, updatedPost] = await this.prisma.$transaction([
        this.prisma.forumBookmark.create({
          data: {
            user_id: requester!.id,
            post_id: post.id,
            note: cleanNote,
          },
        }),
        this.prisma.forumPost.update({
          where: { id: post.id },
          data: { bookmarks_count: { increment: 1 } },
          select: { bookmarks_count: true },
        }),
      ]);

      return {
        bookmark_id: created.id,
        post_id: post.id,
        slug: post.slug,
        user_id: requester!.id,
        note: created.note,
        bookmarked: true,
        is_bookmarked: true,
        bookmarks_count: updatedPost.bookmarks_count,
        action: 'ADDED',
        message: 'Đã lưu bài viết kèm ghi chú cá nhân',
      };
    } catch (err) {
      if (
        err instanceof UnauthorizedException ||
        err instanceof ForbiddenException ||
        err instanceof NotFoundException ||
        err instanceof BadRequestException
      ) {
        throw err;
      }

      const userId = await this.resolveStrictBookmarkUserId(
        req,
        currentUser,
        dto.userId || dto.user_id,
      );
      if (!userId) {
        throw new UnauthorizedException(
          'Vui lòng đăng nhập để lưu ghi chú cá nhân.',
        );
      }

      const offlinePost = this.getOfflinePostByIdOrSlug(postIdOrSlug);
      const canonicalPostId = String(offlinePost?.id || postIdOrSlug);
      const canonicalSlug = offlinePost?.slug ? String(offlinePost.slug) : undefined;

      let userMap = this.offlineBookmarksStore.get(userId);
      if (!userMap) {
        userMap = new Map();
        this.offlineBookmarksStore.set(userId, userMap);
      }

      const existing =
        userMap.get(canonicalPostId) ||
        (canonicalSlug ? userMap.get(canonicalSlug) : undefined) ||
        userMap.get(postIdOrSlug);

      const record = {
        bookmark_id:
          existing?.bookmark_id ||
          `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        post_id: canonicalPostId,
        slug: canonicalSlug || existing?.slug,
        note: cleanNote,
        created_at: existing?.created_at || new Date().toISOString(),
      };
      userMap.set(canonicalPostId, record);
      this.persistOfflineBookmarksToDisk();

      return {
        bookmark_id: record.bookmark_id,
        post_id: canonicalPostId,
        slug: record.slug,
        user_id: userId,
        note: record.note,
        bookmarked: true,
        is_bookmarked: true,
        bookmarks_count: 1,
        action: existing ? 'UPDATED_NOTE' : 'ADDED',
        message: cleanNote
          ? 'Đã lưu ghi chú cá nhân cho bài viết'
          : 'Đã xóa ghi chú cá nhân',
      };
    }
  }

  /**
   * Thả tim / Bỏ tim (Toggle Like / Reaction) bài viết
   * POST /api/v1/forum/posts/:id/like
   * Trả về `{ likes_count, is_liked, likesCount, isLiked }`
   */
  async toggleLike(
    postIdOrSlug: string,
    dto: ToggleForumLikeDto = {},
    req?: any,
    currentUser?: any,
  ) {
    const post = await this.prisma.forumPost.findFirst({
      where: {
        OR: [{ id: postIdOrSlug }, { slug: postIdOrSlug }],
        status: { not: ForumPostStatus.DELETED },
      },
      select: {
        id: true,
        slug: true,
        title: true,
        likes_count: true,
      },
    });

    if (!post) {
      throw new NotFoundException(
        `Không tìm thấy bài viết với mã "${postIdOrSlug}" để thả cảm xúc.`,
      );
    }

    let requester = await this.resolveRequester(
      req,
      currentUser,
      dto.userId || dto.user_id,
      false,
    );

    if (!requester) {
      const defaultStudent = await this.prisma.user.findUnique({
        where: { email: 'student.minh@schoolify.edu.vn' },
      });
      if (!defaultStudent) {
        throw new UnauthorizedException(
          'Vui lòng đăng nhập để thả cảm xúc cho bài viết.',
        );
      }
      requester = {
        id: defaultStudent.id,
        email: defaultStudent.email,
        fullname: defaultStudent.fullname,
        role: defaultStudent.role,
      };
    }

    const rawType = (dto.type || dto.reaction_type || 'LIKE')
      .trim()
      .toUpperCase();
    const validTypes = Object.values(ForumReactionType) as string[];
    const reactionType: ForumReactionType = validTypes.includes(rawType)
      ? (rawType as ForumReactionType)
      : ForumReactionType.LIKE;

    const existing = await this.prisma.forumReaction.findUnique({
      where: {
        user_id_post_id: {
          user_id: requester.id,
          post_id: post.id,
        },
      },
    });

    if (existing) {
      const nextLikesCount = Math.max(0, (post.likes_count || 1) - 1);
      await this.prisma.$transaction([
        this.prisma.forumReaction.delete({
          where: { id: existing.id },
        }),
        this.prisma.forumPost.update({
          where: { id: post.id },
          data: { likes_count: nextLikesCount },
        }),
      ]);

      return {
        post_id: post.id,
        slug: post.slug,
        user_id: requester.id,
        likes_count: nextLikesCount,
        likesCount: nextLikesCount,
        is_liked: false,
        isLiked: false,
        reaction_type: null,
        action: 'UNLIKED',
        message: 'Đã bỏ thích bài viết',
      };
    }

    const [reaction, updatedPost] = await this.prisma.$transaction([
      this.prisma.forumReaction.create({
        data: {
          user_id: requester.id,
          target_type: ForumTargetType.POST,
          post_id: post.id,
          reaction_type: reactionType,
        },
      }),
      this.prisma.forumPost.update({
        where: { id: post.id },
        data: { likes_count: { increment: 1 } },
        select: { likes_count: true },
      }),
    ]);

    return {
      reaction_id: reaction.id,
      post_id: post.id,
      slug: post.slug,
      user_id: requester.id,
      likes_count: updatedPost.likes_count,
      likesCount: updatedPost.likes_count,
      is_liked: true,
      isLiked: true,
      reaction_type: reaction.reaction_type,
      action: 'LIKED',
      message: 'Đã thích bài viết',
    };
  }

  /**
   * [Task #11] Upload ảnh chụp đề bài <= 5MB lên Cloudinary (POST /api/v1/forum/upload)
   * - Đọc cấu hình từ .env: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
   * - Nếu đã cấu hình Cloudinary hợp lệ -> Ký SHA-1 signature và upload trực tiếp lên folder `schoolify_forum`.
   * - Nếu môi trường dev chưa điền khóa Cloudinary -> Tự động lưu file vào thư mục tĩnh `/uploads/schoolify_forum`
   *   và trả về URL đầy đủ (`url`, `secure_url`, `public_id`) để FE hiển thị ảnh chụp đề bài ngay lập tức.
   */
  async uploadForumAttachment(
    file: Express.Multer.File | undefined,
    req?: any,
    requestedFolder?: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException({
        success: false,
        message:
          'Vui lòng chọn một file ảnh chụp đề bài (field "file" trong multipart/form-data).',
      });
    }

    const MAX_BYTES = 5 * 1024 * 1024; // 5MB (5 * 1024 * 1024 bytes)
    if (file.size > MAX_BYTES) {
      throw new BadRequestException({
        success: false,
        message: 'Ảnh vượt quá dung lượng tối đa 5MB',
      });
    }

    const allowedMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
    ];
    if (!allowedMimeTypes.includes((file.mimetype || '').toLowerCase())) {
      throw new BadRequestException({
        success: false,
        message:
          'Định dạng file không hợp lệ. Chỉ chấp nhận ảnh image/jpeg, image/png, image/webp hoặc image/gif (<= 5MB).',
      });
    }

    const cleanEnv = (val?: string) => (val || '').trim().replace(/^["']|["']$/g, '');
    const cloudName = cleanEnv(process.env.CLOUDINARY_CLOUD_NAME);
    const apiKey = cleanEnv(process.env.CLOUDINARY_API_KEY);
    const apiSecret = cleanEnv(process.env.CLOUDINARY_API_SECRET);
    const allowedFolders = new Set([
      'schoolify_forum',
      'schoolify_forum/reports',
    ]);
    const folder =
      requestedFolder && allowedFolders.has(requestedFolder.trim())
        ? requestedFolder.trim()
        : 'schoolify_forum';

    const hasRealCloudinary =
      Boolean(cloudinary && streamifier && cloudName && apiKey && apiSecret) &&
      !cloudName.startsWith('your_') &&
      !cloudName.startsWith('ten_') &&
      !apiKey.startsWith('your_') &&
      !apiKey.startsWith('api_key_');

    if (hasRealCloudinary) {
      try {
        cloudinary.config({
          cloud_name: cloudName,
          api_key: apiKey,
          api_secret: apiSecret,
          secure: true,
        });

        const rawBaseName = path
          .parse(file.originalname || 'de-bai')
          .name.replace(/[^a-zA-Z0-9_-]/g, '-')
          .slice(0, 40);
        const publicIdShort = `${rawBaseName || 'de-bai'}-${Date.now()}`;

        const uploadResult = await new Promise<any>((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            {
              folder,
              public_id: publicIdShort,
              resource_type: 'image',
            },
            (error, result) => {
              if (error || !result) {
                return reject(
                  error instanceof Error
                    ? error
                    : new Error(error?.message || 'Cloudinary upload failed'),
                );
              }
              resolve(result);
            },
          );
          streamifier.createReadStream(file.buffer).pipe(uploadStream);
        });

        return {
          url: uploadResult.secure_url || uploadResult.url,
          secure_url: uploadResult.secure_url || uploadResult.url,
          public_id: uploadResult.public_id || `${folder}/${publicIdShort}`,
          bytes: uploadResult.bytes || file.size,
          format: uploadResult.format || '',
          provider: 'cloudinary',
        };
      } catch (err: any) {
        this.logger.warn(
          `Cloudinary SDK upload thất bại (${err?.message}). Chuyển sang lưu trữ local static fallback.`,
        );
      }
    }

    // Fallback lưu file tĩnh tại BE (/uploads/schoolify_forum/...) khi dev local chưa điền CLOUDINARY_API_KEY
    const ext =
      path.extname(file.originalname || '').toLowerCase() ||
      `.${(file.mimetype.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`;
    const safeBase = this.slugifyVietnamese(
      path.parse(file.originalname || 'anh-de-bai').name,
    ).slice(0, 45);
    const fileName = `${safeBase || 'anh-de-bai'}-${Date.now()}${ext}`;
    const uploadDir = path.join(process.cwd(), 'uploads', folder);

    fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, fileName), file.buffer);

    const protocol =
      (req?.headers?.['x-forwarded-proto'] as string) ||
      req?.protocol ||
      'http';
    const host =
      (req?.headers?.['x-forwarded-host'] as string) ||
      req?.headers?.host ||
      `localhost:${process.env.PORT || 3005}`;
    const fullUrl = `${protocol}://${host}/uploads/${folder}/${fileName}`;

    return {
      url: fullUrl,
      secure_url: fullUrl,
      public_id: `${folder}/${path.parse(fileName).name}`,
      bytes: file.size,
      format: ext.replace('.', ''),
      provider: 'local_fallback',
    };
  }

  /**
   * Lấy danh sách các câu hỏi đã lưu (Bookmark) và ghi chú cá nhân của ĐÚNG người dùng đang đăng nhập
   * GET /api/v1/forum/bookmarks
   */
  async getUserBookmarks(req?: any, currentUser?: any, queryUserId?: string) {
    const strictUserId = await this.resolveStrictBookmarkUserId(
      req,
      currentUser,
      queryUserId,
    );

    if (!strictUserId) {
      return { items: [], total: 0 };
    }

    try {
      const bookmarks = await this.prisma.forumBookmark.findMany({
        where: {
          user_id: strictUserId,
          post: { status: ForumPostStatus.PUBLISHED },
        },
        orderBy: { created_at: 'desc' },
        include: {
          post: {
            include: {
              author: {
                select: {
                  ...AUTHOR_SELECT,
                  student_profile: {
                    select: { grade_level: true, school_name: true, equipped_frame: true, equipped_avatar_frame: true },
                  },
                },
              },
            },
          },
        },
      });

      const bookmarkedSet = new Set<string>(bookmarks.map((b) => b.post_id));
      const items = bookmarks.map((b) => ({
        bookmark_id: b.id,
        post_id: b.post_id,
        slug: b.post.slug,
        note: b.note,
        bookmarked_at: b.created_at,
        post: this.formatPostResponse(b.post, bookmarkedSet, new Map()),
      }));

      return {
        user_id: strictUserId,
        total: items.length,
        items,
      };
    } catch {
      const userMap = this.offlineBookmarksStore.get(strictUserId);
      const list = userMap ? Array.from(userMap.values()) : [];
      const items = list
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )
        .map((b) => ({
          bookmark_id: b.bookmark_id,
          post_id: b.post_id,
          slug: b.slug,
          note: b.note,
          bookmarked_at: b.created_at,
        }));
      return {
        user_id: strictUserId,
        total: items.length,
        items,
      };
    }
  }

  /**
   * [Task #15] API Thống kê Cộng đồng cho cột bên phải trang Diễn đàn:
   * GET /api/v1/forum/stats (và alias GET /api/v1/forum/community-stats)
   * Trả về số liệu thực tế từ PostgreSQL:
   * - Tổng câu hỏi (`total_questions`), Số câu đã giải (`solved_questions`), Tỷ lệ đã giải (`solved_rate_percent`)
   * - Tổng bình luận/lời giải (`total_comments`), Tổng lượt xem (`total_views`), Tổng lượt lưu (`total_bookmarks`)
   * - Top chủ đề nóng (`hot_topics` & `hot_tags`)
   * - Phân bố câu hỏi theo môn học (`subject_breakdown`)
   * - Top thành viên tích cực giải bài (`top_contributors`)
   */
  private buildTopContributorsFromActivity(posts: any[], comments: any[]) {
    type ContributorAgg = {
      user_id: string;
      name: string;
      avatar_url: string | null;
      role: string;
      posts_count: number;
      comments_count: number;
      total_activity: number;
      likes_received: number;
    };

    const oneWeekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const aggregate = (postList: any[], commentList: any[]) => {
      const contributorMap = new Map<string, ContributorAgg>();

      const ensureMember = (authorId: string, authorObj: any) => {
        const cleanName = String(authorObj?.fullname || '').trim();
        if (!authorId || !cleanName) return null;
        const existing = contributorMap.get(authorId);
        if (existing) return existing;

        const gradeRaw = authorObj?.student_profile?.grade_level;
        const roleLabel =
          authorObj?.role === SystemRole.SUPER_ADMIN
            ? 'Ban Quản Trị Schoolify'
            : gradeRaw
              ? String(gradeRaw).startsWith('Lớp')
                ? String(gradeRaw)
                : `Lớp ${gradeRaw}`
              : 'Thành viên Diễn đàn';

        const created: ContributorAgg = {
          user_id: authorId,
          name: cleanName,
          avatar_url: authorObj?.avatar_url || null,
          role: roleLabel,
          posts_count: 0,
          comments_count: 0,
          total_activity: 0,
          likes_received: 0,
        };
        contributorMap.set(authorId, created);
        return created;
      };

      for (const p of postList) {
        if (!p || p.status === ForumPostStatus.DELETED) continue;
        const authorId = String(p.author?.id || p.author_id || '').trim();
        const item = ensureMember(authorId, p.author);
        if (!item) continue;

        item.posts_count += 1;
        item.total_activity += 1;
        item.likes_received += Number(p.likes_count || 0);
      }

      for (const c of commentList) {
        if (!c || c.status === 'DELETED') continue;
        const authorId = String(c.author?.id || c.author_id || '').trim();
        const item = ensureMember(authorId, c.author);
        if (!item) continue;

        item.comments_count += 1;
        item.total_activity += 1;
        item.likes_received += Number(c.likes_count || 0);
      }

      return Array.from(contributorMap.values()).sort(
        (a, b) =>
          b.total_activity - a.total_activity ||
          b.posts_count - a.posts_count ||
          b.comments_count - a.comments_count ||
          b.likes_received - a.likes_received,
      );
    };

    const isWithinWeek = (record: any) => {
      if (!record?.created_at) return false;
      const ts = new Date(record.created_at).getTime();
      return !Number.isNaN(ts) && ts >= oneWeekAgoMs;
    };

    const weeklySorted = aggregate(
      posts.filter(isWithinWeek),
      comments.filter(isWithinWeek),
    );
    const merged = [...weeklySorted];
    if (merged.length < 3) {
      const seenIds = new Set(merged.map((m) => m.user_id));
      for (const fallbackMember of aggregate(posts, comments)) {
        if (!seenIds.has(fallbackMember.user_id)) {
          merged.push(fallbackMember);
          seenIds.add(fallbackMember.user_id);
        }
        if (merged.length >= 3) break;
      }
    }

    return merged.slice(0, 3).map((member, index) => ({
      rank: index + 1,
      ...member,
      posts_label: `${member.posts_count} bài đăng`,
      comments_label: `${member.comments_count} bình luận`,
    }));
  }

  async getCommunityStats() {
    try {
      const publishedWhere: Prisma.ForumPostWhereInput = {
        status: ForumPostStatus.PUBLISHED,
      };

      const [
        totalPosts,
        solvedPosts,
        mathPosts,
        totalComments,
        acceptedCommentsCount,
        totalReactions,
        totalBookmarks,
        aggregates,
        allPublishedPosts,
        topPostsRaw,
        activeCommentsWithAuthors,
      ] = await Promise.all([
        this.prisma.forumPost.count({ where: publishedWhere }),
        this.prisma.forumPost.count({
          where: { ...publishedWhere, is_solved: true },
        }),
        this.prisma.forumPost.count({
          where: { ...publishedWhere, has_math: true },
        }),
        this.prisma.forumComment.count({
          where: { status: 'ACTIVE' },
        }),
        this.prisma.forumComment.count({
          where: { status: 'ACTIVE', is_accepted: true },
        }),
        this.prisma.forumReaction.count(),
        this.prisma.forumBookmark.count(),
        this.prisma.forumPost.aggregate({
          where: publishedWhere,
          _sum: {
            views_count: true,
            likes_count: true,
            comments_count: true,
            bookmarks_count: true,
          },
        }),
        this.prisma.forumPost.findMany({
          where: publishedWhere,
          select: {
            author_id: true,
            subject: true,
            grade: true,
            is_solved: true,
            tags: true,
            likes_count: true,
            views_count: true,
            created_at: true,
            author: {
              select: {
                id: true,
                fullname: true,
                avatar_url: true,
                role: true,
                student_profile: { select: { grade_level: true } },
              },
            },
          },
        }),
        this.prisma.forumPost.findMany({
          where: {
            ...publishedWhere,
            is_pinned: false,
          },
          orderBy: [
            { likes_count: 'desc' },
            { views_count: 'desc' },
            { comments_count: 'desc' },
          ],
          take: 5,
          select: {
            id: true,
            slug: true,
            title: true,
            subject: true,
            grade: true,
            chapter_id: true,
            chapter_name: true,
            views_count: true,
            likes_count: true,
            comments_count: true,
            bookmarks_count: true,
            is_solved: true,
            tags: true,
            created_at: true,
          },
        }),
        this.prisma.forumComment.findMany({
          where: { status: 'ACTIVE' },
          select: {
            author_id: true,
            is_accepted: true,
            likes_count: true,
            created_at: true,
            author: {
              select: {
                id: true,
                fullname: true,
                avatar_url: true,
                role: true,
                student_profile: { select: { grade_level: true, points: true } },
              },
            },
          },
        }),
      ]);

      const unsolvedPosts = Math.max(0, totalPosts - solvedPosts);
      const solvedRatePercent =
        totalPosts > 0
          ? Number(((solvedPosts / totalPosts) * 100).toFixed(1))
          : 0;

      // 1. Thống kê phân bố theo Môn học & Top Tag chủ đề nóng
      const subjectStatsMap = new Map<
        string,
        { subject: string; slug: string; count: number; solved_count: number }
      >();
      const tagCountMap = new Map<
        string,
        { tag: string; count: number; total_likes: number; total_views: number }
      >();

      for (const p of allPublishedPosts) {
        const subj = this.normalizeSubjectDisplay(p.subject || 'Toán Học');
        const subjEntry = subjectStatsMap.get(subj) || {
          subject: subj,
          slug: CANONICAL_SUBJECT_SLUG[subj] || this.slugifyVietnamese(subj),
          count: 0,
          solved_count: 0,
        };
        subjEntry.count += 1;
        if (p.is_solved) subjEntry.solved_count += 1;
        subjectStatsMap.set(subj, subjEntry);

        if (Array.isArray(p.tags)) {
          for (const rawTag of p.tags) {
            const tagStr = String(rawTag).trim();
            if (
              !tagStr ||
              tagStr.startsWith('Lớp ') ||
              tagStr === 'GDPT 2018' ||
              tagStr === 'Nội quy' ||
              tagStr === 'Hướng dẫn'
            ) {
              continue;
            }
            const currentTag = tagCountMap.get(tagStr) || {
              tag: tagStr,
              count: 0,
              total_likes: 0,
              total_views: 0,
            };
            currentTag.count += 1;
            currentTag.total_likes += p.likes_count || 0;
            currentTag.total_views += p.views_count || 0;
            tagCountMap.set(tagStr, currentTag);
          }
        }
      }

      const subjectBreakdown = Array.from(subjectStatsMap.values()).sort(
        (a, b) => b.count - a.count,
      );

      const hotTags = Array.from(tagCountMap.values())
        .sort(
          (a, b) =>
            b.count - a.count ||
            b.total_likes - a.total_likes ||
            b.total_views - a.total_views,
        )
        .slice(0, 8);

      // 2. Xếp hạng Top 3 Thành Viên Sôi Nổi Tuần Này (tính Bài đăng + Bình luận)
      const topContributors = this.buildTopContributorsFromActivity(
        allPublishedPosts,
        activeCommentsWithAuthors,
      );

      return {
        overview: {
          total_questions: totalPosts,
          solved_questions: solvedPosts,
          unsolved_questions: unsolvedPosts,
          solved_rate_percent: solvedRatePercent,
          math_katex_questions: mathPosts,
          total_comments: totalComments,
          accepted_solutions: acceptedCommentsCount,
          total_views: aggregates._sum.views_count || 0,
          total_likes: aggregates._sum.likes_count || 0,
          total_reactions: totalReactions,
          total_bookmarks: totalBookmarks,
        },
        hot_topics: topPostsRaw,
        hot_tags: hotTags,
        subject_breakdown: subjectBreakdown,
        top_contributors: topContributors,
        source: 'database' as const,
      };
    } catch (error) {
      this.logger.warn(
        `[ForumPostsService] DB offline fallback cho getCommunityStats: ${error}`,
      );
      const uniquePosts = new Map<string, any>();
      for (const p of this.mockPostsStore.values()) {
        if (!p || p.status === ForumPostStatus.DELETED) continue;
        uniquePosts.set(String(p.id || p.slug), p);
      }
      const posts = Array.from(uniquePosts.values());
      const offlineComments = this.forumService?.getOfflineActiveComments() || [];
      const topContributors = this.buildTopContributorsFromActivity(
        posts,
        offlineComments,
      );

      const solvedPosts = posts.filter((p) => Boolean(p.is_solved)).length;
      const totalPosts = posts.length;
      return {
        overview: {
          total_questions: totalPosts,
          solved_questions: solvedPosts,
          unsolved_questions: Math.max(0, totalPosts - solvedPosts),
          solved_rate_percent:
            totalPosts > 0
              ? Number(((solvedPosts / totalPosts) * 100).toFixed(1))
              : 0,
          math_katex_questions: posts.filter((p) => Boolean(p.has_math)).length,
          total_comments: offlineComments.length,
          accepted_solutions: offlineComments.filter((c) => c.is_accepted).length,
          total_views: posts.reduce((acc, p) => acc + Number(p.views_count || 0), 0),
          total_likes: posts.reduce((acc, p) => acc + Number(p.likes_count || 0), 0),
          total_reactions: 0,
          total_bookmarks: 0,
        },
        hot_topics: posts
          .filter((p) => !p.is_pinned)
          .sort(
            (a, b) =>
              Number(b.likes_count || 0) - Number(a.likes_count || 0) ||
              Number(b.views_count || 0) - Number(a.views_count || 0),
          )
          .slice(0, 5),
        hot_tags: [],
        subject_breakdown: [],
        top_contributors: topContributors,
        source: 'offline' as const,
      };
    }
  }
}
