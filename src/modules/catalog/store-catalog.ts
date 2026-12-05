/**
 * Danh mục Cửa hàng đổi quà chính thức (chỉ mua bằng Ngọc Tri Thức 💎).
 * 3 nhóm: Vật phẩm thật (OTHER) · Voucher (VOUCHER, giá 0 + điều kiện) · Vật phẩm ảo (FRAME).
 * Mỗi mục có `slug` cố định để upsert idempotent; ảnh nằm ở FE `public/images/store/...`.
 */

export type VoucherConditionKey = 'CHECKIN_STREAK_3' | 'DIAGNOSTIC_DONE' | 'HARD_EXAM_8_5';

export interface StoreCatalogEntry {
  slug: string;
  type: 'OTHER' | 'VOUCHER' | 'FRAME';
  name: string;
  description: string;
  points: number;
  stock: number;
  image_url: string;
  meta: Record<string, unknown>;
}

export const FRAME_SLUG_PREFIX = 'frame-';

export const STORE_CATALOG: StoreCatalogEntry[] = [
  // ── Vật phẩm thật ──
  {
    slug: 'real-pen',
    type: 'OTHER',
    name: 'Bút bi in logo Schoolify',
    description: 'Bút bi mực xanh in logo Schoolify, viết êm, giao tận nơi.',
    points: 100,
    stock: 100,
    image_url: '/images/store/pen.webp',
    meta: { group: 'REAL' },
  },
  {
    slug: 'real-keychain',
    type: 'OTHER',
    name: 'Móc khóa Schoolify',
    description: 'Móc khóa mica in logo Schoolify, nhỏ gọn đeo cặp.',
    points: 150,
    stock: 60,
    image_url: '/images/store/keychain.webp',
    meta: { group: 'REAL' },
  },
  {
    slug: 'real-mug',
    type: 'OTHER',
    name: 'Cốc cà phê sứ Schoolify',
    description: 'Cốc sứ trắng in logo Schoolify, dùng cho bàn học.',
    points: 300,
    stock: 40,
    image_url: '/images/store/mug.webp',
    meta: { group: 'REAL' },
  },
  {
    slug: 'real-cap',
    type: 'OTHER',
    name: 'Mũ Schoolify',
    description: 'Mũ lưỡi trai xanh navy thêu logo Schoolify.',
    points: 450,
    stock: 30,
    image_url: '/images/store/cap.webp',
    meta: { group: 'REAL' },
  },
  {
    slug: 'real-tee',
    type: 'OTHER',
    name: 'Áo thun Schoolify',
    description: 'Áo thun cotton trắng in logo Schoolify.',
    points: 700,
    stock: 25,
    image_url: '/images/store/tee.webp',
    meta: { group: 'REAL' },
  },

  // ── Voucher (miễn phí, mở khóa theo điều kiện) ──
  {
    slug: 'voucher-100-50k',
    type: 'VOUCHER',
    name: 'Voucher giảm 100% gói 50.000đ',
    description: 'Giảm 100% khi đăng ký gói 50.000đ. Mở khóa khi hoàn thành 2 điều kiện bên dưới.',
    points: 0,
    stock: 100,
    image_url: '/images/store/voucher_100.webp',
    meta: {
      group: 'VOUCHER',
      discountPct: 100,
      packagePrice: 50000,
      conditions: ['CHECKIN_STREAK_3', 'DIAGNOSTIC_DONE'] satisfies VoucherConditionKey[],
    },
  },
  {
    slug: 'voucher-50-100k',
    type: 'VOUCHER',
    name: 'Voucher giảm 50% gói 100.000đ',
    description: 'Giảm 50% khi đăng ký gói 100.000đ. Mở khóa khi đạt điều kiện bên dưới.',
    points: 0,
    stock: 100,
    image_url: '/images/store/voucher_50.webp',
    meta: {
      group: 'VOUCHER',
      discountPct: 50,
      packagePrice: 100000,
      conditions: ['HARD_EXAM_8_5'] satisfies VoucherConditionKey[],
    },
  },

  // ── Vật phẩm ảo: khung avatar ──
  ...[
    ['ngoc-tu-tien', 'Khung avatar Ngọc Tu Tiên', 'Ngọc bích chạm khắc khảm vàng, hoa văn mây và sen.', 300],
    ['pixel-retro', 'Khung avatar Pixel Retro', 'Gạch pixel 16-bit, hồng ngọc và sao vàng.', 150],
    ['thuy-mac', 'Khung avatar Thủy Mặc', 'Nét cọ mực tàu, cành mai và lá trúc.', 250],
    ['cyber-hud', 'Khung avatar Cyber HUD', 'Vòng kim loại tối, viền neon cyan và tím.', 350],
    ['so-tay-doodle', 'Khung avatar Sổ Tay Doodle', 'Giấy kẻ ô, washi tape, bút chì và hình vẽ tay.', 150],
    ['co-khi-dong', 'Khung avatar Cơ Khí Đồng', 'Đồng thau, bánh răng và đồng hồ áp suất.', 400],
    ['thien-ha', 'Khung avatar Thiên Hà', 'Tinh vân tím xanh, vầng trăng và chòm sao.', 300],
    ['hoa-anh-dao', 'Khung avatar Hoa Anh Đào', 'Vòng hoa anh đào vẽ tay, cánh hoa rơi nhẹ.', 200],
    ['chrome-y2k', 'Khung avatar Chrome Y2K', 'Viền chrome bóng ánh ngũ sắc phong cách Y2K.', 350],
  ].map(
    ([frame, name, description, points]): StoreCatalogEntry => ({
      slug: `${FRAME_SLUG_PREFIX}${frame}`,
      type: 'FRAME',
      name: name as string,
      description: description as string,
      points: points as number,
      stock: 9999,
      image_url: `/images/store/frames/${frame}.webp`,
      meta: { group: 'VIRTUAL', frame },
    }),
  ),
];

export const STORE_CATALOG_SLUGS = STORE_CATALOG.map((e) => e.slug);
export const VALID_FRAME_SLUGS = STORE_CATALOG.filter((e) => e.type === 'FRAME').map(
  (e) => String(e.meta.frame),
);
