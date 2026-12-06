import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { ListBody, copyText } from '@/components/shared/ListBody';
import { AppInput, ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { uruxApi, type UruxUser } from '@/features/urux/api';
import { useLicenseActions } from '@/features/urux/useLicenseActions';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDate } from '@/utils/format';

type Action = 'copyPassword' | 'resetPassword' | 'license';

export default function UruxCustomersScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const openLicense = useLicenseActions();
  const [search, setSearch] = useState('');
  const users = useQuery({ queryKey: keys.uruxUsersList, queryFn: uruxApi.users });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(users.data ?? [])]
      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
      .filter((u) => !q || u.username.toLowerCase().includes(q) || (u.device_id ?? '').toLowerCase().includes(q));
  }, [users.data, search]);

  const open = async (user: UruxUser) => {
    const options: { key: Action; label: string; destructive?: boolean }[] = [];
    if (user.passwordDisplay) options.push({ key: 'copyPassword', label: t('urux.copyPassword') });
    if (user.device_id) options.push({ key: 'license', label: t('urux.licenses') });
    options.push({ key: 'resetPassword', label: t('urux.resetPassword'), destructive: true });
    const action = await chooseAction<Action>(user.username, options);

    if (action === 'copyPassword' && user.passwordDisplay) {
      await copyText(user.passwordDisplay);
      void notify(t('common.copied'));
    } else if (action === 'license' && user.device_id) {
      await openLicense(user.device_id);
    } else if (action === 'resetPassword') {
      const ok = await confirmAction({ title: t('urux.resetPassword'), message: t('urux.resetPasswordConfirm', { name: user.username }), confirmLabel: t('urux.resetPassword'), destructive: true });
      if (!ok) return;
      try {
        const password = await uruxApi.resetPassword(user._id);
        if (password) await copyText(password);
        void queryClient.invalidateQueries({ queryKey: keys.uruxUsersList });
        void notify(t('urux.done'), password ? `${t('urux.newPassword', { password })}\n${t('common.copied')}` : undefined);
      } catch (e) {
        void notify(errorText(e));
      }
    }
  };

  return (
    <ProjectScreen project="urux" title={t('urux.customers')} subtitle={users.data ? formatCount(rows.length, lang) : undefined}>
      <div className="lg:w-96">
        <AppInput icon="search" value={search} onChangeText={setSearch} placeholder={t('urux.searchUser')} type="search" />
      </div>
      <ListBody
        query={users}
        rows={rows}
        emptyIcon="users"
        render={(item) => (
          <ListRow
            key={item._id}
            icon="person"
            title={item.username}
            subtitle={[item.device_id ? `${item.device_id.slice(0, 10)}…` : undefined, formatDate(item.created_at, lang)].filter(Boolean).join(' · ')}
            onPress={() => void open(item)}
          />
        )}
      />
    </ProjectScreen>
  );
}
