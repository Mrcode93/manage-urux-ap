import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { ListBody } from '@/components/shared/ListBody';
import { AppButton, AppInput, AppText, Card, Chip, ChipRow, ListRow, RowList, SectionTitle, Segmented } from '@/components/ui';
import { dnanirApi, type DnanirUser } from '@/features/dnanir/api';
import { keys } from '@/features/overview/hooks';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDate } from '@/utils/format';

type Pool = 'all' | 'free' | 'pro';
const COUNTS = [1, 3, 5, 10] as const;
const POOL_FILTER: Record<Pool, boolean | undefined> = { all: undefined, free: false, pro: true };

/**
 * Same flow as the old web panel: the server draws a random sample, the admin
 * reviews it, then saves the winners — optionally granting them Pro days.
 * Nothing is granted until "Save" is confirmed.
 */
export default function DnanirRaffleScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [count, setCount] = useState<number>(3);
  const [pool, setPool] = useState<Pool>('free');
  const [drawn, setDrawn] = useState<DnanirUser[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [name, setName] = useState('');
  const [reward, setReward] = useState('');
  const [grantDays, setGrantDays] = useState('');
  const [saving, setSaving] = useState(false);
  const winners = useQuery({ queryKey: keys.dnanirRaffleWinners, queryFn: dnanirApi.raffleWinners });

  const draw = async () => {
    setDrawing(true);
    try {
      setDrawn(await dnanirApi.raffleUsers(count, POOL_FILTER[pool]));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setDrawing(false);
    }
  };

  const save = async () => {
    const days = grantDays ? Number(grantDays) : undefined;
    if (days !== undefined && !(Number.isInteger(days) && days > 0)) return void notify(t('promo.invalid'));
    const ok = await confirmAction({
      title: days ? t('raffle.saveConfirmPro', { count: drawn.length, days }) : t('raffle.saveConfirm', { count: drawn.length }),
      confirmLabel: t('raffle.save'),
    });
    if (!ok) return;
    setSaving(true);
    try {
      await dnanirApi.saveRaffleWinners({ userIds: drawn.map((u) => u._id), raffleName: name.trim(), reward: reward.trim(), grantProDays: days });
      void queryClient.invalidateQueries({ queryKey: ['dnanir'] });
      setDrawn([]);
      void notify(t('raffle.saved'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = useMutation({
    mutationFn: dnanirApi.deleteRaffleWinner,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.dnanirRaffleWinners }),
    onError: (e) => void notify(errorText(e)),
  });

  return (
    <ProjectScreen project="dnanir" title={t('raffle.title')} subtitle={t('raffle.desc')}>
      <div className="grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 xl:sticky xl:top-24">
          <Card>
            <AppText variant="labelMd" color="textSecondary">
              {t('raffle.pool')}
            </AppText>
            <Segmented<Pool>
              value={pool}
              onChange={setPool}
              options={[
                { value: 'free', label: t('raffle.poolFree') },
                { value: 'pro', label: t('raffle.poolPro') },
                { value: 'all', label: t('raffle.poolAll') },
              ]}
            />
            <AppText variant="labelMd" color="textSecondary">
              {t('raffle.count')}
            </AppText>
            <ChipRow>
              {COUNTS.map((n) => (
                <Chip key={n} label={String(n)} selected={n === count} onPress={() => setCount(n)} />
              ))}
            </ChipRow>
            <AppButton label={drawn.length ? t('raffle.redraw') : t('raffle.draw')} icon="refresh" onPress={() => void draw()} loading={drawing} />
          </Card>
          {drawn.length ? (
            <Card>
              <AppInput label={t('raffle.name')} value={name} onChangeText={setName} />
              <AppInput label={t('raffle.reward')} value={reward} onChangeText={setReward} />
              <AppInput label={t('raffle.grantDays')} value={grantDays} onChangeText={setGrantDays} keyboardType="number-pad" />
              <AppButton label={t('raffle.save')} icon="check" onPress={() => void save()} loading={saving} />
            </Card>
          ) : null}
        </div>

        <div className="flex flex-col gap-3">
          {drawn.length ? (
            <>
              <SectionTitle>{t('raffle.drawn')}</SectionTitle>
              <RowList>
                {drawn.map((u, i) => (
                  <ListRow key={u._id} icon="person" title={`${i + 1}. ${u.name || u.phone || u.email || u._id}`} subtitle={u.phone ?? u.email} />
                ))}
              </RowList>
            </>
          ) : null}
          <SectionTitle>{t('raffle.winners')}</SectionTitle>
          <ListBody
            query={winners}
            rows={winners.data}
            emptyIcon="star"
            emptyMessage={t('raffle.noWinners')}
            render={(w) => {
              const who = w.name || w.phone || w.email || '—';
              return (
                <ListRow
                  key={w._id}
                  icon="star"
                  title={who}
                  subtitle={[w.raffleName, w.reward, formatDate(w.createdAt, lang)].filter(Boolean).join(' · ')}
                  onPress={async () => {
                    const action = await chooseAction(who, [{ key: 'delete', label: t('raffle.deleteWinner'), destructive: true }]);
                    if (action !== 'delete') return;
                    const ok = await confirmAction({ title: t('raffle.deleteWinner'), message: t('raffle.deleteWinnerConfirm', { name: who }), confirmLabel: t('raffle.deleteWinner'), destructive: true });
                    if (ok) remove.mutate(w._id);
                  }}
                />
              );
            }}
          />
        </div>
      </div>
    </ProjectScreen>
  );
}
