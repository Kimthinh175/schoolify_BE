export type PaidPackageTier = 'STUDENT_50K' | 'STUDENT_100K';
export type PackageTier = 'FREE' | PaidPackageTier;

export interface QueuedPackageItem {
  tier: PaidPackageTier;
  /** Số mili-giây còn lại được bảo lưu (null = vĩnh viễn) */
  remaining_ms: number | null;
  /** Tên gói hiển thị cho người dùng */
  package_name: string;
  /** Thời điểm tạm dừng / đưa vào hàng chờ (ISO string) */
  paused_at: string;
}

export interface ReconciledSubscriptionState {
  changed: boolean;
  promotedFromQueue: boolean;
  active_package: PackageTier;
  package_expires_at: Date | null;
  queued_packages: QueuedPackageItem[];
}

export type PurchaseApplyMode =
  | 'ACTIVATED'
  | 'EXTENDED'
  | 'UPGRADED_AND_PAUSED_PREV'
  | 'QUEUED';

export interface AppliedPurchaseResult {
  mode: PurchaseApplyMode;
  active_package: PackageTier;
  package_expires_at: Date | null;
  queued_packages: QueuedPackageItem[];
  pausedPrevDays: number | null;
  purchasedTier: PaidPackageTier;
  durationDays: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function getPackageRank(tier?: string | null): number {
  const t = String(tier || 'FREE').toUpperCase();
  if (t === 'STUDENT_100K') return 2;
  if (t === 'STUDENT_50K') return 1;
  return 0;
}

export function getPackageDisplayName(tier?: string | null): string {
  const t = String(tier || 'FREE').toUpperCase();
  if (t === 'STUDENT_100K') return 'Gói Thủ Khoa VIP';
  if (t === 'STUDENT_50K') return 'Gói Bứt Phá';
  return 'Tân Binh (Miễn Phí)';
}

function isPaidTier(tier: string): tier is PaidPackageTier {
  return tier === 'STUDENT_50K' || tier === 'STUDENT_100K';
}

function addDurationMs(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return null;
  return Math.max(0, a) + Math.max(0, b);
}

export function normalizeQueuedPackages(raw: unknown): QueuedPackageItem[] {
  if (!Array.isArray(raw)) return [];
  const merged = new Map<PaidPackageTier, QueuedPackageItem>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, any>;
    const tierRaw = String(rec.tier || '').toUpperCase();
    if (!isPaidTier(tierRaw)) continue;

    const rem =
      rec.remaining_ms === null
        ? null
        : typeof rec.remaining_ms === 'number' && Number.isFinite(rec.remaining_ms)
          ? Math.max(0, Math.round(rec.remaining_ms))
          : 0;
    if (rem !== null && rem <= 0) continue;

    const existing = merged.get(tierRaw);
    if (existing) {
      existing.remaining_ms = addDurationMs(existing.remaining_ms, rem);
    } else {
      merged.set(tierRaw, {
        tier: tierRaw,
        remaining_ms: rem,
        package_name: String(rec.package_name || getPackageDisplayName(tierRaw)),
        paused_at:
          typeof rec.paused_at === 'string' && rec.paused_at
            ? rec.paused_at
            : new Date().toISOString(),
      });
    }
  }

  return Array.from(merged.values()).sort(
    (a, b) => getPackageRank(b.tier) - getPackageRank(a.tier),
  );
}

/**
 * Kiểm tra xem gói đang kích hoạt đã hết hạn chưa.
 * Nếu đã hết hạn, tự động đôn gói đang bảo lưu có hạng cao nhất lên chạy tiếp.
 */
export function reconcileActiveSubscription(
  profile: {
    active_package?: string | null;
    package_expires_at?: Date | string | null;
    queued_packages?: unknown;
  } | null | undefined,
  nowMs: number = Date.now(),
): ReconciledSubscriptionState {
  const rawActive = String(profile?.active_package || 'FREE').toUpperCase();
  let activePackage: PackageTier = isPaidTier(rawActive) ? rawActive : 'FREE';
  let expiresAt: Date | null = profile?.package_expires_at
    ? new Date(profile.package_expires_at)
    : null;
  if (expiresAt && isNaN(expiresAt.getTime())) {
    expiresAt = null;
  }
  const queue = normalizeQueuedPackages(profile?.queued_packages);

  let changed = false;
  let promotedFromQueue = false;

  // Vòng lặp nối tiếp chặt theo mốc hết hạn thực tế (anchor = expiresAt của gói vừa hết hạn):
  // VD: VIP hết hạn cách đây 5 ngày, Pro bảo lưu 20 ngày -> Pro bắt đầu nối tiếp từ ngày VIP hết hạn (còn 15 ngày).
  // Nếu quá luôn cả 20 ngày -> tự trượt về gói kế tiếp hoặc FREE.
  while (
    (activePackage !== 'FREE' && expiresAt !== null && expiresAt.getTime() <= nowMs) ||
    (activePackage === 'FREE' && queue.length > 0)
  ) {
    changed = true;
    const anchorMs =
      activePackage !== 'FREE' && expiresAt !== null ? expiresAt.getTime() : nowMs;

    if (queue.length > 0) {
      const next = queue.shift()!;
      activePackage = next.tier;
      expiresAt =
        next.remaining_ms === null ? null : new Date(anchorMs + next.remaining_ms);
      promotedFromQueue = true;
    } else {
      activePackage = 'FREE';
      expiresAt = null;
      promotedFromQueue = false;
      break;
    }
  }

  return {
    changed,
    promotedFromQueue,
    active_package: activePackage,
    package_expires_at: expiresAt,
    queued_packages: queue,
  };
}

/**
 * Đối soát gói hết hạn và LUÔN ưu tiên kích hoạt gói có hạng cao nhất đang sở hữu
 * (VD: có cả Thủ Khoa VIP 100K và Bứt Phá 50K -> luôn chạy VIP 100K, bảo lưu 50K vào hàng chờ).
 */
export function reconcileSubscriptionWithHighestPriority(
  profile: {
    active_package?: string | null;
    package_expires_at?: Date | string | null;
    queued_packages?: unknown;
  } | null | undefined,
  nowMs: number = Date.now(),
): ReconciledSubscriptionState {
  const base = reconcileActiveSubscription(profile, nowMs);
  const activeRank = getPackageRank(base.active_package);
  const highestQueued = base.queued_packages[0];

  if (highestQueued && getPackageRank(highestQueued.tier) > activeRank) {
    const restQueue: QueuedPackageItem[] = base.queued_packages.slice(1);
    if (
      base.active_package === 'STUDENT_50K' ||
      base.active_package === 'STUDENT_100K'
    ) {
      const prevRemainingMs =
        base.package_expires_at === null
          ? null
          : Math.max(0, base.package_expires_at.getTime() - nowMs);
      if (prevRemainingMs === null || prevRemainingMs > 0) {
        restQueue.push({
          tier: base.active_package as PaidPackageTier,
          remaining_ms: prevRemainingMs,
          package_name: getPackageDisplayName(base.active_package),
          paused_at: new Date(nowMs).toISOString(),
        });
      }
    }

    const nextExpiresAt =
      highestQueued.remaining_ms === null
        ? null
        : new Date(nowMs + Math.max(0, highestQueued.remaining_ms));

    return {
      changed: true,
      promotedFromQueue: true,
      active_package: highestQueued.tier,
      package_expires_at: nextExpiresAt,
      queued_packages: normalizeQueuedPackages(restQueue),
    };
  }

  return base;
}

/**
 * Áp dụng gói mới mua theo cơ chế Ưu tiên gói cao + Bảo lưu gói thấp (Pause & Resume):
 * - Cùng hạng: cộng dồn thẳng vào hạn dùng của hạng đó.
 * - Cao hơn hạng đang chạy (VD: Pro -> VIP): bảo lưu phần còn lại của Pro vào hàng chờ, chạy VIP ngay.
 * - Thấp hơn hạng đang chạy (VD: đang VIP mua thêm Pro): giữ VIP chạy, xếp Pro vào hàng chờ bảo lưu.
 */
export function applyPurchasedSubscription(
  profile: {
    active_package?: string | null;
    package_expires_at?: Date | string | null;
    queued_packages?: unknown;
  } | null | undefined,
  purchasedTier: PaidPackageTier,
  durationDays: number | null,
  packageName?: string | null,
  nowMs: number = Date.now(),
): AppliedPurchaseResult {
  const reconciled = reconcileActiveSubscription(profile, nowMs);
  const currentActive = reconciled.active_package;
  const currentExpires = reconciled.package_expires_at;
  const queue = [...reconciled.queued_packages];

  const purchasedMs: number | null =
    durationDays === null ? null : Math.max(1, durationDays) * DAY_MS;
  const displayName = packageName?.trim() || getPackageDisplayName(purchasedTier);
  const nowIso = new Date(nowMs).toISOString();

  const upsertQueue = (tier: PaidPackageTier, addMs: number | null, label: string) => {
    const idx = queue.findIndex((q) => q.tier === tier);
    if (idx >= 0) {
      queue[idx] = {
        ...queue[idx],
        remaining_ms: addDurationMs(queue[idx].remaining_ms, addMs),
        package_name: label || queue[idx].package_name,
        paused_at: nowIso,
      };
    } else {
      queue.push({
        tier,
        remaining_ms: addMs,
        package_name: label || getPackageDisplayName(tier),
        paused_at: nowIso,
      });
    }
    queue.sort((a, b) => getPackageRank(b.tier) - getPackageRank(a.tier));
  };

  const popQueuedForTier = (tier: PaidPackageTier): number | null | undefined => {
    const idx = queue.findIndex((q) => q.tier === tier);
    if (idx < 0) return undefined;
    const [removed] = queue.splice(idx, 1);
    return removed.remaining_ms;
  };

  // TH1: Đang FREE -> kích hoạt ngay (cộng luôn nếu từng có thời gian bảo lưu cùng hạng)
  if (currentActive === 'FREE') {
    const bankedMs = popQueuedForTier(purchasedTier);
    const totalMs = bankedMs !== undefined ? addDurationMs(purchasedMs, bankedMs) : purchasedMs;
    return {
      mode: 'ACTIVATED',
      active_package: purchasedTier,
      package_expires_at: totalMs === null ? null : new Date(nowMs + totalMs),
      queued_packages: queue,
      pausedPrevDays: null,
      purchasedTier,
      durationDays,
    };
  }

  // TH2: Gia hạn cùng hạng -> cộng dồn 100% thời gian
  if (currentActive === purchasedTier) {
    const isCurrentLifetime = currentExpires === null;
    const bankedMs = popQueuedForTier(purchasedTier);
    let nextExpires: Date | null;
    if (isCurrentLifetime || purchasedMs === null || bankedMs === null) {
      nextExpires = null;
    } else {
      const baseMs = Math.max(nowMs, currentExpires.getTime());
      nextExpires = new Date(baseMs + purchasedMs + (bankedMs ?? 0));
    }
    return {
      mode: 'EXTENDED',
      active_package: purchasedTier,
      package_expires_at: nextExpires,
      queued_packages: queue,
      pausedPrevDays: null,
      purchasedTier,
      durationDays,
    };
  }

  // TH3: Nâng cấp lên hạng cao hơn (VD: Pro -> VIP) -> bảo lưu nguyên vẹn thời gian còn lại của Pro, chạy VIP ngay
  if (getPackageRank(purchasedTier) > getPackageRank(currentActive)) {
    const prevRemainingMs: number | null =
      currentExpires === null ? null : Math.max(0, currentExpires.getTime() - nowMs);
    let pausedPrevDays: number | null = null;

    if (prevRemainingMs === null || prevRemainingMs > 0) {
      upsertQueue(currentActive, prevRemainingMs, getPackageDisplayName(currentActive));
      pausedPrevDays =
        prevRemainingMs === null ? null : Math.max(1, Math.ceil(prevRemainingMs / DAY_MS));
    }

    const bankedTargetMs = popQueuedForTier(purchasedTier);
    const totalTargetMs =
      bankedTargetMs !== undefined ? addDurationMs(purchasedMs, bankedTargetMs) : purchasedMs;

    return {
      mode: 'UPGRADED_AND_PAUSED_PREV',
      active_package: purchasedTier,
      package_expires_at: totalTargetMs === null ? null : new Date(nowMs + totalTargetMs),
      queued_packages: queue,
      pausedPrevDays,
      purchasedTier,
      durationDays,
    };
  }

  // TH4: Đang dùng hạng cao hơn (VD: VIP) mà mua thêm hạng thấp hơn (Pro) -> giữ VIP chạy, xếp Pro vào hàng chờ bảo lưu
  upsertQueue(purchasedTier, purchasedMs, displayName);
  return {
    mode: 'QUEUED',
    active_package: currentActive,
    package_expires_at: currentExpires,
    queued_packages: queue,
    pausedPrevDays: null,
    purchasedTier,
    durationDays,
  };
}
