/**
 * API mínima:
 *   POST /auth/login   { username, pin }         → { token, username, role }
 *   POST /auth/logout                             → { ok }
 *   POST /sync/push    { changes: SyncChange[] }  → { accepted: string[], rejected: {key, reason}[] }
 *   GET  /sync/pull?since=N                       → { changes, cursor, hasMore }
 *   GET  /health                                  → { ok }
 *
 * Es el "proxy" de la app: si algún día se integra un servicio externo
 * (facturación, WhatsApp, etc.), su llave vive AQUÍ en variables de entorno,
 * nunca en el binario móvil.
 */
import { createServer } from 'node:http';

import { LoginLimiter, TOKEN_TTL_MS, newToken, tokenHash, verifyPin } from './auth.js';
import { READ_PERMISSIONS, WRITE_PERMISSIONS, validateChange } from './validate.js';

const MAX_BODY_BYTES = 1_000_000;
const MAX_CHANGES_PER_PUSH = 200;
const PULL_PAGE = 200;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(json);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'cuerpo demasiado grande');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new HttpError(400, 'JSON inválido');
  }
}

export function buildServer(store, { log = () => {} } = {}) {
  const limiter = new LoginLimiter();

  function authenticate(req) {
    const header = req.headers.authorization ?? '';
    const match = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(header);
    if (!match) throw new HttpError(401, 'no autenticado');
    const hash = tokenHash(match[1]);
    const t = store.findToken(hash);
    if (!t) throw new HttpError(401, 'sesión inválida o vencida');
    return { ...t, hash };
  }

  async function login(req, res) {
    const { username, pin } = await readJson(req);
    if (typeof username !== 'string' || typeof pin !== 'string' || !/^\d{4,8}$/.test(pin)) {
      throw new HttpError(400, 'datos inválidos');
    }
    const key = `${req.socket.remoteAddress}|${username}`;
    if (limiter.isLocked(key)) throw new HttpError(429, 'demasiados intentos, espera 5 minutos');
    const user = store.findUser(username.trim().toLowerCase());
    // Siempre se ejecuta scrypt para no revelar por tiempo si el usuario existe.
    const ok = user
      ? await verifyPin(pin, user)
      : (await verifyPin(pin, { salt: '00', hash: '00'.repeat(64) }), false);
    if (!ok) {
      limiter.fail(key);
      log(`login fallido para "${username}"`);
      throw new HttpError(401, 'usuario o PIN incorrecto');
    }
    limiter.success(key);
    const token = newToken();
    store.addToken({ hash: tokenHash(token), username: user.username, role: user.role, expiresAt: Date.now() + TOKEN_TTL_MS });
    send(res, 200, { token, username: user.username, role: user.role });
  }

  async function push(req, res, session) {
    const { changes } = await readJson(req);
    if (!Array.isArray(changes) || changes.length > MAX_CHANGES_PER_PUSH) throw new HttpError(400, 'lote inválido');
    const allowed = WRITE_PERMISSIONS[session.role] ?? [];
    const accepted = [];
    const rejected = [];
    const toStore = [];

    for (const c of changes) {
      const key = `${c?.entity}:${c?.id}`;
      const invalid = validateChange(c);
      if (invalid) {
        rejected.push({ key, reason: invalid });
        continue;
      }
      if (!allowed.includes(c.entity)) {
        rejected.push({ key, reason: 'tu rol no puede modificar esto' });
        continue;
      }
      // El autor lo pone el servidor (no se puede suplantar a otro usuario).
      const data = { ...c.data };
      if (c.entity === 'movement' || c.entity === 'sale' || c.entity === 'reception') data.recordedBy = session.username;
      if (c.entity === 'closing') data.closedBy = session.username;

      if (c.entity === 'reception') {
        const movement = store.getRecord(`movement:${c.id}`);
        // La salida de bodega aún no llega al servidor: ni aceptar ni rechazar → la app reintenta.
        if (!movement) continue;
        if (
          movement.data.kind !== 'salida' ||
          movement.data.productId !== data.productId ||
          movement.data.businessDate !== data.businessDate
        ) {
          rejected.push({ key, reason: 'no coincide con la salida de bodega' });
          continue;
        }
      }

      const existing = store.getRecord(key);
      if (existing) {
        if (c.entity === 'movement' || c.entity === 'sale' || c.entity === 'reception') {
          accepted.push(key); // inmutables: reenvío idempotente
          continue;
        }
        const stamp = c.entity === 'product' ? 'updatedAt' : 'closedAt';
        if (Date.parse(existing.data[stamp]) >= Date.parse(data[stamp])) {
          accepted.push(key); // ya hay una versión igual o más nueva
          continue;
        }
      }
      toStore.push({ entity: c.entity, id: c.id, data });
      accepted.push(key);
    }
    store.putRecords(toStore);
    send(res, 200, { accepted, rejected });
  }

  function pull(url, res, session) {
    const since = Number(url.searchParams.get('since') ?? '0');
    if (!Number.isInteger(since) || since < 0) throw new HttpError(400, 'cursor inválido');
    const entities = READ_PERMISSIONS[session.role] ?? [];
    const { page, hasMore } = store.recordsSince(since, entities, PULL_PAGE);
    const cursor = page.length ? page[page.length - 1].seq : since;
    send(res, 200, {
      changes: page.map((r) => ({ entity: r.entity, id: r.id, data: r.data })),
      cursor,
      hasMore,
    });
  }

  return createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });
      if (req.method === 'POST' && url.pathname === '/auth/login') return await login(req, res);

      const session = authenticate(req);
      if (req.method === 'POST' && url.pathname === '/auth/logout') {
        store.removeToken(session.hash);
        return send(res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/sync/push') return await push(req, res, session);
      if (req.method === 'GET' && url.pathname === '/sync/pull') return pull(url, res, session);
      throw new HttpError(404, 'no encontrado');
    } catch (err) {
      if (err instanceof HttpError) return send(res, err.status, { error: err.message });
      log(`error interno: ${err?.message}`);
      return send(res, 500, { error: 'error interno' }); // sin stack traces al cliente
    }
  });
}
