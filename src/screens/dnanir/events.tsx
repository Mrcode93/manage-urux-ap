import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, AppText, Badge, Card, EmptyState, ErrorState, ListRow, LoadingState, RowList, Segmented, type BadgeTone } from '@/components/ui';
import { dnanirAdminApi, type EventMatch, type LeaderRow, type MatchStatus, type Outcome } from '@/features/dnanir/adminApi';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDateTime, isolate } from '@/utils/format';

const KEY = ['dnanir', 'events'] as const;
const STATUSES: MatchStatus[] = ['scheduled', 'live', 'finished', 'postponed', 'cancelled'];
const TONE: Record<MatchStatus, BadgeTone> = { scheduled: 'neutral', live: 'danger', finished: 'success', postponed: 'warning', cancelled: 'neutral' };
type Tab = 'matches' | 'leaderboard';

export default function DnanirEventsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const events = useQuery({ queryKey: KEY, queryFn: dnanirAdminApi.events });
  const [tab, setTab] = useState<Tab>('matches');
  const [editing, setEditing] = useState<EventMatch>();
  const [syncing, setSyncing] = useState<'matches' | 'results'>();

  const team = (en: string, ar?: string) => (lang === 'ar' && ar ? ar : en);
  const score = (m: EventMatch) =>
    m.homeScore == null || m.awayScore == null
      ? '—'
      : `${m.homeScore} - ${m.awayScore}${m.homeScorePenalty != null && m.awayScorePenalty != null ? ` (${m.homeScorePenalty}-${m.awayScorePenalty})` : ''}`;

  const sync = async (what: 'matches' | 'results') => {
    setSyncing(what);
    try {
      if (what === 'matches') {
        const r = await dnanirAdminApi.syncMatches();
        void notify(t('dEvents.syncedMatches', { count: r.upserted }));
      } else {
        const r = await dnanirAdminApi.syncResults();
        void notify(t('dEvents.syncedResults', { updated: r.updated, scored: r.scored }));
      }
      await queryClient.invalidateQueries({ queryKey: KEY });
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setSyncing(undefined);
    }
  };

  const removeLeader = async (row: LeaderRow) => {
    if (!(await confirmAction({ title: t('dEvents.removeLeader'), message: t('dEvents.removeLeaderConfirm', { name: row.name }), confirmLabel: t('common.delete'), destructive: true }))) return;
    try {
      await dnanirAdminApi.removeFromLeaderboard(row.userId);
      await queryClient.invalidateQueries({ queryKey: KEY });
    } catch (e) {
      void notify(errorText(e));
    }
  };

  const outcomeOptions = (m: EventMatch) =>
    (['home', 'draw', 'away'] as Outcome[]).map((o) => ({
      value: o,
      label: o === 'draw' ? t('dEvents.draw') : o === 'home' ? team(m.homeTeam, m.homeTeamAr) : team(m.awayTeam, m.awayTeamAr),
    }));
  const fields: FieldSpec[] = editing
    ? [
        { key: 'homeScore', label: team(editing.homeTeam, editing.homeTeamAr), kind: 'number' },
        { key: 'awayScore', label: team(editing.awayTeam, editing.awayTeamAr), kind: 'number' },
        { key: 'homeScorePenalty', label: t('dEvents.penHome'), kind: 'number' },
        { key: 'awayScorePenalty', label: t('dEvents.penAway'), kind: 'number' },
        { key: 'status', label: t('common.status'), kind: 'select', options: STATUSES.map((s) => ({ value: s, label: t(`dEvents.status.${s}`) })) },
        ...(editing.isKnockout ? [{ key: 'winningSide', label: t('dEvents.winner'), kind: 'select' as const, options: outcomeOptions(editing).filter((o) => o.value !== 'draw') }] : []),
      ]
    : [];
  const save = async (v: FormValues) => {
    if (!editing) return;
    const num = (x: FormValues[string] | undefined) => (fv.str(x) === '' ? null : Number(fv.str(x)));
    await dnanirAdminApi.updateMatch(editing._id, {
      homeScore: num(v.homeScore),
      awayScore: num(v.awayScore),
      homeScorePenalty: num(v.homeScorePenalty),
      awayScorePenalty: num(v.awayScorePenalty),
      status: fv.str(v.status) as MatchStatus,
      ...(editing.isKnockout && fv.optStr(v.winningSide) ? { winningSide: fv.str(v.winningSide) as Outcome } : {}),
    });
    await queryClient.invalidateQueries({ queryKey: KEY });
  };

  const d = events.data;
  return (
    <ProjectScreen
      project="dnanir"
      title={t('dEvents.title')}
      subtitle={d?.event?.title ?? t('dEvents.desc')}
      trailing={
        d ? (
          <div className="flex gap-2">
            <AppButton label={t('dEvents.syncMatches')} icon="refresh" variant="secondary" onPress={() => void sync('matches')} loading={syncing === 'matches'} />
            <AppButton label={t('dEvents.syncResults')} icon="check" variant="secondary" onPress={() => void sync('results')} loading={syncing === 'results'} />
          </div>
        ) : undefined
      }
    >
      {events.isLoading ? (
        <LoadingState rows={5} />
      ) : events.error || !d ? (
        <ErrorState message={errorText(events.error)} onRetry={() => void events.refetch()} />
      ) : (
        <>
          <Card className="py-3">
            <AppText variant="bodySm" color="textSecondary">
              {t('dEvents.lastSync', {
                matches: d.event?.lastMatchesSyncAt ? formatDateTime(d.event.lastMatchesSyncAt, lang) : '—',
                results: d.event?.lastResultsSyncAt ? formatDateTime(d.event.lastResultsSyncAt, lang) : '—',
              })}
            </AppText>
          </Card>
          <div className="max-w-md">
            <Segmented<Tab>
              value={tab}
              onChange={setTab}
              options={[
                { value: 'matches', label: t('dEvents.matches', { count: d.matches.length }) },
                { value: 'leaderboard', label: t('dEvents.leaderboard') },
              ]}
            />
          </div>
          {tab === 'matches' ? (
            d.matches.length ? (
              <RowList>
                {d.matches.map((m) => (
                  <ListRow
                    key={m._id}
                    icon="flag"
                    title={`${team(m.homeTeam, m.homeTeamAr)} × ${team(m.awayTeam, m.awayTeamAr)}`}
                    subtitle={[isolate(score(m)), formatDateTime(m.startsAt, lang), m.round ? isolate(m.round) : undefined, t('dEvents.predictions', { count: m.predictionsCount ?? 0 })]
                      .filter(Boolean)
                      .join(' · ')}
                    trailing={<Badge label={m.needsManualWinner ? t('dEvents.needsWinner') : t(`dEvents.status.${m.status}`)} tone={m.needsManualWinner ? 'warning' : TONE[m.status]} />}
                    onPress={() => setEditing(m)}
                  />
                ))}
              </RowList>
            ) : (
              <EmptyState message={t('common.empty')} icon="flag" />
            )
          ) : d.leaderboard.length ? (
            <RowList>
              {d.leaderboard.map((r) => (
                <ListRow
                  key={r.userId}
                  icon="star"
                  title={`${r.rank}. ${r.name}`}
                  subtitle={t('dEvents.leaderLine', {
                    points: formatCount(r.totalPoints, lang),
                    coins: formatCount(r.totalCoins, lang),
                    correct: r.correctPredictions,
                    total: r.totalPredictions,
                  })}
                  onPress={() => void removeLeader(r)}
                />
              ))}
            </RowList>
          ) : (
            <EmptyState message={t('common.empty')} icon="star" />
          )}
        </>
      )}
      <FormSheet
        visible={!!editing}
        title={editing ? `${team(editing.homeTeam, editing.homeTeamAr)} × ${team(editing.awayTeam, editing.awayTeamAr)}` : ''}
        fields={fields}
        initial={
          editing
            ? {
                homeScore: editing.homeScore != null ? String(editing.homeScore) : '',
                awayScore: editing.awayScore != null ? String(editing.awayScore) : '',
                homeScorePenalty: editing.homeScorePenalty != null ? String(editing.homeScorePenalty) : '',
                awayScorePenalty: editing.awayScorePenalty != null ? String(editing.awayScorePenalty) : '',
                status: editing.status,
                winningSide: editing.winningSide ?? '',
              }
            : undefined
        }
        submitLabel={t('common.save')}
        onSubmit={save}
        onClose={() => setEditing(undefined)}
      />
    </ProjectScreen>
  );
}
