import { isValidChange } from '../data/sync/validation';

const reception = (data: Record<string, unknown> = {}) => ({
  entity: 'reception',
  id: 'm1',
  data: {
    id: 'm1',
    movementId: 'm1',
    productId: 'posta',
    receivedLb: 9.5,
    note: '',
    recordedBy: 'caja1',
    businessDate: '2026-12-02',
    createdAt: '2026-12-02T16:00:00Z',
    ...data,
  },
});

describe('validación de recepciones que llegan del servidor', () => {
  it('acepta una recepción válida, incluso de 0 lb', () => {
    expect(isValidChange(reception())).toBe(true);
    expect(isValidChange(reception({ receivedLb: 0 }))).toBe(true);
  });

  it('rechaza libras negativas, ids que no coinciden o fechas inválidas', () => {
    expect(isValidChange(reception({ receivedLb: -1 }))).toBe(false);
    expect(isValidChange(reception({ movementId: 'otra' }))).toBe(false);
    expect(isValidChange(reception({ businessDate: 'ayer' }))).toBe(false);
    expect(isValidChange({ entity: 'desconocida', id: 'x', data: {} })).toBe(false);
  });
});
