import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, localFile, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { AppInput, Chip, EmptyState, ErrorState, LoadingState } from '@/components/ui';
import { urfitAdminApi, type Exercise } from '@/features/urfit/adminApi';
import { queryClient } from '@/services/queryClient';

const SEARCH_DEBOUNCE_MS = 350;
const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;

export default function UrfitExercisesScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('');
  // undefined = closed, null = new exercise
  const [form, setForm] = useState<Exercise | null>();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const key = ['urfit', 'exercises', search, muscle] as const;
  const list = useQuery({ queryKey: key, queryFn: () => urfitAdminApi.exercises(search, muscle) });
  // Muscle chips come from an unfiltered search, so picking one doesn't hide the others.
  const all = useQuery({ queryKey: ['urfit', 'exercises', '', ''], queryFn: () => urfitAdminApi.exercises('', '') });
  const muscles = [...new Set((all.data ?? []).map((e) => e.muscle_group_ar).filter((m): m is string => !!m))].sort();

  const fields: FieldSpec[] = [
    { key: 'image', label: t('common.image'), kind: 'image', hint: t('uEx.imageHint') },
    { key: 'name_ar', label: t('uEx.nameAr'), kind: 'text', required: true },
    { key: 'name_en', label: t('uEx.nameEn'), kind: 'text', required: true },
    { key: 'muscle_group_ar', label: t('uEx.muscle'), kind: 'text' },
    { key: 'category', label: t('uEx.category'), kind: 'text' },
    { key: 'difficulty', label: t('uEx.difficulty'), kind: 'select', options: DIFFICULTIES.map((d) => ({ value: d, label: t(`uEx.levels.${d}`) })) },
  ];

  const save = async (v: FormValues) => {
    const body = {
      name_ar: fv.str(v.name_ar),
      name_en: fv.str(v.name_en),
      muscle_group_ar: fv.str(v.muscle_group_ar),
      category: fv.str(v.category),
      difficulty: fv.str(v.difficulty),
    };
    await urfitAdminApi.saveExercise(form?._id, body);
    // A new picked image goes up after the save, matched by the Arabic name.
    const file = localFile(v.image);
    if (file) await urfitAdminApi.uploadExerciseImage(body.name_ar, file);
    await queryClient.invalidateQueries({ queryKey: ['urfit', 'exercises'] });
    void notify(t('common.saved'));
  };

  const open = async (e: Exercise) => {
    const action = await chooseAction(e.name_ar, [
      { key: 'edit', label: t('common.edit') },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    if (action === 'edit') setForm(e);
    if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name: e.name_ar }), confirmLabel: t('common.delete'), destructive: true }))) {
      try {
        await urfitAdminApi.deleteExercise(e._id);
        await queryClient.invalidateQueries({ queryKey: ['urfit', 'exercises'] });
      } catch (err) {
        void notify(errorText(err));
      }
    }
  };

  const more = async () => {
    const action = await chooseAction(t('uEx.title'), [
      { key: 'sync', label: t('uEx.sync') },
      { key: 'clear', label: t('uEx.clearImages'), destructive: true },
    ]);
    try {
      if (action === 'sync') {
        const res = await urfitAdminApi.syncExerciseBucket();
        await queryClient.invalidateQueries({ queryKey: ['urfit', 'exercises'] });
        void notify(res?.message || t('uEx.synced'));
      }
      if (action === 'clear' && (await confirmAction({ title: t('uEx.clearImages'), message: t('uEx.clearConfirm'), confirmLabel: t('common.delete'), destructive: true }))) {
        const res = await urfitAdminApi.clearExerciseImages();
        await queryClient.invalidateQueries({ queryKey: ['urfit', 'exercises'] });
        void notify(res?.message || t('common.deleted'));
      }
    } catch (e) {
      void notify(errorText(e));
    }
  };

  return (
    <ProjectScreen
      project="urfit"
      title={t('uEx.title')}
      subtitle={t('uEx.desc')}
      trailing={
        <div className="flex gap-2">
          <HeaderButton icon="more" label={t('plans.more')} onPress={() => void more()} />
          <HeaderButton icon="plus" label={t('uEx.add')} onPress={() => setForm(null)} />
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <AppInput icon="search" value={input} onChangeText={setInput} placeholder={t('uEx.search')} className="max-w-md" />
        {muscles.length ? (
          <div className="flex flex-wrap gap-2">
            <Chip label={t('common.all')} selected={!muscle} onPress={() => setMuscle('')} />
            {muscles.map((m) => (
              <Chip key={m} label={m} selected={m === muscle} onPress={() => setMuscle(m)} />
            ))}
          </div>
        ) : null}
      </div>
      {list.isLoading ? (
        <LoadingState variant="cards" />
      ) : list.error ? (
        <ErrorState message={errorText(list.error)} onRetry={() => void list.refetch()} />
      ) : !list.data?.length ? (
        <EmptyState message={t('common.empty')} icon="activity" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.data.map((e, i) => (
            <button
              key={e._id || `${e.name_en}-${i}`}
              type="button"
              onClick={() => void open(e)}
              className="card flex items-center gap-3 p-2.5 text-start transition-colors hover:border-line-strong"
            >
              {e.image_url ? (
                <img src={e.image_url} alt="" loading="lazy" className="size-16 shrink-0 rounded-lg bg-surface object-cover" />
              ) : (
                <div className="size-16 shrink-0 rounded-lg border border-dashed border-danger bg-surface" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{e.name_ar}</p>
                <p className="truncate text-[13px] text-ink-2">
                  {[e.name_en, e.muscle_group_ar, e.difficulty ? t(`uEx.levels.${e.difficulty as 'beginner'}`, { defaultValue: e.difficulty }) : undefined].filter(Boolean).join(' · ')}
                </p>
                {!e.image_url ? <p className="text-xs font-medium text-danger">{t('uEx.noImage')}</p> : null}
              </div>
            </button>
          ))}
        </div>
      )}
      <FormSheet
        visible={form !== undefined}
        title={form ? form.name_ar : t('uEx.add')}
        fields={fields}
        initial={
          form
            ? {
                image: form.image_url ?? '',
                name_ar: form.name_ar,
                name_en: form.name_en,
                muscle_group_ar: form.muscle_group_ar ?? '',
                category: form.category ?? '',
                difficulty: form.difficulty ?? '',
              }
            : { difficulty: 'beginner' }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}
