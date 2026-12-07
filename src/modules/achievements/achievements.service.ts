import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AchievementRewardType,
  CreateAchievementDto,
  UpdateAchievementDto,
} from './dto/achievement.dto';

export interface TierTaskConfig {
  id: string;
  label: string;
  target: number;
}

export interface TierConfig {
  code: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  rule_type: string;
  threshold: number;
  reward_type: AchievementRewardType;
  reward_value: number;
  badge_title: string;
  order: number;
  tasks: TierTaskConfig[];
}

export interface EvaluateAchievementContext {
  event?:
  | 'LOGIN'
  | 'FORUM_POST'
  | 'FORUM_COMMENT'
  | 'EXAM_SUBMIT'
  | 'DAILY_CLAIM'
  | 'TOP1_LEADERBOARD';
  score?: number;
  userName?: string;
  userEmail?: string;
}

export interface AchievementRuleDefinition {
  code: string;
  label: string;
  descriptionTemplate: string;
  unit: string;
  defaultCategory: string;
  triggerEvent: string;
  triggerEndpoint: string;
  isManualOnly?: boolean;
}

export interface AchievementCategoryDefinition {
  code: string;
  label: string;
  isPrimary?: boolean;
}

export const ACHIEVEMENT_CATEGORY_CATALOG: AchievementCategoryDefinition[] = [
  { code: 'TIER', label: '5 Cấp Bậc Danh Hiệu', isPrimary: true },
  { code: 'LEARNING', label: 'Học Tập & Luyện Đề' },
  { code: 'EXAM', label: 'Luyện Đề & Khảo Thí' },
  { code: 'SCORE', label: 'Điểm Số' },
  { code: 'STREAK', label: 'Chuyên Cần (Streak)' },
  { code: 'FORUM', label: 'Cộng Đồng Diễn Đàn' },
  { code: 'LEADERBOARD', label: 'Bảng Xếp Hạng' },
  { code: 'SPECIAL', label: 'Sự Kiện Đặc Biệt' },
];

export const ACHIEVEMENT_RULE_CATALOG: AchievementRuleDefinition[] = [
  {
    code: 'EXAM_COUNT',
    label: 'Hoàn thành bài luyện thi (Toán / Tin)',
    descriptionTemplate:
      'Hoàn thành {threshold} bài luyện thi Toán hoặc Tin học trên Schoolify.',
    unit: 'bài luyện thi',
    defaultCategory: 'LEARNING',
    triggerEvent: 'EXAM_SUBMIT',
    triggerEndpoint: 'POST /api/v1/exams/submissions',
  },
  {
    code: 'HIGH_SCORE_8_COUNT',
    label: 'Đạt điểm ≥ 8 bài luyện thi',
    descriptionTemplate: 'Đạt từ 8.0 điểm trở lên ở {threshold} bài luyện thi.',
    unit: 'bài đạt ≥ 8đ',
    defaultCategory: 'SCORE',
    triggerEvent: 'EXAM_SUBMIT',
    triggerEndpoint: 'POST /api/v1/exams/submissions',
  },
  {
    code: 'HIGH_SCORE_COUNT',
    label: 'Đạt điểm ≥ 8.5 bài luyện thi',
    descriptionTemplate: 'Đạt từ 8.5 điểm trở lên ở {threshold} bài luyện thi.',
    unit: 'bài đạt ≥ 8.5đ',
    defaultCategory: 'SCORE',
    triggerEvent: 'EXAM_SUBMIT',
    triggerEndpoint: 'POST /api/v1/exams/submissions',
  },
  {
    code: 'PERFECT_SCORE',
    label: 'Đạt điểm 10 tuyệt đối',
    descriptionTemplate:
      'Chinh phục ít nhất {threshold} bài luyện thi đạt điểm 10/10 tuyệt đối.',
    unit: 'bài 10/10',
    defaultCategory: 'SCORE',
    triggerEvent: 'EXAM_SUBMIT',
    triggerEndpoint: 'POST /api/v1/exams/submissions',
  },
  {
    code: 'FORUM_POST_COUNT',
    label: 'Đăng bài viết trên Diễn đàn',
    descriptionTemplate:
      'Đăng {threshold} bài viết / câu hỏi học thuật trên Diễn đàn.',
    unit: 'bài viết',
    defaultCategory: 'FORUM',
    triggerEvent: 'FORUM_POST',
    triggerEndpoint: 'POST /api/v1/forum/posts',
  },
  {
    code: 'FORUM_COMMENT_COUNT',
    label: 'Bình luận / trả lời trên Diễn đàn',
    descriptionTemplate:
      'Đóng góp {threshold} lời giải hoặc bình luận học thuật trên Diễn đàn.',
    unit: 'bình luận',
    defaultCategory: 'FORUM',
    triggerEvent: 'FORUM_COMMENT',
    triggerEndpoint: 'POST /api/v1/forum/posts/:id/comments',
  },
  {
    code: 'DAILY_CLAIM',
    label: 'Điểm danh nhận Tia Sáng',
    descriptionTemplate: 'Điểm danh nhận Tia Sáng mỗi ngày đủ {threshold} lần.',
    unit: 'lần điểm danh',
    defaultCategory: 'STREAK',
    triggerEvent: 'DAILY_CLAIM',
    triggerEndpoint: 'POST /api/v1/exams/points/daily-claim',
  },
  {
    code: 'STREAK_DAYS',
    label: 'Học liên tục N ngày',
    descriptionTemplate:
      'Duy trì chuỗi học tập liên tục {threshold} ngày trên Schoolify.',
    unit: 'ngày liên tục',
    defaultCategory: 'STREAK',
    triggerEvent: 'DAILY_CLAIM',
    triggerEndpoint: 'POST /api/v1/exams/points/daily-claim',
  },
  {
    code: 'LOGIN_COUNT',
    label: 'Đăng nhập hệ thống',
    descriptionTemplate: 'Đăng nhập vào hệ thống Schoolify {threshold} lần.',
    unit: 'lần đăng nhập',
    defaultCategory: 'SPECIAL',
    triggerEvent: 'LOGIN',
    triggerEndpoint: 'POST /auth/verify-otp | /auth/google | /auth/login',
  },
  {
    code: 'TOP1_LEADERBOARD',
    label: 'Đạt Top 1 Bảng Xếp Hạng',
    descriptionTemplate: 'Đạt vị trí Top 1 trên Bảng Xếp Hạng Schoolify.',
    unit: 'lần Top 1',
    defaultCategory: 'LEADERBOARD',
    triggerEvent: 'TOP1_LEADERBOARD',
    triggerEndpoint: 'POST /api/v1/achievements/evaluate',
  },
  {
    code: 'CUSTOM',
    label: 'Tự động nhận diện theo mô tả / Trao tay',
    descriptionTemplate:
      'Hoàn thành điều kiện tùy chỉnh (tự nhận diện theo mô tả hoặc Admin trao tặng).',
    unit: 'lần',
    defaultCategory: 'SPECIAL',
    triggerEvent: 'MANUAL_OR_INFERRED',
    triggerEndpoint: 'POST /api/v1/achievements/admin/award',
    isManualOnly: true,
  },
];

const RULE_LABEL_MAP: Record<string, string> = Object.fromEntries(
  ACHIEVEMENT_RULE_CATALOG.map((r) => [r.code, r.label]),
);

export interface AchievementRecord {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  rule_type: string;
  threshold: number;
  reward_type: string;
  reward_value: number;
  badge_title?: string | null;
  is_active: boolean;
  created_at: Date;
}

export interface MockUserAchievementRecord {
  id: string;
  user_id: string;
  user: {
    id: string;
    fullname: string;
    email: string;
    avatar_url: string | null;
    role: string;
  };
  achievement_id: string;
  achievement: {
    id: string;
    code: string;
    title: string;
    icon: string;
    category: string;
    reward_type: AchievementRewardType;
    reward_value: number;
  };
  progress: number;
  unlocked_at: Date;
}

export interface ComputedMetrics {
  hasLoggedIn: boolean;
  loginCount?: number;
  forumPostsCount: number;
  forumCommentCount: number;
  solutionsCount: number;
  highScore8Count: number;
  highScoreCount: number;
  perfectScoreCount: number;
  dailyClaimCount: number;
  streakDays: number;
  isTop1Leaderboard: boolean;
  EXAM_COUNT: number;
  HIGH_SCORE_COUNT: number;
  PERFECT_SCORE: number;
  DAILY_CLAIM: number;
  FORUM_COMMENT_COUNT: number;
}

export interface UnlockedAchievementEvent {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  rule_type: string;
  threshold: number;
  reward_type: string;
  reward_value: number;
  is_active: boolean;
  created_at: Date;
  rewardType: AchievementRewardType;
  rewardValue: number;
  rewardAmount: number;
  rewardLightning: number;
  rewardGem: number;
  badgeTitle: string | null;
  unlockedAt: Date | string;
}

export interface UserAchievementBadge {
  code: string;
  title: string;
  icon: string;
  badgeTitle: string | null;
  category: string;
}

const TIER_PRIORITY: Record<string, number> = {
  TIER_BRONZE: 1,
  TIER_SILVER: 2,
  TIER_GOLD: 3,
  TIER_PLATINUM: 4,
  TIER_LEGENDARY: 5,
};

export const FIVE_TIERS_CONFIG: Record<string, TierConfig> = {
  TIER_BRONZE: {
    code: 'TIER_BRONZE',
    title: 'Thành Tựu Đồng',
    description:
      'Hoàn thành đủ cả 3 điều kiện: Đăng nhập lần đầu, Hoàn thành bài luyện thi đầu tiên và Đăng bài viết diễn đàn đầu tiên.',
    icon: '🥉',
    category: 'TIER',
    rule_type: 'TIER_BRONZE',
    threshold: 3,
    reward_type: 'LIGHTNING',
    reward_value: 2,
    badge_title: 'Tân Binh Học Đường',
    order: 1,
    tasks: [
      { id: 'LOGIN', label: 'Đăng nhập lần đầu', target: 1 },
      { id: 'LESSON', label: 'Hoàn thành bài luyện thi đầu tiên', target: 1 },
      { id: 'FORUM_POST', label: 'Đăng bài trên diễn đàn đầu tiên', target: 1 },
    ],
  },
  TIER_SILVER: {
    code: 'TIER_SILVER',
    title: 'Thành Tựu Bạc',
    description:
      'Hoàn thành đủ cả 3 điều kiện: Hoàn thành 7 bài luyện thi, Đăng 2 bài viết diễn đàn và Học liên tục 3 ngày.',
    icon: '🥈',
    category: 'TIER',
    rule_type: 'TIER_SILVER',
    threshold: 3,
    reward_type: 'LIGHTNING',
    reward_value: 5,
    badge_title: 'Học Sinh Chuyên Cần',
    order: 2,
    tasks: [
      { id: 'SOLUTIONS', label: 'Hoàn thành 7 bài luyện thi', target: 7 },
      { id: 'FORUM_POSTS', label: 'Đăng 2 bài viết diễn đàn', target: 2 },
      { id: 'STREAK', label: 'Học liên tục 3 ngày', target: 3 },
    ],
  },
  TIER_GOLD: {
    code: 'TIER_GOLD',
    title: 'Thành Tựu Vàng',
    description:
      'Hoàn thành đủ cả 3 điều kiện: Hoàn thành 15 bài luyện thi, Đạt điểm ≥ 8 bài kiểm tra và Học liên tục 7 ngày.',
    icon: '🥇',
    category: 'TIER',
    rule_type: 'TIER_GOLD',
    threshold: 3,
    reward_type: 'GEM',
    reward_value: 2,
    badge_title: 'Chiến Binh Xuất Sắc',
    order: 3,
    tasks: [
      { id: 'SOLUTIONS', label: 'Hoàn thành 15 bài luyện thi', target: 15 },
      { id: 'HIGH_SCORE_8', label: 'Đạt điểm ≥ 8 bài kiểm tra', target: 1 },
      { id: 'STREAK', label: 'Học liên tục 7 ngày', target: 7 },
    ],
  },
  TIER_PLATINUM: {
    code: 'TIER_PLATINUM',
    title: 'Thành Tựu Bạch Kim',
    description:
      'Hoàn thành đủ cả 3 điều kiện: Hoàn thành 20 bài luyện thi, Đăng 7 bài viết diễn đàn và Học liên tục 20 ngày.',
    icon: '💠',
    category: 'TIER',
    rule_type: 'TIER_PLATINUM',
    threshold: 3,
    reward_type: 'GEM',
    reward_value: 2,
    badge_title: 'Bậc Thầy Tri Thức',
    order: 4,
    tasks: [
      { id: 'SOLUTIONS', label: 'Hoàn thành 20 bài luyện thi', target: 20 },
      { id: 'FORUM_POSTS', label: 'Đăng 7 bài viết diễn đàn', target: 7 },
      { id: 'STREAK', label: 'Học liên tục 20 ngày', target: 20 },
    ],
  },
  TIER_LEGENDARY: {
    code: 'TIER_LEGENDARY',
    title: 'Thành Tựu Huyền Thoại',
    description:
      'Hoàn thành đủ cả 3 điều kiện: Hoàn thành 30 bài luyện thi, Học liên tục 30 ngày và Đạt Top 1 bảng xếp hạng đầu tiên.',
    icon: '👑',
    category: 'TIER',
    rule_type: 'TIER_LEGENDARY',
    threshold: 3,
    reward_type: 'GEM',
    reward_value: 3,
    badge_title: 'Huyền Thoại Schoolify',
    order: 5,
    tasks: [
      { id: 'SOLUTIONS', label: 'Hoàn thành 30 bài luyện thi', target: 30 },
      { id: 'STREAK', label: 'Học liên tục 30 ngày', target: 30 },
      {
        id: 'TOP1_LEADERBOARD',
        label: 'Đạt Top 1 bảng xếp hạng đầu tiên',
        target: 1,
      },
    ],
  },
};

const DEFAULT_ACHIEVEMENT_CATALOG: Array<{
  code: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  rule_type: string;
  threshold: number;
  reward_type: AchievementRewardType;
  reward_value: number;
}> = [
    ...Object.values(FIVE_TIERS_CONFIG).map((t) => ({
      code: t.code,
      title: t.title,
      description: t.description,
      icon: t.icon,
      category: t.category,
      rule_type: t.rule_type,
      threshold: t.threshold,
      reward_type: t.reward_type,
      reward_value: t.reward_value,
    })),
    {
      code: 'FIRST_EXAM',
      title: 'Bước Chân Đầu Tiên',
      description: 'Hoàn thành bài luyện thi K-12 đầu tiên trên hệ thống.',
      icon: '🚀',
      category: 'EXAM',
      rule_type: 'EXAM_COUNT',
      threshold: 1,
      reward_type: 'GEM',
      reward_value: 5,
    },
    {
      code: 'EXAM_VETERAN_10',
      title: 'Chiến Binh Luyện Đề',
      description: 'Hoàn thành 10 bài luyện thi bất kỳ.',
      icon: '⚔️',
      category: 'EXAM',
      rule_type: 'EXAM_COUNT',
      threshold: 10,
      reward_type: 'GEM',
      reward_value: 20,
    },
    {
      code: 'EXAM_MASTER_50',
      title: 'Bậc Thầy Khảo Thí',
      description: 'Hoàn thành 50 bài luyện thi trên Schoolify.',
      icon: '👑',
      category: 'EXAM',
      rule_type: 'EXAM_COUNT',
      threshold: 50,
      reward_type: 'GEM',
      reward_value: 60,
    },
    {
      code: 'HIGH_SCORER_5',
      title: 'Phong Độ Vững Vàng',
      description: 'Đạt từ 8.5 điểm trở lên ở 5 bài thi.',
      icon: '🌟',
      category: 'SCORE',
      rule_type: 'HIGH_SCORE_COUNT',
      threshold: 5,
      reward_type: 'GEM',
      reward_value: 25,
    },
    {
      code: 'PERFECT_TEN',
      title: 'Điểm 10 Tuyệt Đối',
      description: 'Chinh phục ít nhất 1 bài thi đạt 10/10 điểm.',
      icon: '💯',
      category: 'SCORE',
      rule_type: 'PERFECT_SCORE',
      threshold: 1,
      reward_type: 'GEM',
      reward_value: 30,
    },
    {
      code: 'DAILY_STREAK_7',
      title: 'Chuyên Cần 7 Ngày',
      description: 'Điểm danh nhận Tia Sáng đủ 7 lần.',
      icon: '🔥',
      category: 'STREAK',
      rule_type: 'DAILY_CLAIM',
      threshold: 7,
      reward_type: 'GEM',
      reward_value: 15,
    },
    {
      code: 'FORUM_HELPER_5',
      title: 'Người Bạn Đồng Hành',
      description: 'Đóng góp 5 lời giải hoặc bình luận học thuật trên Diễn đàn.',
      icon: '💬',
      category: 'FORUM',
      rule_type: 'FORUM_COMMENT_COUNT',
      threshold: 5,
      reward_type: 'GEM',
      reward_value: 15,
    },
    {
      code: 'FORUM_MENTOR_20',
      title: 'Cố Vấn Cộng Đồng',
      description: 'Đóng góp 20 lời giải hoặc bình luận học thuật trên Diễn đàn.',
      icon: '🎓',
      category: 'FORUM',
      rule_type: 'FORUM_COMMENT_COUNT',
      threshold: 20,
      reward_type: 'GEM',
      reward_value: 40,
    },
  ];

interface ParsedRewardConfig {
  rewardType: AchievementRewardType;
  rewardValue: number;
  rewardLightning: number;
  rewardGem: number;
  storedRewardType: string;
}

function normalizeRewardType(raw?: string | null): AchievementRewardType {
  const upper = (raw || 'GEM').trim().toUpperCase();
  if (upper.startsWith('BOTH')) return 'BOTH';
  return upper === 'LIGHTNING' ? 'LIGHTNING' : 'GEM';
}

function parseRewardConfig(
  rawType?: string | null,
  rawValue?: number | null,
): ParsedRewardConfig {
  const typeStr = (rawType || 'GEM').trim().toUpperCase();
  const safeVal = Math.max(0, Math.floor(Number(rawValue) || 0));

  const bothMatch = /^BOTH:L(\d+):G(\d+)$/.exec(typeStr);
  if (bothMatch) {
    const rewardLightning = Math.max(0, Number(bothMatch[1]) || 0);
    const rewardGem = Math.max(0, Number(bothMatch[2]) || 0);
    if (rewardLightning > 0 && rewardGem > 0) {
      return {
        rewardType: 'BOTH',
        rewardValue: rewardLightning + rewardGem,
        rewardLightning,
        rewardGem,
        storedRewardType: `BOTH:L${rewardLightning}:G${rewardGem}`,
      };
    }
    if (rewardLightning > 0) {
      return {
        rewardType: 'LIGHTNING',
        rewardValue: rewardLightning,
        rewardLightning,
        rewardGem: 0,
        storedRewardType: 'LIGHTNING',
      };
    }
    return {
      rewardType: 'GEM',
      rewardValue: rewardGem,
      rewardLightning: 0,
      rewardGem,
      storedRewardType: 'GEM',
    };
  }

  if (typeStr === 'LIGHTNING') {
    return {
      rewardType: 'LIGHTNING',
      rewardValue: safeVal,
      rewardLightning: safeVal,
      rewardGem: 0,
      storedRewardType: 'LIGHTNING',
    };
  }

  return {
    rewardType: 'GEM',
    rewardValue: safeVal,
    rewardLightning: 0,
    rewardGem: safeVal,
    storedRewardType: 'GEM',
  };
}

function encodeRewardConfig(
  lightningRaw: number,
  gemRaw: number,
): { reward_type: string; reward_value: number } {
  const lightning = Math.max(0, Math.floor(Number(lightningRaw) || 0));
  const gem = Math.max(0, Math.floor(Number(gemRaw) || 0));

  if (lightning > 0 && gem > 0) {
    return {
      reward_type: `BOTH:L${lightning}:G${gem}`,
      reward_value: lightning + gem,
    };
  }
  if (lightning > 0) {
    return {
      reward_type: 'LIGHTNING',
      reward_value: lightning,
    };
  }
  return {
    reward_type: 'GEM',
    reward_value: gem,
  };
}

function formatRewardLabel(lightning: number, gem: number): string {
  const parts: string[] = [];
  if (lightning > 0) parts.push(`+${lightning} Tia Sáng ✨`);
  if (gem > 0) parts.push(`+${gem} Ngọc 💎`);
  return parts.length > 0 ? parts.join(' & ') : '0 thưởng';
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string') return msg;
  }
  return 'Unknown error';
}

function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return undefined;
}

function resolveEffectiveRuleType(
  rawRuleType?: string | null,
  category?: string | null,
  description?: string | null,
): string {
  const rule = String(rawRuleType || '')
    .trim()
    .toUpperCase();
  if (rule && rule !== 'CUSTOM') return rule;

  const desc = String(description || '').toLowerCase();
  const cat = String(category || '')
    .trim()
    .toUpperCase();

  if (desc.includes('10 điểm') || desc.includes('10/10')) {
    return 'PERFECT_SCORE';
  }
  if (desc.includes('8.5')) {
    return 'HIGH_SCORE_COUNT';
  }
  if (
    desc.includes('8 điểm') ||
    desc.includes('≥ 8') ||
    desc.includes('>= 8')
  ) {
    return 'HIGH_SCORE_8_COUNT';
  }
  if (desc.includes('đăng bài') || desc.includes('bài viết')) {
    return 'FORUM_POST_COUNT';
  }
  if (
    desc.includes('bình luận') ||
    desc.includes('trả lời') ||
    desc.includes('thảo luận')
  ) {
    return 'FORUM_COMMENT_COUNT';
  }
  if (desc.includes('điểm danh')) {
    return 'DAILY_CLAIM';
  }
  if (desc.includes('liên tục') || desc.includes('chuỗi')) {
    return 'STREAK_DAYS';
  }
  if (desc.includes('đăng nhập')) {
    return 'LOGIN_COUNT';
  }
  if (desc.includes('top 1') || desc.includes('xếp hạng')) {
    return 'TOP1_LEADERBOARD';
  }
  if (
    desc.includes('luyện thi') ||
    desc.includes('bài thi') ||
    desc.includes('bài học') ||
    desc.includes('bài giải') ||
    cat === 'LEARNING' ||
    cat === 'EXAM'
  ) {
    return 'EXAM_COUNT';
  }
  if (cat === 'FORUM') return 'FORUM_POST_COUNT';
  if (cat === 'SCORE') return 'HIGH_SCORE_8_COUNT';
  if (cat === 'STREAK') return 'DAILY_CLAIM';
  if (cat === 'LEADERBOARD') return 'TOP1_LEADERBOARD';

  return rule || 'CUSTOM';
}

export interface ParsedAchievementCondition {
  ruleType: string;
  threshold: number;
  label: string;
}

const MULTI_RULE_PREFIX = 'MULTI:';

function formatConditionTaskLabel(
  ruleType: string,
  threshold: number,
  customLabel?: string | null,
): string {
  const cleanCustom = String(customLabel || '').trim();
  if (cleanCustom) return cleanCustom;
  const t = Math.max(1, Math.floor(Number(threshold) || 1));
  const code = String(ruleType || '')
    .trim()
    .toUpperCase();
  switch (code) {
    case 'EXAM_COUNT':
      return `Hoàn thành ${t} bài luyện thi`;
    case 'HIGH_SCORE_8_COUNT':
      return `Đạt ≥ 8 điểm ở ${t} bài luyện thi`;
    case 'HIGH_SCORE_COUNT':
      return `Đạt ≥ 8.5 điểm ở ${t} bài luyện thi`;
    case 'PERFECT_SCORE':
      return `Đạt điểm 10 tuyệt đối ${t} bài`;
    case 'FORUM_POST_COUNT':
      return `Đăng ${t} bài viết diễn đàn`;
    case 'FORUM_COMMENT_COUNT':
      return `Bình luận ${t} lần trên diễn đàn`;
    case 'DAILY_CLAIM':
      return `Điểm danh nhận Tia Sáng ${t} lần`;
    case 'STREAK_DAYS':
      return `Học liên tục ${t} ngày`;
    case 'LOGIN_COUNT':
      return t === 1 ? 'Đăng nhập lần đầu' : `Đăng nhập hệ thống ${t} lần`;
    case 'TOP1_LEADERBOARD':
      return 'Đạt Top 1 Bảng Xếp Hạng';
    default:
      return RULE_LABEL_MAP[code] || 'Hoàn thành điều kiện thành tựu';
  }
}

function parseMultiRuleConditions(
  rawRuleType?: string | null,
): ParsedAchievementCondition[] | null {
  const str = String(rawRuleType || '').trim();
  if (!str.startsWith(MULTI_RULE_PREFIX)) return null;
  try {
    const parsed = JSON.parse(str.slice(MULTI_RULE_PREFIX.length)) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const normalized: ParsedAchievementCondition[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as {
        ruleType?: unknown;
        rule_type?: unknown;
        threshold?: unknown;
        label?: unknown;
      };
      const ruleType = String(obj.ruleType ?? obj.rule_type ?? '')
        .trim()
        .toUpperCase();
      if (!ruleType) continue;
      const threshold = Math.max(1, Math.floor(Number(obj.threshold) || 1));
      const label = formatConditionTaskLabel(
        ruleType,
        threshold,
        typeof obj.label === 'string' ? obj.label : undefined,
      );
      normalized.push({ ruleType, threshold, label });
    }
    return normalized.length > 0 ? normalized : null;
  } catch {
    return null;
  }
}

function normalizeConditionsInput(
  rawConditions?: Array<{
    ruleType?: string;
    threshold?: number;
    label?: string;
  }> | null,
): ParsedAchievementCondition[] {
  if (!Array.isArray(rawConditions) || rawConditions.length === 0) return [];
  const list: ParsedAchievementCondition[] = [];
  for (const item of rawConditions) {
    if (!item) continue;
    const ruleType = String(item.ruleType || '')
      .trim()
      .toUpperCase();
    if (!ruleType) continue;
    const threshold = Math.max(1, Math.floor(Number(item.threshold) || 1));
    list.push({
      ruleType,
      threshold,
      label: formatConditionTaskLabel(ruleType, threshold, item.label),
    });
  }
  return list;
}

function encodeRuleConditions(
  conditions: ParsedAchievementCondition[],
  fallbackRuleType: string,
  fallbackThreshold: number,
): { rule_type: string; threshold: number } {
  if (conditions.length >= 2) {
    const payload = conditions.map((c) => ({
      ruleType: c.ruleType,
      threshold: c.threshold,
    }));
    return {
      rule_type: `${MULTI_RULE_PREFIX}${JSON.stringify(payload)}`,
      threshold: conditions.length,
    };
  }
  if (conditions.length === 1) {
    return {
      rule_type: conditions[0].ruleType,
      threshold: conditions[0].threshold,
    };
  }
  return {
    rule_type: fallbackRuleType,
    threshold: Math.max(1, Math.floor(Number(fallbackThreshold) || 1)),
  };
}

function resolveConditionsForAchievement(ach: {
  code?: string | null;
  rule_type?: string | null;
  threshold?: number | null;
  category?: string | null;
  description?: string | null;
}): ParsedAchievementCondition[] {
  if (ach.code && FIVE_TIERS_CONFIG[ach.code]) return [];
  const multi = parseMultiRuleConditions(ach.rule_type);
  if (multi && multi.length > 0) return multi;
  const effective = resolveEffectiveRuleType(
    ach.rule_type,
    ach.category,
    ach.description,
  );
  if (!effective || effective === 'CUSTOM') return [];
  const threshold = Math.max(1, Math.floor(Number(ach.threshold) || 1));
  return [
    {
      ruleType: effective,
      threshold,
      label: formatConditionTaskLabel(effective, threshold),
    },
  ];
}

function computeConditionTasks(
  conditions: ParsedAchievementCondition[],
  metrics: ComputedMetrics | null,
  isUnlocked = false,
): Array<{
  id: string;
  label: string;
  current: number;
  target: number;
  completed: boolean;
}> {
  return conditions.map((cond, idx) => {
    const raw = metrics ? getMetricNumber(metrics, cond.ruleType) : 0;
    const target = Math.max(1, cond.threshold);
    const completed = isUnlocked || raw >= target;
    const current = completed ? target : Math.min(raw, target);
    return {
      id: `${cond.ruleType}_${idx}`,
      label: cond.label,
      current,
      target,
      completed,
    };
  });
}

function getRuleLabel(
  ruleType?: string | null,
  category?: string | null,
  description?: string | null,
): string {
  const multi = parseMultiRuleConditions(ruleType);
  if (multi && multi.length > 0) {
    return `Hoàn thành đủ ${multi.length}/${multi.length} điều kiện`;
  }
  const effective = resolveEffectiveRuleType(ruleType, category, description);
  if (FIVE_TIERS_CONFIG[effective]) {
    return 'Hoàn thành đủ 3/3 điều kiện cấp bậc';
  }
  return RULE_LABEL_MAP[effective] || 'Điều kiện tùy chỉnh';
}

function getMetricNumber(
  metrics: ComputedMetrics,
  ruleType: string,
  category?: string | null,
  description?: string | null,
): number {
  const effective = resolveEffectiveRuleType(ruleType, category, description);
  switch (effective) {
    case 'EXAM_COUNT':
      return metrics.solutionsCount || metrics.EXAM_COUNT || 0;
    case 'HIGH_SCORE_8_COUNT':
      return metrics.highScore8Count || 0;
    case 'HIGH_SCORE_COUNT':
      return metrics.highScoreCount || metrics.HIGH_SCORE_COUNT || 0;
    case 'PERFECT_SCORE':
      return metrics.perfectScoreCount || metrics.PERFECT_SCORE || 0;
    case 'FORUM_POST_COUNT':
      return metrics.forumPostsCount || 0;
    case 'FORUM_COMMENT_COUNT':
      return metrics.forumCommentCount || metrics.FORUM_COMMENT_COUNT || 0;
    case 'DAILY_CLAIM':
      return metrics.dailyClaimCount || metrics.DAILY_CLAIM || 0;
    case 'STREAK_DAYS':
      return Math.max(
        metrics.streakDays || 0,
        metrics.dailyClaimCount || metrics.DAILY_CLAIM || 0,
      );
    case 'LOGIN_COUNT':
      return metrics.loginCount ?? (metrics.hasLoggedIn ? 1 : 0);
    case 'TOP1_LEADERBOARD':
      return metrics.isTop1Leaderboard ? 1 : 0;
    default: {
      const val = (metrics as unknown as Record<string, unknown>)[effective];
      return typeof val === 'number' ? val : 0;
    }
  }
}

@Injectable()
export class AchievementsService {
  private readonly logger = new Logger(AchievementsService.name);

  private mockAchievements = new Map<string, AchievementRecord>(
    DEFAULT_ACHIEVEMENT_CATALOG.map((item, idx) => [
      item.code,
      {
        id: `ach-${idx + 1}`,
        code: item.code,
        title: item.title,
        description: item.description,
        icon: item.icon,
        category: item.category,
        rule_type: item.rule_type,
        threshold: item.threshold,
        reward_type: item.reward_type,
        reward_value: item.reward_value,
        is_active: true,
        created_at: new Date(),
      },
    ]),
  );

  private mockUserAchievements: MockUserAchievementRecord[] = [
    {
      id: 'ua-1',
      user_id: 'usr-1',
      user: {
        id: 'usr-1',
        fullname: 'Nguyễn Hoàng Minh',
        email: 'minh.nguyen@schoolify.top',
        avatar_url: null,
        role: 'USER',
      },
      achievement_id: 'ach-1',
      achievement: {
        id: 'ach-1',
        code: 'TIER_BRONZE',
        title: 'Thành Tựu Đồng',
        icon: '🥉',
        category: 'TIER',
        reward_type: 'LIGHTNING',
        reward_value: 2,
      },
      progress: 100,
      unlocked_at: new Date(),
    },
    {
      id: 'ua-2',
      user_id: 'usr-2',
      user: {
        id: 'usr-2',
        fullname: 'Trần Gia Bảo',
        email: 'bao.tran@schoolify.top',
        avatar_url: null,
        role: 'USER',
      },
      achievement_id: 'ach-2',
      achievement: {
        id: 'ach-2',
        code: 'TIER_SILVER',
        title: 'Thành Tựu Bạc',
        icon: '🥈',
        category: 'TIER',
        reward_type: 'LIGHTNING',
        reward_value: 5,
      },
      progress: 100,
      unlocked_at: new Date(Date.now() - 3600000),
    },
  ];

  private offlineUserMetrics = new Map<
    string,
    {
      hasLoggedIn: boolean;
      loginCount: number;
      forumPostsCount: number;
      forumCommentCount: number;
      solutionsCount: number;
      highScore8Count: number;
      highScoreCount: number;
      perfectScoreCount: number;
      dailyClaimCount: number;
      streakDays: number;
      isTop1Leaderboard: boolean;
      userName?: string;
      userEmail?: string;
    }
  >();

  private offlineRewardLedger = new Map<
    string,
    {
      lightning: number;
      diamonds: number;
      highestTitle: string | null;
      logs: Array<{
        id: string;
        actionType: string;
        examLevel: string | null;
        examTitle: string | null;
        examScore: number | null;
        pointsBefore: number;
        pointsDelta: number;
        pointsAfter: number;
        note: string;
        createdAt: string;
      }>;
    }
  >();

  private customBadgeTitles = new Map<string, string>();

  private readonly offlineStorePath = path.join(
    process.cwd(),
    'data',
    'achievements-store.json',
  );

  private loadedFromDisk = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {
    this.loadOfflineStoreFromDisk();
  }

  getRuleCatalog() {
    return {
      rules: ACHIEVEMENT_RULE_CATALOG,
      categories: ACHIEVEMENT_CATEGORY_CATALOG,
      rewardTypes: [
        { code: 'LIGHTNING', label: 'Tia Sáng ✨' },
        { code: 'GEM', label: 'Ngọc Tri Thức 💎' },
        { code: 'BOTH', label: 'Kết hợp Tia Sáng ✨ & Ngọc 💎' },
      ],
    };
  }

  private resolveBadgeTitle(
    code: string,
    explicit?: string | null,
  ): string | null {
    const trimmed = typeof explicit === 'string' ? explicit.trim() : '';
    if (trimmed) return trimmed;
    const fromCustomMap = this.customBadgeTitles.get(code);
    if (fromCustomMap) return fromCustomMap;
    const fromMock = this.mockAchievements.get(code)?.badge_title;
    if (fromMock) return fromMock;
    return FIVE_TIERS_CONFIG[code]?.badge_title || null;
  }

  private loadOfflineStoreFromDisk() {
    if (process.env.NODE_ENV === 'test') return;
    try {
      if (!fs.existsSync(this.offlineStorePath)) return;
      const raw = fs.readFileSync(this.offlineStorePath, 'utf8');
      const parsed = JSON.parse(raw) as {
        achievements?: Array<
          Omit<AchievementRecord, 'created_at'> & { created_at?: string }
        >;
        userAchievements?: Array<
          Omit<MockUserAchievementRecord, 'unlocked_at'> & {
            unlocked_at?: string;
          }
        >;
        userMetrics?: Record<
          string,
          {
            hasLoggedIn?: boolean;
            loginCount?: number;
            forumPostsCount?: number;
            forumCommentCount?: number;
            solutionsCount?: number;
            highScore8Count?: number;
            highScoreCount?: number;
            perfectScoreCount?: number;
            dailyClaimCount?: number;
            streakDays?: number;
            isTop1Leaderboard?: boolean;
            userName?: string;
            userEmail?: string;
          }
        >;
        rewardLedgers?: Record<
          string,
          {
            lightning?: number;
            diamonds?: number;
            highestTitle?: string | null;
            logs?: Array<{
              id: string;
              actionType: string;
              examLevel: string | null;
              examTitle: string | null;
              examScore: number | null;
              pointsBefore: number;
              pointsDelta: number;
              pointsAfter: number;
              note: string;
              createdAt: string;
            }>;
          }
        >;
        customBadgeTitles?: Record<string, string>;
      };
      if (Array.isArray(parsed.achievements)) {
        this.mockAchievements = new Map(
          parsed.achievements.map((item) => [
            item.code,
            {
              ...item,
              created_at: item.created_at
                ? new Date(item.created_at)
                : new Date(),
            },
          ]),
        );
        for (const item of parsed.achievements) {
          if (item.badge_title && item.badge_title.trim()) {
            this.customBadgeTitles.set(item.code, item.badge_title.trim());
          }
        }
        this.loadedFromDisk = true;
      }
      if (
        parsed.customBadgeTitles &&
        typeof parsed.customBadgeTitles === 'object'
      ) {
        for (const [code, title] of Object.entries(parsed.customBadgeTitles)) {
          if (typeof title === 'string' && title.trim()) {
            this.customBadgeTitles.set(code, title.trim());
          }
        }
      }
      if (Array.isArray(parsed.userAchievements)) {
        this.mockUserAchievements = parsed.userAchievements.map((ua) => ({
          ...ua,
          unlocked_at: ua.unlocked_at ? new Date(ua.unlocked_at) : new Date(),
        }));
      }
      if (parsed.userMetrics && typeof parsed.userMetrics === 'object') {
        for (const [uid, m] of Object.entries(parsed.userMetrics)) {
          this.offlineUserMetrics.set(uid, {
            hasLoggedIn: m.hasLoggedIn ?? true,
            loginCount: m.loginCount ?? (m.hasLoggedIn ? 1 : 0),
            forumPostsCount: m.forumPostsCount ?? 0,
            forumCommentCount: m.forumCommentCount ?? 0,
            solutionsCount: m.solutionsCount ?? 0,
            highScore8Count: m.highScore8Count ?? 0,
            highScoreCount: m.highScoreCount ?? 0,
            perfectScoreCount: m.perfectScoreCount ?? 0,
            dailyClaimCount: m.dailyClaimCount ?? 0,
            streakDays: m.streakDays ?? 1,
            isTop1Leaderboard: Boolean(m.isTop1Leaderboard),
            userName: m.userName,
            userEmail: m.userEmail,
          });
        }
      }
      if (parsed.rewardLedgers && typeof parsed.rewardLedgers === 'object') {
        for (const [uid, l] of Object.entries(parsed.rewardLedgers)) {
          this.offlineRewardLedger.set(uid, {
            lightning: Number(l.lightning) || 0,
            diamonds: Number(l.diamonds) || 0,
            highestTitle: l.highestTitle ?? null,
            logs: Array.isArray(l.logs) ? l.logs : [],
          });
        }
      }
      // Reconstruct reward ledgers for users who unlocked achievements before ledger persistence existed
      for (const ua of this.mockUserAchievements) {
        if (!ua.user_id || this.offlineRewardLedger.has(ua.user_id)) continue;
        const storedAch = this.mockAchievements.get(ua.achievement?.code || '');
        const parsedReward = parseRewardConfig(
          storedAch?.reward_type || ua.achievement?.reward_type,
          storedAch?.reward_value ?? ua.achievement?.reward_value ?? 0,
        );
        const existing = this.offlineRewardLedger.get(ua.user_id) || {
          lightning: 0,
          diamonds: 0,
          highestTitle: null,
          logs: [],
        };
        existing.lightning += parsedReward.rewardLightning;
        existing.diamonds += parsedReward.rewardGem;
        const resolvedTitle = this.resolveBadgeTitle(
          ua.achievement?.code || '',
          storedAch?.badge_title,
        );
        if (resolvedTitle && !existing.highestTitle) {
          existing.highestTitle = resolvedTitle;
        }
        this.offlineRewardLedger.set(ua.user_id, existing);
      }
    } catch (err: unknown) {
      this.logger.warn(
        `[loadOfflineStoreFromDisk] Failed to read ${this.offlineStorePath}: ${getErrorMessage(err)}`,
      );
    }
  }

  private persistOfflineStoreToDisk() {
    if (process.env.NODE_ENV === 'test') return;
    try {
      fs.mkdirSync(path.dirname(this.offlineStorePath), { recursive: true });
      const payload = {
        updatedAt: new Date().toISOString(),
        achievements: Array.from(this.mockAchievements.values()).map((a) => ({
          ...a,
          created_at:
            a.created_at instanceof Date
              ? a.created_at.toISOString()
              : new Date(a.created_at).toISOString(),
        })),
        userAchievements: this.mockUserAchievements.map((ua) => ({
          ...ua,
          unlocked_at:
            ua.unlocked_at instanceof Date
              ? ua.unlocked_at.toISOString()
              : new Date(ua.unlocked_at).toISOString(),
        })),
        userMetrics: Object.fromEntries(this.offlineUserMetrics.entries()),
        rewardLedgers: Object.fromEntries(this.offlineRewardLedger.entries()),
        customBadgeTitles: Object.fromEntries(this.customBadgeTitles.entries()),
      };
      fs.writeFileSync(
        this.offlineStorePath,
        JSON.stringify(payload, null, 2),
        'utf8',
      );
      this.loadedFromDisk = true;
    } catch (err: unknown) {
      this.logger.warn(
        `[persistOfflineStoreToDisk] Failed to write ${this.offlineStorePath}: ${getErrorMessage(err)}`,
      );
    }
  }

  getOfflineRewardBonus(userId?: string | null) {
    if (!userId) {
      return { lightning: 0, diamonds: 0, highestTitle: null, logs: [] };
    }
    return (
      this.offlineRewardLedger.get(userId) || {
        lightning: 0,
        diamonds: 0,
        highestTitle: null,
        logs: [],
      }
    );
  }

  private getOrInitOfflineMetrics(
    userId: string,
    context?: Pick<EvaluateAchievementContext, 'userName' | 'userEmail'>,
  ) {
    let m = this.offlineUserMetrics.get(userId);
    if (!m) {
      m = {
        hasLoggedIn: true,
        loginCount: 1,
        forumPostsCount: 0,
        forumCommentCount: 0,
        solutionsCount: 0,
        highScore8Count: 0,
        highScoreCount: 0,
        perfectScoreCount: 0,
        dailyClaimCount: 0,
        streakDays: 1,
        isTop1Leaderboard: false,
        userName: context?.userName,
        userEmail: context?.userEmail,
      };
      this.offlineUserMetrics.set(userId, m);
    } else {
      if (context?.userName) m.userName = context.userName;
      if (context?.userEmail) m.userEmail = context.userEmail;
    }
    return m;
  }

  private recordOfflineActivity(
    userId: string,
    context?: EvaluateAchievementContext,
  ) {
    const m = this.getOrInitOfflineMetrics(userId, context);
    if (!context?.event) return m;

    switch (context.event) {
      case 'LOGIN':
        m.hasLoggedIn = true;
        m.loginCount = Math.max(1, (m.loginCount || 0) + 1);
        if (m.streakDays < 1) m.streakDays = 1;
        break;
      case 'FORUM_POST':
        m.forumPostsCount += 1;
        break;
      case 'FORUM_COMMENT':
        m.forumCommentCount += 1;
        break;
      case 'EXAM_SUBMIT':
        m.solutionsCount += 1;
        if (typeof context.score === 'number') {
          if (context.score >= 8) m.highScore8Count += 1;
          if (context.score >= 8.5) m.highScoreCount += 1;
          if (context.score >= 10) m.perfectScoreCount += 1;
        }
        break;
      case 'DAILY_CLAIM':
        m.dailyClaimCount += 1;
        m.streakDays = Math.max(m.streakDays, m.dailyClaimCount);
        break;
      case 'TOP1_LEADERBOARD':
        m.isTop1Leaderboard = true;
        break;
    }
    this.persistOfflineStoreToDisk();
    return m;
  }

  async ensureSeedCatalog(forceReset = false) {
    try {
      for (const item of DEFAULT_ACHIEVEMENT_CATALOG) {
        await this.prisma.achievement.upsert({
          where: { code: item.code },
          update: forceReset
            ? {
              title: item.title,
              description: item.description,
              icon: item.icon,
              category: item.category,
              rule_type: item.rule_type,
              threshold: item.threshold,
              reward_type: item.reward_type,
              reward_value: item.reward_value,
            }
            : {},
          create: {
            code: item.code,
            title: item.title,
            description: item.description,
            icon: item.icon,
            category: item.category,
            rule_type: item.rule_type,
            threshold: item.threshold,
            reward_type: item.reward_type,
            reward_value: item.reward_value,
            is_active: true,
          },
        });
      }
    } catch (err: unknown) {
      this.logger.warn(
        `[ensureSeedCatalog] DB offline fallback: ${getErrorMessage(err)}`,
      );
      let changed = false;
      DEFAULT_ACHIEVEMENT_CATALOG.forEach((item, idx) => {
        if (
          forceReset ||
          (!this.loadedFromDisk && !this.mockAchievements.has(item.code))
        ) {
          const existing = this.mockAchievements.get(item.code);
          this.mockAchievements.set(item.code, {
            id: existing?.id || `ach-${idx + 1}`,
            code: item.code,
            title: item.title,
            description: item.description,
            icon: item.icon,
            category: item.category,
            rule_type: item.rule_type,
            threshold: item.threshold,
            reward_type: item.reward_type,
            reward_value: item.reward_value,
            is_active: existing?.is_active ?? true,
            created_at: existing?.created_at || new Date(),
          });
          changed = true;
        }
      });
      if (changed) {
        this.persistOfflineStoreToDisk();
      }
    }
  }

  private async getUserMetrics(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        created_at: true,
        last_login_at: true,
        student_profile: {
          select: {
            id: true,
            points: true,
            exam_points: true,
            equipped_frame: true,
          },
        },
      },
    });

    const studentProfile = user?.student_profile || null;
    const studentProfileId = studentProfile?.id || null;

    const [
      forumPostsCount,
      forumCommentCount,
      examCount,
      chapterProgressCount,
      highScoreCount,
      highScore8Count,
      perfectScoreCount,
      dailyClaimCount,
      examSubmissions,
      pointLogs,
      topPointProfile,
    ] = await Promise.all([
      this.prisma.forumPost.count({
        where: { author_id: userId, status: { not: 'DELETED' } },
      }),
      this.prisma.forumComment.count({
        where: { author_id: userId, status: 'ACTIVE' },
      }),
      studentProfileId
        ? this.prisma.examSubmission.count({
          where: { student_id: studentProfileId },
        })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.studentChapterProgress.count({
          where: { student_id: studentProfileId },
        })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examSubmission.count({
          where: { student_id: studentProfileId, score: { gte: 8.5 } },
        })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examSubmission.count({
          where: { student_id: studentProfileId, score: { gte: 8.0 } },
        })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examSubmission.count({
          where: { student_id: studentProfileId, score: { gte: 10 } },
        })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examPointLog.count({
          where: {
            student_id: studentProfileId,
            action_type: { in: ['DAILY_CHECKIN', 'DAILY_GRANT'] },
          },
        })
        : Promise.resolve(0),
      studentProfileId
        ? this.prisma.examSubmission.findMany({
          where: { student_id: studentProfileId },
          select: { submitted_at: true, started_at: true },
        })
        : Promise.resolve([]),
      studentProfileId
        ? this.prisma.examPointLog.findMany({
          where: { student_id: studentProfileId },
          select: { created_at: true },
        })
        : Promise.resolve([]),
      studentProfileId
        ? this.prisma.studentProfile.findFirst({
          orderBy: { points: 'desc' },
          select: { id: true, points: true, user_id: true },
        })
        : Promise.resolve(null),
    ]);

    const activityDates = new Set<string>();
    for (const s of examSubmissions) {
      const subDate = s.submitted_at || s.started_at;
      if (subDate) activityDates.add(subDate.toISOString().slice(0, 10));
    }
    for (const p of pointLogs) {
      activityDates.add(p.created_at.toISOString().slice(0, 10));
    }
    if (user?.last_login_at) {
      activityDates.add(user.last_login_at.toISOString().slice(0, 10));
    }

    let streakDays = activityDates.size > 0 ? 1 : 0;
    if (activityDates.size > 1) {
      const sortedDates = Array.from(activityDates).sort();
      let maxStreak = 1;
      let currRun = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const prev = new Date(sortedDates[i - 1]).getTime();
        const curr = new Date(sortedDates[i]).getTime();
        const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          currRun++;
          if (currRun > maxStreak) maxStreak = currRun;
        } else if (diffDays > 1) {
          currRun = 1;
        }
      }
      streakDays = Math.max(1, maxStreak);
    }

    const hasLoggedIn = Boolean(user?.last_login_at || user?.created_at);
    const solutionsCount = Math.max(examCount, chapterProgressCount);
    const isTop1Leaderboard = Boolean(
      (topPointProfile &&
        topPointProfile.user_id === userId &&
        topPointProfile.points > 0) ||
      studentProfile?.equipped_frame?.toUpperCase().includes('TOP1') ||
      studentProfile?.equipped_frame?.toUpperCase().includes('LEGENDARY'),
    );

    return {
      studentProfile,
      studentProfileId,
      hasLoggedIn,
      forumPostsCount,
      forumCommentCount,
      solutionsCount,
      highScoreCount,
      highScore8Count,
      perfectScoreCount,
      dailyClaimCount,
      streakDays,
      isTop1Leaderboard,
      EXAM_COUNT: solutionsCount,
      HIGH_SCORE_COUNT: highScoreCount,
      PERFECT_SCORE: perfectScoreCount,
      DAILY_CLAIM: dailyClaimCount,
      FORUM_COMMENT_COUNT: forumCommentCount,
    };
  }

  private computeTierTasks(tierCode: string, metrics: ComputedMetrics) {
    switch (tierCode) {
      case 'TIER_BRONZE':
        return [
          {
            id: 'LOGIN',
            label: 'Đăng nhập lần đầu',
            current: metrics.hasLoggedIn ? 1 : 0,
            target: 1,
            completed: Boolean(metrics.hasLoggedIn),
          },
          {
            id: 'LESSON',
            label: 'Hoàn thành bài luyện thi đầu tiên',
            current: Math.min(1, metrics.solutionsCount || 0),
            target: 1,
            completed: (metrics.solutionsCount || 0) >= 1,
          },
          {
            id: 'FORUM_POST',
            label: 'Đăng bài trên diễn đàn đầu tiên',
            current: Math.min(1, metrics.forumPostsCount || 0),
            target: 1,
            completed: (metrics.forumPostsCount || 0) >= 1,
          },
        ];

      case 'TIER_SILVER':
        return [
          {
            id: 'SOLUTIONS',
            label: 'Hoàn thành 7 bài luyện thi',
            current: metrics.solutionsCount || 0,
            target: 7,
            completed: (metrics.solutionsCount || 0) >= 7,
          },
          {
            id: 'FORUM_POSTS',
            label: 'Đăng 2 bài viết diễn đàn',
            current: metrics.forumPostsCount || 0,
            target: 2,
            completed: (metrics.forumPostsCount || 0) >= 2,
          },
          {
            id: 'STREAK',
            label: 'Học liên tục 3 ngày',
            current: metrics.streakDays || 0,
            target: 3,
            completed: (metrics.streakDays || 0) >= 3,
          },
        ];

      case 'TIER_GOLD':
        return [
          {
            id: 'SOLUTIONS',
            label: 'Hoàn thành 15 bài luyện thi',
            current: metrics.solutionsCount || 0,
            target: 15,
            completed: (metrics.solutionsCount || 0) >= 15,
          },
          {
            id: 'HIGH_SCORE_8',
            label: 'Đạt điểm ≥ 8 bài kiểm tra',
            current: Math.min(1, metrics.highScore8Count || 0),
            target: 1,
            completed: (metrics.highScore8Count || 0) >= 1,
          },
          {
            id: 'STREAK',
            label: 'Học liên tục 7 ngày',
            current: metrics.streakDays || 0,
            target: 7,
            completed: (metrics.streakDays || 0) >= 7,
          },
        ];

      case 'TIER_PLATINUM':
        return [
          {
            id: 'SOLUTIONS',
            label: 'Hoàn thành 20 bài luyện thi',
            current: metrics.solutionsCount || 0,
            target: 20,
            completed: (metrics.solutionsCount || 0) >= 20,
          },
          {
            id: 'FORUM_POSTS',
            label: 'Đăng 7 bài viết diễn đàn',
            current: metrics.forumPostsCount || 0,
            target: 7,
            completed: (metrics.forumPostsCount || 0) >= 7,
          },
          {
            id: 'STREAK',
            label: 'Học liên tục 20 ngày',
            current: metrics.streakDays || 0,
            target: 20,
            completed: (metrics.streakDays || 0) >= 20,
          },
        ];

      case 'TIER_LEGENDARY':
        return [
          {
            id: 'SOLUTIONS',
            label: 'Hoàn thành 30 bài luyện thi',
            current: metrics.solutionsCount || 0,
            target: 30,
            completed: (metrics.solutionsCount || 0) >= 30,
          },
          {
            id: 'STREAK',
            label: 'Học liên tục 30 ngày',
            current: metrics.streakDays || 0,
            target: 30,
            completed: (metrics.streakDays || 0) >= 30,
          },
          {
            id: 'TOP1_LEADERBOARD',
            label: 'Đạt Top 1 bảng xếp hạng đầu tiên',
            current: metrics.isTop1Leaderboard ? 1 : 0,
            target: 1,
            completed: Boolean(metrics.isTop1Leaderboard),
          },
        ];

      default:
        return [];
    }
  }

  private async evaluateOfflineForUser(
    userId: string,
    context?: EvaluateAchievementContext,
  ) {
    const m = this.getOrInitOfflineMetrics(userId, context);
    const metrics: ComputedMetrics = {
      ...m,
      EXAM_COUNT: m.solutionsCount,
      HIGH_SCORE_COUNT: m.highScoreCount,
      PERFECT_SCORE: m.perfectScoreCount,
      DAILY_CLAIM: m.dailyClaimCount,
      FORUM_COMMENT_COUNT: m.forumCommentCount,
    };

    const existingIds = new Set(
      this.mockUserAchievements
        .filter((u) => u.user_id === userId)
        .map((u) => u.achievement_id),
    );
    const newlyUnlocked: UnlockedAchievementEvent[] = [];

    let ledger = this.offlineRewardLedger.get(userId);
    if (!ledger) {
      ledger = { lightning: 0, diamonds: 0, highestTitle: null, logs: [] };
      this.offlineRewardLedger.set(userId, ledger);
    }

    const activeList = Array.from(this.mockAchievements.values()).filter(
      (a) => a.is_active,
    );

    for (const ach of activeList) {
      if (existingIds.has(ach.id)) continue;

      const tierConfig = FIVE_TIERS_CONFIG[ach.code];
      let isEligible = false;

      if (tierConfig) {
        const tasks = this.computeTierTasks(ach.code, metrics);
        isEligible = tasks.length > 0 && tasks.every((t) => t.completed);
      } else {
        const multiConditions = parseMultiRuleConditions(ach.rule_type);
        if (multiConditions && multiConditions.length > 0) {
          const tasks = computeConditionTasks(multiConditions, metrics, false);
          isEligible = tasks.length > 0 && tasks.every((t) => t.completed);
        } else {
          const progress = getMetricNumber(
            metrics,
            ach.rule_type,
            ach.category,
            ach.description,
          );
          isEligible = progress >= (ach.threshold || 1);
        }
      }

      if (!isEligible) continue;

      const now = new Date();
      const parsedReward = parseRewardConfig(
        ach.reward_type || tierConfig?.reward_type,
        ach.reward_value ?? tierConfig?.reward_value ?? 0,
      );
      const { rewardType, rewardValue, rewardLightning, rewardGem } =
        parsedReward;

      this.mockUserAchievements.unshift({
        id: `ua-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: userId,
        user: {
          id: userId,
          fullname: m.userName || 'Học sinh Schoolify',
          email: m.userEmail || '',
          avatar_url: null,
          role: 'USER',
        },
        achievement_id: ach.id,
        achievement: {
          id: ach.id,
          code: ach.code,
          title: ach.title,
          icon: ach.icon,
          category: ach.category,
          reward_type: rewardType,
          reward_value: rewardValue,
        },
        progress: 100,
        unlocked_at: now,
      });
      existingIds.add(ach.id);

      if (rewardLightning > 0) {
        const before = 9 + ledger.lightning;
        ledger.lightning += rewardLightning;
        ledger.logs.unshift({
          id: `ach-log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          actionType: 'ACHIEVEMENT_REWARD',
          examLevel: null,
          examTitle: ach.title,
          examScore: null,
          pointsBefore: before,
          pointsDelta: rewardLightning,
          pointsAfter: 9 + ledger.lightning,
          note: `Thưởng mở khóa ${ach.title} (+${rewardLightning} Tia Sáng ✨)`,
          createdAt: now.toISOString(),
        });
      }
      if (rewardGem > 0) {
        ledger.diamonds += rewardGem;
      }

      const resolvedBadgeTitle =
        ach.badge_title || tierConfig?.badge_title || null;
      if (resolvedBadgeTitle) {
        if (tierConfig?.badge_title || !ledger.highestTitle) {
          ledger.highestTitle = resolvedBadgeTitle;
        }
      }

      const rewardLabel = formatRewardLabel(rewardLightning, rewardGem);
      await this.notificationsService
        .createForUser({
          userId,
          type: 'success',
          category: 'REWARD',
          title: `Mở khóa thành tựu: ${ach.title} ${ach.icon}`,
          message: resolvedBadgeTitle
            ? `Chúc mừng bạn đã đạt "${ach.title}" và nhận ${rewardLabel}! Danh hiệu: "${resolvedBadgeTitle}".`
            : `Bạn đã đạt "${ach.description}" và nhận ${rewardLabel}!`,
          link: '/student/achievements',
        })
        .catch(() => { });

      newlyUnlocked.push({
        ...ach,
        rewardType,
        rewardValue,
        rewardAmount: rewardValue,
        rewardLightning,
        rewardGem,
        badgeTitle: resolvedBadgeTitle,
        unlockedAt: now.toISOString(),
      });
    }

    if (newlyUnlocked.length > 0) {
      this.persistOfflineStoreToDisk();
    }

    return { newlyUnlocked };
  }

  /**
   * Đánh giá và tự động mở khóa thành tựu cho học sinh.
   * Dùng Prisma $transaction khi ghi user_achievements + cộng thưởng để chống cộng trùng.
   */
  async evaluateForUser(userId: string, context?: EvaluateAchievementContext) {
    if (!userId) return { newlyUnlocked: [] as UnlockedAchievementEvent[] };

    this.recordOfflineActivity(userId, context);

    try {
      await this.ensureSeedCatalog();
      const [achievements, existingUnlocked, metrics] = await Promise.all([
        this.prisma.achievement.findMany({ where: { is_active: true } }),
        this.prisma.userAchievement.findMany({ where: { user_id: userId } }),
        this.getUserMetrics(userId),
      ]);

      const unlockedSet = new Set(
        existingUnlocked.map((u) => u.achievement_id),
      );
      const newlyUnlocked: UnlockedAchievementEvent[] = [];
      let highestTitleToEquip: string | null = null;
      let runningExamPoints = metrics.studentProfile?.exam_points ?? 0;

      for (const ach of achievements) {
        if (unlockedSet.has(ach.id)) continue;

        const tierConfig = FIVE_TIERS_CONFIG[ach.code];
        let isEligible = false;

        if (tierConfig) {
          const tasks = this.computeTierTasks(ach.code, metrics);
          isEligible = tasks.length > 0 && tasks.every((t) => t.completed);
        } else {
          const multiConditions = parseMultiRuleConditions(ach.rule_type);
          if (multiConditions && multiConditions.length > 0) {
            const tasks = computeConditionTasks(
              multiConditions,
              metrics,
              false,
            );
            isEligible = tasks.length > 0 && tasks.every((t) => t.completed);
          } else {
            const progress = getMetricNumber(
              metrics,
              ach.rule_type,
              ach.category,
              ach.description,
            );
            isEligible = progress >= Math.max(1, ach.threshold || 1);
          }
        }

        if (!isEligible) continue;

        const parsedReward = parseRewardConfig(
          ach.reward_type || tierConfig?.reward_type,
          ach.reward_value ?? tierConfig?.reward_value ?? 0,
        );
        const { rewardType, rewardValue, rewardLightning, rewardGem } =
          parsedReward;

        try {
          const created = await this.prisma.$transaction(async (tx) => {
            const ua = await tx.userAchievement.create({
              data: {
                user_id: userId,
                achievement_id: ach.id,
                progress: 100,
              },
            });

            if (metrics.studentProfileId) {
              if (rewardLightning > 0) {
                const beforePoints = runningExamPoints;
                runningExamPoints += rewardLightning;
                await tx.studentProfile.update({
                  where: { id: metrics.studentProfileId },
                  data: { exam_points: { increment: rewardLightning } },
                });
                await tx.examPointLog.create({
                  data: {
                    student_id: metrics.studentProfileId,
                    action_type: 'ACHIEVEMENT_REWARD',
                    points_before: beforePoints,
                    points_delta: rewardLightning,
                    points_after: runningExamPoints,
                    note: `Thưởng mở khóa ${ach.title} (+${rewardLightning} Tia Sáng ✨)`,
                  },
                });
              }
              if (rewardGem > 0) {
                await tx.studentProfile.update({
                  where: { id: metrics.studentProfileId },
                  data: { points: { increment: rewardGem } },
                });
              }
            }

            return ua;
          });

          unlockedSet.add(ach.id);
          const resolvedBadgeTitle = this.resolveBadgeTitle(ach.code);
          if (resolvedBadgeTitle) {
            if (tierConfig?.badge_title || !highestTitleToEquip) {
              highestTitleToEquip = resolvedBadgeTitle;
            }
          }

          const rewardLabel = formatRewardLabel(rewardLightning, rewardGem);
          await this.notificationsService
            .createForUser({
              userId,
              type: 'success',
              category: 'REWARD',
              title: `Mở khóa thành tựu: ${ach.title} ${ach.icon}`,
              message: resolvedBadgeTitle
                ? `Chúc mừng bạn đã đạt "${ach.title}" và nhận ${rewardLabel}! Danh hiệu: "${resolvedBadgeTitle}".`
                : `Bạn đã đạt "${ach.description}" và nhận ${rewardLabel}!`,
              link: '/student/achievements',
            })
            .catch(() => { });

          newlyUnlocked.push({
            ...ach,
            rewardType,
            rewardValue,
            rewardAmount: rewardValue,
            rewardLightning,
            rewardGem,
            badgeTitle: resolvedBadgeTitle,
            unlockedAt: created.unlocked_at,
          });
        } catch (txErr: unknown) {
          if (getPrismaErrorCode(txErr) === 'P2002') {
            unlockedSet.add(ach.id);
            continue;
          }
          throw txErr;
        }
      }

      if (highestTitleToEquip && metrics.studentProfileId) {
        await this.prisma.studentProfile
          .update({
            where: { id: metrics.studentProfileId },
            data: { equipped_frame: highestTitleToEquip },
          })
          .catch(() => { });
      }

      return { newlyUnlocked };
    } catch (err: unknown) {
      this.logger.warn(
        `[evaluateForUser] DB offline fallback for ${userId}: ${getErrorMessage(err)}`,
      );
      return this.evaluateOfflineForUser(userId, context);
    }
  }

  async listAchievements(userId?: string | null) {
    try {
      await this.ensureSeedCatalog();
      const achievements = await this.prisma.achievement.findMany({
        where: { is_active: true },
        orderBy: [{ category: 'asc' }, { threshold: 'asc' }],
      });

      let unlockedMap = new Map<
        string,
        { progress: number; unlocked_at: Date }
      >();
      let metrics: ComputedMetrics | null = null;
      let newlyUnlocked: UnlockedAchievementEvent[] = [];

      if (userId) {
        const evalRes = await this.evaluateForUser(userId);
        newlyUnlocked = evalRes?.newlyUnlocked || [];
        const [userAchs, userMetrics] = await Promise.all([
          this.prisma.userAchievement.findMany({ where: { user_id: userId } }),
          this.getUserMetrics(userId),
        ]);
        metrics = userMetrics;
        unlockedMap = new Map(
          userAchs.map((ua) => [
            ua.achievement_id,
            { progress: ua.progress, unlocked_at: ua.unlocked_at },
          ]),
        );
      }

      const items = achievements
        .map((ach) => {
          const tierDef = FIVE_TIERS_CONFIG[ach.code];
          const unlockInfo = unlockedMap.get(ach.id);
          const isUnlocked = Boolean(unlockInfo);
          const parsedReward = parseRewardConfig(
            ach.reward_type || tierDef?.reward_type,
            ach.reward_value ?? tierDef?.reward_value ?? 0,
          );
          const { rewardType, rewardValue, rewardLightning, rewardGem } =
            parsedReward;

          let tasks: Array<{
            id: string;
            label: string;
            current: number;
            target: number;
            completed: boolean;
          }> = [];
          let progressPct = 0;
          let completedTasksCount = 0;
          let currentProgress = 0;
          const effectiveThreshold =
            ach.threshold || tierDef?.tasks.length || 1;
          const effectiveRuleType = resolveEffectiveRuleType(
            ach.rule_type,
            ach.category,
            ach.description,
          );
          const ruleLabel = getRuleLabel(
            ach.rule_type,
            ach.category,
            ach.description,
          );

          const conditions = resolveConditionsForAchievement(ach);
          if (tierDef) {
            tasks = metrics
              ? this.computeTierTasks(ach.code, metrics)
              : tierDef.tasks.map((t) => ({
                ...t,
                current: 0,
                completed: false,
              }));
            completedTasksCount = tasks.filter((t) => t.completed).length;
            currentProgress = isUnlocked
              ? tierDef.tasks.length
              : completedTasksCount;
            progressPct = isUnlocked
              ? 100
              : Math.min(
                100,
                Math.round(
                  (tasks.reduce(
                    (sum, t) =>
                      sum + Math.min(1, t.current / Math.max(1, t.target)),
                    0,
                  ) /
                    Math.max(1, tasks.length)) *
                  100,
                ),
              );
          } else if (conditions.length > 0) {
            tasks = computeConditionTasks(conditions, metrics, isUnlocked);
            completedTasksCount = tasks.filter((t) => t.completed).length;
            currentProgress =
              tasks.length > 1
                ? isUnlocked
                  ? tasks.length
                  : completedTasksCount
                : isUnlocked
                  ? Math.max(tasks[0].current, effectiveThreshold)
                  : tasks[0].current;
            progressPct = isUnlocked
              ? 100
              : Math.min(
                100,
                Math.round(
                  (tasks.reduce(
                    (sum, t) =>
                      sum + Math.min(1, t.current / Math.max(1, t.target)),
                    0,
                  ) /
                    Math.max(1, tasks.length)) *
                  100,
                ),
              );
          } else {
            const rawVal = metrics
              ? getMetricNumber(
                metrics,
                ach.rule_type,
                ach.category,
                ach.description,
              )
              : 0;
            currentProgress = isUnlocked
              ? Math.max(rawVal, effectiveThreshold)
              : rawVal;
            progressPct = isUnlocked
              ? 100
              : Math.min(
                100,
                Math.round((rawVal / Math.max(1, effectiveThreshold)) * 100),
              );
          }

          return {
            id: ach.id,
            code: ach.code,
            title: ach.title,
            description: ach.description,
            icon: ach.icon,
            category: ach.category,
            ruleType: ach.rule_type,
            effectiveRuleType,
            ruleLabel,
            conditions,
            threshold: effectiveThreshold,
            currentProgress,
            badgeTitle: this.resolveBadgeTitle(ach.code),
            rewardType,
            rewardValue,
            rewardAmount: rewardValue,
            rewardLightning,
            rewardGem,
            progress: isUnlocked ? 100 : progressPct,
            completedTasksCount: isUnlocked
              ? tierDef
                ? tierDef.tasks.length
                : Math.max(1, tasks.length || completedTasksCount)
              : completedTasksCount,
            totalTasksCount: tierDef ? tierDef.tasks.length : tasks.length || 1,
            tasks,
            unlocked: isUnlocked,
            unlockedAt: unlockInfo?.unlocked_at?.toISOString() || null,
            order: TIER_PRIORITY[ach.code] || 99,
          };
        })
        .sort((a, b) => {
          if (a.category === 'TIER' && b.category !== 'TIER') return -1;
          if (a.category !== 'TIER' && b.category === 'TIER') return 1;
          return (a.order || 99) - (b.order || 99);
        });

      const unlockedWithTitle = items.filter((i) => i.unlocked && i.badgeTitle);
      const unlockedTierItems = unlockedWithTitle.filter(
        (i) => (TIER_PRIORITY[i.code] || 0) > 0,
      );
      const highestTitle =
        unlockedTierItems.length > 0
          ? unlockedTierItems[unlockedTierItems.length - 1].badgeTitle
          : unlockedWithTitle.length > 0
            ? unlockedWithTitle[unlockedWithTitle.length - 1].badgeTitle
            : null;

      return {
        items,
        newlyUnlocked,
        summary: {
          total: items.length,
          unlockedCount: items.filter((i) => i.unlocked).length,
          totalRewardDiamonds: items
            .filter((i) => i.unlocked)
            .reduce((sum, i) => sum + i.rewardGem, 0),
          totalRewardLightning: items
            .filter((i) => i.unlocked)
            .reduce((sum, i) => sum + i.rewardLightning, 0),
          highestTitle,
        },
      };
    } catch (err: unknown) {
      this.logger.warn(
        `[listAchievements] DB offline fallback: ${getErrorMessage(err)}`,
      );
      let newlyUnlocked: UnlockedAchievementEvent[] = [];
      if (userId) {
        const evalRes = await this.evaluateOfflineForUser(userId);
        newlyUnlocked = evalRes?.newlyUnlocked || [];
      }

      const userMetrics = userId
        ? this.getOrInitOfflineMetrics(userId)
        : {
          hasLoggedIn: false,
          forumPostsCount: 0,
          forumCommentCount: 0,
          solutionsCount: 0,
          highScore8Count: 0,
          highScoreCount: 0,
          perfectScoreCount: 0,
          dailyClaimCount: 0,
          streakDays: 0,
          isTop1Leaderboard: false,
        };
      const extendedMetrics: ComputedMetrics = {
        ...userMetrics,
        EXAM_COUNT: userMetrics.solutionsCount,
        HIGH_SCORE_COUNT: userMetrics.highScoreCount,
        PERFECT_SCORE: userMetrics.perfectScoreCount,
        DAILY_CLAIM: userMetrics.dailyClaimCount,
        FORUM_COMMENT_COUNT: userMetrics.forumCommentCount,
      };
      const unlockedByUser = new Map<string, { unlocked_at: Date }>();
      if (userId) {
        for (const ua of this.mockUserAchievements) {
          if (ua.user_id === userId) {
            unlockedByUser.set(ua.achievement_id, {
              unlocked_at:
                ua.unlocked_at instanceof Date
                  ? ua.unlocked_at
                  : new Date(ua.unlocked_at),
            });
          }
        }
      }

      const fallbackList = Array.from(this.mockAchievements.values()).filter(
        (a) => a.is_active,
      );
      const items = fallbackList
        .map((ach) => {
          const tierDef = FIVE_TIERS_CONFIG[ach.code];
          const unlockInfo = unlockedByUser.get(ach.id);
          const isUnlocked = Boolean(unlockInfo);
          const parsedReward = parseRewardConfig(
            ach.reward_type || tierDef?.reward_type,
            ach.reward_value ?? tierDef?.reward_value ?? 0,
          );
          const { rewardType, rewardValue, rewardLightning, rewardGem } =
            parsedReward;

          const conditions = resolveConditionsForAchievement(ach);
          const tasks = tierDef
            ? this.computeTierTasks(ach.code, extendedMetrics)
            : conditions.length > 0
              ? computeConditionTasks(conditions, extendedMetrics, isUnlocked)
              : [];
          const completedTasksCount = tasks.filter((t) => t.completed).length;
          const effectiveThreshold =
            ach.threshold || tierDef?.tasks.length || 1;
          const effectiveRuleType = resolveEffectiveRuleType(
            ach.rule_type,
            ach.category,
            ach.description,
          );
          const ruleLabel = getRuleLabel(
            ach.rule_type,
            ach.category,
            ach.description,
          );
          let currentProgress = 0;
          let progressPct = 0;
          if ((tierDef || conditions.length > 0) && tasks.length > 0) {
            currentProgress =
              tierDef || tasks.length > 1
                ? isUnlocked
                  ? tasks.length
                  : completedTasksCount
                : isUnlocked
                  ? Math.max(tasks[0].current, effectiveThreshold)
                  : tasks[0].current;
            progressPct = isUnlocked
              ? 100
              : Math.min(
                100,
                Math.round(
                  (tasks.reduce(
                    (sum, t) =>
                      sum + Math.min(1, t.current / Math.max(1, t.target)),
                    0,
                  ) /
                    Math.max(1, tasks.length)) *
                  100,
                ),
              );
          } else {
            const rawVal = getMetricNumber(
              extendedMetrics,
              ach.rule_type,
              ach.category,
              ach.description,
            );
            currentProgress = isUnlocked
              ? Math.max(rawVal, effectiveThreshold)
              : rawVal;
            progressPct = isUnlocked
              ? 100
              : Math.min(
                100,
                Math.round((rawVal / Math.max(1, effectiveThreshold)) * 100),
              );
          }

          return {
            id: ach.id,
            code: ach.code,
            title: ach.title,
            description: ach.description,
            icon: ach.icon,
            category: ach.category,
            ruleType: ach.rule_type,
            effectiveRuleType,
            ruleLabel,
            conditions,
            threshold: effectiveThreshold,
            currentProgress,
            badgeTitle: this.resolveBadgeTitle(ach.code, ach.badge_title),
            rewardType,
            rewardValue,
            rewardAmount: rewardValue,
            rewardLightning,
            rewardGem,
            progress: progressPct,
            completedTasksCount: isUnlocked
              ? tierDef
                ? tierDef.tasks.length
                : Math.max(1, tasks.length || completedTasksCount)
              : completedTasksCount,
            totalTasksCount: tierDef ? tierDef.tasks.length : tasks.length || 1,
            tasks,
            unlocked: isUnlocked,
            unlockedAt: unlockInfo?.unlocked_at?.toISOString() || null,
            order: TIER_PRIORITY[ach.code] || 99,
          };
        })
        .sort((a, b) => {
          if (a.category === 'TIER' && b.category !== 'TIER') return -1;
          if (a.category !== 'TIER' && b.category === 'TIER') return 1;
          return (a.order || 99) - (b.order || 99);
        });

      const unlockedWithTitle = items.filter((i) => i.unlocked && i.badgeTitle);
      const unlockedTierItems = unlockedWithTitle.filter(
        (i) => (TIER_PRIORITY[i.code] || 0) > 0,
      );
      const highestTitle =
        unlockedTierItems.length > 0
          ? unlockedTierItems[unlockedTierItems.length - 1].badgeTitle
          : unlockedWithTitle.length > 0
            ? unlockedWithTitle[unlockedWithTitle.length - 1].badgeTitle
            : null;

      return {
        items,
        newlyUnlocked,
        summary: {
          total: items.length,
          unlockedCount: items.filter((i) => i.unlocked).length,
          totalRewardDiamonds: items
            .filter((i) => i.unlocked)
            .reduce((sum, i) => sum + i.rewardGem, 0),
          totalRewardLightning: items
            .filter((i) => i.unlocked)
            .reduce((sum, i) => sum + i.rewardLightning, 0),
          highestTitle,
        },
      };
    }
  }

  async createAchievement(body: CreateAchievementDto) {
    const code = String(body?.code || '')
      .trim()
      .toUpperCase();
    const title = String(body?.title || '').trim();
    if (!code || !title) {
      throw new BadRequestException('Thiếu code hoặc title thành tựu');
    }

    const normalizedConditions = normalizeConditionsInput(body?.conditions);
    const encodedRule = encodeRuleConditions(
      normalizedConditions,
      String(body?.rule_type ?? body?.ruleType ?? 'CUSTOM'),
      Math.max(1, Number(body?.threshold) || 1),
    );
    const autoDescription =
      normalizedConditions.length > 0
        ? normalizedConditions.map((c) => c.label).join(' • ')
        : title;
    const description = String(body?.description || '').trim() || autoDescription;
    const icon = String(body?.icon || '🏆');
    const category = String(body?.category || 'EXAM');
    const ruleType = encodedRule.rule_type;
    const threshold = encodedRule.threshold;
    const rawLightning = body?.rewardLightning ?? body?.reward_lightning;
    const rawGem = body?.rewardGem ?? body?.reward_gem;
    let rewardType: string;
    let rewardValue: number;
    if (rawLightning !== undefined || rawGem !== undefined) {
      const encoded = encodeRewardConfig(rawLightning ?? 0, rawGem ?? 0);
      rewardType = encoded.reward_type;
      rewardValue = encoded.reward_value;
    } else {
      rewardType = normalizeRewardType(body?.reward_type ?? body?.rewardType);
      rewardValue = Math.max(
        0,
        Number(body?.reward_value ?? body?.rewardValue ?? body?.rewardAmount) ||
        0,
      );
    }
    const isActive =
      body?.is_active !== undefined
        ? Boolean(body.is_active)
        : body?.isActive !== undefined
          ? Boolean(body.isActive)
          : true;

    const cleanBadgeTitle =
      typeof body?.badgeTitle === 'string' && body.badgeTitle.trim()
        ? body.badgeTitle.trim()
        : null;
    if (cleanBadgeTitle) {
      this.customBadgeTitles.set(code, cleanBadgeTitle);
    }

    try {
      const created = await this.prisma.achievement.create({
        data: {
          code,
          title,
          description,
          icon,
          category,
          rule_type: ruleType,
          threshold,
          reward_type: rewardType,
          reward_value: rewardValue,
          is_active: isActive,
        },
      });
      if (cleanBadgeTitle) {
        this.persistOfflineStoreToDisk();
      }
      const parsedReward = parseRewardConfig(
        created.reward_type,
        created.reward_value,
      );
      return {
        ...created,
        badge_title: cleanBadgeTitle,
        badgeTitle: cleanBadgeTitle,
        effectiveRuleType: resolveEffectiveRuleType(
          created.rule_type,
          created.category,
          created.description,
        ),
        ruleLabel: getRuleLabel(
          created.rule_type,
          created.category,
          created.description,
        ),
        rewardType: parsedReward.rewardType,
        rewardValue: parsedReward.rewardValue,
        rewardLightning: parsedReward.rewardLightning,
        rewardGem: parsedReward.rewardGem,
      };
    } catch (err: unknown) {
      if (err instanceof BadRequestException) throw err;
      if (getPrismaErrorCode(err) === 'P2002') {
        throw new BadRequestException(`Mã thành tựu "${code}" đã tồn tại`);
      }
      this.logger.warn(
        `[createAchievement] DB offline fallback: ${getErrorMessage(err)}`,
      );
      if (this.mockAchievements.has(code)) {
        throw new BadRequestException(`Mã thành tựu "${code}" đã tồn tại`);
      }
      const created: AchievementRecord = {
        id: `ach-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code,
        title,
        description,
        icon,
        category,
        rule_type: ruleType,
        threshold,
        reward_type: rewardType,
        reward_value: rewardValue,
        badge_title: cleanBadgeTitle,
        is_active: isActive,
        created_at: new Date(),
      };
      this.mockAchievements.set(code, created);
      this.persistOfflineStoreToDisk();
      const parsedReward = parseRewardConfig(
        created.reward_type,
        created.reward_value,
      );
      return {
        ...created,
        badgeTitle: cleanBadgeTitle,
        effectiveRuleType: resolveEffectiveRuleType(
          created.rule_type,
          created.category,
          created.description,
        ),
        ruleLabel: getRuleLabel(
          created.rule_type,
          created.category,
          created.description,
        ),
        rewardType: parsedReward.rewardType,
        rewardValue: parsedReward.rewardValue,
        rewardLightning: parsedReward.rewardLightning,
        rewardGem: parsedReward.rewardGem,
      };
    }
  }

  async deleteAchievement(id: string) {
    const deleteOfflineRecord = (): boolean => {
      for (const [key, item] of this.mockAchievements.entries()) {
        if (item.id === id || item.code === id) {
          this.mockAchievements.delete(key);
          this.customBadgeTitles.delete(item.code);
          this.mockUserAchievements = this.mockUserAchievements.filter(
            (ua) =>
              ua.achievement_id !== item.id &&
              ua.achievement?.code !== item.code,
          );
          this.persistOfflineStoreToDisk();
          return true;
        }
      }
      return false;
    };

    try {
      const existing = await this.prisma.achievement.findUnique({
        where: { id },
      });
      if (!existing) throw new NotFoundException('Không tìm thấy thành tựu');
      await this.prisma.achievement.delete({ where: { id } });
      this.customBadgeTitles.delete(existing.code);
      this.mockAchievements.delete(existing.code);
      this.mockUserAchievements = this.mockUserAchievements.filter(
        (ua) =>
          ua.achievement_id !== existing.id &&
          ua.achievement?.code !== existing.code,
      );
      this.persistOfflineStoreToDisk();
      return { deletedId: id };
    } catch (err: unknown) {
      if (err instanceof NotFoundException) {
        if (deleteOfflineRecord()) {
          return { deletedId: id };
        }
        throw err;
      }
      this.logger.warn(
        `[deleteAchievement] DB offline fallback: ${getErrorMessage(err)}`,
      );
      if (deleteOfflineRecord()) {
        return { deletedId: id };
      }
      throw new NotFoundException('Không tìm thấy thành tựu');
    }
  }

  async updateAchievement(id: string, body: UpdateAchievementDto) {
    const rawRuleType = body?.rule_type ?? body?.ruleType;
    const normalizedConditions = normalizeConditionsInput(body?.conditions);
    const hasConditionsUpdate = Array.isArray(body?.conditions) && normalizedConditions.length > 0;
    const encodedRuleUpdate = hasConditionsUpdate
      ? encodeRuleConditions(
          normalizedConditions,
          String(rawRuleType || 'CUSTOM'),
          Math.max(1, Number(body?.threshold) || 1),
        )
      : null;
    const rawRewardType = body?.reward_type ?? body?.rewardType;
    const rawRewardValue =
      body?.reward_value ?? body?.rewardValue ?? body?.rewardAmount;
    const rawLightning = body?.rewardLightning ?? body?.reward_lightning;
    const rawGem = body?.rewardGem ?? body?.reward_gem;
    const hasSplitRewards = rawLightning !== undefined || rawGem !== undefined;
    const rawIsActive = body?.is_active ?? body?.isActive;

    const resolveUpdatedReward = (
      currentType: string,
      currentValue: number,
    ): { reward_type?: string; reward_value?: number } => {
      if (hasSplitRewards) {
        const current = parseRewardConfig(currentType, currentValue);
        const nextLightning =
          rawLightning !== undefined ? rawLightning : current.rewardLightning;
        const nextGem = rawGem !== undefined ? rawGem : current.rewardGem;
        return encodeRewardConfig(nextLightning, nextGem);
      }
      return {
        reward_type:
          rawRewardType !== undefined
            ? normalizeRewardType(rawRewardType)
            : undefined,
        reward_value:
          rawRewardValue !== undefined
            ? Math.max(0, Number(rawRewardValue) || 0)
            : undefined,
      };
    };

    const applyOfflineUpdate = (): AchievementRecord | null => {
      for (const [key, item] of this.mockAchievements.entries()) {
        if (item.id === id || item.code === id) {
          const rewardUpdate = resolveUpdatedReward(
            item.reward_type,
            item.reward_value,
          );
          const updated: AchievementRecord = {
            ...item,
            title:
              body?.title !== undefined
                ? String(body.title).trim()
                : item.title,
            description:
              body?.description !== undefined
                ? String(body.description).trim()
                : item.description,
            icon: body?.icon !== undefined ? String(body.icon) : item.icon,
            category:
              body?.category !== undefined
                ? String(body.category)
                : item.category,
            rule_type: encodedRuleUpdate
              ? encodedRuleUpdate.rule_type
              : rawRuleType !== undefined
                ? String(rawRuleType)
                : item.rule_type,
            threshold: encodedRuleUpdate
              ? encodedRuleUpdate.threshold
              : body?.threshold !== undefined
                ? Math.max(1, Number(body.threshold) || 1)
                : item.threshold,
            reward_type: rewardUpdate.reward_type ?? item.reward_type,
            reward_value: rewardUpdate.reward_value ?? item.reward_value,
            badge_title:
              body?.badgeTitle !== undefined
                ? String(body.badgeTitle || '').trim() || null
                : item.badge_title,
            is_active:
              rawIsActive !== undefined ? Boolean(rawIsActive) : item.is_active,
          };
          if (body?.badgeTitle !== undefined) {
            if (updated.badge_title) {
              this.customBadgeTitles.set(updated.code, updated.badge_title);
            } else {
              this.customBadgeTitles.delete(updated.code);
            }
          }
          this.mockAchievements.set(key, updated);
          this.persistOfflineStoreToDisk();
          return updated;
        }
      }
      return null;
    };

    try {
      const existing = await this.prisma.achievement.findUnique({
        where: { id },
      });
      if (!existing) throw new NotFoundException('Không tìm thấy thành tựu');

      const rewardUpdate = resolveUpdatedReward(
        existing.reward_type,
        existing.reward_value,
      );

      if (body?.badgeTitle !== undefined) {
        const cleanTitle = String(body.badgeTitle || '').trim();
        if (cleanTitle) {
          this.customBadgeTitles.set(existing.code, cleanTitle);
        } else {
          this.customBadgeTitles.delete(existing.code);
        }
        this.persistOfflineStoreToDisk();
      }

      const updated = await this.prisma.achievement.update({
        where: { id },
        data: {
          title:
            body?.title !== undefined ? String(body.title).trim() : undefined,
          description:
            body?.description !== undefined
              ? String(body.description).trim()
              : undefined,
          icon: body?.icon !== undefined ? String(body.icon) : undefined,
          category:
            body?.category !== undefined ? String(body.category) : undefined,
          rule_type: encodedRuleUpdate
            ? encodedRuleUpdate.rule_type
            : rawRuleType !== undefined
              ? String(rawRuleType)
              : undefined,
          threshold: encodedRuleUpdate
            ? encodedRuleUpdate.threshold
            : body?.threshold !== undefined
              ? Math.max(1, Number(body.threshold) || 1)
              : undefined,
          reward_type: rewardUpdate.reward_type,
          reward_value: rewardUpdate.reward_value,
          is_active:
            rawIsActive !== undefined ? Boolean(rawIsActive) : undefined,
        },
      });
      return {
        ...updated,
        badgeTitle: this.resolveBadgeTitle(updated.code),
      };
    } catch (err: unknown) {
      const offlineResult = applyOfflineUpdate();
      if (offlineResult) return offlineResult;
      if (err instanceof NotFoundException) throw err;
      this.logger.warn(
        `[updateAchievement] DB offline fallback: ${getErrorMessage(err)}`,
      );
      throw new NotFoundException('Không tìm thấy thành tựu');
    }
  }

  async toggleAchievement(id: string) {
    try {
      const existing = await this.prisma.achievement.findUnique({
        where: { id },
      });
      if (existing) {
        return await this.prisma.achievement.update({
          where: { id },
          data: { is_active: !existing.is_active },
        });
      }
    } catch (err: unknown) {
      this.logger.warn(
        `[toggleAchievement] DB offline fallback: ${getErrorMessage(err)}`,
      );
    }

    for (const [, item] of this.mockAchievements.entries()) {
      if (item.id === id || item.code === id) {
        item.is_active = !item.is_active;
        this.persistOfflineStoreToDisk();
        return item;
      }
    }
    throw new NotFoundException('Không tìm thấy thành tựu');
  }

  async getAdminStats() {
    try {
      await this.ensureSeedCatalog();

      const [achievements, totalUnlocks, recentUnlocks] = await Promise.all([
        this.prisma.achievement.findMany({
          include: {
            _count: {
              select: { user_achievements: true },
            },
          },
          orderBy: [{ category: 'asc' }, { threshold: 'asc' }],
        }),
        this.prisma.userAchievement.count(),
        this.prisma.userAchievement.findMany({
          take: 20,
          orderBy: { unlocked_at: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                fullname: true,
                email: true,
                avatar_url: true,
                role: true,
              },
            },
            achievement: {
              select: {
                id: true,
                code: true,
                title: true,
                icon: true,
                category: true,
                reward_type: true,
                reward_value: true,
              },
            },
          },
        }),
      ]);

      const formattedAchievements = achievements
        .map((ach) => {
          const tierDef = FIVE_TIERS_CONFIG[ach.code];
          const parsedReward = parseRewardConfig(
            ach.reward_type || tierDef?.reward_type,
            ach.reward_value ?? tierDef?.reward_value ?? 0,
          );
          const { rewardType, rewardValue, rewardLightning, rewardGem } =
            parsedReward;
          const conditions = resolveConditionsForAchievement(ach);
          return {
            id: ach.id,
            code: ach.code,
            title: ach.title,
            description: ach.description,
            icon: ach.icon,
            category: ach.category,
            ruleType: ach.rule_type,
            effectiveRuleType: resolveEffectiveRuleType(
              ach.rule_type,
              ach.category,
              ach.description,
            ),
            ruleLabel: getRuleLabel(
              ach.rule_type,
              ach.category,
              ach.description,
            ),
            conditions,
            threshold: ach.threshold || tierDef?.tasks.length || 1,
            rewardType,
            rewardValue,
            rewardAmount: rewardValue,
            rewardLightning,
            rewardGem,
            badgeTitle: this.resolveBadgeTitle(ach.code),
            tasks:
              tierDef?.tasks ||
              conditions.map((c, idx) => ({
                id: `${c.ruleType}_${idx}`,
                label: c.label,
                target: c.threshold,
              })),
            isActive: ach.is_active,
            unlocksCount: ach._count?.user_achievements || 0,
            createdAt: ach.created_at.toISOString(),
            order: TIER_PRIORITY[ach.code] || 99,
          };
        })
        .sort((a, b) => (a.order || 99) - (b.order || 99));

      return {
        achievements: formattedAchievements,
        totalAchievements: achievements.length,
        activeAchievements: achievements.filter((a) => a.is_active).length,
        totalUnlocks,
        recentUnlocks: recentUnlocks.map((u) => ({
          id: u.id,
          userId: u.user_id,
          userName: u.user?.fullname || 'Học sinh',
          userEmail: u.user?.email || '',
          userAvatar: u.user?.avatar_url || null,
          achievementId: u.achievement_id,
          achievementTitle: u.achievement?.title || '',
          achievementIcon: u.achievement?.icon || '🏆',
          achievementCode: u.achievement?.code || '',
          unlockedAt: u.unlocked_at.toISOString(),
        })),
      };
    } catch (err: unknown) {
      this.logger.warn(
        `[getAdminStats] DB offline fallback: ${getErrorMessage(err)}`,
      );
      const fallbackList = Array.from(this.mockAchievements.values());
      const activeAchIds = new Set(fallbackList.map((a) => a.id));
      const validUserAchievements = this.mockUserAchievements.filter((ua) => {
        if (ua.achievement_id && activeAchIds.has(ua.achievement_id)) {
          return true;
        }
        if (
          ua.achievement?.code &&
          this.mockAchievements.has(ua.achievement.code)
        ) {
          return true;
        }
        return false;
      });
      const unlockCountByAch = new Map<string, number>();
      for (const ua of validUserAchievements) {
        const key = ua.achievement_id || ua.achievement?.code;
        if (key) {
          unlockCountByAch.set(key, (unlockCountByAch.get(key) || 0) + 1);
        }
      }

      const formattedAchievements = fallbackList
        .map((ach) => {
          const tierDef = FIVE_TIERS_CONFIG[ach.code];
          const parsedReward = parseRewardConfig(
            ach.reward_type || tierDef?.reward_type,
            ach.reward_value ?? tierDef?.reward_value ?? 0,
          );
          const { rewardType, rewardValue, rewardLightning, rewardGem } =
            parsedReward;
          const unlocksCount =
            (unlockCountByAch.get(ach.id) || 0) +
            (ach.code && ach.code !== ach.id
              ? unlockCountByAch.get(ach.code) || 0
              : 0);
          const conditions = resolveConditionsForAchievement(ach);
          return {
            id: ach.id,
            code: ach.code,
            title: ach.title,
            description: ach.description,
            icon: ach.icon,
            category: ach.category,
            ruleType: ach.rule_type,
            effectiveRuleType: resolveEffectiveRuleType(
              ach.rule_type,
              ach.category,
              ach.description,
            ),
            ruleLabel: getRuleLabel(
              ach.rule_type,
              ach.category,
              ach.description,
            ),
            conditions,
            threshold: ach.threshold || tierDef?.tasks.length || 1,
            rewardType,
            rewardValue,
            rewardAmount: rewardValue,
            rewardLightning,
            rewardGem,
            badgeTitle: this.resolveBadgeTitle(ach.code, ach.badge_title),
            tasks:
              tierDef?.tasks ||
              conditions.map((c, idx) => ({
                id: `${c.ruleType}_${idx}`,
                label: c.label,
                target: c.threshold,
              })),
            isActive: ach.is_active,
            unlocksCount,
            createdAt: ach.created_at.toISOString(),
            order: TIER_PRIORITY[ach.code] || 99,
          };
        })
        .sort((a, b) => (a.order || 99) - (b.order || 99));

      return {
        achievements: formattedAchievements,
        totalAchievements: formattedAchievements.length,
        activeAchievements: formattedAchievements.filter((a) => a.isActive)
          .length,
        totalUnlocks: validUserAchievements.length,
        recentUnlocks: validUserAchievements.map((u) => ({
          id: u.id,
          userId: u.user_id,
          userName: u.user?.fullname || 'Học sinh',
          userEmail: u.user?.email || '',
          userAvatar: u.user?.avatar_url || null,
          achievementId: u.achievement_id,
          achievementTitle: u.achievement?.title || '',
          achievementIcon: u.achievement?.icon || '🏆',
          achievementCode: u.achievement?.code || '',
          unlockedAt: u.unlocked_at.toISOString(),
        })),
      };
    }
  }

  async awardAchievement(userId: string, achievementId: string) {
    if (!userId || !achievementId) {
      throw new BadRequestException('Thiếu userId hoặc achievementId');
    }

    try {
      const [user, ach] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: userId },
          include: { student_profile: true },
        }),
        this.prisma.achievement.findUnique({ where: { id: achievementId } }),
      ]);

      if (!user)
        throw new NotFoundException('Không tìm thấy tài khoản người dùng');
      if (!ach) throw new NotFoundException('Không tìm thấy thành tựu');

      const tierConfig = FIVE_TIERS_CONFIG[ach.code];
      const parsedReward = parseRewardConfig(
        ach.reward_type || tierConfig?.reward_type,
        ach.reward_value ?? tierConfig?.reward_value ?? 0,
      );
      const { rewardLightning, rewardGem } = parsedReward;

      const alreadyUnlocked = await this.prisma.userAchievement.findUnique({
        where: {
          user_id_achievement_id: {
            user_id: userId,
            achievement_id: ach.id,
          },
        },
      });
      if (alreadyUnlocked) {
        throw new BadRequestException('Học sinh này đã sở hữu thành tựu này');
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.userAchievement.create({
          data: {
            user_id: userId,
            achievement_id: ach.id,
            progress: 100,
            unlocked_at: new Date(),
          },
        });

        if (user.student_profile) {
          const resolvedBadgeTitle = this.resolveBadgeTitle(ach.code);
          if (rewardLightning > 0 || rewardGem > 0 || resolvedBadgeTitle) {
            await tx.studentProfile.update({
              where: { id: user.student_profile.id },
              data: {
                ...(rewardLightning > 0
                  ? { exam_points: { increment: rewardLightning } }
                  : {}),
                ...(rewardGem > 0 ? { points: { increment: rewardGem } } : {}),
                ...(resolvedBadgeTitle
                  ? { equipped_frame: resolvedBadgeTitle }
                  : {}),
              },
            });
          }
          if (rewardLightning > 0) {
            const before = user.student_profile.exam_points ?? 0;
            await tx.examPointLog.create({
              data: {
                student_id: user.student_profile.id,
                action_type: 'ACHIEVEMENT_REWARD',
                points_before: before,
                points_delta: rewardLightning,
                points_after: before + rewardLightning,
                note: `Quản trị viên trao tặng ${ach.title} (+${rewardLightning} Tia Sáng ✨)`,
              },
            });
          }
        }
      });

      const rewardLabel = formatRewardLabel(rewardLightning, rewardGem);
      await this.notificationsService
        .createForUser({
          userId,
          type: 'success',
          category: 'REWARD',
          title: `Quản trị viên đã trao tặng thành tựu: ${ach.title} ${ach.icon}`,
          message: `Bạn vừa được trao tặng "${ach.title}" (${rewardLabel})!`,
          link: '/student/achievements',
        })
        .catch(() => { });

      return { success: true };
    } catch (err: unknown) {
      if (
        err instanceof NotFoundException ||
        err instanceof BadRequestException
      ) {
        throw err;
      }
      this.logger.warn(
        `[awardAchievement] DB offline fallback: ${getErrorMessage(err)}`,
      );
      const targetAch = Array.from(this.mockAchievements.values()).find(
        (a) => a.id === achievementId || a.code === achievementId,
      );
      if (!targetAch) {
        throw new NotFoundException('Không tìm thấy thành tựu');
      }

      const alreadyHas = this.mockUserAchievements.some(
        (u) => u.user_id === userId && u.achievement_id === targetAch.id,
      );
      if (alreadyHas) {
        throw new BadRequestException('Học sinh này đã sở hữu thành tựu này');
      }

      const tierConfig = FIVE_TIERS_CONFIG[targetAch.code];
      const parsedReward = parseRewardConfig(
        targetAch.reward_type || tierConfig?.reward_type,
        targetAch.reward_value ?? tierConfig?.reward_value ?? 0,
      );
      const { rewardType, rewardValue, rewardLightning, rewardGem } =
        parsedReward;
      const now = new Date();

      this.mockUserAchievements.unshift({
        id: `ua-${Date.now()}`,
        user_id: userId,
        user: {
          id: userId,
          fullname: `Học sinh (${userId})`,
          email: '',
          avatar_url: null,
          role: 'USER',
        },
        achievement_id: targetAch.id,
        achievement: {
          id: targetAch.id,
          code: targetAch.code,
          title: targetAch.title,
          icon: targetAch.icon,
          category: targetAch.category,
          reward_type: rewardType,
          reward_value: rewardValue,
        },
        progress: 100,
        unlocked_at: now,
      });

      let ledger = this.offlineRewardLedger.get(userId);
      if (!ledger) {
        ledger = { lightning: 0, diamonds: 0, highestTitle: null, logs: [] };
        this.offlineRewardLedger.set(userId, ledger);
      }
      if (rewardLightning > 0) {
        const before = 9 + ledger.lightning;
        ledger.lightning += rewardLightning;
        ledger.logs.unshift({
          id: `ach-award-${Date.now()}`,
          actionType: 'ACHIEVEMENT_REWARD',
          examLevel: null,
          examTitle: targetAch.title,
          examScore: null,
          pointsBefore: before,
          pointsDelta: rewardLightning,
          pointsAfter: 9 + ledger.lightning,
          note: `Quản trị viên trao tặng ${targetAch.title} (+${rewardLightning} Tia Sáng ✨)`,
          createdAt: now.toISOString(),
        });
      }
      if (rewardGem > 0) {
        ledger.diamonds += rewardGem;
      }
      const resolvedBadgeTitle =
        this.resolveBadgeTitle(targetAch.code, targetAch.badge_title) || null;
      if (resolvedBadgeTitle) {
        if (tierConfig?.badge_title || !ledger.highestTitle) {
          ledger.highestTitle = resolvedBadgeTitle;
        }
      }
      this.persistOfflineStoreToDisk();

      const rewardLabel = formatRewardLabel(rewardLightning, rewardGem);
      await this.notificationsService
        .createForUser({
          userId,
          type: 'success',
          category: 'REWARD',
          title: `Quản trị viên đã trao tặng thành tựu: ${targetAch.title} ${targetAch.icon}`,
          message: `Bạn vừa được trao tặng "${targetAch.title}" (${rewardLabel})!`,
          link: '/student/achievements',
        })
        .catch(() => { });

      return { success: true };
    }
  }

  /**
   * Trả về huy hiệu cao nhất mà từng user đang sở hữu (phục vụ gắn huy hiệu lên bài đăng & bình luận Diễn đàn).
   * Ưu tiên 5 cấp bậc TIER cao nhất (Huyền Thoại > Bạch Kim > Vàng > Bạc > Đồng), sau đó mới tới thành tựu mở khóa gần nhất.
   */
  async getHighestBadgeForUsers(
    userIds: string[],
  ): Promise<Map<string, UserAchievementBadge>> {
    const result = new Map<string, UserAchievementBadge>();
    const uniqueIds = Array.from(
      new Set(userIds.map((id) => String(id || '').trim()).filter(Boolean)),
    );
    if (uniqueIds.length === 0) return result;

    const pickBetterBadge = (
      current:
        (UserAchievementBadge & { hasExplicitTitle?: boolean }) | undefined,
      candidate: UserAchievementBadge & { hasExplicitTitle?: boolean },
    ): UserAchievementBadge & { hasExplicitTitle?: boolean } => {
      if (!current) return candidate;
      const curRank =
        TIER_PRIORITY[current.code] || (current.hasExplicitTitle ? 0.5 : 0);
      const nextRank =
        TIER_PRIORITY[candidate.code] || (candidate.hasExplicitTitle ? 0.5 : 0);
      if (nextRank > curRank) return candidate;
      return current;
    };

    try {
      const rows = await this.prisma.userAchievement.findMany({
        where: { user_id: { in: uniqueIds } },
        orderBy: { unlocked_at: 'desc' },
        include: {
          achievement: {
            select: {
              code: true,
              title: true,
              icon: true,
              category: true,
              is_active: true,
            },
          },
        },
      });

      const ranked = new Map<
        string,
        UserAchievementBadge & { hasExplicitTitle?: boolean }
      >();
      for (const row of rows) {
        if (!row.achievement || row.achievement.is_active === false) continue;
        const tierDef = FIVE_TIERS_CONFIG[row.achievement.code];
        const storedAch = this.mockAchievements.get(row.achievement.code);
        const explicitTitle =
          storedAch?.badge_title || tierDef?.badge_title || null;
        const candidate: UserAchievementBadge & {
          hasExplicitTitle?: boolean;
        } = {
          code: row.achievement.code,
          title: row.achievement.title,
          icon: row.achievement.icon || '🏆',
          badgeTitle: explicitTitle || row.achievement.title,
          category: row.achievement.category,
          hasExplicitTitle: Boolean(explicitTitle),
        };
        ranked.set(
          row.user_id,
          pickBetterBadge(ranked.get(row.user_id), candidate),
        );
      }

      for (const [uid, badge] of ranked.entries()) {
        result.set(uid, {
          code: badge.code,
          title: badge.title,
          icon: badge.icon,
          badgeTitle: badge.badgeTitle,
          category: badge.category,
        });
      }

      return result;
    } catch {
      const ranked = new Map<
        string,
        UserAchievementBadge & { hasExplicitTitle?: boolean }
      >();
      for (const ua of this.mockUserAchievements) {
        if (!uniqueIds.includes(ua.user_id) || !ua.achievement) continue;
        const storedAch = this.mockAchievements.get(ua.achievement.code);
        if (!storedAch || !storedAch.is_active) continue;
        const tierDef = FIVE_TIERS_CONFIG[ua.achievement.code];
        const explicitTitle =
          storedAch.badge_title || tierDef?.badge_title || null;
        const candidate: UserAchievementBadge & {
          hasExplicitTitle?: boolean;
        } = {
          code: ua.achievement.code,
          title: storedAch.title || ua.achievement.title,
          icon: storedAch.icon || ua.achievement.icon || '🏆',
          badgeTitle: explicitTitle || storedAch.title || ua.achievement.title,
          category: storedAch.category || ua.achievement.category,
          hasExplicitTitle: Boolean(explicitTitle),
        };
        ranked.set(
          ua.user_id,
          pickBetterBadge(ranked.get(ua.user_id), candidate),
        );
      }
      for (const [uid, badge] of ranked.entries()) {
        result.set(uid, {
          code: badge.code,
          title: badge.title,
          icon: badge.icon,
          badgeTitle: badge.badgeTitle,
          category: badge.category,
        });
      }
      return result;
    }
  }
}
