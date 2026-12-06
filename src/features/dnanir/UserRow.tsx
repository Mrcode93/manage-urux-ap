import { router } from '@/navigation/router';
import { useTranslation } from 'react-i18next';

import { Badge, ListRow } from '@/components/ui';
import { useLanguage } from '@/hooks/useDirection';
import { routes } from '@/navigation/routes';
import { formatDate } from '@/utils/format';

import type { DnanirUser } from './api';

export function tierOf(user: DnanirUser): 'FREE' | 'BASIC' | 'PRO' {
  return user.subscriptionTier ?? (user.isPro ? 'PRO' : 'FREE');
}

export function expiryOf(user: DnanirUser): string | null | undefined {
  return user.subscriptionExpiresAt ?? user.proExpiresAt;
}

/** One Dnanir user in any list; opens the user's page. */
export function DnanirUserRow({ user }: { user: DnanirUser }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const tier = tierOf(user);
  const expiry = expiryOf(user);
  const details = [
    user.phone ?? user.email,
    tier !== 'FREE' ? (expiry ? t('sub.expires', { date: formatDate(expiry, lang) }) : t('sub.lifetime')) : undefined,
  ];
  return (
    <ListRow
      icon="person"
      title={user.name || user.phone || user.email || user._id}
      subtitle={details.filter(Boolean).join(' · ')}
      onPress={() => router.push(routes.dnanirUser(user._id))}
      trailing={
        !user.isActive ? (
          <Badge label={t('dnanir.inactive')} tone="danger" />
        ) : (
          <Badge label={tier === 'FREE' ? t('sub.free') : tier} tone={tier === 'FREE' ? 'neutral' : 'accent'} />
        )
      }
    />
  );
}
