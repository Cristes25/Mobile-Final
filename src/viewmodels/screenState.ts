/**
 * Máquina de estados de TODA pantalla que carga datos:
 *
 *   loading ──ok──▶ success ◀──red vuelve── offline
 *      │                │                      ▲
 *      └──falla──▶ error ◀─────────────────────┘ (solo si falla la base local)
 *
 * "offline" NO es un error: los datos vienen de la base local cifrada y la UI
 * muestra un aviso de que se sincronizarán cuando vuelva la red.
 */
export type ScreenState<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'offline'; data: T; pending: number }
  | { status: 'error'; message: string };

export type SubmitState =
  | { status: 'editing' }
  | { status: 'saving' }
  | { status: 'saved'; message: string }
  | { status: 'error'; message: string };

export function dataOf<T>(state: ScreenState<T>): T | null {
  return state.status === 'success' || state.status === 'offline' ? state.data : null;
}
