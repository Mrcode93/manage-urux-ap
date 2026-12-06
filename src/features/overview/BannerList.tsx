import { useMutation, useQuery, type QueryKey } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { notify, useErrorText } from '@/components/shared/feedback';
import { Badge, EmptyState, ErrorState, LoadingState, Switch } from '@/components/ui';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatCount } from '@/utils/format';

export interface BannerItem {
  id: string;
  title: string;
  text: string;
  imageUrl?: string;
  enabled: boolean;
  clicks?: number;
  /** The backend's own record, for the screen's edit form. */
  raw?: unknown;
}

/**
 * In-app banners of one project: see them as users do and switch each on or
 * off. Clicking a banner calls `onPress` (the screen offers edit / delete).
 */
export function BannerList({
  queryKey,
  load,
  setEnabled,
  onPress,
}: {
  queryKey: QueryKey;
  load: () => Promise<BannerItem[]>;
  setEnabled: (id: string, enabled: boolean) => Promise<void>;
  onPress?: (id: string) => void;
}) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const banners = useQuery({ queryKey, queryFn: load });

  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => setEnabled(id, enabled),
    onMutate: async ({ id, enabled }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<BannerItem[]>(queryKey);
      queryClient.setQueryData<BannerItem[]>(queryKey, (rows) => rows?.map((b) => (b.id === id ? { ...b, enabled } : b)));
      return { previous };
    },
    onError: (e, _vars, ctx) => {
      queryClient.setQueryData(queryKey, ctx?.previous);
      void notify(errorText(e));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  if (banners.isLoading) return <LoadingState variant="cards" rows={4} />;
  if (banners.error) return <ErrorState message={errorText(banners.error)} onRetry={() => void banners.refetch()} />;
  if (!banners.data?.length)
    return (
      <div className="card">
        <EmptyState message={t('common.empty')} icon="image" />
      </div>
    );

  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {banners.data.map((b) => (
        <div key={b.id} className={`card overflow-hidden transition-opacity ${b.enabled ? '' : 'opacity-60'}`}>
          <button type="button" disabled={!onPress} onClick={() => onPress?.(b.id)} className="block w-full text-start">
            {b.imageUrl ? <img src={b.imageUrl} alt="" className="aspect-[2.4] w-full bg-surface object-cover" /> : <div className="aspect-[2.4] w-full bg-surface" />}
          </button>
          <div className="flex items-center gap-3 p-4">
            <button type="button" disabled={!onPress} onClick={() => onPress?.(b.id)} className="min-w-0 flex-1 text-start">
              <p className="truncate text-sm font-semibold text-ink">{b.title}</p>
              {b.text ? <p className="line-clamp-2 text-[13px] text-ink-2">{b.text}</p> : null}
              <div className="mt-2 flex items-center gap-2">
                <Badge label={b.enabled ? t('banners.on') : t('banners.off')} tone={b.enabled ? 'success' : 'neutral'} />
                {b.clicks !== undefined ? <span className="text-xs text-ink-3">{t('banners.clicks', { count: b.clicks, formatted: formatCount(b.clicks, lang) })}</span> : null}
              </div>
            </button>
            <Switch label={b.title} value={b.enabled} onValueChange={(enabled) => toggle.mutate({ id: b.id, enabled })} />
          </div>
        </div>
      ))}
    </div>
  );
}
