import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, localDateTime, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { ListBody } from '@/components/shared/ListBody';
import { Badge, ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { ANNOUNCEMENT_ICONS, ANNOUNCEMENT_SCREENS, urfitAdminApi, type Announcement, type AnnouncementBody } from '@/features/urfit/adminApi';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDateTime } from '@/utils/format';

const TONE = { live: 'success', scheduled: 'accent', covered: 'neutral', off: 'neutral', ended: 'neutral' } as const;

function stateOf(a: Announcement, currentId: string | null): keyof typeof TONE {
  const now = new Date();
  if (new Date(a.endsAt) <= now) return 'ended';
  if (!a.isActive) return 'off';
  if (new Date(a.startsAt) > now) return 'scheduled';
  return a.id === currentId ? 'live' : 'covered';
}

const refresh = () => queryClient.invalidateQueries({ queryKey: keys.urfitAnnouncements });
const hasButton = (v: FormValues) => v.actionType !== 'none';

export default function UrfitAnnouncementsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const list = useQuery({ queryKey: keys.urfitAnnouncements, queryFn: urfitAdminApi.announcements });
  // undefined = closed, null = new announcement
  const [form, setForm] = useState<Announcement | null>();

  const fields: FieldSpec[] = [
    { key: 'title', label: t('common.title'), kind: 'text', required: true },
    { key: 'text', label: t('common.text'), kind: 'multiline', required: true },
    { key: 'icon', label: t('uAnnounce.icon'), kind: 'select', options: ANNOUNCEMENT_ICONS.map((value) => ({ value, label: t(`uAnnounce.icons.${value}`) })) },
    { key: 'actionType', label: t('uAnnounce.opens'), kind: 'select', options: (['none', 'screen', 'url'] as const).map((value) => ({ value, label: t(`uAnnounce.${value}`) })) },
    {
      key: 'screen',
      label: t('uAnnounce.whichScreen'),
      kind: 'select',
      required: true,
      options: ANNOUNCEMENT_SCREENS.map((value) => ({ value, label: t(`uAnnounce.screens.${value}`) })),
      showIf: (v) => v.actionType === 'screen',
    },
    { key: 'url', label: t('common.link'), kind: 'url', required: true, placeholder: 'https://', showIf: (v) => v.actionType === 'url' },
    { key: 'buttonText', label: t('uAnnounce.button'), kind: 'text', required: true, showIf: hasButton },
    { key: 'startsAt', label: t('uAnnounce.starts'), kind: 'datetime', required: true },
    { key: 'endsAt', label: t('uAnnounce.ends'), kind: 'datetime', required: true },
    { key: 'isActive', label: t('uAnnounce.on'), kind: 'switch' },
    { key: 'titleEn', label: t('uAnnounce.titleEn'), kind: 'text', hint: t('uAnnounce.enHint') },
    { key: 'textEn', label: t('uAnnounce.textEn'), kind: 'text' },
    { key: 'buttonTextEn', label: t('uAnnounce.buttonEn'), kind: 'text', showIf: hasButton },
  ];

  const save = async (v: FormValues) => {
    const actionType = fv.str(v.actionType) as AnnouncementBody['actionType'];
    await urfitAdminApi.saveAnnouncement(form?.id, {
      title: fv.str(v.title),
      text: fv.str(v.text),
      buttonText: fv.str(v.buttonText),
      titleEn: fv.str(v.titleEn),
      textEn: fv.str(v.textEn),
      buttonTextEn: fv.str(v.buttonTextEn),
      icon: fv.str(v.icon),
      actionType,
      actionValue: actionType === 'url' ? fv.str(v.url) : actionType === 'screen' ? fv.str(v.screen) : null,
      isActive: fv.bool(v.isActive),
      startsAt: new Date(fv.str(v.startsAt)).toISOString(),
      endsAt: new Date(fv.str(v.endsAt)).toISOString(),
    });
    await refresh();
    void notify(t('common.saved'));
  };

  const open = async (a: Announcement) => {
    const action = await chooseAction(a.title, [
      { key: 'edit', label: t('common.edit') },
      { key: 'toggle', label: a.isActive ? t('uAnnounce.turnOff') : t('uAnnounce.turnOn') },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    if (action === 'edit') setForm(a);
    try {
      if (action === 'toggle') {
        await urfitAdminApi.saveAnnouncement(a.id, { ...a, isActive: !a.isActive });
        await refresh();
      }
      if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name: a.title }), confirmLabel: t('common.delete'), destructive: true }))) {
        await urfitAdminApi.deleteAnnouncement(a.id);
        await refresh();
      }
    } catch (e) {
      void notify(errorText(e));
    }
  };

  const initial = (): FormValues =>
    form
      ? {
          title: form.title,
          text: form.text,
          icon: form.icon,
          actionType: form.actionType,
          screen: form.actionType === 'screen' ? (form.actionValue ?? '') : '',
          url: form.actionType === 'url' ? (form.actionValue ?? '') : '',
          buttonText: form.buttonText ?? '',
          startsAt: localDateTime(new Date(form.startsAt)),
          endsAt: localDateTime(new Date(form.endsAt)),
          isActive: form.isActive,
          titleEn: form.titleEn ?? '',
          textEn: form.textEn ?? '',
          buttonTextEn: form.buttonTextEn ?? '',
        }
      : { icon: 'megaphone', actionType: 'none', isActive: true, startsAt: localDateTime(new Date()), endsAt: localDateTime(new Date(Date.now() + 7 * 86_400_000)) };

  return (
    <ProjectScreen
      project="urfit"
      title={t('uAnnounce.title')}
      subtitle={t('uAnnounce.desc')}
      trailing={<HeaderButton icon="plus" label={t('uAnnounce.add')} onPress={() => setForm(null)} />}
    >
      <ListBody
        query={list}
        rows={list.data?.items}
        emptyIcon="flag"
        emptyMessage={t('uAnnounce.empty')}
        render={(a) => {
          const state = stateOf(a, list.data?.currentId ?? null);
          return (
            <ListRow
              key={a.id}
              icon="flag"
              title={a.title}
              subtitle={t('uAnnounce.range', { from: formatDateTime(a.startsAt, lang), to: formatDateTime(a.endsAt, lang) })}
              trailing={<Badge label={t(`uAnnounce.state.${state}`)} tone={TONE[state]} />}
              onPress={() => void open(a)}
            />
          );
        }}
      />
      <FormSheet
        visible={form !== undefined}
        title={form ? form.title : t('uAnnounce.add')}
        intro={<p className="text-[13px] text-ink-2">{t('uAnnounce.intro')}</p>}
        fields={fields}
        initial={initial()}
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}
