import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { appendFile, FormSheet, fv, localFile, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { dnanirAdminApi } from '@/features/dnanir/adminApi';
import { dnanirApi, type PromoBanner } from '@/features/dnanir/api';
import { BannerList, type BannerItem } from '@/features/overview/BannerList';
import { keys } from '@/features/overview/hooks';
import { queryClient } from '@/services/queryClient';

const load = async (): Promise<BannerItem[]> =>
  (await dnanirApi.banners()).map((b) => ({ id: b._id, title: b.title, text: b.text, imageUrl: b.imageUrl, enabled: b.enabled, clicks: b.clicks ?? 0, raw: b }));

type RawBanner = PromoBanner & { displayMode?: 'full' | 'image_only'; bgGradient?: string[] };

export default function DnanirBannersScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  // undefined = closed, null = new banner
  const [form, setForm] = useState<RawBanner | null>();

  const fields: FieldSpec[] = [
    { key: 'image', label: t('common.image'), kind: 'image' },
    { key: 'title', label: t('common.title'), kind: 'text', required: true },
    { key: 'text', label: t('common.text'), kind: 'multiline' },
    { key: 'displayMode', label: t('dBanners.display'), kind: 'select', options: [{ value: 'full', label: t('dBanners.full') }, { value: 'image_only', label: t('dBanners.imageOnly') }] },
    { key: 'buttonText', label: t('dBanners.button'), kind: 'text' },
    { key: 'actionType', label: t('dBanners.action'), kind: 'select', options: [{ value: 'url', label: t('dBanners.actionUrl') }, { value: 'screen', label: t('dBanners.actionScreen') }] },
    { key: 'actionValue', label: t('dBanners.actionValue'), kind: 'text', hint: t('dBanners.actionHint') },
    { key: 'order', label: t('common.order'), kind: 'number' },
    { key: 'enabled', label: t('banners.on'), kind: 'switch' },
  ];

  const save = async (v: FormValues) => {
    const fd = new FormData();
    const actionType = fv.str(v.actionType) || 'url';
    const actionValue = fv.str(v.actionValue);
    const parts: Record<string, string> = {
      title: fv.str(v.title),
      text: fv.str(v.text),
      displayMode: fv.str(v.displayMode) || 'full',
      buttonText: fv.str(v.buttonText),
      actionType,
      actionValue,
      url: actionType === 'url' ? actionValue : '',
      order: String(fv.num(v.order) ?? 0),
      enabled: String(fv.bool(v.enabled)),
    };
    for (const [k, val] of Object.entries(parts)) fd.append(k, val);
    if (form?.bgGradient) fd.append('bgGradient', JSON.stringify(form.bgGradient));
    const file = localFile(v.image);
    if (file) appendFile(fd, 'promoImage', file);
    else if (fv.str(v.image)) fd.append('imageUrl', fv.str(v.image));
    await dnanirAdminApi.saveBanner(form?._id, fd);
    await queryClient.invalidateQueries({ queryKey: keys.dnanirBanners });
    void notify(t('common.saved'));
  };

  const open = async (id: string) => {
    const item = queryClient.getQueryData<BannerItem[]>(keys.dnanirBanners)?.find((b) => b.id === id);
    const raw = item?.raw as RawBanner | undefined;
    if (!raw) return;
    const action = await chooseAction(raw.title, [
      { key: 'edit', label: t('common.edit') },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    if (action === 'edit') setForm(raw);
    if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name: raw.title }), confirmLabel: t('common.delete'), destructive: true }))) {
      try {
        await dnanirAdminApi.deleteBanner(raw._id);
        await queryClient.invalidateQueries({ queryKey: keys.dnanirBanners });
      } catch (e) {
        void notify(errorText(e));
      }
    }
  };

  return (
    <ProjectScreen project="dnanir" title={t('banners.title')} subtitle={t('banners.desc')} trailing={<HeaderButton icon="plus" label={t('dBanners.add')} onPress={() => setForm(null)} />}>
      <BannerList queryKey={keys.dnanirBanners} load={load} setEnabled={dnanirApi.setBannerEnabled} onPress={(id) => void open(id)} />
      <FormSheet
        visible={form !== undefined}
        title={form ? form.title : t('dBanners.add')}
        fields={fields}
        initial={
          form
            ? {
                image: form.imageUrl ?? '',
                title: form.title,
                text: form.text ?? '',
                displayMode: form.displayMode ?? 'full',
                buttonText: form.buttonText ?? '',
                actionType: form.actionType ?? 'url',
                actionValue: form.actionValue ?? form.url ?? '',
                order: String(form.order ?? 0),
                enabled: form.enabled,
              }
            : { displayMode: 'full', actionType: 'url', enabled: true, order: '0' }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}
