import { HttpException, HttpStatus } from '@nestjs/common';
import { normalizeVietnamesePhone } from './firebase-token.verifier';

export const OTP_COOLDOWN_SECONDS = 30;
export const OTP_MAX_SENDS_BEFORE_LOCK = 2;
export const OTP_LOCKOUT_SECONDS = 10 * 60; // 10 phút = 600 giây
export const OTP_IP_MAX_SENDS_PER_WINDOW = 6; // Tối đa 6 lượt / 10 phút / 1 IP (chống quét nhiều SĐT)

interface PhoneRateRecord {
  count: number;
  windowStartMs: number;
  blockedUntilMs: number;
}

interface IpRateRecord {
  timestamps: number[];
}

export interface OtpRateLimitResult {
  allowed: true;
  phone: string;
  attempt: number;
  maxAttempts: number;
  nextCooldownSeconds: number;
  lockedForTenMinutes: boolean;
}

export class OtpRateLimiter {
  private readonly phoneRecords = new Map<string, PhoneRateRecord>();
  private readonly ipRecords = new Map<string, IpRateRecord>();

  /**
   * Kiểm tra & ghi nhận 1 lượt gửi SMS OTP:
   * - Lần 1: cho phép -> sau khi gửi phải đợi 30s.
   * - Lần 2 (sau >= 30s): cho phép -> đạt ngưỡng 2 lần nên khóa gửi lại 10 phút (600s).
   * - Nếu cố gửi trong thời gian đợi 30s hoặc đã quá 2 lần trong 10 phút -> ném 429 Too Many Requests kèm retryAfterSeconds.
   */
  checkAndConsume(rawPhone: string, clientIp?: string, nowMs = Date.now()): OtpRateLimitResult {
    const cleaned = String(rawPhone || '').replace(/[\s.-]/g, '').trim();
    if (!/^(\+84|84|0)[0-9]{8,10}$/.test(cleaned) && !/^\+[1-9][0-9]{7,14}$/.test(cleaned)) {
      throw new HttpException(
        {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Số điện thoại không hợp lệ (VD: 0987654321).',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const { e164Phone, localPhone } = normalizeVietnamesePhone(cleaned);
    const lockoutMs = OTP_LOCKOUT_SECONDS * 1000;
    const cooldownMs = OTP_COOLDOWN_SECONDS * 1000;

    // 1. Dọn nhẹ bản ghi hết hạn để không phình RAM
    if (this.phoneRecords.size > 5000) {
      for (const [k, rec] of this.phoneRecords.entries()) {
        if (nowMs - rec.windowStartMs > lockoutMs && nowMs >= rec.blockedUntilMs) {
          this.phoneRecords.delete(k);
        }
      }
    }

    // 2. Kiểm tra giới hạn theo SĐT
    let rec = this.phoneRecords.get(e164Phone);
    if (rec) {
      if (nowMs < rec.blockedUntilMs) {
        const retryAfterSeconds = Math.max(1, Math.ceil((rec.blockedUntilMs - nowMs) / 1000));
        const isLocked = rec.count >= OTP_MAX_SENDS_BEFORE_LOCK;
        const msg = isLocked
          ? `Bạn đã gửi mã OTP quá ${OTP_MAX_SENDS_BEFORE_LOCK} lần. Vui lòng đợi ${this.formatWaitText(retryAfterSeconds)} rồi thử lại.`
          : `Vui lòng đợi ${retryAfterSeconds} giây trước khi gửi lại mã OTP.`;
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            allowed: false,
            message: msg,
            retryAfterSeconds,
            attemptsUsed: rec.count,
            maxAttempts: OTP_MAX_SENDS_BEFORE_LOCK,
            locked: isLocked,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // Hết thời gian khóa 10 phút hoặc qua cửa sổ 10 phút -> reset chu kỳ mới
      if (rec.count >= OTP_MAX_SENDS_BEFORE_LOCK || nowMs - rec.windowStartMs >= lockoutMs) {
        rec = undefined;
        this.phoneRecords.delete(e164Phone);
      }
    }

    // 3. Kiểm tra khiên chống spam theo IP (chống đổi nhiều SĐT liên tục trên cùng 1 máy)
    const cleanIp = String(clientIp || '').trim();
    if (cleanIp && cleanIp !== 'unknown') {
      const ipRec = this.ipRecords.get(cleanIp) || { timestamps: [] };
      ipRec.timestamps = ipRec.timestamps.filter((ts) => nowMs - ts < lockoutMs);
      if (ipRec.timestamps.length >= OTP_IP_MAX_SENDS_PER_WINDOW) {
        const oldest = ipRec.timestamps[0];
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest + lockoutMs - nowMs) / 1000));
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            allowed: false,
            message: `Thiết bị của bạn đã yêu cầu gửi OTP quá nhiều lần. Vui lòng đợi ${this.formatWaitText(retryAfterSeconds)} rồi thử lại.`,
            retryAfterSeconds,
            locked: true,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      ipRec.timestamps.push(nowMs);
      this.ipRecords.set(cleanIp, ipRec);
    }

    // 4. Ghi nhận lượt gửi hợp lệ
    const nextCount = rec ? rec.count + 1 : 1;
    const windowStartMs = rec ? rec.windowStartMs : nowMs;
    const reachedLimit = nextCount >= OTP_MAX_SENDS_BEFORE_LOCK;
    const nextCooldownSeconds = reachedLimit ? OTP_LOCKOUT_SECONDS : OTP_COOLDOWN_SECONDS;

    this.phoneRecords.set(e164Phone, {
      count: nextCount,
      windowStartMs,
      blockedUntilMs: nowMs + (reachedLimit ? lockoutMs : cooldownMs),
    });

    return {
      allowed: true,
      phone: localPhone,
      attempt: nextCount,
      maxAttempts: OTP_MAX_SENDS_BEFORE_LOCK,
      nextCooldownSeconds,
      lockedForTenMinutes: reachedLimit,
    };
  }

  private formatWaitText(seconds: number): string {
    if (seconds < 60) return `${seconds} giây`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${mins} phút ${secs} giây` : `${mins} phút`;
  }
}
