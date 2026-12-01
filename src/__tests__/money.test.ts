import { businessDateOf, formatCordobas, parseCordobasToCents, parsePounds } from '../domain/money';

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
