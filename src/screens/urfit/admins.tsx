import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { ListBody } from '@/components/shared/ListBody';
import { Badge, ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { ADMIN_ROLES, PERMISSION_KEYS, ROLE_DEFAULT_PERMISSIONS, urfitAdminApi, type UrfitAdminRole } from '@/features/urfit/adminApi';
import { urfitApi, type AdminItem } from '@/features/urfit/api';
import { queryClient } from '@/services/queryClient';
import { isolate } from '@/utils/format';

export default function UrfitAdminsScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const admins = useQuery({ queryKey: keys.urfitAdmins, queryFn: urfitApi.admins });
  // undefined = closed, null = new admin
  const [form, setForm] = useState<AdminItem | null>();

  const fields: FieldSpec[] = [
    { key: 'name', label: t('common.name'), kind: 'text', required: true },
    ...(form ? [] : [{ key: 'phone', label: t('common.phone'), kind: 'phone' as const, required: true }]),
    { key: 'password', label: form ? t('common.passwordKeep') : t('common.password'), kind: 'password', required: !form, hint: t('uAdmins.passwordHint') },
    { key: 'role', label: t('common.role'), kind: 'select', required: true, options: ADMIN_ROLES.map((r) => ({ value: r, label: t(`uAdmins.roles.${r}`) })) },
    { key: 'permissions', label: t('uAdmins.permissions'), kind: 'multiselect', hint: t('uAdmins.permissionsHint'), options: PERMISSION_KEYS.map((p) => ({ value: p, label: t(`uAdmins.perm.${p}`) })) },
    ...(form ? [{ key: 'isBlocked', label: t('admins.blocked'), kind: 'switch' as const }] : []),
  ];
  const save = async (v: FormValues) => {
    const role = fv.str(v.role) as UrfitAdminRole;
    const password = fv.optStr(v.password);
    if (password && password.length < 8) throw new Error(t('uAdmins.passwordHint'));
    // A role other than "custom" carries its own default permissions, like the old web panel.
    const picked = fv.list(v.permissions);
    const permissions = role === 'custom' ? picked : picked.length ? picked : ROLE_DEFAULT_PERMISSIONS[role];
    if (form) await urfitAdminApi.updateAdmin(form.id, { name: fv.str(v.name), role, permissions, isBlocked: fv.bool(v.isBlocked), ...(password ? { password } : {}) });
    else await urfitAdminApi.createAdmin({ name: fv.str(v.name), phone: fv.str(v.phone), password: password ?? '', role, permissions });
    await queryClient.invalidateQueries({ queryKey: keys.urfitAdmins });
    void notify(t('common.saved'));
  };
  const open = async (a: AdminItem) => {
    const action = await chooseAction(a.name || a.phone, [
      { key: 'edit', label: t('common.edit') },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    if (action === 'edit') setForm(a);
    if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name: a.name || a.phone }), confirmLabel: t('common.delete'), destructive: true }))) {
      try {
        await urfitAdminApi.deleteAdmin(a.id);
        await queryClient.invalidateQueries({ queryKey: keys.urfitAdmins });
      } catch (e) {
        void notify(errorText(e));
      }
    }
  };

  return (
    <ProjectScreen project="urfit" title={t('admins.title')} subtitle={t('admins.desc')} trailing={<HeaderButton icon="plus" label={t('dAdmins.add')} onPress={() => setForm(null)} />}>
      <ListBody
        query={admins}
        rows={admins.data}
        emptyIcon="shield"
        render={(a) => {
          const superAdmin = a.adminRole === 'super_admin';
          return (
            <ListRow
              key={a.id}
              icon="shield"
              title={a.name || a.phone}
              subtitle={[isolate(a.phone), superAdmin ? undefined : t('admins.permissions', { count: a.adminPermissions?.length ?? 0 })].filter(Boolean).join(' · ')}
              trailing={a.isBlocked ? <Badge label={t('admins.blocked')} tone="danger" /> : superAdmin ? <Badge label={t('admins.superAdmin')} tone="accent" /> : undefined}
              onPress={() => void open(a)}
            />
          );
        }}
      />
      <FormSheet
        visible={form !== undefined}
        title={form ? form.name || form.phone : t('dAdmins.add')}
        fields={fields}
        initial={
          form
            ? {
                name: form.name,
                role: (ADMIN_ROLES as readonly string[]).includes(form.adminRole) ? form.adminRole : 'custom',
                permissions: form.adminPermissions ?? [],
                isBlocked: form.isBlocked,
              }
            : { role: 'custom', permissions: ROLE_DEFAULT_PERMISSIONS.custom }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}
