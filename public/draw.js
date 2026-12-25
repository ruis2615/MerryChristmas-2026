// 飾りはすべて半径およそ 30 の座標系で描く
const TAU = Math.PI * 2;

function polygon(ctx, points) {
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

const snowflakeArms = Array.from({ length: 6 }, (_, i) => (i * TAU) / 6);

const SHAPES = {
  ball: {
    path: (c) => c.arc(0, 3, 25, 0, TAU),
    over: (c) => { c.fillStyle = '#e3c16f'; c.fillRect(-8, -29, 16, 9); },
  },
  star: {
    path: (c) => polygon(c, Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? 14 : 31;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      return [r * Math.cos(a), r * Math.sin(a) + 2];
    })),
  },
  bell: {
    path: (c) => {
      c.moveTo(-28, 17);
      c.bezierCurveTo(-13, 9, -23, -25, 0, -25);
      c.bezierCurveTo(23, -25, 13, 9, 28, 17);
      c.closePath();
    },
    over: (c, color, accent) => { circle(c, 0, 22, 6, '#e3c16f'); circle(c, 0, -27, 4, accent); },
  },
  candy: {
    path: (c) => {
      c.moveTo(3, 30);
      c.lineTo(3, -10);
      c.arc(-6, -10, 9, 0, Math.PI, true);
      c.lineTo(-15, -2);
      c.lineTo(-26, -2);
      c.lineTo(-26, -10);
      c.arc(-6, -10, 20, Math.PI, 0);
      c.lineTo(14, 30);
      c.closePath();
    },
  },
  stocking: {
    path: (c) => {
      polygon(c, [[-12, -28], [16, -28], [16, 6]]);
      c.moveTo(-12, -28);
      c.lineTo(16, -28);
      c.lineTo(16, 12);
      c.quadraticCurveTo(14, 30, -10, 30);
      c.quadraticCurveTo(-30, 28, -26, 14);
      c.quadraticCurveTo(-22, 6, -12, 6);
      c.closePath();
    },
    over: (c, color, accent) => {
      c.fillStyle = '#fff';
      c.fillRect(-15, -31, 34, 11);
      line(c, [[-11, -25], [15, -25]], accent, 2);
    },
  },
  ginger: {
    path: (c) => {
      const part = (x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
      part(0, -17, 13);
      part(0, 4, 13);
      for (const [x, y] of [[-19, -1], [19, -1], [-12, 22], [12, 22]]) part(x, y, 8);
      c.rect(-19, -8, 38, 14);
      c.rect(-13, 8, 10, 14);
      c.rect(3, 8, 10, 14);
    },
    over: (c, color, accent) => {
      const icing = color === '#e8edf5' ? '#8a5a2b' : '#fff';
      circle(c, -5, -19, 2.5, icing);
      circle(c, 5, -19, 2.5, icing);
      line(c, [[-5, -12], [0, -10], [5, -12]], icing, 2.5);
      circle(c, 0, 0, 3.5, accent);
      circle(c, 0, 10, 3.5, accent);
    },
  },
  present: {
    path: (c) => c.rect(-24, -14, 48, 42),
    over: (c, color, accent) => {
      c.fillStyle = accent;
      c.fillRect(-5, -14, 10, 42);
      c.fillRect(-27, -17, 54, 10);
      line(c, [[0, -18], [-13, -29], [-15, -19], [0, -18], [15, -19], [13, -29], [0, -18]], accent, 4);
    },
  },
  ribbon: {
    path: (c) => {
      polygon(c, [[0, -4], [-30, -22], [-30, 12]]);
      polygon(c, [[0, -4], [30, -22], [30, 12]]);
      polygon(c, [[-4, 0], [-20, 29], [-10, 24], [-5, 31], [5, 2]]);
      polygon(c, [[4, 0], [-5, 2], [5, 31], [10, 24], [20, 29]]);
    },
    over: (c, color, accent) => circle(c, 0, -3, 8, accent),
  },
  snowflake: {
    path: (c) => c.arc(0, 0, 30, 0, TAU),
    // 塗りつぶし図形ではなく線で描く
    custom: (c, color, accent, pattern) => {
      for (const a of snowflakeArms) {
        const p = (r, da = 0) => [r * Math.cos(a + da), r * Math.sin(a + da)];
        const stroke = pattern === 'stripe' ? accent : color;
        line(c, [[0, 0], p(29)], color, 5);
        line(c, [p(23, 0.35), p(15), p(23, -0.35)], stroke, 4);
        if (pattern === 'dots') circle(c, ...p(29), 4, accent);
        if (pattern === 'glitter') circle(c, ...p(19, TAU / 12), 2.5, accent);
      }
      circle(c, 0, 0, 6, accent);
    },
  },
  candle: {
    path: (c) => c.rect(-11, -10, 22, 40),
    over: (c) => {
      line(c, [[0, -10], [0, -15]], '#333', 2);
      c.save();
      c.shadowColor = '#ffb637';
      c.shadowBlur = 18;
      c.beginPath();
      c.moveTo(0, -33);
      c.quadraticCurveTo(10, -19, 0, -14);
      c.quadraticCurveTo(-10, -19, 0, -33);
      c.fillStyle = '#ffd45c';
      c.fill();
      c.restore();
    },
  },
  pinecone: {
    path: (c) => {
      c.moveTo(0, -24);
      c.bezierCurveTo(30, -20, 24, 18, 0, 31);
      c.bezierCurveTo(-24, 18, -30, -20, 0, -24);
    },
    over: (c, color, accent) => {
      for (const [y, half] of [[-12, 16], [1, 15], [14, 9]]) {
        for (let x = -half; x < half; x += half / 1.5) {
          c.beginPath();
          c.arc(x + half / 3, y, half / 3, 0, Math.PI);
          c.strokeStyle = '#0005';
          c.lineWidth = 2.5;
          c.stroke();
        }
      }
      line(c, [[0, -24], [0, -30]], accent, 4);
    },
  },
};

function drawPattern(ctx, accent, pattern) {
  if (pattern === 'stripe') {
    for (let i = -60; i <= 60; i += 18) line(ctx, [[i - 35, 35], [i + 35, -35]], accent, 7);
  } else if (pattern === 'dots') {
    for (let row = 0, y = -30; y <= 32; y += 13, row++) {
      for (let x = -30 + (row % 2) * 7; x <= 32; x += 14) circle(ctx, x, y, 3.5, accent);
    }
  } else if (pattern === 'glitter') {
    for (let i = 0; i < 26; i++) {
      // 固定の擬似乱数にして、描き直しても模様が動かないようにする
      const x = ((i * 37) % 59) - 29;
      const y = ((i * 23) % 61) - 30;
      line(ctx, [[x - 4, y], [x + 4, y]], accent, 1.8);
      line(ctx, [[x, y - 4], [x, y + 4]], accent, 1.8);
    }
  }
}

export function drawOrnament(ctx, o, x, y, scale) {
  const shape = SHAPES[o.type];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // つりひも
  line(ctx, [[0, -38], [0, -22]], '#e3c16f', 2);

  if (shape.custom) {
    shape.custom(ctx, o.color, o.accent, o.pattern);
  } else {
    ctx.beginPath();
    shape.path(ctx);
    ctx.fillStyle = o.color;
    ctx.fill();

    ctx.save();
    ctx.clip();
    drawPattern(ctx, o.accent, o.pattern);
    const shade = ctx.createRadialGradient(-10, -12, 2, 0, 0, 42);
    shade.addColorStop(0, '#ffffff77');
    shade.addColorStop(0.45, '#ffffff00');
    shade.addColorStop(1, '#00000066');
    ctx.fillStyle = shade;
    ctx.fillRect(-40, -40, 80, 80);
    ctx.restore();

    shape.over?.(ctx, o.color, o.accent);
  }
  ctx.restore();
}

// 同じ見た目の飾りは一度だけ描いて使い回す(数千個を毎フレーム描くため)
const sprites = new Map();
const SPRITE_PX = 96;

export function ornamentSprite(o) {
  const key = `${o.type}|${o.color}|${o.accent}|${o.pattern}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = SPRITE_PX;
    const k = SPRITE_PX / 80;
    drawOrnament(sprite.getContext('2d'), o, 40 * k, 44 * k, k);
    sprites.set(key, sprite);
  }
  return sprite; // 飾りの座標で x:-40..40, y:-44..36 の範囲
}
