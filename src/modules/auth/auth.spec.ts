import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { SystemRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { verifyFirebasePhoneIdToken } from './firebase-token.verifier';
import { OtpRateLimiter } from './otp-rate-limiter';

describe('AuthModule (Unit Tests)', () => {
  let controller: AuthController;
  let service: AuthService;
  let usersService: {
    findByEmail: jest.Mock;
    findById: jest.Mock;
    findCredentialHashByUserId: jest.Mock;
    create: jest.Mock;
    updateLastLogin: jest.Mock;
    updatePasswordHash: jest.Mock;
    loginWithOtp: jest.Mock;
    reconcileAndPersistSubscription: jest.Mock;
  };
  let jwtService: {
    signAsync: jest.Mock;
  };

  const mockUser = {
    id: 'user-uuid-123',
    fullname: 'Nguyen Van A',
    email: 'nguyenvana@gmail.com',
    phone: '0987654321',
    credential: {
      id: 'cred-uuid-123',
      user_id: 'user-uuid-123',
      password_hash: '',
    },
    role: SystemRole.USER,
    status: true,
    last_login_at: new Date(),
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeAll(async () => {
    mockUser.credential.password_hash = await bcrypt.hash('secret123', 10);
  });

  beforeEach(async () => {
    usersService = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      findCredentialHashByUserId: jest.fn(),
      create: jest.fn(),
      updateLastLogin: jest.fn(),
      updatePasswordHash: jest.fn(),
      loginWithOtp: jest.fn(),
      reconcileAndPersistSubscription: jest.fn(async (u: any) => u),
    };

    jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock-jwt-token-12345'),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  describe('Register Flow', () => {
    const registerDto = {
      fullname: 'Nguyen Van A',
      email: 'nguyenvana@gmail.com',
      password: 'secret123',
      phone: '0987654321',
      profile_type: 'STUDENT' as const,
    };

    it('should successfully register user and return sanitized user with cookie set', async () => {
      usersService.create.mockResolvedValueOnce(mockUser as any);

      const mockRes = {
        cookie: jest.fn(),
      } as any;

      const result = await controller.register(registerDto, mockRes);

      expect(result.message).toBe('Đăng ký tài khoản thành công');
      expect(result.user.email).toBe(registerDto.email);
      expect((result.user as any).password_hash).toBeUndefined();
      expect((result.user as any).credential).toBeUndefined();
      expect(mockRes.cookie).toHaveBeenCalledWith(
        'access_token',
        'mock-jwt-token-12345',
        expect.objectContaining({
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
        }),
      );
    });

    it('should throw ConflictException if email is already taken', async () => {
      usersService.create.mockRejectedValueOnce(
        new ConflictException('Email này đã được sử dụng'),
      );

      await expect(service.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('Login Flow', () => {
    const loginDto = {
      email: 'nguyenvana@gmail.com',
      password: 'secret123',
    };

    it('should successfully login and set HTTP-Only cookie', async () => {
      usersService.findByEmail.mockResolvedValueOnce(mockUser as any);

      const mockRes = {
        cookie: jest.fn(),
      } as any;

      const result = await controller.login(loginDto, mockRes);

      expect(result.message).toBe('Đăng nhập thành công');
      expect(result.user.id).toBe(mockUser.id);
      expect((result.user as any).credential).toBeUndefined();
      expect((result.user as any).password_hash).toBeUndefined();
      expect(mockRes.cookie).toHaveBeenCalledWith(
        'access_token',
        'mock-jwt-token-12345',
        expect.objectContaining({
          httpOnly: true,
          sameSite: 'lax',
        }),
      );
    });

    it('should throw UnauthorizedException when password does not match', async () => {
      usersService.findByEmail.mockResolvedValueOnce(mockUser as any);

      await expect(
        service.login({ email: 'nguyenvana@gmail.com', password: 'wrongpassword' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when user does not exist', async () => {
      usersService.findByEmail.mockResolvedValueOnce(null);

      await expect(
        service.login({ email: 'nonexistent@gmail.com', password: 'secret123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when account is inactive/locked', async () => {
      const lockedUser = { ...mockUser, status: false };
      usersService.findByEmail.mockResolvedValueOnce(lockedUser as any);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('Logout Flow', () => {
    it('should clear access_token cookie on logout', async () => {
      const mockRes = {
        clearCookie: jest.fn(),
      } as any;

      const result = await controller.logout(mockRes);

      expect(result.message).toBe('Đăng xuất thành công');
      expect(mockRes.clearCookie).toHaveBeenCalledWith(
        'access_token',
        expect.objectContaining({
          httpOnly: true,
          path: '/',
        }),
      );
    });
  });

  describe('Get Profile Flow (GET /auth/me)', () => {
    it('should return sanitized user profile', async () => {
      const result = await controller.getProfile(mockUser);

      expect(result.user.email).toBe(mockUser.email);
      expect((result.user as any).password_hash).toBeUndefined();
      expect((result.user as any).credential).toBeUndefined();
    });
  });

  describe('Change Password Flow (via user_credentials)', () => {
    it('verifies currentPassword from user_credentials and updates credential hash', async () => {
      usersService.findById.mockResolvedValueOnce(mockUser as any);
      usersService.findCredentialHashByUserId.mockResolvedValueOnce(mockUser.credential.password_hash);
      usersService.updatePasswordHash.mockResolvedValueOnce({} as any);

      const res = await service.changePassword(mockUser.id, 'secret123', 'newsecret456');
      expect(res.success).toBe(true);
      expect(usersService.findCredentialHashByUserId).toHaveBeenCalledWith(mockUser.id);
      expect(usersService.updatePasswordHash).toHaveBeenCalledWith(
        mockUser.id,
        expect.any(String),
      );
    });

    it('rejects changePassword when currentPassword is missing or wrong for credentialed user', async () => {
      usersService.findById.mockResolvedValue(mockUser as any);
      usersService.findCredentialHashByUserId.mockResolvedValue(mockUser.credential.password_hash);

      await expect(
        service.changePassword(mockUser.id, undefined, 'newsecret456'),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.changePassword(mockUser.id, 'wrong-password', 'newsecret456'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Firebase Phone OTP Flow (POST /auth/firebase-phone)', () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const b64url = (obj: any) =>
      Buffer.from(JSON.stringify(obj), 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');

    const signFirebaseJwt = (payloadOverrides: Record<string, any> = {}, kid = 'kid-test-1') => {
      const now = Math.floor(Date.now() / 1000);
      const header = b64url({ alg: 'RS256', kid });
      const payload = b64url({
        aud: 'schoolify-firebase-proj',
        iss: 'https://securetoken.google.com/schoolify-firebase-proj',
        sub: 'firebase-uid-999',
        iat: now - 10,
        auth_time: now - 10,
        exp: now + 3600,
        phone_number: '+84987654321',
        firebase: { sign_in_provider: 'phone' },
        ...payloadOverrides,
      });
      const signer = crypto.createSign('RSA-SHA256');
      signer.update(`${header}.${payload}`);
      signer.end();
      const sig = signer
        .sign(privateKey)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
      return `${header}.${payload}.${sig}`;
    };

    const getCerts = async () => ({ 'kid-test-1': publicKey });

    it('verifies a valid RS256 Firebase Phone ID token and logs in normalized VN phone', async () => {
      const prevProj = process.env.FIREBASE_PROJECT_ID;
      process.env.FIREBASE_PROJECT_ID = 'schoolify-firebase-proj';
      try {
        usersService.loginWithOtp.mockResolvedValueOnce(mockUser as any);
        const token = signFirebaseJwt();

        const res = await service.firebasePhoneLogin({ idToken: token }, { getCerts });

        expect(usersService.loginWithOtp).toHaveBeenCalledWith('0987654321');
        expect(res.phone).toBe('0987654321');
        expect(res.accessToken).toBe('mock-jwt-token-12345');
        expect(res.user.id).toBe(mockUser.id);
      } finally {
        process.env.FIREBASE_PROJECT_ID = prevProj;
      }
    });

    it('rejects expired, tampered, wrong-project, or non-phone Firebase tokens', async () => {
      const now = Math.floor(Date.now() / 1000);
      const expired = signFirebaseJwt({ exp: now - 120 });
      const wrongAud = signFirebaseJwt({ aud: 'other-project' });
      const nonPhone = signFirebaseJwt({ firebase: { sign_in_provider: 'google.com' } });
      const valid = signFirebaseJwt();
      const tampered = valid.slice(0, -4) + 'AAAA';

      await expect(
        verifyFirebasePhoneIdToken(expired, 'schoolify-firebase-proj', { getCerts }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        verifyFirebasePhoneIdToken(wrongAud, 'schoolify-firebase-proj', { getCerts }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        verifyFirebasePhoneIdToken(nonPhone, 'schoolify-firebase-proj', { getCerts }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        verifyFirebasePhoneIdToken(tampered, 'schoolify-firebase-proj', { getCerts }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('OTP Rate Limiter (30s cooldown, >2 sends -> 10m lockout)', () => {
    it('enforces 30s after 1st send, 10-minute lockout after 2nd send, and resets after 10 minutes', () => {
      const limiter = new OtpRateLimiter();
      const t0 = 1_700_000_000_000;

      // Attempt 1 -> allowed, must wait 30s
      const r1 = limiter.checkAndConsume('0987654321', '1.2.3.4', t0);
      expect(r1.allowed).toBe(true);
      expect(r1.attempt).toBe(1);
      expect(r1.nextCooldownSeconds).toBe(30);
      expect(r1.lockedForTenMinutes).toBe(false);

      // Retry after 15s -> blocked (429, 15s remaining)
      try {
        limiter.checkAndConsume('+84987654321', '1.2.3.4', t0 + 15_000);
        fail('Expected 429 Too Many Requests');
      } catch (err: any) {
        expect(err.getStatus()).toBe(429);
        expect(err.getResponse().retryAfterSeconds).toBe(15);
        expect(err.getResponse().locked).toBe(false);
      }

      // Attempt 2 after 31s -> allowed, now triggers 10-minute (600s) lockout
      const r2 = limiter.checkAndConsume('0987654321', '1.2.3.4', t0 + 31_000);
      expect(r2.allowed).toBe(true);
      expect(r2.attempt).toBe(2);
      expect(r2.nextCooldownSeconds).toBe(600);
      expect(r2.lockedForTenMinutes).toBe(true);

      // Attempt 3 after 2 minutes (t0 + 151s) -> blocked for remaining 8 minutes (480s)
      try {
        limiter.checkAndConsume('0987654321', '1.2.3.4', t0 + 151_000);
        fail('Expected 429 lockout');
      } catch (err: any) {
        expect(err.getStatus()).toBe(429);
        expect(err.getResponse().locked).toBe(true);
        expect(err.getResponse().retryAfterSeconds).toBe(480);
      }

      // After 10 minutes from attempt 2 (t0 + 632s) -> fresh cycle allowed
      const r3 = limiter.checkAndConsume('0987654321', '1.2.3.4', t0 + 632_000);
      expect(r3.allowed).toBe(true);
      expect(r3.attempt).toBe(1);
      expect(r3.nextCooldownSeconds).toBe(30);
    });
  });
});
