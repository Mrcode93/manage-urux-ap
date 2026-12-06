import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { BannerList, type BannerItem } from '@/features/overview/BannerList';
import { keys } from '@/features/overview/hooks';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { urfitApi, type UrfitBanner } from '@/features/urfit/api';
import { queryClient } from '@/services/queryClient';

type RawBanner = UrfitBanner & { url?: string; actionValue?: string };

const load = async (): Promise<BannerItem[]> =>
  (await urfitApi.banners()).map((b) => ({ id: b._id, title: b.title, text: b.text, imageUrl: b.imageUrl, enabled: b.isActive, raw: b }));

export default function UrfitBannersScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  // undefined = closed, null = new banner
  const [form, setForm] = useState<RawBanner | null>();

  const fields: FieldSpec[] = [
    { key: 'imageUrl', label: t('common.image'), kind: 'image', upload: urfitAdminApi.uploadBannerImage },
    { key: 'title', label: t('common.title'), kind: 'text', required: true },
    { key: 'text', label: t('common.text'), kind: 'multiline' },
    { key: 'buttonText', label: t('dBanners.button'), kind: 'text' },
    {
      key: 'actionType',
      label: t('dBanners.action'),
      kind: 'select',
      options: [
        { value: 'none', label: t('uBanners.none') },
        { value: 'url', label: t('dBanners.actionUrl') },
        { value: 'screen', label: t('dBanners.actionScreen') },
      ],
    },
    { key: 'actionValue', label: t('dBanners.actionValue'), kind: 'text' },
    { key: 'order', label: t('common.order'), kind: 'number' },
    { key: 'isActive', label: t('banners.on'), kind: 'switch' },
  ];

  const save = async (v: FormValues) => {
    const actionType = fv.str(v.actionType) || 'none';
    const actionValue = fv.str(v.actionValue);
    await urfitAdminApi.saveBanner(form?._id, {
      title: fv.str(v.title),
      text: fv.str(v.text),
      buttonText: fv.str(v.buttonText),
      imageUrl: fv.str(v.imageUrl),
      actionType,
      isActive: fv.bool(v.isActive),
      order: fv.num(v.order) ?? 0,
      url: actionType === 'url' ? actionValue : '',
      actionValue: actionType === 'screen' ? actionValue : '',
    });
    await queryClient.invalidateQueries({ queryKey: keys.urfitBanners });
    void notify(t('common.saved'));
  };

  const open = async (id: string) => {
    const raw = queryClient.getQueryData<BannerItem[]>(keys.urfitBanners)?.find((b) => b.id === id)?.raw as RawBanner | undefined;
    if (!raw) return;
    const action = await chooseAction(raw.title, [
      { key: 'edit', label: t('common.edit') },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    if (action === 'edit') setForm(raw);
    if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name: raw.title }), confirmLabel: t('common.delete'), destructive: true }))) {
      try {
        await urfitAdminApi.deleteBanner(raw._id);
        await queryClient.invalidateQueries({ queryKey: keys.urfitBanners });
      } catch (e) {
        void notify(errorText(e));
      }
    }
  };

  return (
    <ProjectScreen project="urfit" title={t('banners.title')} subtitle={t('banners.desc')} trailing={<HeaderButton icon="plus" label={t('dBanners.add')} onPress={() => setForm(null)} />}>
      <BannerList queryKey={keys.urfitBanners} load={load} setEnabled={urfitApi.setBannerActive} onPress={(id) => void open(id)} />
      <FormSheet
        visible={form !== undefined}
        title={form ? form.title : t('dBanners.add')}
        fields={fields}
        initial={
          form
            ? {
                imageUrl: form.imageUrl ?? '',
                title: form.title,
                text: form.text ?? '',
                buttonText: form.buttonText ?? '',
                actionType: form.actionType ?? 'none',
                actionValue: form.actionType === 'url' ? (form.url ?? '') : (form.actionValue ?? ''),
                order: String(form.order ?? 0),
                isActive: form.isActive,
              }
            : { actionType: 'none', order: '0', isActive: true }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}
