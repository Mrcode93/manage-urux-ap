import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

/**
 * A module-level router, so actions outside components (dialogs, hooks) can
 * navigate. RouterBridge, mounted inside the router, wires it up.
 */
let navigateFn: ((to: string | number, opts?: { replace?: boolean }) => void) | undefined;

export const router = {
  push: (to: string) => navigateFn?.(to),
  navigate: (to: string) => navigateFn?.(to),
  replace: (to: string) => navigateFn?.(to, { replace: true }),
  back: () => (window.history.length > 1 ? navigateFn?.(-1) : navigateFn?.('/')),
};

export function RouterBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    navigateFn = (to, opts) => (typeof to === 'number' ? navigate(to) : navigate(to, opts));
  }, [navigate]);
  return null;
}

/** Route params, as Expo Router's useLocalSearchParams gave them. */
export function useLocalSearchParams<T extends Record<string, string>>(): Partial<T> {
  return useParams() as Partial<T>;
}
