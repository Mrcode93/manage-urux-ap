import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { Chip, ChipRow, StatGrid, StatTile } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { urfitApi, type MemberStatus, type UrfitUser } from '@/features/urfit/api';
import { UrfitUserRow } from '@/features/urfit/UserRow';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount } from '@/utils/format';

const STATUSES: { value: MemberStatus; key: 'active' | 'expired' | 'trial_active' | 'all' }[] = [
  { value: 'active', key: 'active' },
  { value: 'trial_active', key: 'trial_active' },
  { value: 'expired', key: 'expired' },
  { value: '', key: 'all' },
];

export default function UrfitSubscriptionsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const [status, setStatus] = useState<MemberStatus>('active');
  const stats = useQuery({ queryKey: keys.urfitSubStats, queryFn: urfitApi.subscriptionStats });
  const s = stats.data;

  return (
    <ProjectScreen project="urfit" title={t('sub.subscriptions')} subtitle={t('sub.subscriptionsDesc')}>
      <StatGrid>
        <StatTile icon="money" label={t('sub.newPaid')} value={formatCount(s?.newPaidThisMonth, lang)} />
        <StatTile icon="clock" label={t('sub.expiringSoon')} value={formatCount(s?.expiringSoon, lang)} />
        <StatTile icon="activity" label={t('sub.activeTrials')} value={formatCount(s?.activeTrials, lang)} />
        {s?.activeByPlan
          ?.filter((p) => p._id !== 'free')
          .map((p) => (
            <StatTile key={p._id} icon="shield" label={t(`urfit.plan.${p._id as 'monthly'}`, { defaultValue: p._id })} value={formatCount(p.count, lang)} />
          ))}
      </StatGrid>
      <PagedList<UrfitUser>
        queryKey={(search) => keys.urfitMembers(search, status)}
        fetchPage={(page, search) => urfitApi.members(page, search, status)}
        searchPlaceholder={t('urfit.searchPlaceholder')}
        emptyIcon="shield"
        header={
          <ChipRow>
            {STATUSES.map((o) => (
              <Chip key={o.key} label={t(`sub.filter.${o.key}`)} selected={o.value === status} onPress={() => setStatus(o.value)} />
            ))}
          </ChipRow>
        }
        renderItem={(user) => <UrfitUserRow user={user} />}
      />
    </ProjectScreen>
  );
}
