import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { hashPin } from '../src/auth.js';
import { buildServer } from '../src/server.js';
import { JsonStore } from '../src/store.js';

let base;
let server;

before(async () => {
  const store = new JsonStore(null);
  for (const [username, role] of [
    ['dueno', 'dueno'],
    ['bodega1', 'bodega'],
    ['caja1', 'caja'],
    ['caja2', 'caja'], // caja1 queda bloqueada por la prueba de fuerza bruta
  ]) {
    store.upsertUser({ username, role, ...(await hashPin('1234')) });
  }
  server = buildServer(store);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const post = (path, body, token) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
const get = (path, token) => fetch(base + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

async function login(username) {
  const res = await post('/auth/login', { username, pin: '1234' });
  assert.equal(res.status, 200);
  return (await res.json()).token;
}

const sale = (id) => ({
  entity: 'sale',
  id,
  data: {
    id,
    productId: 'p1',
    pounds: 2.5,
    unitPriceCents: 12000,
    unitCostCents: 9000,
    paymentMethod: 'efectivo',
    recordedBy: 'alguien-mas',
    businessDate: '2026-11-30',
    createdAt: '2026-11-30T15:00:00.000Z',
  },
});

const movement = (id) => ({
  entity: 'movement',
  id,
  data: {
    id,
    kind: 'salida',
    productId: 'p1',
    coldRoom: 'Cuarto frío 1',
    pounds: 10,
    unitCostCents: 9000,
    note: '',
    recordedBy: 'bodega1',
    businessDate: '2026-11-30',
    createdAt: '2026-11-30T14:00:00.000Z',
  },
});

describe('auth', () => {
  it('rechaza PIN incorrecto y bloquea tras 5 intentos', async () => {
    for (let i = 0; i < 5; i++) {
      assert.equal((await post('/auth/login', { username: 'caja1', pin: '9999' })).status, 401);
    }
    assert.equal((await post('/auth/login', { username: 'caja1', pin: '1234' })).status, 429);
  });

  it('exige token en sync', async () => {
    assert.equal((await get('/sync/pull?since=0')).status, 401);
    assert.equal((await get('/sync/pull?since=0', 'x'.repeat(43))).status, 401);
  });

  it('logout invalida el token', async () => {
    const t = await login('dueno');
    assert.equal((await post('/auth/logout', {}, t)).status, 200);
    assert.equal((await get('/sync/pull?since=0', t)).status, 401);
  });
});

describe('sync', () => {
  it('bodega sube movimientos pero no ventas ni productos; el autor lo fija el servidor', async () => {
    const bodega = await login('bodega1');
    const res = await post('/sync/push', { changes: [movement('m1'), sale('s-bodega')] }, bodega);
    const body = await res.json();
    assert.deepEqual(body.accepted, ['movement:m1']);
    assert.equal(body.rejected[0].key, 'sale:s-bodega');
  });

  it('caja sube ventas; reenvío idempotente; datos inválidos rechazados', async () => {
    const caja = await login('dueno'); // el dueño puede todo
    const bad = { ...sale('s-bad'), data: { ...sale('s-bad').data, pounds: -1 } };
    const first = await (await post('/sync/push', { changes: [sale('s1'), bad] }, caja)).json();
    assert.deepEqual(first.accepted, ['sale:s1']);
    assert.equal(first.rejected[0].reason, 'venta inválida');
    const again = await (await post('/sync/push', { changes: [sale('s1')] }, caja)).json();
    assert.deepEqual(again.accepted, ['sale:s1']);
  });

  it('pull respeta permisos de lectura y pagina con cursor', async () => {
    const dueno = await login('dueno');
    const all = await (await get('/sync/pull?since=0', dueno)).json();
    const keys = all.changes.map((c) => `${c.entity}:${c.id}`);
    assert.ok(keys.includes('movement:m1') && keys.includes('sale:s1'));
    const s1 = all.changes.find((c) => c.id === 's1');
    assert.equal(s1.data.recordedBy, 'dueno'); // no se puede suplantar

    const bodega = await login('bodega1');
    const forBodega = await (await get('/sync/pull?since=0', bodega)).json();
    assert.ok(forBodega.changes.every((c) => c.entity !== 'sale' && c.entity !== 'closing'));

    const later = await (await get(`/sync/pull?since=${all.cursor}`, dueno)).json();
    assert.equal(later.changes.length, 0);
  });

  it('rechaza fotos en el payload (no deben salir del teléfono)', async () => {
    const dueno = await login('dueno');
    const m = movement('m-photo');
    m.data.photoBase64 = 'AAAA';
    const body = await (await post('/sync/push', { changes: [m] }, dueno)).json();
    assert.equal(body.rejected.length, 1);
  });
});

const reception = (id, extra = {}) => ({
  entity: 'reception',
  id,
  data: {
    id,
    movementId: id,
    productId: 'p1',
    receivedLb: 9.5,
    note: '',
    recordedBy: 'quien-sea',
    businessDate: '2026-11-30',
    createdAt: '2026-11-30T16:00:00.000Z',
    ...extra,
  },
});

describe('recepciones (caja confirma lo que bajó bodega)', () => {
  it('caja confirma una salida existente; el autor lo fija el servidor', async () => {
    const caja = await login('caja2');
    const body = await (await post('/sync/push', { changes: [reception('m1')] }, caja)).json();
    assert.deepEqual(body.accepted, ['reception:m1']);
    const dueno = await login('dueno');
    const all = await (await get('/sync/pull?since=0', dueno)).json();
    const r = all.changes.find((c) => c.entity === 'reception' && c.id === 'm1');
    assert.equal(r.data.recordedBy, 'caja2');
    assert.equal(r.data.receivedLb, 9.5);
  });

  it('si la salida aún no llegó al servidor, queda pendiente (ni aceptada ni rechazada)', async () => {
    const caja = await login('caja2');
    const body = await (await post('/sync/push', { changes: [reception('m-todavia-no')] }, caja)).json();
    assert.deepEqual(body.accepted, []);
    assert.deepEqual(body.rejected, []);
  });

  it('rechaza una recepción que no coincide con la salida', async () => {
    const caja = await login('caja2');
    const body = await (await post('/sync/push', { changes: [reception('m1', { productId: 'otro' })] }, caja)).json();
    assert.equal(body.rejected[0].reason, 'no coincide con la salida de bodega');
  });

  it('bodega no puede confirmar; caja baja salidas y recepciones pero no cierres', async () => {
    const bodega = await login('bodega1');
    const pushed = await (await post('/sync/push', { changes: [reception('m1')] }, bodega)).json();
    assert.equal(pushed.rejected[0].key, 'reception:m1');

    const caja = await login('caja2');
    const pulled = await (await get('/sync/pull?since=0', caja)).json();
    const kinds = new Set(pulled.changes.map((c) => c.entity));
    assert.ok(kinds.has('movement') && kinds.has('reception'));
    assert.ok(!kinds.has('closing'));
  });
});
