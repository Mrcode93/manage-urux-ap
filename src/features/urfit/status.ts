import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import type { BadgeTone } from '@/components/ui';
import type { Paged } from '@/features/dnanir/api';

import type { OrderStatus, UrfitOrder } from './api';

export const STATUS_TONE: Record<OrderStatus, BadgeTone> = {
  pending: 'warning',
  confirmed: 'accent',
  shipped: 'accent',
  delivered: 'success',
  cancelled: 'danger',
};

type OrdersCache = InfiniteData<Paged<UrfitOrder>>;

/** There's no single-order endpoint, so the detail screen reads the order from the cached list pages. */
export function findCachedOrder(client: QueryClient, id: string): UrfitOrder | undefined {
  for (const [, data] of client.getQueriesData<OrdersCache>({ queryKey: ['urfit', 'orders'] })) {
    const hit = data?.pages.flatMap((p) => p.items).find((o) => o._id === id);
    if (hit) return hit;
  }
  return undefined;
}

/** Writes a new status into every cached page that holds the order (optimistic update). */
export function patchCachedOrder(client: QueryClient, id: string, status: OrderStatus): void {
  client.setQueriesData<OrdersCache>({ queryKey: ['urfit', 'orders'] }, (data) =>
    data
      ? { ...data, pages: data.pages.map((p) => ({ ...p, items: p.items.map((o) => (o._id === id ? { ...o, status } : o)) })) }
      : data,
  );
}
