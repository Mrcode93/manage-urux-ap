import { create } from 'zustand';

import { PROJECT_IDS, type ProjectId } from '../config';

export interface ProjectSession {
  token: string;
  refreshToken?: string;
  /** Who is signed in, as the backend named them (username, name or phone). */
  displayName: string;
  signedInAt: string;
}

interface SessionState {
  sessions: Partial<Record<ProjectId, ProjectSession>>;
  hydrated: boolean;
}

export const useSessionStore = create<SessionState>()(() => ({ sessions: {}, hydrated: false }));

// The browser keeps each project's session in this site's own storage (cleared by signing out).
const SecureStore = {
  getItemAsync: async (key: string): Promise<string | null> => window.localStorage.getItem(key),
  setItemAsync: async (key: string, value: string): Promise<void> => window.localStorage.setItem(key, value),
  deleteItemAsync: async (key: string): Promise<void> => window.localStorage.removeItem(key),
};
const keyFor = (project: ProjectId) => `session.${project}`;

function parseSession(raw: string | null): ProjectSession | undefined {
  if (!raw) return undefined;
  try {
    const value = JSON.parse(raw) as Partial<ProjectSession>;
    if (typeof value.token === 'string' && value.token) {
      return {
        token: value.token,
        refreshToken: typeof value.refreshToken === 'string' ? value.refreshToken : undefined,
        displayName: value.displayName ?? '',
        signedInAt: value.signedInAt ?? '',
      };
    }
  } catch {
    // A corrupt entry is treated as signed out.
  }
  return undefined;
}

export const sessionActions = {
  async hydrate(): Promise<void> {
    const entries = await Promise.all(
      PROJECT_IDS.map(async (id) => [id, parseSession(await SecureStore.getItemAsync(keyFor(id)).catch(() => null))] as const),
    );
    const sessions: SessionState['sessions'] = {};
    for (const [id, session] of entries) if (session) sessions[id] = session;
    useSessionStore.setState({ sessions, hydrated: true });
  },

  async signIn(project: ProjectId, session: ProjectSession): Promise<void> {
    useSessionStore.setState((s) => ({ sessions: { ...s.sessions, [project]: session } }));
    await SecureStore.setItemAsync(keyFor(project), JSON.stringify(session));
  },

  async signOut(project: ProjectId): Promise<void> {
    useSessionStore.setState((s) => {
      const next = { ...s.sessions };
      delete next[project];
      return { sessions: next };
    });
    await SecureStore.deleteItemAsync(keyFor(project));
  },

  token(project: ProjectId): string | undefined {
    return useSessionStore.getState().sessions[project]?.token;
  },
};

export function useProjectSession(project: ProjectId): ProjectSession | undefined {
  return useSessionStore((s) => s.sessions[project]);
}
