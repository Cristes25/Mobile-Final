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

// ---------- Fechas y horas legibles (español, hora de Nicaragua) ----------
// Sin Intl: el resultado es igual en todos los teléfonos y en las pruebas.

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** "2026-12-03" → "jueves 3 de diciembre". */
export function formatLongDate(businessDate: string): string {
  const d = new Date(`${businessDate}T12:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
}

/** "2026-12-03" → "3 dic". */
export function formatShortDate(businessDate: string): string {
  const d = new Date(`${businessDate}T12:00:00Z`);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`;
}

/** ISO → "10:40 a. m." en hora de Nicaragua. */
export function formatTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + NICARAGUA_UTC_OFFSET_HOURS * 3600_000);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  // Espacios no separables: la hora nunca se parte en dos líneas.
  return `${h % 12 === 0 ? 12 : h % 12}:${m}\u00a0${h < 12 ? 'a.\u00a0m.' : 'p.\u00a0m.'}`;
}

/** Saludo según la hora de Nicaragua. */
export function greetingFor(date: Date = new Date()): string {
  const h = new Date(date.getTime() + NICARAGUA_UTC_OFFSET_HOURS * 3600_000).getUTCHours();
  if (h < 12) return 'Buenos días';
  if (h < 18) return 'Buenas tardes';
  return 'Buenas noches';
}

/** "jueves 3 de diciembre" → "Jueves 3 de diciembre" (inicio de oración). */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
