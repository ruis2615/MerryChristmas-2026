import {
  WORLD, TIERS, TILT, Y_MIN, Y_MAX, TYPES, COLORS, PATTERNS,
  radiusAt, project, unproject, wrapAngle, isValidOrnament,
} from './shared.js';
import { drawOrnament, ornamentSprite } from './draw.js';
import { startSanta, drawSanta } from './santa.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const ctx = canvas.getContext('2d');
const preview = $('preview').getContext('2d');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ORNAMENT_SCALE = 0.8;
const AUTO_SPEED = 0.12; // 何もしていないときの自動回転(ラジアン/秒)

const ornaments = new Map();
const draft = { type: 'ball', color: COLORS[0], accent: COLORS[1], pattern: 'plain', a: null, y: null };
let mine = null;
let total = 0;
let mode = 'loading';
let view = { scale: 1, ox: 0, oy: 0, w: 0, h: 0 };
let yaw = 0;
let spin = 0; // ドラッグを離したあとの勢い
let target = null; // この角度まで自動で回す
let drag = null;
let touchedAt = -Infinity;

// ---- レイアウト ----

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = innerWidth;
  const h = innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 操作パネルがツリーに重ならない範囲に収める
  const wide = w >= 900;
  const panel = $('panel').getBoundingClientRect();
  const panelW = 400;
  const gap = 24;
  const areaW = wide ? w - panelW - gap - 16 : w;
  const areaH = wide ? h : panel.top;
  const top = 64;
  const usedH = WORLD.ground - TIERS[0].top + 110;
  const scale = Math.max(0.1, Math.min(areaW / 900, (areaH - top - 10) / usedH));
  // 広い画面では、ツリーと操作パネルをひとまとまりにして中央に置く
  const treeW = 900 * scale;
  const centerX = wide ? (w - treeW - gap - panelW) / 2 + treeW / 2 : w / 2;
  $('panel').style.left = wide ? `${centerX + treeW / 2 + gap}px` : '';
  view = {
    scale,
    ox: centerX - WORLD.cx * scale,
    oy: areaH - 25 * scale - WORLD.ground * scale - 8,
    w,
    h,
  };
  // 狭い画面で飾りを作る間は、選んだ場所を拡大して見た目を確かめられるようにする
  const zoom = !wide && mode === 'editing';
  if (zoom) {
    view.scale = scale * 2.4;
    view.ox = w / 2 - WORLD.cx * view.scale;
    view.oy = (top + areaH) / 2 - (draft.y + TILT * radiusAt(draft.y)) * view.scale;
  }
  $('rotate').hidden = zoom;
  // 回転ボタンはパネルのすぐ上、ツリーの左右に置く
  $('rotate').style.left = `${centerX}px`;
  $('rotate').style.top = `${Math.min(areaH, h) - 46}px`;
  $('rotate').style.width = `${Math.min(areaW - 16, 900 * scale)}px`;
  if (w !== snowWidth) resetSnow((snowWidth = w));
}

// ---- 雪 ----

const PILE_STEP = 6;
const PILE_MAX = 55;
let flakes = [];
let snowWidth = 0;
let pile = [];

function newFlake(anywhere) {
  return {
    x: Math.random() * innerWidth,
    y: anywhere ? Math.random() * innerHeight : -5,
    r: 1 + Math.random() * 2.4,
    speed: 18 + Math.random() * 30,
    phase: Math.random() * 7,
  };
}

function resetSnow(w) {
  const count = Math.round(Math.min(110, Math.max(40, w / 11)) * (reduceMotion.matches ? 0.3 : 1));
  flakes = Array.from({ length: count }, () => newFlake(true));
  const columns = Math.ceil(w / PILE_STEP) + 1;
  pile = Array.from({ length: columns }, (_, i) => pile[i] ?? 6 + Math.sin(i / 9) * 4 + Math.sin(i / 23) * 5);
}

const groundY = () => view.oy + WORLD.ground * view.scale;

function land(x, size) {
  const i = Math.round(x / PILE_STEP);
  for (let d = -3; d <= 3; d++) {
    const j = i + d;
    if (j >= 0 && j < pile.length) pile[j] = Math.min(PILE_MAX, pile[j] + size * 0.12 * (4 - Math.abs(d)) * 0.5);
  }
}

function updateSnow(dt, t) {
  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    f.y += f.speed * dt;
    f.x += Math.sin(t + f.phase) * 12 * dt;
    const surface = groundY() - (pile[Math.round(f.x / PILE_STEP)] ?? 0);
    if (f.y >= surface) {
      land(f.x, f.r);
      flakes[i] = newFlake(false);
    }
  }
}

function drawSnow() {
  ctx.fillStyle = '#ffffffd0';
  ctx.beginPath();
  for (const f of flakes) {
    ctx.moveTo(f.x + f.r, f.y);
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
  }
  ctx.fill();
}

function drawGround() {
  const g = groundY();
  const fill = ctx.createLinearGradient(0, g - 30, 0, view.h);
  fill.addColorStop(0, '#ffffff');
  fill.addColorStop(1, '#b9c9e8');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, view.h);
  pile.forEach((height, i) => ctx.lineTo(i * PILE_STEP, g - height));
  ctx.lineTo(view.w + PILE_STEP, view.h);
  ctx.fill();
}

// ---- 背景とツリー ----

function drawSky(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, view.h);
  sky.addColorStop(0, '#070d22');
  sky.addColorStop(1, '#27407a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.w, view.h);
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.5 + i);
    ctx.fillStyle = '#fff';
    ctx.fillRect((i * 197.3) % view.w, (i * 89.7) % (view.h * 0.6), 2, 2);
  }
  ctx.globalAlpha = 1;
}

// 葉の房と電飾はツリー表面に固定して、回転が見て分かるようにする
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const tufts = TIERS.map((tier, row) =>
  Array.from({ length: 40 + row * 30 }, (_, i) => ({
    a: i * GOLDEN + row,
    y: tier.top + 45 + (((i * 0.7548777) % 1) ** 0.7) * (tier.base - tier.top - 55),
  })));
const lights = TIERS.map((tier, row) =>
  Array.from({ length: 14 + row * 6 }, (_, i) => {
    const a = (i / (14 + row * 6)) * Math.PI * 2;
    return { a, y: tier.base - 26 - 16 * Math.sin(a * 4) };
  }));
const LIGHT_COLORS = ['#ffd866', '#ff7a7a', '#8ecbff', '#b6ff9e'];

function tierPath({ top, base, half }) {
  const cx = WORLD.cx;
  const sideY = top + (base - top) * 0.65;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.quadraticCurveTo(cx + half * 0.38, sideY, cx + half, base);

  // すそのギザギザ。区切りを回転に合わせて動かす(右から左へ)
  const step = (Math.PI * 2) / 16;
  const edges = [Math.PI / 2];
  const first = (((yaw % step) + step) % step) - 8 * step;
  for (let phi = first + 16 * step; phi >= first; phi -= step) {
    if (Math.abs(phi) < Math.PI / 2) edges.push(phi);
  }
  edges.push(-Math.PI / 2);
  const point = (phi) => [cx + half * Math.sin(phi), base + TILT * half * Math.cos(phi)];
  for (let i = 1; i < edges.length; i++) {
    const [x, y] = point(edges[i]);
    const [mx, my] = point((edges[i - 1] + edges[i]) / 2);
    ctx.quadraticCurveTo(mx, my + 32 * Math.min(1, (edges[i - 1] - edges[i]) / step), x, y);
  }
  ctx.quadraticCurveTo(cx - half * 0.38, sideY, cx, top);
}

function drawTier(row, t) {
  const tier = TIERS[row];
  const green = ctx.createLinearGradient(WORLD.cx - tier.half, 0, WORLD.cx + tier.half, 0);
  green.addColorStop(0, '#0f4a2e');
  green.addColorStop(0.45, '#2c8751');
  green.addColorStop(1, '#0d4129');
  tierPath(tier);
  ctx.fillStyle = green;
  ctx.fill();
  ctx.strokeStyle = '#0a3823';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = '#62b67c';
  ctx.lineCap = 'round';
  for (const tuft of tufts[row]) {
    const p = project(tuft.a, tuft.y, yaw);
    if (p.depth < 0.05) continue;
    const w = 11 * (0.35 + 0.65 * p.depth);
    ctx.globalAlpha = 0.15 + 0.35 * p.depth;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - 9);
    ctx.lineTo(p.x, p.y);
    ctx.lineTo(p.x + w, p.y - 9);
    ctx.stroke();
  }

  lights[row].forEach((light, i) => {
    const p = project(light.a, light.y, yaw);
    if (p.depth < 0) return;
    const twinkle = reduceMotion.matches ? 0.85 : 0.6 + 0.4 * Math.sin(t * 2.5 + i * 1.7 + row);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = LIGHT_COLORS[(i + row) % LIGHT_COLORS.length];
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3 + 3 * p.depth, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawTree(t) {
  ctx.fillStyle = '#5b3a22';
  ctx.fillRect(WORLD.cx - 48, 1050, 96, WORLD.ground - 1050 + 10);
  for (let row = TIERS.length - 1; row >= 0; row--) drawTier(row, t);

  // てっぺんの星
  ctx.save();
  ctx.shadowColor = '#ffd866';
  ctx.shadowBlur = 40;
  drawOrnament(ctx, { type: 'star', color: '#f2b632', accent: '#f2b632', pattern: 'plain' }, WORLD.cx, 120, 2);
  ctx.restore();
}

function drawHung(o, p) {
  const size = ORNAMENT_SCALE * (0.9 + 0.1 * p.depth);
  const squeeze = 0.45 + 0.55 * Math.abs(p.depth); // 端に行くほど細く見える
  ctx.drawImage(ornamentSprite(o), p.x - 40 * size * squeeze, p.y - 44 * size, 80 * size * squeeze, 80 * size);
}

function highlight(p, t) {
  ctx.strokeStyle = '#ffd866';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 38 + (reduceMotion.matches ? 0 : Math.sin(t * 4) * 4), 0, Math.PI * 2);
  ctx.stroke();
}

function updateRotation(dt, now) {
  if (drag) return;
  if (target !== null) {
    const rest = wrapAngle(target - yaw);
    yaw += rest * Math.min(1, dt * 5);
    if (Math.abs(rest) < 0.005) target = null;
  } else if (Math.abs(spin) > 0.05) {
    yaw += spin * dt;
    spin *= Math.exp(-dt * 2.5);
  } else if ((mode === 'start' || mode === 'done') && now - touchedAt > 4000 && !reduceMotion.matches) {
    yaw += AUTO_SPEED * dt;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  const t = now / 1000;
  last = now;
  updateSnow(dt, t);
  updateRotation(dt, now);

  drawSky(t);
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.scale, view.scale);

  const back = [];
  const front = [];
  for (const o of ornaments.values()) {
    const p = project(o.a, o.y, yaw, o.radius);
    if (p.depth >= 0) front.push([o, p]);
    // 裏側は、ツリーの端からはみ出すものだけ描けば足りる
    else if (o.radius - Math.abs(p.x - WORLD.cx) < 34) back.push([o, p]);
  }
  front.sort((m, n) => m[1].depth - n[1].depth);

  for (const [o, p] of back) drawHung(o, p);
  drawTree(t);
  for (const [o, p] of front) drawHung(o, p);

  if (mine) {
    const p = project(mine.a, mine.y, yaw, mine.radius);
    if (p.depth > 0) highlight(p, t);
  }
  if ((mode === 'placing' || mode === 'editing') && draft.a !== null) {
    const p = project(draft.a, draft.y, yaw);
    if (p.depth > 0) {
      drawHung(draft, p);
      highlight(p, t);
    }
  }
  ctx.restore();
  drawGround();
  drawSnow();
  drawSanta(ctx, dt, view.w, view.h);
  requestAnimationFrame(frame);
}

// ---- 操作 ----

const MESSAGES = {
  loading: 'ツリーを準備しています…',
  start: '「飾りを作る」を押して、\nツリーを飾りましょう！（ひとり1回だけ）',
  editing: '飾りを作ってください。\n飾ったあとは変えられません。',
  placing: 'まず飾る場所を選びます。ドラッグで回して、タップしてください。',
  done: 'あなたの飾り（光る輪）が飾られています。\nメリークリスマス！',
};

function setMode(next, message = MESSAGES[next]) {
  mode = next;
  $('message').textContent = message;
  $('start').hidden = next !== 'start';
  $('editor').hidden = next !== 'editing';
  $('placing').hidden = next !== 'placing';
  $('find').hidden = next !== 'done';
  $('hint').hidden = next !== 'start' && next !== 'done';
  $('next').disabled = draft.a === null;
  $('hang').disabled = false;
  target = null;
  spin = 0;
  resize();
}

function renderPreview() {
  preview.clearRect(0, 0, 240, 240);
  drawOrnament(preview, draft, 120, 132, 3);
}

function choices(containerId, key, entries, swatch) {
  const container = $(containerId);
  for (const [value, label] of entries) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.value = value;
    if (swatch) {
      button.className = 'swatch';
      button.style.setProperty('--c', value);
      button.setAttribute('aria-label', label);
    } else {
      button.textContent = label;
    }
    button.setAttribute('aria-pressed', String(draft[key] === value));
    button.addEventListener('click', () => {
      draft[key] = value;
      for (const b of container.children) b.setAttribute('aria-pressed', String(b === button));
      renderPreview();
    });
    container.append(button);
  }
}

const colorNames = ['赤', '金', '緑', '青', '紫', 'ピンク', '白', '銀', '茶', '水色'];
const colorEntries = COLORS.map((c, i) => [c, colorNames[i]]);
choices('types', 'type', Object.entries(TYPES));
choices('colors', 'color', colorEntries, true);
choices('accents', 'accent', colorEntries, true);
choices('patterns', 'pattern', Object.entries(PATTERNS));
renderPreview();

function choosePosition(a, y) {
  draft.a = a;
  draft.y = y;
  $('next').disabled = false;
  $('message').textContent = 'よければ「この場所にする」を\n押してください。';
}

const turnTo = (angle) => {
  target = wrapAngle(angle);
  spin = 0;
  touchedAt = performance.now();
};

$('open').addEventListener('click', () => {
  draft.a = draft.y = null;
  setMode('placing');
});
$('cancel').addEventListener('click', () => setMode('start'));
$('next').addEventListener('click', () => {
  setMode('editing');
  turnTo(-draft.a); // 選んだ場所を正面にして、見た目を確かめながら作れるようにする
});
$('back').addEventListener('click', () => {
  setMode('placing');
  turnTo(-draft.a);
});

$('random').addEventListener('click', () => {
  // ほかの飾りからできるだけ離れた場所を、裏側も含めて選ぶ
  const xyz = (a, y, radius) => [radius * Math.sin(a), y, radius * Math.cos(a)];
  const others = [...ornaments.values()].map((o) => xyz(o.a, o.y, o.radius));
  let best = null;
  for (let found = 0; found < 40;) {
    const y = Y_MIN + Math.random() * (Y_MAX - Y_MIN);
    const radius = radiusAt(y);
    if (Math.random() * 430 > radius) continue; // 広い段ほど選ばれやすく
    found++;
    const a = wrapAngle(Math.random() * Math.PI * 2);
    const [x1, y1, z1] = xyz(a, y, radius);
    let gap = Infinity;
    for (const [x2, y2, z2] of others) gap = Math.min(gap, Math.hypot(x1 - x2, y1 - y2, z1 - z2));
    if (!best || gap > best.gap) best = { a, y, gap };
  }
  choosePosition(best.a, Math.round(best.y));
  turnTo(-best.a);
});

// ---- 回転 ----

// 横ドラッグで回し、ほとんど動かさずに離したらタップとして扱う
canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  drag = { startX: event.clientX, startY: event.clientY, x: event.clientX, time: event.timeStamp, moved: false };
  spin = 0;
  target = null;
});

canvas.addEventListener('pointermove', (event) => {
  if (!drag || !event.isPrimary) return;
  drag.moved ||= Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 8;
  if (!drag.moved) return;
  const turn = (event.clientX - drag.x) / (380 * view.scale);
  const dt = Math.max((event.timeStamp - drag.time) / 1000, 0.008);
  yaw = wrapAngle(yaw + turn);
  spin = Math.max(-6, Math.min(6, turn / dt));
  drag.x = event.clientX;
  drag.time = event.timeStamp;
});

function release(event) {
  if (!drag || !event.isPrimary) return;
  const { moved, time } = drag;
  drag = null;
  touchedAt = performance.now();
  if (event.timeStamp - time > 100 || reduceMotion.matches) spin = 0;
  if (moved || event.type === 'pointercancel') return;
  spin = 0;
  if (mode !== 'placing') return;
  const spot = unproject((event.clientX - view.ox) / view.scale, (event.clientY - view.oy) / view.scale, yaw);
  if (spot) choosePosition(spot.a, spot.y);
  else $('message').textContent = 'ツリーの葉の上をタップしてください。';
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

const turnBy = (amount) => turnTo((target ?? yaw) + amount);
$('left').addEventListener('click', () => turnBy(-Math.PI / 4));
$('right').addEventListener('click', () => turnBy(Math.PI / 4));
$('find').addEventListener('click', () => mine && turnTo(-mine.a));
addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') turnBy(-Math.PI / 8);
  if (event.key === 'ArrowRight') turnBy(Math.PI / 8);
});

$('hang').addEventListener('click', async () => {
  if (!isValidOrnament(draft)) return;
  $('hang').disabled = true;
  try {
    const res = await fetch('/api/ornaments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    });
    const data = await res.json();
    if (res.ok) {
      add(data.ornament);
      mine = prepare(data.ornament);
      setMode('done');
      turnTo(-mine.a);
      if (!reduceMotion.matches) startSanta();
    } else if (data.error === 'already') {
      await load();
    } else if (data.error === 'limit') {
      setMode('start', 'この回線からの飾りが多いため、時間をおいてお試しください。');
    } else {
      throw new Error(data.error);
    }
  } catch {
    $('message').textContent = '飾れませんでした。もう一度お試しください。';
    $('hang').disabled = false;
  }
});

// ---- データ ----

function showCount() {
  $('count').textContent = `${total.toLocaleString()} 個の飾りが集まっています`;
}

// 画面で使う形にそろえる。角度のない古い飾りは、正面から見た位置 x から復元する
function prepare(o) {
  const radius = radiusAt(o.y);
  const a = o.a ?? Math.asin(Math.max(-1, Math.min(1, (o.x - WORLD.cx) / (radius || 1))));
  return { ...o, a, radius };
}

function add(o) {
  if (ornaments.has(o.id)) return;
  ornaments.set(o.id, prepare(o));
  total++;
  showCount();
}

async function load() {
  const res = await fetch('/api/ornaments');
  if (!res.ok) throw new Error(res.status);
  const data = await res.json();
  for (const o of data.ornaments) ornaments.set(o.id, prepare(o));
  total = data.total;
  const first = !mine && data.mine;
  mine = data.mine && prepare(data.mine);
  showCount();
  if (mine) setMode('done');
  else if (mode === 'loading' || mode === 'placing') setMode('start');
  if (first) yaw = wrapAngle(-mine.a);
}

function connect() {
  const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/live`);
  socket.addEventListener('message', (event) => add(JSON.parse(event.data).ornament));
  socket.addEventListener('close', () => {
    // 切れていた間の分は読み直して補う
    setTimeout(() => {
      connect();
      if (mode === 'start' || mode === 'done') load().catch(() => {});
    }, 5000);
  });
}

addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
load()
  .then(connect)
  .catch(() => setMode('loading', '読み込めませんでした。ページを再読み込みしてください。'));
