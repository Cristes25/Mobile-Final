/** Duraciones y curvas compartidas (ver skill expo-animation). */
export const motion = {
  press: 120, // feedback de presión
  fast: 200, // cambios pequeños de estado, avisos
  base: 300,
  /** Ease-out fuerte para UI. Nunca ease-in. */
  easeOut: 'cubic-bezier(0.23, 1, 0.32, 1)',
  pressScale: 0.97,
} as const;
