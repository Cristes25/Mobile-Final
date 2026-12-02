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

export type RecibirStackParams = {
  Receptions: undefined;
  ReceptionForm: { movementId: string };
};

/** Pedido a mataderos + productos y precios (solo dueño). */
export type PedidoStackParams = {
  Order: undefined;
  Products: undefined;
  ProductForm: { id: string | null };
};

export type InicioStackParams = { Dashboard: undefined };
export type CierreStackParams = { Closing: undefined };

export type TabParams = {
  Inicio: undefined;
  Bodega: undefined;
  Recibir: undefined;
  Ventas: undefined;
  Cierre: undefined;
  Pedido: undefined;
};
