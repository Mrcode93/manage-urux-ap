import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { notify } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { Chip, ChipRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { urfitApi, type UrfitUser, type UrfitUserFilter } from '@/features/urfit/api';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { UrfitUserRow } from '@/features/urfit/UserRow';
import { queryClient } from '@/services/queryClient';

const FILTERS: UrfitUserFilter[] = ['all', 'subscribed', 'free', 'trial', 'expired'];

export default function UrfitUsersScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<UrfitUserFilter>('all');
  const [adding, setAdding] = useState(false);

  const create = async (v: FormValues) => {
    await urfitAdminApi.createUser({ name: fv.str(v.name), phone: fv.str(v.phone), password: fv.str(v.password), plan: fv.str(v.plan) || 'free', isAdmin: fv.bool(v.isAdmin) });
    await queryClient.invalidateQueries({ queryKey: ['urfit', 'users'] });
    void notify(t('dUsers.created'));
  };

  return (
    <ProjectScreen project="urfit" title={t('urfit.users')} trailing={<HeaderButton icon="plus" label={t('dUsers.add')} onPress={() => setAdding(true)} />}>
      <PagedList<UrfitUser>
        queryKey={(search) => keys.urfitUsers(search, filter)}
        fetchPage={(page, search) => urfitApi.users(page, search, filter)}
        searchPlaceholder={t('urfit.searchPlaceholder')}
        emptyIcon="users"
        header={
          <ChipRow>
            {FILTERS.map((f) => (
              <Chip key={f} label={t(`sub.filter.${f}`)} selected={f === filter} onPress={() => setFilter(f)} />
            ))}
          </ChipRow>
        }
        renderItem={(user) => <UrfitUserRow user={user} />}
      />
      <FormSheet
        visible={adding}
        title={t('dUsers.add')}
        fields={[
          { key: 'name', label: t('common.name'), kind: 'text', required: true },
          { key: 'phone', label: t('common.phone'), kind: 'phone', required: true },
          { key: 'password', label: t('common.password'), kind: 'password', required: true },
          { key: 'plan', label: t('uUsers.plan'), kind: 'select', options: (['free', 'trial', 'monthly', 'quarterly', 'annual'] as const).map((p) => ({ value: p, label: t(`urfit.plan.${p}`) })) },
          { key: 'isAdmin', label: t('uUsers.isAdmin'), kind: 'switch' },
        ]}
        initial={{ plan: 'free', isAdmin: false }}
        submitLabel={t('common.create')}
        onSubmit={create}
        onClose={() => setAdding(false)}
      />
    </ProjectScreen>
  );
}

