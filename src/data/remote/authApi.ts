import type { Role } from '../../domain/types';
import { apiRequest, type ApiResult } from './apiClient';

export interface LoginResponse {
  token: string;
  username: string;
  role: Role;
}

function isLoginResponse(x: unknown): x is LoginResponse {
  const o = x as Partial<LoginResponse> | null;
  return (
    !!o &&
    typeof o.token === 'string' &&
    o.token.length >= 32 &&
    typeof o.username === 'string' &&
    (o.role === 'dueno' || o.role === 'bodega' || o.role === 'caja')
  );
}

export async function login(username: string, pin: string): Promise<ApiResult<LoginResponse>> {
  const res = await apiRequest<unknown>('/auth/login', {
    method: 'POST',
    auth: false,
    body: { username, pin },
  });
  if (!res.ok) {
    if (res.kind === 'unauthorized') return { ...res, message: 'Usuario o PIN incorrecto.' };
    return res;
  }
  if (!isLoginResponse(res.data)) {
    return { ok: false, kind: 'invalid_response', message: 'Respuesta de inicio de sesión inválida.' };
  }
  return { ok: true, data: res.data };
}

export async function logoutRemote(): Promise<void> {
  // Si falla (sin red), el token igual se borra localmente.
  await apiRequest('/auth/logout', { method: 'POST', timeoutMs: 4000 });
}
