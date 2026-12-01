import type { ReactNode } from 'react';

import type { ScreenState } from '../../viewmodels/screenState';
import { Banner, ErrorView, LoadingView } from './index';

/**
 * Renderiza los 4 estados de pantalla de forma uniforme.
 * En "offline" muestra el contenido + aviso (los datos son locales y válidos).
 */
export function StateView<T>({
  state,
  onRetry,
  children,
}: {
  state: ScreenState<T>;
  onRetry?: () => void;
  children: (data: T) => ReactNode;
}) {
  switch (state.status) {
    case 'loading':
      return <LoadingView />;
    case 'error':
      return <ErrorView message={state.message} onRetry={onRetry} />;
    case 'offline':
      return (
        <>
          <OfflineBanner pending={state.pending} />
          {children(state.data)}
        </>
      );
    case 'success':
      return <>{children(state.data)}</>;
  }
}

export function OfflineBanner({ pending }: { pending: number }) {
  return (
    <Banner tone="warning">
      Sin conexión. Todo se guarda en el teléfono
      {pending > 0 ? ` (${pending} cambio${pending === 1 ? '' : 's'} por subir)` : ''} y se sincroniza solo cuando vuelva
      el internet.
    </Banner>
  );
}
