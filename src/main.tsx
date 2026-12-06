import './styles.css';

import { StrictMode, Suspense, lazy, useEffect, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate, RouterProvider, Outlet } from 'react-router-dom';

import { AppShell } from '@/components/layout/AppShell';
import { DialogHost } from '@/components/shared/DialogHost';
import { LoadingState } from '@/components/ui';
import { sessionActions, useSessionStore } from '@/features/projects/store/sessionStore';
import { useSettingsStore } from '@/features/settings/store/settingsStore';
import { i18n, initI18n, PRIVACY_EVENT, setI18nLanguage } from '@/i18n';
import { RouterBridge } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { screenRoutes } from '@/screens';
import { openOutsideLinksInSystem } from '@/services/net';
import { queryClient } from '@/services/queryClient';
import { useDocumentTheme } from '@/theme/palette';
import { setPrivacyMasking } from '@/utils/format';

import HomePage from '@/pages/HomePage';
import LoginPage from '@/pages/LoginPage';
import ProjectPage from '@/pages/ProjectPage';
import SettingsPage from '@/pages/SettingsPage';

initI18n(useSettingsStore.getState().language);
void sessionActions.hydrate();
openOutsideLinksInSystem();

function Root() {
  useDocumentTheme();
  const language = useSettingsStore((s) => s.language);
  const privacyMode = useSettingsStore((s) => s.privacyMode);
  const ready = useSessionStore((s) => s.hydrated);

  useEffect(() => setI18nLanguage(language), [language]);
  useEffect(() => {
    setPrivacyMasking(privacyMode);
    i18n.emit(PRIVACY_EVENT);
  }, [privacyMode]);

  if (!ready) return null;
  return (
    <>
      <RouterBridge />
      <Outlet />
      <DialogHost />
    </>
  );
}

/** Opens on the start page picked in Settings, once per visit. */
let openedStart = false;
function StartRedirect() {
  const start = useSettingsStore.getState().startTab;
  if (!openedStart && start !== 'index') {
    openedStart = true;
    return <Navigate to={routes.project(start)} replace />;
  }
  openedStart = true;
  return <HomePage />;
}

function page(load: () => Promise<{ default: ComponentType }>) {
  const Lazy = lazy(load);
  return (
    <Suspense fallback={<LoadingState variant="cards" />}>
      <Lazy />
    </Suspense>
  );
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <StartRedirect /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'login/:project', element: <LoginPage /> },
          ...screenRoutes.map((r) => ({ path: r.path, element: page(r.load) })),
          { path: ':project', element: <ProjectPage /> },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
