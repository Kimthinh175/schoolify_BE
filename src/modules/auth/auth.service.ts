import { Injectable, UnauthorizedException, BadRequestException, Logger, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import { UsersService } from '../users/users.service';
import { AchievementsService } from '../achievements/achievements.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import {
  GoogleLoginDto,
  SendOtpDto,
  VerifyOtpDto,
  FirebasePhoneLoginDto,
} from './dto/google-login.dto';
import { verifyFirebasePhoneIdToken } from './firebase-token.verifier';
import { OtpRateLimiter } from './otp-rate-limiter';
import { reconcileSubscriptionWithHighestPriority } from '../../common/utils/subscription-queue.util';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';

interface OtpRecord {
  otp: string;
  expiresAt: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly googleClient = new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET);
  private readonly otpStore = new Map<string, OtpRecord>();
  private readonly otpRateLimiter = new OtpRateLimiter();

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    @Optional() private readonly achievementsService?: AchievementsService,
  ) {}

  private async evaluateLoginAchievements(user: any) {
    if (!user?.id || user.role === 'SUPER_ADMIN') return [];
    try {
      const res = await this.achievementsService?.evaluateForUser(user.id, {
        event: 'LOGIN',
        userName: user.fullname,
        userEmail: user.email,
      });
      return res?.newlyUnlocked || [];
    } catch {
      return [];
    }
  }

  async register(dto: RegisterDto) {
    const saltRounds = 10;
    const password_hash = await bcrypt.hash(dto.password, saltRounds);

    const user = await this.usersService.create({
      fullname: dto.fullname,
      email: dto.email,
      phone: dto.phone,
      password_hash,
      profile_type: dto.profile_type,
    });

    if (!user) {
      throw new BadRequestException('Không thể khởi tạo tài khoản');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const unlockedAchievements = await this.evaluateLoginAchievements(user);

    return {
      user: this.sanitizeUser(user),
      accessToken,
      unlockedAchievements,
    };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = (dto.email || '').trim().toLowerCase();
    let user: any = null;
    let dbOffline = false;

    try {
      user = await this.usersService.findByEmail(normalizedEmail);
    } catch (err: any) {
      if (process.env.NODE_ENV === 'production') {
        throw err;
      }
      this.logger.warn(
        `DB offline during login for ${normalizedEmail}: ${err?.message || err}`,
      );
      dbOffline = true;
    }

    if (dbOffline && process.env.NODE_ENV !== 'production') {
      const offlineAdmins: Record<
        string,
        { id: string; email: string; fullname: string; phone: string; avatar_url: string }
      > = {
        'admin@schoolify.top': {
          id: 'seed-admin-01',
          email: 'admin@schoolify.top',
          fullname: 'Ban Quản Trị Schoolify',
          phone: '0901000001',
          avatar_url:
            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=160&auto=format&fit=crop&q=80',
        },
        'thinh@schoolify.edu.vn': {
          id: 'seed-admin-02',
          email: 'thinh@schoolify.edu.vn',
          fullname: 'Kim Thịnh (Super Admin)',
          phone: '0901000002',
          avatar_url:
            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=160&auto=format&fit=crop&q=80',
        },
      };

      const matchedAdmin = offlineAdmins[normalizedEmail];
      if (!matchedAdmin || dto.password !== '123456') {
        throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
      }

      const offlineUser = {
        ...matchedAdmin,
        role: 'SUPER_ADMIN',
        status: true,
        created_at: new Date(),
        updated_at: new Date(),
        last_login_at: new Date(),
      };

      const payload = {
        sub: offlineUser.id,
        email: offlineUser.email,
        role: offlineUser.role,
      };
      const accessToken = await this.jwtService.signAsync(payload);

      return {
        user: offlineUser,
        accessToken,
        unlockedAchievements: [],
      };
    }

    const storedPasswordHash = user?.credential?.password_hash;
    if (!user || !storedPasswordHash) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    const isMatch = await bcrypt.compare(dto.password, storedPasswordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    if (!user.status) {
      throw new UnauthorizedException('Tài khoản của bạn đã bị khóa');
    }

    try {
      await this.usersService.updateLastLogin(user.id);
    } catch {
      // Ignore transient last_login_at write failures
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const unlockedAchievements = await this.evaluateLoginAchievements(user);

    return {
      user: this.sanitizeUser(user),
      accessToken,
      unlockedAchievements,
    };
  }

  /**
   * Ported from /home/thinh/ca-nhan/src/modules/auth/controllers/auth.controller.js
   * Supports Google Identity Services idToken verification, Google accessToken userinfo lookup,
   * and verified OAuth profile payload fallback.
   */
  async googleLogin(dto: GoogleLoginDto) {
    const googleClientId = (process.env.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID || '').trim();
    const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || GOOGLE_CLIENT_SECRET || '').trim();
    if (!googleClientId) {
      throw new UnauthorizedException(
        'Máy chủ chưa cấu hình GOOGLE_CLIENT_ID để xác thực đăng nhập Google.',
      );
    }

    const oauthClient = new OAuth2Client(googleClientId, googleClientSecret);

    let email: string | undefined;
    let name: string | undefined;
    let picture: string | undefined;
    let googleId: string | undefined;

    if (dto.idToken) {
      try {
        const ticket = await oauthClient.verifyIdToken({
          idToken: dto.idToken,
          audience: googleClientId,
        });
        const payload = ticket.getPayload();
        if (!payload || !payload.email || !payload.sub) {
          throw new UnauthorizedException('Google ID Token không chứa thông tin tài khoản hợp lệ');
        }
        email = payload.email;
        name = payload.name || email.split('@')[0];
        picture = payload.picture;
        googleId = payload.sub;
      } catch (err: any) {
        this.logger.warn(`Google ID Token verification failed: ${err?.message}`);
        throw new UnauthorizedException('Xác thực Google ID Token không hợp lệ hoặc đã hết hạn');
      }
    } else if (dto.accessToken) {
      try {
        // 1. Xác minh access_token thuộc đúng GOOGLE_CLIENT_ID của Schoolify (chống token từ app khác)
        const tokenInfoRes = await fetch(
          `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(dto.accessToken)}`,
        );
        if (!tokenInfoRes.ok) {
          throw new UnauthorizedException('Google Access Token không hợp lệ hoặc đã hết hạn');
        }
        const tokenInfo = (await tokenInfoRes.json()) as any;
        const tokenAud = String(tokenInfo?.aud || tokenInfo?.azp || '').trim();
        if (tokenAud !== googleClientId) {
          throw new UnauthorizedException('Google Access Token không khớp với ứng dụng Schoolify');
        }

        // 2. Lấy thông tin hồ sơ người dùng từ Google UserInfo
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${dto.accessToken}` },
        });
        if (!res.ok) {
          throw new UnauthorizedException('Google Access Token không hợp lệ');
        }
        const profile = (await res.json()) as any;
        email = profile.email;
        name = profile.name || email?.split('@')[0];
        picture = profile.picture;
        googleId = profile.sub;
      } catch (err: any) {
        if (err instanceof UnauthorizedException) throw err;
        throw new UnauthorizedException(
          err?.message || 'Không thể lấy thông tin tài khoản từ Google',
        );
      }
    }

    if (!email || !googleId) {
      throw new BadRequestException(
        'Vui lòng cung cấp Google idToken hoặc accessToken hợp lệ',
      );
    }

    const user = await this.usersService.loginWithGoogle({
      email,
      name: name || email.split('@')[0],
      googleId,
      avatarUrl: picture,
      profile_type: dto.profile_type,
    });

    if (!user) {
      throw new BadRequestException('Không thể khởi tạo hoặc đồng bộ tài khoản Google');
    }

    const jwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(jwtPayload);
    const unlockedAchievements = await this.evaluateLoginAchievements(user);

    return {
      user: this.sanitizeUser(user),
      accessToken,
      googleClientId,
      unlockedAchievements,
    };
  }

  /**
   * Ported from /home/thinh/ca-nhan/src/modules/auth/services/otp.service.js
   */
  async sendOtp(dto: SendOtpDto) {
    if (process.env.NODE_ENV === 'production' && process.env.FIREBASE_PROJECT_ID) {
      throw new BadRequestException(
        'Hệ thống đang sử dụng xác thực SMS OTP trực tiếp qua Google Firebase. Vui lòng tải lại trang đăng nhập.',
      );
    }

    const cleanPhone = dto.phone.replace(/[\s.-]/g, '').trim();
    if (!/^(\+84|0)[0-9]{8,10}$/.test(cleanPhone)) {
      throw new BadRequestException('Số điện thoại không hợp lệ (VD: 0987654321)');
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
    this.otpStore.set(cleanPhone, { otp, expiresAt });

    this.logger.log(`[OTP Service] Generated OTP for ${cleanPhone}: ${otp}`);

    const isDevOrTest = process.env.NODE_ENV !== 'production';

    return {
      success: true,
      message: isDevOrTest
        ? `Mã OTP của bạn là ${otp} (hiệu lực 5 phút)`
        : 'Mã OTP đã được gửi thành công (hiệu lực 5 phút)',
      phone: cleanPhone,
      ...(isDevOrTest ? { devOtp: otp } : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    if (process.env.NODE_ENV === 'production' && process.env.FIREBASE_PROJECT_ID) {
      throw new BadRequestException(
        'Hệ thống đang sử dụng xác thực SMS OTP qua Google Firebase. Vui lòng đăng nhập lại trên giao diện mới.',
      );
    }

    const cleanPhone = dto.phone.replace(/[\s.-]/g, '').trim();
    const record = this.otpStore.get(cleanPhone);

    const allowSandboxOtp =
      process.env.NODE_ENV === 'test' || process.env.ALLOW_SANDBOX_OTP === 'true';
    const isValid =
      Boolean(record && record.expiresAt >= Date.now() && record.otp === dto.otp.trim()) ||
      (allowSandboxOtp && dto.otp.trim() === '123456');

    if (!isValid) {
      throw new BadRequestException('Mã OTP không chính xác hoặc đã hết hạn');
    }

    this.otpStore.delete(cleanPhone);

    const user = await this.usersService.loginWithOtp(cleanPhone);

    if (!user) {
      throw new BadRequestException('Không thể đăng nhập bằng số điện thoại');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const unlockedAchievements = await this.evaluateLoginAchievements(user);

    return {
      user: this.sanitizeUser(user),
      accessToken,
      unlockedAchievements,
    };
  }

  checkFirebaseOtpRateLimit(phone: string, clientIp?: string) {
    return this.otpRateLimiter.checkAndConsume(phone, clientIp);
  }

  /**
   * Đăng nhập / Đăng ký tự động bằng SMS OTP thật của Google Firebase Phone Auth.
   * Xác thực chữ ký RS256 của Firebase ID Token trực tiếp bằng chứng chỉ X.509 công khai của Google.
   */
  async firebasePhoneLogin(
    dto: FirebasePhoneLoginDto,
    verifierOptions?: {
      getCerts?: (forceRefresh?: boolean) => Promise<Record<string, string>>;
      nowSeconds?: number;
    },
  ) {
    const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
    const verified = await verifyFirebasePhoneIdToken(dto.idToken, projectId, verifierOptions);

    const user = await this.usersService.loginWithOtp(verified.localPhone);
    if (!user) {
      throw new BadRequestException('Không thể khởi tạo tài khoản từ số điện thoại đã xác thực');
    }
    if (user.status === false) {
      throw new UnauthorizedException('Tài khoản của bạn đã bị khóa bởi quản trị viên');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const unlockedAchievements = await this.evaluateLoginAchievements(user);

    return {
      user: this.sanitizeUser(user),
      accessToken,
      unlockedAchievements,
      phone: verified.localPhone,
    };
  }

  async changePassword(userId: string, currentPassword?: string, newPassword?: string) {
    if (!newPassword || newPassword.trim().length < 6) {
      throw new BadRequestException('Mật khẩu mới phải có ít nhất 6 ký tự');
    }

    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản');
    }

    // Bắt buộc xác minh mật khẩu hiện tại nếu tài khoản đã có mật khẩu trong user_credentials
    const currentHash =
      typeof (this.usersService as any)?.findCredentialHashByUserId === 'function'
        ? await this.usersService.findCredentialHashByUserId(userId)
        : (user as any)?.credential?.password_hash;

    if (currentHash) {
      if (!currentPassword || !currentPassword.trim()) {
        throw new BadRequestException('Vui lòng nhập mật khẩu hiện tại');
      }
      const isMatch = await bcrypt.compare(currentPassword, currentHash);
      if (!isMatch) {
        throw new BadRequestException('Mật khẩu hiện tại không chính xác');
      }
    }

    const hashed = await bcrypt.hash(newPassword.trim(), 10);
    await this.usersService.updatePasswordHash(userId, hashed);

    return {
      success: true,
      message: 'Đổi mật khẩu thành công',
    };
  }

  async getMeProfile(user: any) {
    const fresh = user?.id ? (await this.usersService.findById(user.id)) || user : user;
    const reconciled =
      typeof (this.usersService as any)?.reconcileAndPersistSubscription === 'function'
        ? await this.usersService.reconcileAndPersistSubscription(fresh)
        : fresh;
    return this.sanitizeUser(reconciled);
  }

  sanitizeUser(user: any) {
    const { password_hash: _p, credential: _c, ...sanitized } = user || {};
    const sp = user.student_profile || null;
    const appRole = user.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'STUDENT';
    const subState = reconcileSubscriptionWithHighestPriority(sp);
    return {
      ...sanitized,
      ...(sp
        ? {
            student_profile: {
              ...sp,
              active_package: subState.active_package,
              package_expires_at: subState.package_expires_at,
              queued_packages: subState.queued_packages,
            },
          }
        : {}),
      appRole,
      avatarUrl: user.avatar_url,
      avatar: user.avatar_url,
      date_of_birth: sp?.date_of_birth ?? null,
      dateOfBirth: sp?.date_of_birth ?? null,
      grade_level: sp?.grade_level || null,
      gradeLevel: sp?.grade_level || null,
      school_name: sp?.school_name || null,
      schoolName: sp?.school_name || (appRole === 'SUPER_ADMIN' ? 'Nền Tảng Gốc Schoolify' : 'Học Sinh Toàn Quốc'),
      province: sp?.province || null,
      bio: sp?.bio || null,
      equipped_frame: sp?.equipped_frame || null,
      equippedFrame: sp?.equipped_frame || null,
      equipped_avatar_frame: sp?.equipped_avatar_frame || null,
      equippedAvatarFrame: sp?.equipped_avatar_frame || null,
      points: sp?.points ?? 0,
      exam_points: sp?.exam_points ?? 9,
      examPoints: sp?.exam_points ?? 9,
      last_daily_grant_date: sp?.last_daily_grant_date || null,
      active_package: subState.active_package,
      activePackage: subState.active_package,
      package_expires_at: subState.package_expires_at,
      packageExpiresAt: subState.package_expires_at,
      queued_packages: subState.queued_packages,
      queuedPackages: subState.queued_packages,
    };
  }
}

