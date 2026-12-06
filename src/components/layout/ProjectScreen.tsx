import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AppButton, Icon } from '@/components/ui';
import type { ProjectId } from '@/features/projects/config';
import { useProjectSession } from '@/features/projects/store/sessionStore';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';

/** Page title block: optional back button, title, subtitle and actions at the end. */
export function PageHeader({ title, subtitle, back, leading, trailing }: { title: string; subtitle?: string; back?: boolean; leading?: ReactNode; trailing?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <header className="flex flex-wrap items-center gap-4">
      {back ? (
        <button
          type="button"
          onClick={() => router.back()}
          aria-label={t('common.back')}
          className="inline-flex size-10 items-center justify-center rounded-lg border border-line bg-background text-ink-2 hover:bg-surface hover:text-ink"
        >
          <Icon name="arrowBack" size={18} />
        </button>
      ) : (
        leading
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle ? <p className="mt-0.5 truncate text-sm text-ink-2">{subtitle}</p> : null}
      </div>
      {trailing ? <div className="flex flex-wrap items-center gap-2">{trailing}</div> : null}
    </header>
  );
}

/** Centered sign-in prompt for a project that has no session. */
export function SignInCard({ project, message }: { project: ProjectId; message?: string }) {
  const { t } = useTranslation();
  return (
    <div className="card flex flex-col items-start gap-4 p-6">
      <p className="text-sm text-ink-2">{message ?? t('errors.signedOut')}</p>
      <AppButton label={t('common.signIn')} icon="lock" onPress={() => router.push(routes.login(project))} />
    </div>
  );
}

/**
 * A page inside one project. If that project's session ends while it is open
 * (401 or sign-out), it shows a sign-in card instead of requests that can only fail.
 */
export function ProjectScreen({
  project,
  title,
  subtitle,
  trailing,
  back,
  children,
}: {
  project: ProjectId;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  /** Detail pages opened from a list get a back button. */
  back?: boolean;
  children: ReactNode;
}) {
  const session = useProjectSession(project);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} subtitle={subtitle} back={back} trailing={session ? trailing : undefined} />
      {session ? <div className="flex flex-col gap-4">{children}</div> : <SignInCard project={project} />}
    </div>
  );
}
