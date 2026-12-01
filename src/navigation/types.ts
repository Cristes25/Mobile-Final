import type { MovementKind } from '../domain/types';

export type BodegaStackParams = {
  Movements: undefined;
  MovementForm: { kind: MovementKind };
  MovementDetail: { id: string };
};

export type VentasStackParams = {
  Sales: undefined;
  SaleForm: undefined;
};

export type ProductosStackParams = {
  Products: undefined;
  ProductForm: { id: string | null };
};

export type TabParams = {
  Inicio: undefined;
  Bodega: undefined;
  Ventas: undefined;
  Cierre: undefined;
  Productos: undefined;
};
