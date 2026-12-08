import * as crypto from 'crypto';

const FORBIDDEN_WEAK_SECRETS = new Set([
  'schoolify_super_secret_key_2026_local',
  'your_jwt_super_secret_key_change_in_production',
  'secret',
  'changeme',
]);

let ephemeralDevSecret: string | null = null;

/**
 * Lấy JWT_SECRET an toàn dùng chung toàn bộ Backend:
 * - Production: BẮT BUỘC khai báo JWT_SECRET >= 32 ký tự và không được là chuỗi mặc định yếu.
 * - Dev / Test: Nếu thiếu JWT_SECRET trong env sẽ tự sinh ngẫu nhiên theo phiên chạy (không hardcode chuỗi tĩnh trong git).
 */
export function getJwtSecret(explicitSecret?: string): string {
  const secret = (explicitSecret || process.env.JWT_SECRET || '').trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (secret) {
    if (isProd && (secret.length < 32 || FORBIDDEN_WEAK_SECRETS.has(secret))) {
      throw new Error(
        'CRITICAL SECURITY ERROR: JWT_SECRET ở môi trường production phải có tối thiểu 32 ký tự ngẫu nhiên và không dùng giá trị mặc định.',
      );
    }
    return secret;
  }

  if (isProd) {
    throw new Error(
      'CRITICAL SECURITY ERROR: Thiếu biến môi trường JWT_SECRET ở môi trường production.',
    );
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}
