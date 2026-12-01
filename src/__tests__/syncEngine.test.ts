/**
 * Simula el "Offline Drop Demo": se corta la red a mitad de la sincronización
 * y se verifica que no se pierde ningún cambio.
 */
import type { ApiResult } from '../data/remote/apiClient';
import type { PullResponse, PushResponse } from '../data/remote/syncApi';
import type { OutboxItem, SyncChange } from '../data/repositories/syncTypes';
import { SyncEngine, type SyncRemote, type SyncStore } from '../data/sync/syncEngine';

const sale = (id: string): SyncChange => ({
  entity: 'sale',
  id,
  data: {
    id,
    productId: 'p1',
    pounds: 2,
    unitPriceCents: 12000,
    unitCostCents: 9000,
    paymentMethod: 'efectivo',
    recordedBy: 'caja',
    businessDate: '2026-11-30',
    createdAt: '2026-11-30T15:00:00Z',
  },
});

class MemoryStore implements SyncStore {
  outbox: OutboxItem[] = [];
  applied: SyncChange[] = [];
  state = new Map<string, string>();
  private seq = 0;
  add(change: SyncChange) {
    this.outbox.push({ seq: ++this.seq, change, attempts: 0 });
  }
  async peekOutbox(limit: number) {
    return this.outbox.slice(0, limit);
  }
  async removeFromOutbox(seqs: number[]) {
    this.outbox = this.outbox.filter((o) => !seqs.includes(o.seq));
  }
  async markOutboxAttempt(seqs: number[]) {
    for (const o of this.outbox) if (seqs.includes(o.seq)) o.attempts++;
  }
  async applyRemoteChanges(changes: SyncChange[]) {
    this.applied.push(...changes);
  }
  async getSyncState(k: string) {
    return this.state.get(k) ?? null;
  }
  async setSyncState(k: string, v: string) {
    this.state.set(k, v);
  }
  async pendingOutboxCount() {
    return this.outbox.length;
  }
}

const offline = { ok: false as const, kind: 'offline' as const, message: 'Sin conexión' };

function remote(overrides: Partial<SyncRemote> = {}): SyncRemote & { pushed: SyncChange[] } {
  const pushed: SyncChange[] = [];
  return {
    pushed,
    async pushChanges(changes): Promise<ApiResult<PushResponse>> {
      pushed.push(...changes);
      return { ok: true, data: { accepted: changes.map((c) => `${c.entity}:${c.id}`), rejected: [] } };
    },
    async pullChanges(): Promise<ApiResult<PullResponse>> {
      return { ok: true, data: { changes: [], cursor: 0, hasMore: false } };
    },
    ...overrides,
  };
}

describe('SyncEngine', () => {
  it('sube el outbox y lo vacía', async () => {
    const store = new MemoryStore();
    store.add(sale('a'));
    store.add(sale('b'));
    const r = remote();
    const out = await new SyncEngine(store, r, 1).runOnce();
    expect(out).toEqual({ kind: 'synced', pushed: 2, pulled: 0, pending: 0 });
    expect(r.pushed.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('sin red: no pierde nada y lo reporta como offline (no como error)', async () => {
    const store = new MemoryStore();
    store.add(sale('a'));
    const out = await new SyncEngine(store, remote({ pushChanges: async () => offline })).runOnce();
    expect(out.kind).toBe('offline');
    expect(store.outbox).toHaveLength(1);
    expect(store.outbox[0].attempts).toBe(1);
  });

  it('corte de red a mitad: lo ya aceptado sale, lo demás queda', async () => {
    const store = new MemoryStore();
    ['a', 'b', 'c'].forEach((id) => store.add(sale(id)));
    let calls = 0;
    const r = remote({
      pushChanges: async (changes) => {
        calls++;
        if (calls > 1) return offline;
        return { ok: true, data: { accepted: changes.map((c) => `${c.entity}:${c.id}`), rejected: [] } };
      },
    });
    const out = await new SyncEngine(store, r, 1).runOnce();
    expect(out.kind).toBe('offline');
    expect(store.outbox.map((o) => o.change.id)).toEqual(['b', 'c']);

    // Vuelve la red → se completa.
    const out2 = await new SyncEngine(store, remote(), 1).runOnce();
    expect(out2.kind).toBe('synced');
    expect(store.outbox).toHaveLength(0);
  });

  it('una respuesta parcial deja los no aceptados para reintentar', async () => {
    const store = new MemoryStore();
    store.add(sale('a'));
    store.add(sale('b'));
    const r = remote({ pushChanges: async () => ({ ok: true, data: { accepted: ['sale:a'], rejected: [] } }) });
    await new SyncEngine(store, r).runOnce();
    expect(store.outbox.map((o) => o.change.id)).toEqual(['b']);
  });

  it('baja cambios de otros teléfonos, guarda el cursor y descarta basura', async () => {
    const store = new MemoryStore();
    const r = remote({
      pullChanges: async (since) =>
        since === 0
          ? { ok: true, data: { changes: [sale('x'), { entity: 'sale', id: 'bad', data: {} } as unknown as SyncChange], cursor: 7, hasMore: true } }
          : { ok: true, data: { changes: [sale('y')], cursor: 9, hasMore: false } },
    });
    const out = await new SyncEngine(store, r).runOnce();
    expect(out).toMatchObject({ kind: 'synced', pulled: 2 });
    expect(store.applied.map((c) => c.id)).toEqual(['x', 'y']);
    expect(store.state.get('pull_cursor')).toBe('9');
  });

  it('sesión vencida → unauthorized', async () => {
    const store = new MemoryStore();
    store.add(sale('a'));
    const r = remote({ pushChanges: async () => ({ ok: false, kind: 'unauthorized', message: 'x' }) });
    expect((await new SyncEngine(store, r).runOnce()).kind).toBe('unauthorized');
  });

  it('un error de la base local nunca se propaga como excepción', async () => {
    const store = new MemoryStore();
    store.peekOutbox = async () => {
      throw new Error('disco lleno');
    };
    const out = await new SyncEngine(store, remote()).runOnce();
    expect(out).toMatchObject({ kind: 'error', message: 'disco lleno' });
  });
});
