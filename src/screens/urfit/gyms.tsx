import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, notify } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { ListRow } from '@/components/ui';
import { findInPaged } from '@/features/overview/cache';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { urfitApi, type Gym } from '@/features/urfit/api';
import { useDeleteAction } from '@/features/urfit/useDeleteAction';
import { queryClient } from '@/services/queryClient';

/** The list rows carry the whole gym record; these are the extra fields the form edits. */
type FullGym = Gym & {
  description?: string;
  amenities?: string[];
  contactInfo?: { phone?: string };
  location?: { coordinates?: [number, number] };
};

export default function UrfitGymsScreen() {
  const { t } = useTranslation();
  // undefined = closed, null = new gym
  const [form, setForm] = useState<FullGym | null>();
  const [bulk, setBulk] = useState(false);
  const onPress = useDeleteAction(urfitApi.deleteGym, keys.urfitGyms, (id) => setForm(findInPaged<FullGym>(queryClient, [...keys.urfitGyms], id)));

  const save = async (v: FormValues) => {
    await urfitAdminApi.saveGym(form?._id, {
      name: fv.str(v.name),
      description: fv.str(v.description),
      address: fv.str(v.address),
      location: { type: 'Point', coordinates: [fv.num(v.longitude) ?? 0, fv.num(v.latitude) ?? 0] },
      amenities: fv.str(v.amenities).split(/[،,]/).map((x) => x.trim()).filter(Boolean),
      contactInfo: { phone: fv.str(v.phone) },
      rating: fv.num(v.rating) ?? 5,
      images: fv.optStr(v.image) ? [fv.str(v.image)] : [],
    });
    await queryClient.invalidateQueries({ queryKey: keys.urfitGyms });
    void notify(t('common.saved'));
  };

  const importBulk = async (v: FormValues) => {
    let gyms: unknown;
    try {
      gyms = JSON.parse(fv.str(v.json));
    } catch {
      throw new Error(t('uContent.badJson'));
    }
    if (!Array.isArray(gyms)) throw new Error(t('uContent.badJson'));
    await urfitAdminApi.bulkGyms(gyms);
    await queryClient.invalidateQueries({ queryKey: keys.urfitGyms });
    void notify(t('uContent.bulkDone', { count: gyms.length }));
  };

  const add = async () => {
    const action = await chooseAction(t('uContent.addGym'), [
      { key: 'one', label: t('uContent.addGym') },
      { key: 'bulk', label: t('uContent.bulkGyms') },
    ]);
    if (action === 'one') setForm(null);
    if (action === 'bulk') setBulk(true);
  };

  return (
    <ProjectScreen project="urfit" title={t('content.gyms')} subtitle={t('content.gymsDesc')} trailing={<HeaderButton icon="plus" label={t('uContent.addGym')} onPress={() => void add()} />}>
      <PagedList<FullGym>
        queryKey={() => keys.urfitGyms}
        fetchPage={(page) => urfitApi.gyms(page)}
        emptyIcon="home"
        renderItem={(g) => (
          <ListRow icon="home" title={g.name} subtitle={[g.address, g.rating ? `★ ${g.rating}` : undefined].filter(Boolean).join(' · ')} onPress={() => void onPress(g._id, g.name)} />
        )}
      />
      <FormSheet
        visible={form !== undefined}
        title={form ? form.name : t('uContent.addGym')}
        fields={[
          { key: 'name', label: t('common.name'), kind: 'text', required: true },
          { key: 'description', label: t('common.description'), kind: 'multiline' },
          { key: 'address', label: t('common.address'), kind: 'text' },
          { key: 'phone', label: t('common.phone'), kind: 'phone' },
          { key: 'latitude', label: t('uContent.latitude'), kind: 'decimal' },
          { key: 'longitude', label: t('uContent.longitude'), kind: 'decimal' },
          { key: 'amenities', label: t('uContent.amenities'), kind: 'text', hint: t('uContent.commaHint') },
          { key: 'rating', label: t('uContent.rating'), kind: 'decimal' },
          { key: 'image', label: t('uContent.photoUrl'), kind: 'url' },
        ]}
        initial={
          form
            ? {
                name: form.name,
                description: form.description ?? '',
                address: form.address ?? '',
                phone: form.contactInfo?.phone ?? '',
                latitude: form.location?.coordinates ? String(form.location.coordinates[1]) : '',
                longitude: form.location?.coordinates ? String(form.location.coordinates[0]) : '',
                amenities: (form.amenities ?? []).join('، '),
                rating: String(form.rating ?? 5),
                image: form.images?.[0] ?? '',
              }
            : { rating: '5' }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
      <FormSheet
        visible={bulk}
        title={t('uContent.bulkGyms')}
        fields={[{ key: 'json', label: 'JSON', kind: 'multiline', required: true, hint: t('uContent.bulkHint') }]}
        submitLabel={t('uContent.import')}
        onSubmit={importBulk}
        onClose={() => setBulk(false)}
      />
    </ProjectScreen>
  );
}
