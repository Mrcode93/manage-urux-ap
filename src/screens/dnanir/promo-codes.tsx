import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { ListBody, copyText } from '@/components/shared/ListBody';
import { AppButton, AppInput, Badge, Card, Chip, ChipRow, ListRow, SectionTitle, type BadgeTone } from '@/components/ui';
import { dnanirApi, type PromoCode } from '@/features/dnanir/api';
import { normalizeCode, promoState, randomCode, type PromoState } from '@/features/dnanir/domain/promo';
import { keys } from '@/features/overview/hooks';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDate } from '@/utils/format';

const DAYS = [7, 30, 90, 365] as const;
const USES = [1, 10, 100, 1000] as const;
const TONE: Record<PromoState, BadgeTone> = { active: 'success', used: 'neutral', expired: 'warning', inactive: 'danger' };

export default function DnanirPromoCodesScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const codes = useQuery({ queryKey: keys.dnanirPromoCodes, queryFn: dnanirApi.promoCodes });

  const remove = useMutation({
    mutationFn: dnanirApi.deletePromoCode,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.dnanirPromoCodes }),
    onError: (e) => void notify(errorText(e)),
  });

  const open = async (c: PromoCode) => {
    const action = await chooseAction(c.code, [
      { key: 'copy', label: t('common.copy') },
      { key: 'delete', label: t('promo.delete'), destructive: true },
    ]);
    if (action === 'copy') {
      await copyText(c.code);
      void notify(t('common.copied'), c.code);
    } else if (action === 'delete') {
      const ok = await confirmAction({ title: t('promo.delete'), message: t('promo.deleteConfirm', { code: c.code }), confirmLabel: t('promo.delete'), destructive: true });
      if (ok) remove.mutate(c._id);
    }
  };

  const now = new Date();
  return (
    <ProjectScreen project="dnanir" title={t('promo.title')} subtitle={t('promo.desc')}>
      <div className="grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="xl:sticky xl:top-24">
          <CreateForm />
        </div>
        <section className="flex flex-col gap-3">
          <SectionTitle>{t('promo.title')}</SectionTitle>
          <ListBody
            query={codes}
            rows={codes.data}
            emptyIcon="tag"
            render={(c) => {
              const state = promoState(c, now);
              return (
                <ListRow
                  key={c._id}
                  icon="tag"
                  title={c.code}
                  subtitle={[t('promo.days', { count: c.rewardDays }), t('promo.uses', { used: c.usedCount, max: c.maxUses }), c.expiresAt ? formatDate(c.expiresAt, lang) : undefined]
                    .filter(Boolean)
                    .join(' · ')}
                  trailing={<Badge label={t(`promo.${state}`)} tone={TONE[state]} />}
                  onPress={() => void open(c)}
                />
              );
            }}
          />
        </section>
      </div>
    </ProjectScreen>
  );
}

function CreateForm() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [code, setCode] = useState(() => randomCode());
  const [days, setDays] = useState('30');
  const [uses, setUses] = useState('100');
  const [expires, setExpires] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    const clean = normalizeCode(code);
    const rewardDays = Number(days);
    const maxUses = Number(uses);
    const expiresIn = expires ? Number(expires) : undefined;
    if (clean.length < 3 || !(rewardDays > 0) || !(maxUses > 0) || (expiresIn !== undefined && !(expiresIn > 0))) {
      void notify(t('promo.invalid'));
      return;
    }
    setBusy(true);
    try {
      await dnanirApi.createPromoCode({ code: clean, rewardDays, maxUses, expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 86_400_000).toISOString() : undefined });
      void queryClient.invalidateQueries({ queryKey: keys.dnanirPromoCodes });
      await copyText(clean);
      void notify(t('promo.created'), `${clean}\n${t('common.copied')}`);
      setCode(randomCode());
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="gap-4">
      <p className="text-sm font-semibold text-ink">{t('promo.create')}</p>
      <div className="flex items-end gap-2">
        <AppInput label={t('promo.code')} value={code} onChangeText={(v) => setCode(normalizeCode(v))} maxLength={50} className="flex-1" dir="ltr" />
        <AppButton label={t('promo.generate')} icon="refresh" variant="secondary" onPress={() => setCode(randomCode())} />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-ink-2">{t('promo.rewardDays')}</p>
        <ChipRow>
          {DAYS.map((d) => (
            <Chip key={d} label={String(d)} selected={String(d) === days} onPress={() => setDays(String(d))} />
          ))}
        </ChipRow>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-ink-2">{t('promo.maxUses')}</p>
        <ChipRow>
          {USES.map((u) => (
            <Chip key={u} label={String(u)} selected={String(u) === uses} onPress={() => setUses(String(u))} />
          ))}
        </ChipRow>
      </div>
      <AppInput label={t('promo.expiresIn')} value={expires} onChangeText={setExpires} keyboardType="number-pad" />
      <AppButton label={t('promo.create')} icon="plus" onPress={() => void create()} loading={busy} />
    </Card>
  );
}
