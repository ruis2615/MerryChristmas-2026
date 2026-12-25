import { DurableObject } from 'cloudflare:workers';
import { isValidOrnament } from '../public/shared.js';

const COOKIE = 'uid';
const IP_DAILY_LIMIT = 30; // クッキー削除を繰り返す連投への歯止め
const MAX_SHOWN = 5000;
const COLUMNS = 'id, type, color, accent, pattern, x, y, a';

export class Tree extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS ornaments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner TEXT NOT NULL UNIQUE,
      ip TEXT NOT NULL,
      type TEXT NOT NULL, color TEXT NOT NULL, accent TEXT NOT NULL, pattern TEXT NOT NULL,
      x REAL NOT NULL, y REAL NOT NULL,
      created INTEGER NOT NULL
    )`);
    // a はツリーを一周する角度。回転対応の前に保存された飾りは NULL で、x から復元する
    const columns = this.sql.exec('PRAGMA table_info(ornaments)').toArray();
    if (!columns.some((c) => c.name === 'a')) this.sql.exec('ALTER TABLE ornaments ADD COLUMN a REAL');
    this.sql.exec('CREATE INDEX IF NOT EXISTS ornaments_ip ON ornaments (ip, created)');
  }

  list(owner) {
    const ornaments = this.sql
      .exec(`SELECT ${COLUMNS} FROM ornaments ORDER BY id DESC LIMIT ?`, MAX_SHOWN)
      .toArray()
      .reverse();
    const mine = this.sql.exec(`SELECT ${COLUMNS} FROM ornaments WHERE owner = ?`, owner).toArray()[0] ?? null;
    const total = this.sql.exec('SELECT COUNT(*) AS n FROM ornaments').one().n;
    return { ornaments, mine, total };
  }

  // Durable Object は1リクエストずつ処理するので、確認と追加の間に割り込まれない
  add(owner, ip, o) {
    const existing = this.sql.exec('SELECT id FROM ornaments WHERE owner = ?', owner).toArray();
    if (existing.length) return { error: 'already' };
    const since = Date.now() - 24 * 60 * 60 * 1000;
    const recent = this.sql.exec('SELECT COUNT(*) AS n FROM ornaments WHERE ip = ? AND created > ?', ip, since).one().n;
    if (recent >= IP_DAILY_LIMIT) return { error: 'limit' };

    const ornament = this.sql
      .exec(
        `INSERT INTO ornaments (owner, ip, type, color, accent, pattern, x, y, a, created)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?) RETURNING ${COLUMNS}`,
        owner, ip, o.type, o.color, o.accent, o.pattern, o.y, o.a, Date.now(),
      )
      .one();

    const message = JSON.stringify({ ornament });
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(message); } catch { /* 切断済み */ }
    }
    return { ornament };
  }

  // 新しい飾りをリアルタイムに届ける WebSocket
  fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage() {}

  webSocketClose(ws) {
    try { ws.close(); } catch { /* 切断済み */ }
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function readUid(request) {
  const match = (request.headers.get('Cookie') ?? '').match(/(?:^|;\s*)uid=([^;]+)/);
  return match && UUID.test(match[1]) ? match[1] : null;
}

async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// SNS は OG の画像とURLに絶対URLを求めるので、アクセスされたドメインを付ける
async function page(request, env, url) {
  const response = await env.ASSETS.fetch(request);
  return new HTMLRewriter()
    .on('meta[property="og:url"], meta[property="og:image"]', {
      element(meta) {
        meta.setAttribute('content', new URL(meta.getAttribute('content'), url.origin).href);
      },
    })
    .transform(response);
}

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/index.html') return page(request, env, url);
    const tree = env.TREE.get(env.TREE.idFromName('main'));

    if (url.pathname === '/api/live') {
      if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'upgrade' }, 426);
      return tree.fetch(request);
    }

    if (url.pathname !== '/api/ornaments') return json({ error: 'not_found' }, 404);

    let uid = readUid(request);

    if (request.method === 'GET') {
      const headers = {};
      if (!uid) {
        uid = crypto.randomUUID();
        const secure = url.protocol === 'https:' ? '; Secure' : '';
        headers['Set-Cookie'] = `${COOKIE}=${uid}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`;
      }
      return json(await tree.list(uid), 200, headers);
    }

    if (request.method === 'POST') {
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return json({ error: 'forbidden' }, 403);
      if (!uid) return json({ error: 'no_cookie' }, 400);
      const body = await request.json().catch(() => null);
      if (!isValidOrnament(body)) return json({ error: 'invalid' }, 400);

      const ip = await hash(request.headers.get('CF-Connecting-IP') ?? 'local');
      const result = await tree.add(uid, ip, body);
      if (result.error) return json(result, result.error === 'already' ? 409 : 429);
      return json(result, 201);
    }

    return json({ error: 'method' }, 405);
  },
};
