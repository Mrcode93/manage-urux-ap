import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { ListBody } from '@/components/shared/ListBody';
import { Badge, ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { urfitApi, type Challenge } from '@/features/urfit/api';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { useDeleteAction } from '@/features/urfit/useDeleteAction';
import { queryClient } from '@/services/queryClient';

export default function UrfitChallengesScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const challenges = useQuery({ queryKey: keys.urfitChallenges, queryFn: urfitApi.challenges });
  // undefined = closed, null = new challenge
  const [form, setForm] = useState<(Challenge & { icon?: string; color?: string }) | null>();
  const onPress = useDeleteAction(urfitApi.deleteChallenge, keys.urfitChallenges, (id) => setForm(challenges.data?.find((c) => c._id === id)));

  const save = async (v: FormValues) => {
    await urfitAdminApi.saveChallenge(form?._id, {
      title: fv.str(v.title),
      description: fv.str(v.description),
      durationDays: fv.num(v.durationDays) ?? 30,
      icon: fv.str(v.icon) || 'trophy',
      color: fv.str(v.color) || '#95f11e',
      isGlobal: fv.bool(v.isGlobal),
    });
    await queryClient.invalidateQueries({ queryKey: keys.urfitChallenges });
    void notify(t('common.saved'));
  };
  const add = async () => {
    const action = await chooseAction(t('uContent.addChallenge'), [
      { key: 'one', label: t('uContent.addChallenge') },
      { key: 'seed', label: t('uContent.seedChallenges') },
    ]);
    if (action === 'one') setForm(null);
    if (action === 'seed') {
      try {
        await urfitAdminApi.seedChallenges();
        await queryClient.invalidateQueries({ queryKey: keys.urfitChallenges });
        void notify(t('uContent.seeded'));
      } catch (e) {
        void notify(errorText(e));
      }
    }
  };
  // Most-joined first: that's what the admin usually wants to see.
  const rows = [...(challenges.data ?? [])].sort((a, b) => (b.participantCount ?? 0) - (a.participantCount ?? 0));

  return (
    <ProjectScreen
      project="urfit"
      title={t('content.challenges')}
      subtitle={t('content.challengesDesc')}
      trailing={<HeaderButton icon="plus" label={t('uContent.addChallenge')} onPress={() => void add()} />}
    >
      <ListBody
        query={challenges}
        rows={rows}
        emptyIcon="flag"
        render={(c) => (
            <ListRow
              key={c._id}
              icon="flag"
              title={c.title}
              subtitle={[t('content.participants', { count: c.participantCount ?? 0 }), t('content.days', { count: c.durationDays })].join(' · ')}
              trailing={<Badge label={c.isGlobal ? t('content.global') : t('content.custom')} tone={c.isGlobal ? 'accent' : 'neutral'} />}
              onPress={() => void onPress(c._id, c.title)}
            />
          )}
      />
      <FormSheet
        visible={form !== undefined}
        title={form ? form.title : t('uContent.addChallenge')}
        fields={[
          { key: 'title', label: t('common.title'), kind: 'text', required: true },
          { key: 'description', label: t('common.description'), kind: 'multiline' },
          { key: 'durationDays', label: t('uContent.durationDays'), kind: 'number', required: true },
          { key: 'icon', label: t('uContent.icon'), kind: 'text', hint: t('uContent.iconHint') },
          { key: 'color', label: t('uContent.color'), kind: 'text', placeholder: '#95f11e' },
          { key: 'isGlobal', label: t('content.global'), kind: 'switch', hint: t('uContent.globalHint') },
        ]}
        initial={
          form
            ? { title: form.title, description: form.description ?? '', durationDays: String(form.durationDays), icon: form.icon ?? 'trophy', color: form.color ?? '#95f11e', isGlobal: form.isGlobal }
            : { durationDays: '30', icon: 'trophy', color: '#95f11e', isGlobal: true }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}

