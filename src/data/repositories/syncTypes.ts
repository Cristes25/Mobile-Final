/** Formato de cambios que viajan entre la app y el servidor (debe coincidir con server/). */
import type { DailyClosing, Movement, Product, Sale } from '../../domain/types';

export type SyncEntity = 'product' | 'movement' | 'sale' | 'closing';

export type RemoteMovement = Omit<Movement, 'photoBase64'>;

export type SyncChange =
  | { entity: 'product'; id: string; data: Product }
  | { entity: 'movement'; id: string; data: RemoteMovement }
  | { entity: 'sale'; id: string; data: Sale }
  | { entity: 'closing'; id: string; data: DailyClosing };

export interface OutboxItem {
  seq: number;
  change: SyncChange;
  attempts: number;
}
