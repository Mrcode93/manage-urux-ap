import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { ListBody } from '@/components/shared/ListBody';
import { Badge, ListRow } from '@/components/ui';
import { dnanirAdminApi, type AdminRole, type DnanirAdmin } from '@/features/dnanir/adminApi';
import { queryClient } from '@/services/queryClient';

const KEY = ['dnanir', 'admins'] as const;
const ROLES: AdminRole[] = ['admin', 'manager', 'super_admin'];

export default function DnanirAdminsScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const admins = useQuery({ queryKey: KEY, queryFn: dnanirAdminApi.admins });
  // undefined = closed, null = new, otherwise the admin being edited
  const [editing, setEditing] = useState<DnanirAdmin | null>();

  const fields: FieldSpec[] = [
    { key: 'name', label: t('common.name'), kind: 'text', required: true },
    { key: 'username', label: t('common.username'), kind: 'text', required: true },
    { key: 'email', label: t('common.email'), kind: 'email' },
    { key: 'password', label: editing ? t('common.passwordKeep') : t('common.password'), kind: 'password', required: !editing },
    { key: 'role', label: t('common.role'), kind: 'select', required: true, options: ROLES.map((r) => ({ value: r, label: t(`dAdmins.roles.${r}`) })) },
    { key: 'isActive', label: t('common.active'), kind: 'switch' },
  ];

  const save = async (v: FormValues) => {
    const body = { name: fv.str(v.name), username: fv.str(v.username), email: fv.optStr(v.email), role: fv.str(v.role) as AdminRole, isActive: fv.bool(v.isActive) };
    const password = fv.optStr(v.password);
    if (editing) await dnanirAdminApi.updateAdmin(editing._id, { ...body, ...(password ? { password } : {}) });
    else await dnanirAdminApi.createAdmin({ ...body, password: password ?? '' });
    await queryClient.invalidateQueries({ queryKey: KEY });
    void notify(t('common.saved'));
  };

  const open = async (a: DnanirAdmin) => {
    const action = await chooseAction(a.name, [
      { key: 'edit', label: t('common.edit') },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    if (action === 'edit') setEditing(a);
    if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name: a.name }), confirmLabel: t('common.delete'), destructive: true }))) {
      try {
        await dnanirAdminApi.deleteAdmin(a._id);
        await queryClient.invalidateQueries({ queryKey: KEY });
      } catch (e) {
        void notify(errorText(e));
      }
    }
  };

  return (
    <ProjectScreen project="dnanir" title={t('dAdmins.title')} subtitle={t('dAdmins.desc')} trailing={<HeaderButton icon="plus" label={t('common.add')} onPress={() => setEditing(null)} />}>
      <ListBody
        query={admins}
        rows={admins.data}
        emptyIcon="shield"
        render={(a) => (
          <ListRow
            key={a._id}
            icon="shield"
            title={a.name}
            subtitle={[`@${a.username}`, t(`dAdmins.roles.${a.role}`), a.email].filter(Boolean).join(' · ')}
            trailing={<Badge label={a.isActive ? t('common.active') : t('common.inactive')} tone={a.isActive ? 'success' : 'neutral'} />}
            onPress={() => void open(a)}
          />
        )}
      />
      <FormSheet
        visible={editing !== undefined}
        title={editing ? t('dAdmins.edit') : t('dAdmins.add')}
        fields={fields}
        initial={editing ? { name: editing.name, username: editing.username, email: editing.email ?? '', role: editing.role, isActive: editing.isActive } : { role: 'admin', isActive: true }}
        submitLabel={editing ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setEditing(undefined)}
      />
    </ProjectScreen>
  );
}
