import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { notify } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { ListBody } from '@/components/shared/ListBody';
import { Badge, ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { urfitApi, type Coach } from '@/features/urfit/api';
import { useDeleteAction } from '@/features/urfit/useDeleteAction';
import { queryClient } from '@/services/queryClient';

const specialtiesText = (c: Coach) => (Array.isArray(c.specialties) ? c.specialties.join('، ') : (c.specialties ?? ''));

export default function UrfitCoachesScreen() {
  const { t } = useTranslation();
  const coaches = useQuery({ queryKey: keys.urfitCoaches, queryFn: urfitApi.coaches });
  // undefined = closed, null = new coach
  const [form, setForm] = useState<Coach | null>();
  const onPress = useDeleteAction(urfitApi.deleteCoach, keys.urfitCoaches, (id) => setForm(coaches.data?.find((c) => c._id === id)));

  const save = async (v: FormValues) => {
    await urfitAdminApi.saveCoach(form?._id, {
      name: fv.str(v.name),
      bio: fv.str(v.bio),
      experience: fv.str(v.experience),
      specialties: fv.str(v.specialties).split(/[،,]/).map((x) => x.trim()).filter(Boolean),
      rating: fv.num(v.rating) ?? 5,
      isVerified: fv.bool(v.isVerified),
      profileImage: fv.str(v.profileImage),
    });
    await queryClient.invalidateQueries({ queryKey: keys.urfitCoaches });
    void notify(t('common.saved'));
  };

  return (
    <ProjectScreen
      project="urfit"
      title={t('content.coaches')}
      subtitle={t('content.coachesDesc')}
      trailing={<HeaderButton icon="plus" label={t('uContent.addCoach')} onPress={() => setForm(null)} />}
    >
      <ListBody
        query={coaches}
        rows={coaches.data}
        emptyIcon="person"
        render={(c) => (
            <ListRow
              key={c._id}
              icon="person"
              title={c.name}
              subtitle={[c.experience ? t('content.experience', { value: c.experience }) : undefined, specialtiesText(c), c.rating ? `★ ${c.rating}` : undefined]
                .filter(Boolean)
                .join(' · ')}
              trailing={c.isVerified ? <Badge label={t('content.verified')} tone="success" /> : undefined}
              onPress={() => void onPress(c._id, c.name)}
            />
          )}
      />
      <FormSheet
        visible={form !== undefined}
        title={form ? form.name : t('uContent.addCoach')}
        fields={[
          { key: 'profileImage', label: t('uContent.photoUrl'), kind: 'url' },
          { key: 'name', label: t('common.name'), kind: 'text', required: true },
          { key: 'bio', label: t('uContent.bio'), kind: 'multiline' },
          { key: 'experience', label: t('uContent.experience'), kind: 'text' },
          { key: 'specialties', label: t('uContent.specialties'), kind: 'text', hint: t('uContent.commaHint') },
          { key: 'rating', label: t('uContent.rating'), kind: 'decimal' },
          { key: 'isVerified', label: t('content.verified'), kind: 'switch' },
        ]}
        initial={
          form
            ? {
                profileImage: form.profileImage ?? '',
                name: form.name,
                bio: form.bio ?? '',
                experience: form.experience ?? '',
                specialties: specialtiesText(form),
                rating: String(form.rating ?? 5),
                isVerified: !!form.isVerified,
              }
            : { rating: '5', isVerified: false }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}

