import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useErrorText } from '@/components/shared/feedback';
import { AppInput, EmptyState, ErrorState, LoadingState, RowList, SkeletonRow, type IconName } from '@/components/ui';
import type { Paged } from '@/features/dnanir/api';

const SEARCH_DEBOUNCE_MS = 350;

/** Server-paginated list with optional debounced search; loads the next page as you reach the end. */
export function PagedList<T extends { _id: string }>({
  queryKey,
  fetchPage,
  renderItem,
  searchPlaceholder,
  header,
  listHeader,
  emptyIcon = 'inbox',
}: {
  queryKey: (search: string) => QueryKey;
  fetchPage: (page: number, search: string) => Promise<Paged<T>>;
  renderItem: (item: T) => ReactElement;
  searchPlaceholder?: string;
  /** Filters, next to the search box. */
  header?: ReactElement;
  /** Above the list (summaries, charts). */
  listHeader?: ReactElement;
  emptyIcon?: IconName;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setTimeout(() => setSearch(input.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [input]);

  const query = useInfiniteQuery({
    queryKey: queryKey(search),
    queryFn: ({ pageParam }) => fetchPage(pageParam, search),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  });

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) void fetchNextPage();
    }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const total = query.data?.pages[0]?.total;

  return (
    <div className="flex flex-col gap-4">
      {searchPlaceholder || header ? (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {searchPlaceholder ? (
            <div className="lg:w-96">
              <AppInput icon="search" value={input} onChangeText={setInput} placeholder={searchPlaceholder} type="search" />
            </div>
          ) : null}
          {header ? <div className="min-w-0 flex-1">{header}</div> : null}
        </div>
      ) : null}
      {listHeader}
      {query.isLoading ? (
        <LoadingState />
      ) : query.error ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState message={t('common.empty')} icon={emptyIcon} />
        </div>
      ) : (
        <>
          {typeof total === 'number' ? <p className="text-[13px] text-ink-3">{`${items.length} / ${total}`}</p> : null}
          <RowList>
            {items.map((item) => (
              <div key={item._id}>{renderItem(item)}</div>
            ))}
            {isFetchingNextPage ? (
              <>
                <SkeletonRow />
                <SkeletonRow />
              </>
            ) : null}
          </RowList>
        </>
      )}
      <div ref={sentinel} />
    </div>
  );
}
