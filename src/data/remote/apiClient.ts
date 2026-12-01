/**
 * Cliente HTTP hacia NUESTRO servidor (carpeta server/), que actúa como proxy:
 * la app no lleva ninguna llave de terceros. La URL base no es secreta y se
 * configura por entorno (EXPO_PUBLIC_API_URL).
 *
 * Regla del CLAUDE.md: toda llamada de red está envuelta en try/catch y
 * NUNCA lanza; devuelve un ApiResult para que el ViewModel caiga a la base local.
 */
import { getToken } from '../secure/secureStorage';

export type ApiFailureKind = 'offline' | 'timeout' | 'unauthorized' | 'forbidden' | 'server' | 'invalid_response' | 'not_configured';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; kind: ApiFailureKind; message: string };

const DEFAULT_TIMEOUT_MS = 10_000;

export function apiBaseUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (!url || url.trim() === '') return null;
  return url.replace(/\/+$/, '');
}

export interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  auth?: boolean;
  timeoutMs?: number;
  /** Señal externa (p. ej. el ViewModel se desmontó). */
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<ApiResult<T>> {
  const base = apiBaseUrl();
  if (!base) {
    return { ok: false, kind: 'not_configured', message: 'No hay servidor configurado.' };
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onExternalAbort);

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.auth !== false) {
      const token = await getToken();
      if (!token) return { ok: false, kind: 'unauthorized', message: 'Sesión sin token.' };
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${base}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });

    if (response.status === 401) return { ok: false, kind: 'unauthorized', message: 'Sesión vencida o inválida.' };
    if (response.status === 403) return { ok: false, kind: 'forbidden', message: 'Tu rol no permite esta acción.' };
    if (!response.ok) return { ok: false, kind: 'server', message: `El servidor respondió ${response.status}.` };

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      return { ok: false, kind: 'invalid_response', message: 'Respuesta inválida del servidor.' };
    }
    if (data === null || data === undefined) {
      return { ok: false, kind: 'invalid_response', message: 'Respuesta vacía del servidor.' };
    }
    return { ok: true, data: data as T };
  } catch {
    if (timedOut) return { ok: false, kind: 'timeout', message: 'El servidor tardó demasiado.' };
    return { ok: false, kind: 'offline', message: 'Sin conexión con el servidor.' };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onExternalAbort);
  }
}
