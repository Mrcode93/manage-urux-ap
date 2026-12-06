import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router-dom';

import { errorText } from '@/components/shared/feedback';
import { ProjectMark } from '@/components/shared/ProjectMark';
import { AppButton, AppInput, Icon } from '@/components/ui';
import { isProjectId } from '@/features/projects/config';
import { loginToProject } from '@/features/projects/services/login';
import { sessionActions } from '@/features/projects/store/sessionStore';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';

export default function LoginPage() {
  const { project } = useParams();
  const { t } = useTranslation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (!isProjectId(project)) return <Navigate to={routes.home} replace />;
  const projectName = t(`projects.${project}`);

  const submit = async () => {
    if (!identifier.trim() || !password) {
      setError(t('errors.required'));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const session = await loginToProject(project, identifier.trim(), password);
      await sessionActions.signIn(project, session);
      router.replace(routes.project(project));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex justify-center pt-6 sm:pt-16">
      <form
        className="card flex w-full max-w-md flex-col gap-5 p-8"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <ProjectMark project={project} size={64} />
          <h1 className="text-xl font-semibold text-ink">{t('login.title', { project: projectName })}</h1>
          <p className="text-[13px] text-ink-2">{t('login.hint')}</p>
        </div>
        <AppInput label={t('login.identifier')} icon="person" value={identifier} onChangeText={setIdentifier} autoComplete="username" autoFocus />
        <AppInput label={t('login.password')} icon="lock" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
        {error ? (
          <div className="flex items-center gap-2 rounded-lg bg-danger/8 px-3 py-2.5 text-sm text-danger">
            <Icon name="info" size={16} />
            <span>{error}</span>
          </div>
        ) : null}
        <AppButton label={t('common.signIn')} type="submit" onPress={() => {}} loading={busy} className="w-full" />
      </form>
    </div>
  );
}
