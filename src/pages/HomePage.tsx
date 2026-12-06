import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PageHeader } from '@/components/layout/ProjectScreen';
import { ProjectMark } from '@/components/shared/ProjectMark';
import { AppButton, Icon } from '@/components/ui';
import { ProjectStats } from '@/features/overview/ProjectStats';
import { StatsToggle, toggleStats, useStatsVisibility } from '@/features/overview/StatsToggle';
import { PROJECT_IDS, type ProjectId } from '@/features/projects/config';
import { useProjectSession } from '@/features/projects/store/sessionStore';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';

export default function HomePage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('home.greeting')}
        subtitle={t('home.subtitle')}
        trailing={
          <>
            <AppButton label={t('common.refresh')} icon="refresh" variant="secondary" onPress={() => void queryClient.refetchQueries({ type: 'active' })} />
            <StatsToggle />
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-3">
        {PROJECT_IDS.map((id) => (
          <ProjectCard key={id} project={id} />
        ))}
      </div>
    </div>
  );
}

function ProjectCard({ project }: { project: ProjectId }) {
  const { t } = useTranslation();
  const session = useProjectSession(project);
  const shown = useStatsVisibility((s) => s.shown);
  return (
    <section className="card flex flex-col gap-4 p-5">
      <Link to={routes.project(project)} className="group flex items-center gap-3">
        <ProjectMark project={project} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold text-ink">{t(`projects.${project}`)}</h2>
          <p className="truncate text-[13px] text-ink-2">{session ? t('common.signedInAs', { name: session.displayName }) : t('common.notSignedIn')}</p>
        </div>
        <Icon name="chevronForward" size={18} color="textTertiary" className="transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
      </Link>
      {session ? (
        shown ? (
          <ProjectStats project={project} compact />
        ) : (
          <button type="button" onClick={toggleStats} className="flex h-24 items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-[13px] font-medium text-ink-3 hover:bg-surface hover:text-ink-2">
            <Icon name="eye" size={16} />
            {t('home.showStats')}
          </button>
        )
      ) : (
        <AppButton label={t('common.signIn')} variant="secondary" icon="lock" onPress={() => router.push(routes.login(project))} />
      )}
    </section>
  );
}
