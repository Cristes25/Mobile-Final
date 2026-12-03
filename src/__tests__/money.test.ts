import {
  businessDateOf,
  formatCordobas,
  formatLongDate,
  formatShortDate,
  formatTime,
  greetingFor,
  parseCordobasToCents,
  parsePounds,
} from '../domain/money';

describe('money', () => {
  it('formatea córdobas', () => {
    expect(formatCordobas(123456789)).toBe('C$ 1,234,567.89');
    expect(formatCordobas(-550)).toBe('-C$ 5.50');
    expect(formatCordobas(0)).toBe('C$ 0.00');
  });

  it('interpreta lo que escribe el usuario', () => {
    expect(parseCordobasToCents('120')).toBe(12000);
    expect(parseCordobasToCents('120,50')).toBe(12050);
    expect(parseCordobasToCents('1,250.75')).toBe(125075);
    expect(parseCordobasToCents('abc')).toBeNull();
    expect(parseCordobasToCents('-5')).toBeNull();
    expect(parsePounds('2.5')).toBe(2.5);
    expect(parsePounds('0')).toBeNull();
    expect(parsePounds('')).toBeNull();
  });

  it('usa la fecha de Nicaragua (UTC-6) para el día de negocio', () => {
    // 01:00 UTC del 1 de dic = 19:00 del 30 de nov en Managua
    expect(businessDateOf(new Date('2026-12-01T01:00:00Z'))).toBe('2026-11-30');
    expect(businessDateOf(new Date('2026-12-01T06:00:00Z'))).toBe('2026-12-01');
  });
});

describe('fechas y horas legibles', () => {
  it('formatea la fecha en español', () => {
    expect(formatLongDate('2026-12-03')).toBe('jueves 3 de diciembre');
    expect(formatShortDate('2026-01-15')).toBe('15 ene');
  });

  it('muestra la hora de Nicaragua en formato 12 h sin segundos', () => {
    const nb = (s: string) => s.replace(/ /g, '\u00a0'); // espacios no separables
    expect(formatTime('2026-12-03T16:40:00Z')).toBe(nb('10:40 a. m.'));
    expect(formatTime('2026-12-03T18:05:00Z')).toBe(nb('12:05 p. m.'));
    expect(formatTime('2026-12-04T05:30:00Z')).toBe(nb('11:30 p. m.'));
    expect(formatTime('2026-12-03T16:40:00Z')).not.toContain(' ');
    expect(formatTime('no-es-fecha')).toBe('');
  });

  it('saluda según la hora de Nicaragua', () => {
    expect(greetingFor(new Date('2026-12-03T14:00:00Z'))).toBe('Buenos días'); // 8:00
    expect(greetingFor(new Date('2026-12-03T20:00:00Z'))).toBe('Buenas tardes'); // 14:00
    expect(greetingFor(new Date('2026-12-04T02:00:00Z'))).toBe('Buenas noches'); // 20:00
  });
});
