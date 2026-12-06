import { Fragment, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { ListBody, copyText } from '@/components/shared/ListBody';
import { Badge, Icon, Segmented, type BadgeTone } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { uruxApi, type ActivationCode } from '@/features/urux/api';
import { codeState, type CodeState } from '@/features/urux/domain/stats';
import { useLanguage } from '@/hooks/useDirection';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDate } from '@/utils/format';

type Filter = 'all' | CodeState;
const TONE: Record<CodeState, BadgeTone> = { available: 'success', used: 'neutral', expired: 'warning' };
const LABEL = { available: 'urux.stateAvailable', used: 'urux.stateUsed', expired: 'urux.stateExpired' } as const;

export default function UruxCodesScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [filter, setFilter] = useState<Filter>('available');
  const codes = useQuery({ queryKey: keys.uruxCodes, queryFn: uruxApi.codes });

  const rows = useMemo(() => {
    const now = new Date();
    const list = [...(codes.data ?? [])].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
    return filter === 'all' ? list : list.filter((c) => codeState(c, now) === filter);
  }, [codes.data, filter]);

  const remove = useMutation({
    mutationFn: (id: string) => uruxApi.deleteCode(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.uruxCodes }),
    onError: (e) => void notify(errorText(e)),
  });

  const onDelete = async (code: ActivationCode) => {
    const ok = await confirmAction({ title: t('urux.deleteCode'), message: t('urux.deleteConfirm', { code: code.code }), confirmLabel: t('urux.delete'), destructive: true });
    if (ok) remove.mutate(code._id);
  };

  return (
    <ProjectScreen
      project="urux"
      title={t('urux.codes')}
      subtitle={codes.data ? formatCount(rows.length, lang) : undefined}
      trailing={<HeaderButton icon="plus" label={t('urux.generate')} onPress={() => router.push(routes.uruxGenerate)} />}
    >
      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'available', label: t('urux.stateAvailable') },
          { value: 'used', label: t('urux.stateUsed') },
          { value: 'expired', label: t('urux.stateExpired') },
          { value: 'all', label: t('common.all') },
        ]}
      />
      <ListBody
        query={codes}
        rows={rows}
        emptyIcon="key"
        render={(code) => (
          <Fragment key={code._id}>
            <CodeRow code={code} onDelete={() => void onDelete(code)} />
          </Fragment>
        )}
      />
    </ProjectScreen>
  );
}

function CodeRow({ code, onDelete }: { code: ActivationCode; onDelete: () => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const state = codeState(code, new Date());

  const copy = async () => {
    await copyText(code.code);
    void notify(t('common.copied'), code.code);
  };

  return (
    <div className="group flex items-center gap-4 bg-background px-4 py-3 hover:bg-surface/60">
      <button type="button" onClick={() => void copy()} title={t('common.copy')} className="min-w-0 flex-1 text-start">
        {/* Codes are Latin: keep them left-to-right even in the Arabic UI. */}
        <p className="select-all font-mono text-[15px] font-medium tracking-wide text-ink">
          <bdi dir="ltr">{code.code}</bdi>
        </p>
        <p className="truncate text-[13px] text-ink-2">{[code.app?.name, code.type, formatDate(code.created_at, lang)].filter(Boolean).join(' · ')}</p>
      </button>
      <Badge label={t(LABEL[state])} tone={TONE[state]} />
      <button type="button" onClick={() => void copy()} aria-label={t('common.copy')} className="inline-flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-surface hover:text-ink">
        <Icon name="copy" size={16} />
      </button>
      <button type="button" onClick={onDelete} aria-label={t('urux.delete')} className="inline-flex size-8 items-center justify-center rounded-lg text-ink-3 opacity-0 hover:bg-danger/10 hover:text-danger group-hover:opacity-100 focus:opacity-100">
        <Icon name="trash" size={16} />
      </button>
    </div>
  );
}
