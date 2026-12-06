import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { notify, useErrorText } from '@/components/shared/feedback';
import { copyText } from '@/components/shared/ListBody';
import { AppButton, AppInput, Card, Chip, LoadingState, OptionRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { CODE_TYPES, uruxApi, type CodeType } from '@/features/urux/api';
import { codeFormError, codeNeeds } from '@/features/urux/domain/licenses';
import { queryClient } from '@/services/queryClient';

const DAY_PRESETS = [7, 30, 90, 180, 365] as const;
const QUANTITIES = [1, 5, 10, 25, 50] as const;

function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[13px] font-semibold text-ink-2">{title}</p>
      {children}
    </div>
  );
}

/** Code form: type, app, features (custom types), duration (time-limited), and how many. */
export default function UruxGenerateScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [type, setType] = useState<CodeType>('lifetime');
  const [appId, setAppId] = useState('');
  const [features, setFeatures] = useState<string[]>([]);
  const [days, setDays] = useState('30');
  const [quantity, setQuantity] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string[]>([]);
  const needs = codeNeeds(type);
  const apps = useQuery({ queryKey: keys.uruxApps, queryFn: uruxApi.apps });
  const featureList = useQuery({ queryKey: keys.uruxFeatures(appId), queryFn: () => uruxApi.features(appId), enabled: needs.features });

  const toggleFeature = (name: string) => setFeatures((prev) => (prev.includes(name) ? prev.filter((f) => f !== name) : [...prev, name]));
  const formError = codeFormError({ type, features, days: Number(days), quantity });

  const submit = async () => {
    if (formError) {
      void notify(t(`urux.formErrors.${formError}`));
      return;
    }
    setBusy(true);
    try {
      const req = { type, appId, features, days: Number(days) };
      const codes = quantity === 1 ? [await uruxApi.generateCode(req)].filter((c): c is string => !!c) : await uruxApi.generateBulk(req, quantity);
      void queryClient.invalidateQueries({ queryKey: keys.uruxCodes });
      setCreated(codes);
      if (codes.length === 0) void notify(t('urux.generated'), t('urux.generatedNoCode'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await copyText(created.join('\n'));
    void notify(t('common.copied'), created.length === 1 ? created[0] : t('urux.generatedMany', { count: created.length }));
  };

  return (
    <ProjectScreen project="urux" title={t('urux.generateTitle')}>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="gap-6 p-6">
          <Field title={t('urux.type')}>
            <div className="grid gap-2 sm:grid-cols-2">
              {CODE_TYPES.map((ct) => (
                <OptionRow key={ct} label={t(`urux.types.${ct}`)} selected={ct === type} onPress={() => setType(ct)} />
              ))}
            </div>
          </Field>

          <Field title={t('urux.app')}>
            {apps.isLoading ? (
              <LoadingState variant="chips" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {[{ _id: '', name: t('urux.anyApp') }, ...(apps.data ?? [])].map((app) => (
                  <Chip
                    key={app._id || 'none'}
                    label={app.name}
                    selected={app._id === appId}
                    onPress={() => {
                      setAppId(app._id);
                      setFeatures([]);
                    }}
                  />
                ))}
              </div>
            )}
          </Field>

          {needs.features ? (
            <Field title={t('urux.features')}>
              {featureList.isLoading ? (
                <LoadingState variant="chips" />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(featureList.data ?? []).map((f) => (
                    <Chip key={f._id} label={f.name} selected={features.includes(f.name)} onPress={() => toggleFeature(f.name)} />
                  ))}
                </div>
              )}
            </Field>
          ) : null}

          {needs.days ? (
            <Field title={t('urux.days')}>
              <div className="flex flex-wrap items-center gap-2">
                {DAY_PRESETS.map((d) => (
                  <Chip key={d} label={String(d)} selected={String(d) === days} onPress={() => setDays(String(d))} />
                ))}
                <AppInput value={days} onChangeText={setDays} keyboardType="number-pad" className="w-28" />
              </div>
            </Field>
          ) : null}

          <Field title={t('urux.quantity')}>
            <div className="flex flex-wrap gap-2">
              {QUANTITIES.map((q) => (
                <Chip key={q} label={String(q)} selected={q === quantity} onPress={() => setQuantity(q)} />
              ))}
            </div>
          </Field>

          <div className="flex justify-end border-t border-line pt-5">
            <AppButton label={quantity === 1 ? t('urux.generate') : t('urux.generateMany', { count: quantity })} icon="plus" onPress={() => void submit()} loading={busy} />
          </div>
        </Card>

        <div className="xl:sticky xl:top-24">
          {created.length > 0 ? (
            <Card variant="outline" className="gap-3">
              <p className="text-center text-[13px] font-medium text-ink-2">
                {created.length === 1 ? t('urux.generated') : t('urux.generatedMany', { count: created.length })}
              </p>
              <div className="scrollbar-thin flex max-h-96 flex-col gap-1.5 overflow-y-auto">
                {created.map((code) => (
                  <p key={code} dir="ltr" className="select-all rounded-lg bg-surface px-3 py-2 text-center font-mono text-[15px] font-semibold tracking-wider text-ink">
                    {code}
                  </p>
                ))}
              </div>
              <AppButton label={created.length === 1 ? t('common.copy') : t('urux.copyAll')} icon="copy" variant="secondary" onPress={() => void copy()} />
            </Card>
          ) : (
            <div className="rounded-xl border border-dashed border-line-strong px-6 py-12 text-center text-[13px] text-ink-3">{t('urux.generateDesc')}</div>
          )}
        </div>
      </div>
    </ProjectScreen>
  );
}
