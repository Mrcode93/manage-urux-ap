import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams } from 'react-router-dom';

import { PageHeader, SignInCard } from '@/components/layout/ProjectScreen';
import { ProjectMark } from '@/components/shared/ProjectMark';
import { AppButton, Icon, SectionTitle } from '@/components/ui';
import { ProjectStats } from '@/features/overview/ProjectStats';
import { StatsToggle, useStatsVisibility } from '@/features/overview/StatsToggle';
import { isProjectId } from '@/features/projects/config';
import { useProjectSession } from '@/features/projects/store/sessionStore';
import { projectNav } from '@/navigation/nav';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';

/** A project's front page: its numbers, then every page in it, grouped by area. */
export default function ProjectPage() {
  const { project } = useParams();
  const { t } = useTranslation();
  const valid = isProjectId(project);
  const session = useProjectSession(valid ? project : 'urux');
  const shown = useStatsVisibility((s) => s.shown);
  if (!valid) return <Navigate to={routes.home} replace />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t(`projects.${project}`)}
        subtitle={session ? t('common.signedInAs', { name: session.displayName }) : t(`projects.${project}Tagline`)}
        leading={<ProjectMark project={project} size={48} />}
        trailing={
          session ? (
            <>
              <AppButton label={t('common.refresh')} icon="refresh" variant="secondary" onPress={() => void queryClient.refetchQueries({ queryKey: [project], type: 'active' })} />
              <StatsToggle />
            </>
          ) : undefined
        }
      />
      {session ? (
        <>
          {shown ? <ProjectStats project={project} /> : null}
          {projectNav(project, t).map((section) => (
            <section key={section.title} className="flex flex-col gap-3">
              <SectionTitle>{section.title}</SectionTitle>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {section.items.map((a) => (
                  <Link key={a.href} to={a.href} className="card group flex items-center gap-3 p-4 transition-colors hover:border-accent/40">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Icon name={a.icon} size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{a.title}</span>
                      <span className="block truncate text-[13px] text-ink-3">{a.subtitle}</span>
                    </span>
                    <Icon name="chevronForward" size={16} color="textTertiary" className="opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </>
      ) : (
        <SignInCard project={project} message={t('home.signInPrompt')} />
      )}
    </div>
  );
}
