import type * as Real from '../../src/viewmodels/useClosingViewModel';
import { previewLocked, summary, TODAY } from './fixtures';
import { noop, noopAsync, ok } from './state';

export const useClosingViewModel: typeof Real.useClosingViewModel = () => ({
  locked: previewLocked,
  unlock: noopAsync,
  unlockError: null,
  state: ok({ live: summary, closing: null }),
  date: TODAY,
  isToday: true,
  previousDay: noop,
  nextDay: noop,
  cashCounted: '3,540.00',
  setCashCounted: noop,
  notes: '',
  setNotes: noop,
  cashDiff: 354_000 - summary.salesByMethod.efectivo,
  submit: { status: 'editing' },
  closeDay: noopAsync,
});
