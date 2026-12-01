import type { SyncChange } from '../repositories/syncTypes';
import { apiRequest, type ApiResult } from './apiClient';

export interface PushResponse {
  /** ids (entity:id) aceptados por el servidor; el resto se reintenta. */
  accepted: string[];
  rejected: { key: string; reason: string }[];
}

export interface PullResponse {
  changes: SyncChange[];
  cursor: number;
  hasMore: boolean;
}

export const changeKey = (c: Pick<SyncChange, 'entity' | 'id'>) => `${c.entity}:${c.id}`;

export async function pushChanges(changes: SyncChange[], signal?: AbortSignal): Promise<ApiResult<PushResponse>> {
  const res = await apiRequest<Partial<PushResponse>>('/sync/push', { method: 'POST', body: { changes }, signal });
  if (!res.ok) return res;
  if (!Array.isArray(res.data.accepted)) {
    return { ok: false, kind: 'invalid_response', message: 'Respuesta de sincronización inválida.' };
  }
  return { ok: true, data: { accepted: res.data.accepted, rejected: res.data.rejected ?? [] } };
}

export async function pullChanges(since: number, signal?: AbortSignal): Promise<ApiResult<PullResponse>> {
  const res = await apiRequest<Partial<PullResponse>>(`/sync/pull?since=${encodeURIComponent(String(since))}`, {
    signal,
  });
  if (!res.ok) return res;
  const { changes, cursor, hasMore } = res.data;
  if (!Array.isArray(changes) || typeof cursor !== 'number') {
    return { ok: false, kind: 'invalid_response', message: 'Respuesta de sincronización inválida.' };
  }
  return { ok: true, data: { changes, cursor, hasMore: hasMore === true } };
}
