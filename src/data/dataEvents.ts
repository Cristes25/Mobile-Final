/**
 * Bus mínimo de "los datos locales cambiaron". Los ViewModels se suscriben y
 * DEBEN llamar a la función devuelta al desmontarse (disposición explícita).
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitDataChanged(): void {
  for (const l of [...listeners]) {
    try {
      l();
    } catch {
      // Un listener defectuoso no debe romper a los demás.
    }
  }
}

/** Solo para pruebas. */
export function listenerCount(): number {
  return listeners.size;
}
