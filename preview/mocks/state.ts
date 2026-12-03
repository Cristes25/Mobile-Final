import type { ScreenState } from '../../src/viewmodels/screenState';
import { previewOffline } from './fixtures';

export function ok<T>(data: T): ScreenState<T> {
  return previewOffline ? { status: 'offline', data, pending: 3 } : { status: 'success', data };
}
export const noop = () => undefined;
export const noopAsync = async () => undefined;
