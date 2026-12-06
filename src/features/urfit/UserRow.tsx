import { router } from '@/navigation/router';
import { useTranslation } from 'react-i18next';

import { Badge, ListRow } from '@/components/ui';
import { useLanguage } from '@/hooks/useDirection';
import { routes } from '@/navigation/routes';
import { formatDate } from '@/utils/format';

import type { UrfitUser } from './api';

export function isPaidActive(user: UrfitUser): boolean {
  const s = user.subscription;
  if (!s?.isActive || s.plan === 'free') return false;
  return !s.endDate || new Date(s.endDate).getTime() > Date.now();
}

/** One URFIT user in any list; opens the user's page. */
export function UrfitUserRow({ user }: { user: UrfitUser }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const plan = user.subscription?.plan ?? 'free';
  const active = isPaidActive(user);
  const end = plan !== 'free' && user.subscription?.endDate ? t('sub.expires', { date: formatDate(user.subscription.endDate, lang) }) : undefined;
  return (
    <ListRow
      icon="person"
      title={user.name || user.phone}
      subtitle={[user.phone, end].filter(Boolean).join(' · ')}
      onPress={() => router.push(routes.urfitUser(user._id))}
      trailing={
        user.isBlocked ? (
          <Badge label={t('urfit.blocked')} tone="danger" />
        ) : (
          <Badge label={t(`urfit.plan.${plan}`)} tone={active ? 'accent' : plan === 'free' ? 'neutral' : 'warning'} />
        )
      }
    />
  );
}
