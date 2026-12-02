/** Utilidades puras de dinero, peso y fecha. Sin dependencias de React ni de I/O. */

const NICARAGUA_UTC_OFFSET_HOURS = -6; // Nicaragua no usa horario de verano.

/** Fecha de negocio (YYYY-MM-DD) en hora de Nicaragua. */
export function businessDateOf(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + NICARAGUA_UTC_OFFSET_HOURS * 3600_000);
  return shifted.toISOString().slice(0, 10);
}

/** Suma (o resta) días a una fecha YYYY-MM-DD. */
export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Libras × precio por libra (centavos) → centavos, redondeado. */
export function amountCents(pounds: number, perLbCents: number): number {
  return Math.round(pounds * perLbCents);
}

export function formatCordobas(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction = (abs % 100).toString().padStart(2, '0');
  return `${negative ? '-' : ''}C$ ${whole}.${fraction}`;
}

export function formatPounds(lb: number): string {
  return `${roundLb(lb).toFixed(2)} lb`;
}

export function roundLb(lb: number): number {
  return Math.round(lb * 100) / 100;
}

/**
 * Convierte texto escrito por el usuario ("1,250.50" o "1250,5") a centavos.
 * Devuelve null si no es un número válido y no negativo.
 */
export function parseCordobasToCents(input: string): number | null {
  const n = parseDecimal(input);
  return n === null ? null : Math.round(n * 100);
}

/** Convierte texto a libras. null si no es válido o es <= 0. */
export function parsePounds(input: string): number | null {
  const n = parseDecimal(input);
  if (n === null || n <= 0 || n > 10_000) return null;
  return roundLb(n);
}

function parseDecimal(input: string): number | null {
  const trimmed = input.trim();
  if (trimmed === '') return null;
  // Acepta coma o punto como separador decimal; quita separadores de miles.
  let normalized = trimmed;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(trimmed)) {
    normalized = trimmed.replace(/,/g, '');
  } else {
    normalized = trimmed.replace(',', '.');
  }
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
