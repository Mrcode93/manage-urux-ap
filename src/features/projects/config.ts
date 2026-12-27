/**
 * The three products this app manages. Each one has its own backend, its own
 * admin accounts and its own login contract, so they are kept fully separate:
 * one token per project, one API client per project.
 */
export const PROJECT_IDS = ['dnanir', 'urfit', 'urux'] as const;
export type ProjectId = (typeof PROJECT_IDS)[number];

export interface ProjectConfig {
  id: ProjectId;
  baseUrl: string;
  /** What the admin types to sign in: Urux uses a username, the others a phone number. */
  identifier: 'username' | 'phone';
}

export const PROJECTS: Record<ProjectId, ProjectConfig> = {
  // VITE_URUX_API / VITE_URFIT_API point at a local server while developing
  urux: { id: 'urux', baseUrl: import.meta.env.VITE_URUX_API ?? 'https://urcash.up.railway.app', identifier: 'username' },
  dnanir: { id: 'dnanir', baseUrl: 'https://dnanir.up.railway.app', identifier: 'phone' },
  urfit: { id: 'urfit', baseUrl: import.meta.env.VITE_URFIT_API ?? 'https://velto.up.railway.app', identifier: 'phone' },
};

export function isProjectId(value: unknown): value is ProjectId {
  return typeof value === 'string' && (PROJECT_IDS as readonly string[]).includes(value);
}
