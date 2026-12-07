import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { Request } from 'express';
import { UsersService } from '../../users/users.service';
import { extractTokenFromRequest, isTokenRevoked } from '../token-blacklist';
import { getJwtSecret } from '../jwt-secret.util';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

function isLikelyJwt(token: unknown): token is string {
  return typeof token === 'string' && token.trim().split('.').length === 3;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly usersService: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        // 1. Ưu tiên Bearer Header nếu mang JWT hợp lệ (tránh bị cookie mock cũ che khuất)
        (req: Request) => {
          const bearer = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
          return isLikelyJwt(bearer) ? bearer : null;
        },
        // 2. Trích xuất từ HTTP-Only Cookie access_token nếu mang JWT hợp lệ
        (req: Request) => {
          const cookieToken = req?.cookies?.['access_token'];
          return isLikelyJwt(cookieToken) ? cookieToken : null;
        },
      ]),
      ignoreExpiration: false,
      passReqToCallback: true,
      secretOrKey: getJwtSecret(),
    });
  }

  async validate(req: Request, payload: JwtPayload) {
    const token = extractTokenFromRequest(req as any);
    if (isTokenRevoked(token)) {
      throw new UnauthorizedException('Phiên đăng nhập đã đăng xuất, vui lòng đăng nhập lại');
    }

    let dbOffline = false;
    try {
      const user = await this.usersService.findById(payload.sub);
      if (user) {
        if (!user.status) {
          throw new UnauthorizedException('Tài khoản không tồn tại hoặc đã bị khóa');
        }
        return user;
      }
    } catch (err: any) {
      if (err instanceof UnauthorizedException || process.env.NODE_ENV === 'production') {
        throw err;
      }
      dbOffline = true;
    }

    if (dbOffline && process.env.NODE_ENV !== 'production') {
      if (payload.role === 'SUPER_ADMIN' || payload.sub?.includes('admin')) {
        return {
          id: payload.sub || 'usr-admin-default-01',
          email: payload.email || 'admin@schoolify.top',
          fullname: 'Kim Thịnh (Super Admin)',
          role: 'SUPER_ADMIN',
          status: true,
        };
      }

      if (payload.sub) {
        return {
          id: payload.sub,
          email: payload.email || '',
          fullname: 'Học sinh Schoolify',
          role: payload.role || 'USER',
          status: true,
        };
      }
    }

    throw new UnauthorizedException('Tài khoản không tồn tại hoặc đã bị khóa');
  }
}
