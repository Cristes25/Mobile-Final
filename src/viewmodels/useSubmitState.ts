import { useCallback, useState } from 'react';

import { haptics } from '../hardware/haptics';
import type { SubmitState } from './screenState';

/**
 * Estado de un formulario (editing → saving → saved | error) con vibración de resultado:
 * éxito al guardar, error al fallar. Una vibración por intento, junto con el mensaje en pantalla.
 */
export function useSubmitState() {
  const [submit, setSubmitRaw] = useState<SubmitState>({ status: 'editing' });
  const setSubmit = useCallback((next: SubmitState) => {
    if (next.status === 'saved') haptics.success();
    else if (next.status === 'error') haptics.error();
    setSubmitRaw(next);
  }, []);
  return [submit, setSubmit] as const;
}
