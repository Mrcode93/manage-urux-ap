import { apiFetch } from '@/services/net';

import { PROJECTS, type ProjectId } from '../config';
import { extractMessage, isExplicitFailure, isRecord } from '../domain/envelope';
import { sessionActions, useSessionStore } from '../store/sessionStore';

type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  /** JSON-encoded, except FormData (file uploads), which is sent as multipart. */
  body?: unknown;
  /** Login calls go out without a token. */
  auth?: boolean;
  signal?: AbortSignal;
  /** Override for slow server jobs (backups); default 20 s. */
  timeoutMs?: number;
  /** Set on the one retry after a token refresh, so a second 401 signs out instead of looping. */
  retried?: boolean;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly project: ProjectId,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const TIMEOUT_MS = 20_000;
const refreshPromises: Partial<Record<ProjectId, Promise<string | undefined>>> = {};

/**
 * Where each project trades a refresh token for a new pair, and how its answer
 * is shaped. Dnanir: `{ tokens: { accessToken, refreshToken } }`; URFIT:
 * `{ token, refreshToken }`. Urux has no refresh (its sessions don't expire daily).
 */
const REFRESH: Partial<Record<ProjectId, { path: string; read: (data: unknown) => { token?: string; refreshToken?: string } }>> = {
  dnanir: {
    path: '/api/auth/refresh',
    read: (d) => {
      const tokens = isRecord(d) && isRecord(d.tokens) ? d.tokens : {};
      return {
        token: typeof tokens.accessToken === 'string' ? tokens.accessToken : undefined,
        refreshToken: typeof tokens.refreshToken === 'string' ? tokens.refreshToken : undefined,
      };
    },
  },
  urfit: {
    path: '/api/auth/admin-refresh',
    read: (d) => ({
      token: isRecord(d) && typeof d.token === 'string' ? d.token : undefined,
      refreshToken: isRecord(d) && typeof d.refreshToken === 'string' ? d.refreshToken : undefined,
    }),
  },
};

/** Renews a project's session from its refresh token; concurrent 401s share one attempt. */
async function tryRefreshToken(project: ProjectId): Promise<string | undefined> {
  const pending = refreshPromises[project];
  if (pending) return pending;
  const config = REFRESH[project];
  const session = useSessionStore.getState().sessions[project];
  if (!config || !session?.refreshToken) return undefined;

  const job = (async () => {
    try {
      const res = await apiFetch(buildUrl(project, config.path), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });
      if (!res.ok) return undefined;
      const { token, refreshToken } = config.read(await res.json());
      if (!token) return undefined;
      await sessionActions.signIn(project, { ...session, token, refreshToken: refreshToken ?? session.refreshToken });
      return token;
    } catch {
      return undefined;
    } finally {
      delete refreshPromises[project];
    }
  })();

  refreshPromises[project] = job;
  return job;
}

function buildUrl(project: ProjectId, path: string, query?: Query): string {
  const base = PROJECTS[project].baseUrl;
  const search = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${base}${path.startsWith('/') ? path : `/${path}`}${search ? `?${search}` : ''}`;
}

/**
 * One request to one project's backend. Returns the raw JSON payload (callers
 * unwrap with the envelope helpers, because each backend shapes them
 * differently). A 401 on an authenticated call signs that project out only.
 */
export async function request<T = unknown>(project: ProjectId, path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, auth = true, signal, timeoutMs = TIMEOUT_MS } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json';

  if (auth) {
    const token = sessionActions.token(project);
    if (!token) throw new ApiError('signedOut', 401, project);
    headers.Authorization = `Bearer ${token}`;
  }

  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), timeoutMs);
  signal?.addEventListener('abort', () => timeout.abort());

  let response: Response;
  try {
    response = await apiFetch(buildUrl(project, path, query), {
      method,
      headers,
      body: body === undefined ? undefined : multipart ? (body as FormData) : JSON.stringify(body),
      signal: timeout.signal,
    });
  } catch {
    throw new ApiError('network', 0, project);
  } finally {
    clearTimeout(timer);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || isExplicitFailure(payload)) {
    if (response.status === 401 && auth) {
      const refreshed = options.retried ? undefined : await tryRefreshToken(project);
      if (refreshed) return request<T>(project, path, { ...options, retried: true });
      void sessionActions.signOut(project);
    }
    throw new ApiError(extractMessage(payload) ?? `HTTP ${response.status}`, response.status, project);
  }
  return payload as T;
}
