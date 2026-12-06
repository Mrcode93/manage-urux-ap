import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction } from '@/components/shared/feedback';
import { ListBody } from '@/components/shared/ListBody';
import { ListRow, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { useOptimisticToggle } from '@/features/overview/useOptimisticToggle';
import { uruxApi, type UruxAdmin } from '@/features/urux/api';
import { useLanguage } from '@/hooks/useDirection';
import { formatDate } from '@/utils/format';

export default function UruxAdminsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const admins = useQuery({ queryKey: keys.uruxAdmins, queryFn: uruxApi.admins });
  const toggle = useOptimisticToggle<UruxAdmin>({
    queryKey: keys.uruxAdmins,
    match: (a, b) => a._id === b._id,
    apply: (a, v) => ({ ...a, isActive: v }),
    send: (a, v) => uruxApi.setAdminActive(a._id, v),
  });

  const onToggle = async (a: UruxAdmin, value: boolean) => {
    if (!value) {
      const ok = await confirmAction({ title: a.name || a.username, message: t('urux.disableConfirm', { name: a.name || a.username }), confirmLabel: t('urux.turnOff'), destructive: true });
      if (!ok) return;
    }
    toggle(a, value);
  };

  return (
    <ProjectScreen project="urux" title={t('urux.admins')} subtitle={t('urux.adminsDesc')}>
      <ListBody
        query={admins}
        rows={admins.data}
        emptyIcon="shield"
        render={(a) => (
          <ListRow
            key={a._id}
            icon="shield"
            title={a.name || a.username}
            subtitle={[a.username, a.role, a.lastLogin ? t('urux.lastLogin', { date: formatDate(a.lastLogin, lang) }) : undefined].filter(Boolean).join(' · ')}
            trailing={<Switch label={a.username} value={a.isActive} onValueChange={(v) => void onToggle(a, v)} />}
          />
        )}
      />
    </ProjectScreen>
  );
}
