import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { notify } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { Chip, ChipRow } from '@/components/ui';
import { dnanirAdminApi } from '@/features/dnanir/adminApi';
import { dnanirApi, type DnanirUser, type UserFilter } from '@/features/dnanir/api';
import { DnanirUserRow } from '@/features/dnanir/UserRow';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { queryClient } from '@/services/queryClient';

const FILTERS: UserFilter[] = ['all', 'subscribed', 'free', 'pro', 'basic', 'expiring'];

export default function DnanirUsersScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<UserFilter>('all');
  const [adding, setAdding] = useState(false);

  const create = async (v: FormValues) => {
    await dnanirAdminApi.createUser({ name: fv.str(v.name), phone: fv.str(v.phone), password: fv.str(v.password) });
    await queryClient.invalidateQueries({ queryKey: ['dnanir', 'users'] });
    void notify(t('dUsers.created'));
  };

  return (
    <ProjectScreen project="dnanir" title={t('dnanir.users')} trailing={<HeaderButton icon="plus" label={t('dUsers.add')} onPress={() => setAdding(true)} />}>
      <PagedList<DnanirUser>
        queryKey={(search) => keys.dnanirUsers(search, filter)}
        fetchPage={(page, search) => dnanirApi.users(page, search, filter)}
        searchPlaceholder={t('dnanir.searchPlaceholder')}
        emptyIcon="users"
        header={
          <ChipRow>
            {FILTERS.map((f) => (
              <Chip key={f} label={t(`sub.filter.${f}`)} selected={f === filter} onPress={() => setFilter(f)} />
            ))}
          </ChipRow>
        }
        renderItem={(user) => <DnanirUserRow user={user} />}
      />
      <FormSheet
        visible={adding}
        title={t('dUsers.add')}
        fields={[
          { key: 'name', label: t('common.name'), kind: 'text', required: true },
          { key: 'phone', label: t('common.phone'), kind: 'phone', required: true },
          { key: 'password', label: t('common.password'), kind: 'password', required: true },
        ]}
        submitLabel={t('common.create')}
        onSubmit={create}
        onClose={() => setAdding(false)}
      />
    </ProjectScreen>
  );
}

