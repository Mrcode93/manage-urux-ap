import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/features/projects/services/http';
import { PROJECT_IDS } from '@/features/projects/config';
import { useSessionStore } from '@/features/projects/store/sessionStore';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Auth errors won't fix themselves; network blips might.
      retry: (count, error) => !(error instanceof ApiError && [401, 403].includes(error.status)) && count < 2,
    },
  },
});

// When a project signs out (by the user or by a 401), drop only that project's cached data.
useSessionStore.subscribe((state, prev) => {
  for (const id of PROJECT_IDS) {
    if (prev.sessions[id] && !state.sessions[id]) queryClient.removeQueries({ queryKey: [id] });
  }
});
