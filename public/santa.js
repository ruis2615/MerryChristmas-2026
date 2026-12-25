// 飾り終えたお祝いに、サンタのそりが右から来て左上へ飛び去る演出
const DURATION = 6.5; // そりが画面を横切る秒数
const TAU = Math.PI * 2;

let elapsed = null;
let emit = 0;
let sparkles = [];

export function startSanta() {
  elapsed = 0;
  emit = 0;
  sparkles = [];
}

function ellipse(ctx, x, y, rx, ry, fill, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function stroke(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// 左向きのトナカイ。phase で足の運びをずらす
function reindeer(ctx, x, y, phase) {
  ctx.save();
  ctx.translate(x, y + Math.sin(phase) * 3);
  const swing = Math.sin(phase) * 11;
  stroke(ctx, [[-16, 6], [-24 - swing, 20], [-32 - swing, 26]], '#6b4326', 5);
  stroke(ctx, [[-10, 6], [-14 + swing, 22], [-20 + swing, 30]], '#8a5a34', 5);
  stroke(ctx, [[16, 6], [22 + swing, 20], [33 + swing, 24]], '#6b4326', 5);
  stroke(ctx, [[10, 6], [14 - swing, 22], [22 - swing, 30]], '#8a5a34', 5);
  ellipse(ctx, 0, 0, 27, 14, '#a06a3c');
  ellipse(ctx, 27, -6, 6, 4, '#f4e6d0', -0.6); // しっぽ
  stroke(ctx, [[-18, -3], [-31, -20]], '#a06a3c', 12); // 首
  ellipse(ctx, -36, -24, 13, 9, '#a06a3c', -0.25);
  ellipse(ctx, -47, -21, 4, 3.5, '#3b2414'); // 鼻
  ellipse(ctx, -37, -27, 2, 2, '#1d1208');
  ellipse(ctx, -27, -31, 3, 7, '#8a5a34', 0.8); // 耳
  stroke(ctx, [[-33, -32], [-30, -47], [-21, -54]], '#e6cfa0', 3);
  stroke(ctx, [[-31, -43], [-39, -52]], '#e6cfa0', 3);
  stroke(ctx, [[-27, -50], [-30, -58]], '#e6cfa0', 3);
  stroke(ctx, [[-24, -13], [-14, 4]], '#c8283c', 4); // 首輪
  ellipse(ctx, -17, 1, 3.5, 3.5, '#ffd866'); // 鈴
  ctx.restore();
}

function sleigh(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);

  // プレゼント袋
  ellipse(ctx, 30, -26, 24, 27, '#8a6a3a');
  stroke(ctx, [[24, -51], [30, -58], [38, -52]], '#8a6a3a', 6);
  stroke(ctx, [[20, -47], [40, -47]], '#1f8a5b', 4);

  // サンタ
  ellipse(ctx, -10, -20, 17, 21, '#d7263d');
  ellipse(ctx, -12, -45, 11, 11, '#f5c9a3');
  ellipse(ctx, -14, -36, 12, 10, '#fff'); // ひげ
  ellipse(ctx, -17, -43, 7, 3, '#fff');
  ellipse(ctx, -17, -48, 1.8, 1.8, '#2a1a10');
  ctx.beginPath();
  ctx.moveTo(-24, -52);
  ctx.quadraticCurveTo(-8, -76, 14, -58);
  ctx.lineTo(1, -51);
  ctx.closePath();
  ctx.fillStyle = '#d7263d';
  ctx.fill();
  stroke(ctx, [[-23, -52], [0, -52]], '#fff', 6);
  ellipse(ctx, 14, -58, 5, 5, '#fff');
  stroke(ctx, [[-14, -24], [-30, -18]], '#d7263d', 8); // 手綱を持つ腕
  ellipse(ctx, -32, -18, 5, 5, '#1f8a5b');

  // そり
  ctx.beginPath();
  ctx.moveTo(-42, -14);
  ctx.quadraticCurveTo(-34, -6, -18, -10);
  ctx.quadraticCurveTo(14, -16, 36, -12);
  ctx.quadraticCurveTo(48, -12, 56, -30);
  ctx.quadraticCurveTo(62, 10, 34, 18);
  ctx.lineTo(-26, 18);
  ctx.quadraticCurveTo(-42, 10, -42, -14);
  ctx.fillStyle = '#b01e32';
  ctx.fill();
  ctx.strokeStyle = '#ffd866';
  ctx.lineWidth = 3;
  ctx.stroke();
  stroke(ctx, [[-20, 18], [-24, 30]], '#ffd866', 3);
  stroke(ctx, [[30, 18], [34, 30]], '#ffd866', 3);
  stroke(ctx, [[-48, 22], [-42, 31], [-24, 31], [44, 31], [58, 22]], '#ffd866', 4);
  ctx.restore();
}

function team(ctx, time) {
  const gallop = time * 11;
  const lift = Math.sin(time * 3) * 3;
  // 手綱
  stroke(ctx, [[58, -18 + lift], [8, 6], [-56, 6]], '#6b4326', 2);
  stroke(ctx, [[-56, 6], [-116, -2]], '#6b4326', 2);
  reindeer(ctx, -115, -2, gallop + 1.8);
  reindeer(ctx, -30, 4, gallop);
  sleigh(ctx, 90, lift);
}

// 右の外 → 画面中ほど → 上の外、を通る曲線
function flightPoint(u, w, h, size) {
  const from = [w + 170 * size, h * 0.27];
  const via = [w * 0.42, h * 0.37];
  const to = [w * 0.06, -130 * size];
  const at = (i) => (1 - u) ** 2 * from[i] + 2 * (1 - u) * u * via[i] + u ** 2 * to[i];
  const slope = (i) => (1 - u) * (via[i] - from[i]) + u * (to[i] - via[i]);
  return { x: at(0), y: at(1), angle: Math.atan2(-slope(1), -slope(0)) };
}

function sparkle(ctx, s) {
  const alpha = Math.min(1, s.life) * (0.65 + 0.35 * Math.sin(s.life * 14 + s.r));
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = s.color;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - s.r);
  ctx.quadraticCurveTo(s.x, s.y, s.x + s.r, s.y);
  ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + s.r);
  ctx.quadraticCurveTo(s.x, s.y, s.x - s.r, s.y);
  ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - s.r);
  ctx.fill();
}

export function drawSanta(ctx, dt, w, h) {
  if (elapsed === null && !sparkles.length) return;
  const size = Math.max(0.55, Math.min(1, w / 1100));

  let flight = null;
  if (elapsed !== null) {
    elapsed += dt;
    const u = elapsed / DURATION;
    if (u >= 1) elapsed = null;
    else flight = flightPoint(u, w, h, size);
  }

  if (flight) {
    // そりの後ろからキラキラをこぼす
    for (emit += dt * 28; emit >= 1; emit--) {
      sparkles.push({
        x: flight.x + (60 + Math.random() * 90) * size,
        y: flight.y + (Math.random() * 40 - 5) * size,
        vx: Math.random() * 30 - 10,
        vy: 15 + Math.random() * 45,
        r: (4 + Math.random() * 6) * size,
        life: 1.2 + Math.random() * 1.3,
        color: ['#ffd866', '#fff6c2', '#ffffff', '#8ecbff'][Math.floor(Math.random() * 4)],
      });
    }
  }

  sparkles = sparkles.filter((s) => (s.life -= dt) > 0);
  for (const s of sparkles) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    sparkle(ctx, s);
  }
  ctx.globalAlpha = 1;

  if (flight) {
    ctx.save();
    ctx.translate(flight.x, flight.y);
    ctx.rotate(flight.angle);
    ctx.scale(size, size);
    team(ctx, elapsed);
    ctx.restore();
  }
}
