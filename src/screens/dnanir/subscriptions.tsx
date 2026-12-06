import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { Chip, ChipRow, StatTile } from '@/components/ui';
import { dnanirApi, type DnanirUser, type UserFilter } from '@/features/dnanir/api';
import { DnanirUserRow } from '@/features/dnanir/UserRow';
import { keys, useDnanirOverview } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount } from '@/utils/format';

const FILTERS: UserFilter[] = ['subscribed', 'pro', 'basic', 'expiring'];

export default function DnanirSubscriptionsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const [filter, setFilter] = useState<UserFilter>('subscribed');
  const { stats } = useDnanirOverview();

  return (
    <ProjectScreen project="dnanir" title={t('sub.subscriptions')} subtitle={t('sub.subscriptionsDesc')}>
      <div className="grid gap-3 sm:grid-cols-2 xl:w-2/3">
        <StatTile icon="shield" label={t('dnanir.proUsers')} value={formatCount(stats?.proUsers, lang)} />
        <StatTile icon="check" label={t('dnanir.basicUsers')} value={formatCount(stats?.basicUsers ?? 0, lang)} />
      </div>
      <PagedList<DnanirUser>
        queryKey={(search) => keys.dnanirUsers(search, filter)}
        fetchPage={(page, search) => dnanirApi.users(page, search, filter)}
        searchPlaceholder={t('dnanir.searchPlaceholder')}
        emptyIcon="shield"
        header={
          <ChipRow>
            {FILTERS.map((f) => (
              <Chip key={f} label={t(`sub.filter.${f}`)} selected={f === filter} onPress={() => setFilter(f)} />
            ))}
          </ChipRow>
        }
        renderItem={(user) => <DnanirUserRow user={user} />}
      />
    </ProjectScreen>
  );
}
