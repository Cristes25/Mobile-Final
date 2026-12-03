import type * as Real from '../../src/viewmodels/useLoginViewModel';
import { noop } from './state';

export const useLoginViewModel: typeof Real.useLoginViewModel = () => ({
  serverConfigured: true,
  username: '',
  setUsername: noop,
  pin: '',
  setPin: noop,
  localName: '',
  setLocalName: noop,
  state: { status: 'idle' },
  submitLogin: noop,
  submitLocal: noop,
});
