import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { ListBody } from '@/components/shared/ListBody';
import { Badge, ListRow, StatTile, type BadgeTone } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { urfitApi, type SakinahDonation } from '@/features/urfit/api';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatDateTime, formatMoney } from '@/utils/format';

const TONE: Record<SakinahDonation['status'], BadgeTone> = { completed: 'success', pending: 'warning', failed: 'danger', cancelled: 'neutral' };

export default function UrfitSakinahScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const data = useQuery({ queryKey: keys.urfitSakinah, queryFn: urfitApi.sakinah });
  const s = data.data;
  const money = (amount: number, currency = 'IQD') => formatMoney(amount, currency === 'IQD' ? t('common.iqd') : currency, lang);

  return (
    <ProjectScreen project="urfit" title={t('sakinah.title')} subtitle={t('sakinah.desc')}>
      {s ? (
        <div className="grid gap-3 md:grid-cols-3">
          <StatTile icon="money" label={t('sakinah.total')} value={money(s.totalAmount)} />
          <StatTile icon="users" label={t('sakinah.donors')} value={formatCount(s.totalDonors, lang)} />
          <StatTile icon="activity" label={t('sakinah.attempts')} value={formatCount(s.totalAttempts, lang)} />
        </div>
      ) : null}
      <ListBody
        query={data}
        rows={s?.donations}
        emptyIcon="money"
        render={(d) => (
          <ListRow
            key={d.id}
            icon="money"
            title={`${d.donorName || t('sakinah.anonymous')} · ${money(d.amount, d.currency)}`}
            subtitle={[formatDateTime(d.createdAt, lang), d.note].filter(Boolean).join(' · ')}
            trailing={<Badge label={t(`acc.status.${d.status}`)} tone={TONE[d.status]} />}
          />
        )}
      />
    </ProjectScreen>
  );
}
