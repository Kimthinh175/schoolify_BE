import * as crypto from 'crypto';
import { UnauthorizedException } from '@nestjs/common';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export interface VerifiedFirebasePhoneToken {
  uid: string;
  e164Phone: string;
  localPhone: string;
  authTime: number;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let cachedCerts: CertCache | null = null;

function decodeBase64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function decodeBase64UrlJson<T = Record<string, any>>(segment: string): T {
  try {
    return JSON.parse(decodeBase64UrlToBuffer(segment).toString('utf8')) as T;
  } catch {
    throw new UnauthorizedException('Firebase ID Token không hợp lệ (lỗi giải mã JSON)');
  }
}

export function normalizeVietnamesePhone(rawPhone: string): {
  e164Phone: string;
  localPhone: string;
} {
  const stripped = String(rawPhone || '').replace(/[\s.-]/g, '').trim();
  if (/^\+84[0-9]{8,10}$/.test(stripped)) {
    return { e164Phone: stripped, localPhone: `0${stripped.slice(3)}` };
  }
  if (/^84[0-9]{8,10}$/.test(stripped)) {
    return { e164Phone: `+${stripped}`, localPhone: `0${stripped.slice(2)}` };
  }
  if (/^0[0-9]{8,10}$/.test(stripped)) {
    return { e164Phone: `+84${stripped.slice(1)}`, localPhone: stripped };
  }
  return { e164Phone: stripped, localPhone: stripped };
}

async function fetchGoogleFirebaseCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }

  const res = await fetch(FIREBASE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new UnauthorizedException(
      `Không thể tải chứng chỉ công khai Google Firebase (HTTP ${res.status})`,
    );
  }

  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;

  cachedCerts = {
    certs,
    expiresAt: now + maxAgeSeconds * 1000,
  };

  return certs;
}

/**
 * Xác thực Firebase Phone Auth ID Token bằng RS256 với chứng chỉ công khai X.509 chính thức của Google.
 * Tuân thủ đầy đủ đặc tả Firebase: alg=RS256, kid, chữ ký RSA-SHA256, aud, iss, exp, iat, auth_time, sub,
 * sign_in_provider='phone' và phone_number chuẩn E.164.
 */
export async function verifyFirebasePhoneIdToken(
  idToken: string,
  projectId: string,
  options?: {
    getCerts?: (forceRefresh?: boolean) => Promise<Record<string, string>>;
    nowSeconds?: number;
  },
): Promise<VerifiedFirebasePhoneToken> {
  if (!projectId || !projectId.trim()) {
    throw new UnauthorizedException(
      'Máy chủ chưa cấu hình FIREBASE_PROJECT_ID để xác thực OTP Firebase',
    );
  }

  const token = String(idToken || '').trim();
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new UnauthorizedException('Firebase ID Token sai định dạng JWT');
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerSeg);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    phone_number?: string;
    firebase?: { sign_in_provider?: string };
  }>(payloadSeg);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new UnauthorizedException('Thuật toán hoặc Key ID (kid) của Firebase Token không hợp lệ');
  }

  const certFetcher = options?.getCerts || fetchGoogleFirebaseCerts;
  let certs = await certFetcher(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    // Key Google có thể vừa rotate -> thử tải mới 1 lần
    certs = await certFetcher(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new UnauthorizedException('Không tìm thấy chứng chỉ công khai khớp với Firebase Token');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerSeg}.${payloadSeg}`);
  verifier.end();
  const signatureBuf = decodeBase64UrlToBuffer(sigSeg);
  const signatureValid = verifier.verify(certPem, signatureBuf);
  if (!signatureValid) {
    throw new UnauthorizedException('Chữ ký điện tử của Firebase ID Token không hợp lệ');
  }

  const nowSec = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const cleanProjectId = projectId.trim();
  const expectedIssuer = `https://securetoken.google.com/${cleanProjectId}`;

  if (payload.aud !== cleanProjectId) {
    throw new UnauthorizedException('Firebase Token không khớp FIREBASE_PROJECT_ID của hệ thống');
  }
  if (payload.iss !== expectedIssuer) {
    throw new UnauthorizedException('Issuer của Firebase Token không hợp lệ');
  }
  if (typeof payload.sub !== 'string' || payload.sub.trim().length === 0 || payload.sub.length > 128) {
    throw new UnauthorizedException('Subject (UID) của Firebase Token không hợp lệ');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) {
    throw new UnauthorizedException('Phiên xác thực Firebase OTP đã hết hạn, vui lòng thử lại');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new UnauthorizedException('Thời điểm phát hành (iat) của Firebase Token không hợp lệ');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    throw new UnauthorizedException('Thời điểm xác thực (auth_time) của Firebase Token không hợp lệ');
  }
  if (payload.firebase?.sign_in_provider !== 'phone') {
    throw new UnauthorizedException('Firebase Token không phải từ phương thức xác thực Số điện thoại (SMS OTP)');
  }
  if (typeof payload.phone_number !== 'string' || !/^\+[1-9]\d{7,14}$/.test(payload.phone_number)) {
    throw new UnauthorizedException('Firebase Token không chứa số điện thoại hợp lệ chuẩn E.164');
  }

  const { e164Phone, localPhone } = normalizeVietnamesePhone(payload.phone_number);
  return {
    uid: payload.sub,
    e164Phone,
    localPhone,
    authTime: payload.auth_time ?? payload.iat,
  };
}
