// ブラウザと Worker の両方で使う定義
export const WORLD = { w: 1000, h: 1400, cx: 500, ground: 1180 };

export const TIERS = [
  { top: 130, base: 410, half: 185 },
  { top: 270, base: 620, half: 270 },
  { top: 440, base: 850, half: 355 },
  { top: 630, base: 1080, half: 430 },
];

// 少し上から見下ろす角度。手前側ほど下に見える
export const TILT = 0.1;
export const Y_MIN = 175;
export const Y_MAX = 1072;

// 高さ y でのツリーの半径。描画の曲線(制御点 0.38, 0.65)と一致させる
export function radiusAt(y) {
  let radius = 0;
  for (const t of TIERS) {
    if (y < t.top || y > t.base) continue;
    const v = (y - t.top) / (t.base - t.top);
    const s = (1.3 - Math.sqrt(1.69 - 1.2 * v)) / 0.6;
    radius = Math.max(radius, t.half * (0.76 * s + 0.24 * s * s));
  }
  return radius;
}

// ツリー表面の点(角度 a, 高さ y)を、回転角 yaw のときの画面上の位置にする
export function project(a, y, yaw, radius = radiusAt(y)) {
  const depth = Math.cos(a + yaw);
  return { x: WORLD.cx + radius * Math.sin(a + yaw), y: y + TILT * radius * depth, depth };
}

// 画面上の点を、手前側の表面の(角度, 高さ)に戻す。葉の外なら null
export function unproject(px, py, yaw) {
  const dx = px - WORLD.cx;
  let best = null;
  for (let y = Y_MAX; y >= Y_MIN; y--) {
    const radius = radiusAt(y);
    if (Math.abs(dx) > radius - 4) continue;
    const gap = Math.abs(y + TILT * Math.sqrt(radius * radius - dx * dx) - py);
    if (gap < 6 && (!best || gap < best.gap)) best = { y, gap, a: wrapAngle(Math.asin(dx / radius) - yaw) };
  }
  return best && { a: best.a, y: best.y };
}

export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const TYPES = {
  ball: 'ボール',
  star: '星',
  bell: 'ベル',
  candy: 'キャンディ',
  stocking: 'くつした',
  ginger: 'クッキー',
  present: 'プレゼント',
  ribbon: 'リボン',
  snowflake: '雪の結晶',
  candle: 'キャンドル',
  pinecone: 'まつぼっくり',
};

export const COLORS = [
  '#d7263d', '#f2b632', '#1f8a5b', '#2b6fd6', '#8e4ec6',
  '#f26ca7', '#e8edf5', '#b9c2cf', '#8a5a2b', '#35c4d7',
];

export const PATTERNS = { plain: '無地', stripe: 'しま', dots: '水玉', glitter: 'きらきら' };

export function isValidOrnament(o) {
  return (
    !!o &&
    Object.hasOwn(TYPES, o.type) &&
    Object.hasOwn(PATTERNS, o.pattern) &&
    COLORS.includes(o.color) &&
    COLORS.includes(o.accent) &&
    Number.isFinite(o.a) &&
    Math.abs(o.a) <= Math.PI &&
    Number.isFinite(o.y) &&
    o.y >= Y_MIN &&
    o.y <= Y_MAX
  );
}
