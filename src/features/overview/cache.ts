import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query';

import type { Paged } from '@/features/dnanir/api';

/**
 * Finds an item in any cached infinite list under `prefix`. Used where a
 * backend has no single-item endpoint: the detail screen opens from a list, so
 * the item is already in memory.
 */
export function findInPaged<T extends { _id: string }>(client: QueryClient, prefix: QueryKey, id: string): T | undefined {
  for (const [, data] of client.getQueriesData<InfiniteData<Paged<T>>>({ queryKey: prefix })) {
    const hit = data?.pages?.flatMap((p) => p.items).find((item) => item._id === id);
    if (hit) return hit;
  }
  return undefined;
}
