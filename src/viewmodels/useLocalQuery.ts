import { useCallback, useEffect, useRef, useState } from 'react';

import { onDataChanged } from '../data/dataEvents';
import type { ScreenState } from './screenState';
import { useSync } from './SyncProvider';

/**
 * Carga datos de la base local y los expone como ScreenState.
 *  - Recarga sola cuando cambian los datos (escritura local o pull del servidor).
 *  - Marca "offline" cuando no hay red, pero SIGUE mostrando los datos locales.
 *  - Al desmontar: se desuscribe y descarta respuestas tardías (sin setState
 *    sobre componentes muertos → sin fugas de memoria en rotación/navegación).
 */
export function useLocalQuery<T>(loader: () => Promise<T>, deps: readonly unknown[]) {
  const [state, setState] = useState<ScreenState<T>>({ status: 'loading' });
  const { status: sync } = useSync();
  const generation = useRef(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const reload = useCallback(async () => {
    const myGen = ++generation.current;
    try {
      const data = await loaderRef.current();
      if (myGen !== generation.current) return; // respuesta vieja o pantalla desmontada
      setState({ status: 'success', data });
    } catch (error) {
      if (myGen !== generation.current) return;
      setState({
        status: 'error',
        message:
          error instanceof Error
            ? `No se pudo leer la base de datos local: ${error.message}`
            : 'No se pudo leer la base de datos local.',
      });
    }
  }, []);

  useEffect(() => {
    setState({ status: 'loading' });
    void reload();
    const unsubscribe = onDataChanged(() => void reload());
    return () => {
      unsubscribe();
      generation.current++; // invalida cargas en vuelo
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const offline = sync.phase !== 'disabled' && !sync.online;
  const exposed: ScreenState<T> =
    offline && state.status === 'success' ? { status: 'offline', data: state.data, pending: sync.pending } : state;

  return { state: exposed, reload };
}
