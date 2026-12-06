import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { pickFiles } from '@/components/shared/FormSheet';
import { AppButton, AppText, Card, ErrorState, LoadingState, Segmented } from '@/components/ui';
import { IMPORT_TYPES, importsAsItems, urfitAdminApi, type ImportMode, type ImportResult, type ImportStats, type ImportType } from '@/features/urfit/adminApi';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount } from '@/utils/format';

const KEY = ['urfit', 'importStats'] as const;
const STAT_FIELD: Record<ImportType, keyof ImportStats> = {
  recipes: 'recipes',
  exercises: 'exercises',
  workout_templates: 'workoutTemplates',
  meal_templates: 'mealTemplates',
  supplements: 'supplements',
};

/** Bulk import from JSON files, and clearing a whole data set. */
export default function UrfitImportScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const stats = useQuery({ queryKey: KEY, queryFn: urfitAdminApi.importStats });

  return (
    <ProjectScreen project="urfit" title={t('uImport.title')} subtitle={t('uImport.desc')}>
      {stats.isLoading ? (
        <LoadingState variant="cards" />
      ) : stats.error ? (
        <ErrorState message={errorText(stats.error)} onRetry={() => void stats.refetch()} />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {IMPORT_TYPES.map((type) => (
            <ImportCard key={type} type={type} count={stats.data?.[STAT_FIELD[type]] ?? 0} onDone={() => void stats.refetch()} />
          ))}
        </div>
      )}
    </ProjectScreen>
  );
}

function ImportCard({ type, count, onDone }: { type: ImportType; count: number; onDone: () => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [mode, setMode] = useState<ImportMode>('upsert');
  const [busy, setBusy] = useState<'import' | 'clear'>();
  const [result, setResult] = useState<ImportResult>();

  const pick = async () => {
    const [file] = await pickFiles({ accept: 'application/json,.json,text/plain' });
    if (!file) return;
    setBusy('import');
    setResult(undefined);
    try {
      let res: ImportResult;
      if (importsAsItems(type)) {
        // Recipes and exercises: the file is a JSON array (or { items: [...] }).
        const parsed = JSON.parse(await file.text()) as unknown;
        const items = Array.isArray(parsed) ? parsed : (parsed as { items?: unknown[] })?.items;
        if (!Array.isArray(items)) throw new Error(t('uImport.badFile'));
        res = await urfitAdminApi.importItems(type, items, mode);
      } else {
        res = await urfitAdminApi.importFile(type, { uri: '', name: file.name, type: file.type || 'application/json', file }, mode);
      }
      setResult(res);
      onDone();
    } catch (e) {
      void notify(e instanceof SyntaxError ? t('uImport.badFile') : errorText(e));
    } finally {
      setBusy(undefined);
    }
  };

  const clear = async () => {
    const ok = await confirmAction({ title: t('uImport.clear'), message: t('uImport.clearConfirm', { what: t(`uImport.types.${type}`), count }), confirmLabel: t('common.delete'), destructive: true });
    if (!ok) return;
    setBusy('clear');
    try {
      const res = await urfitAdminApi.clearImport(type);
      void notify(t('uImport.cleared', { count: res?.deleted ?? 0 }));
      onDone();
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-2">
        <AppText variant="titleMd" className="flex-1">
          {t(`uImport.types.${type}`)}
        </AppText>
        <AppText variant="headlineSm">{formatCount(count, lang)}</AppText>
      </div>
      <Segmented<ImportMode> value={mode} onChange={setMode} options={(['upsert', 'skip', 'replace'] as const).map((m) => ({ value: m, label: t(`uImport.modes.${m}`) }))} />
      <AppText variant="bodySm" color="textTertiary">
        {t(`uImport.modeHint.${mode}`)}
      </AppText>
      {result ? (
        <AppText variant="bodySm" color="accent">
          {t('uImport.result', { total: result.total, inserted: result.inserted, skipped: result.skipped, replaced: result.replaced ?? 0 })}
        </AppText>
      ) : null}
      {result?.errors?.length ? (
        <AppText variant="bodySm" color="danger" className="line-clamp-4 whitespace-pre-line">
          {result.errors.slice(0, 3).join('\n')}
        </AppText>
      ) : null}
      <div className="flex items-center gap-2">
        <AppButton label={t('uImport.pick')} icon="upload" onPress={() => void pick()} loading={busy === 'import'} className="flex-1" />
        <AppButton label={t('uImport.clear')} icon="trash" variant="danger" onPress={() => void clear()} loading={busy === 'clear'} disabled={!count} />
      </div>
    </Card>
  );
}
