import type { ProjectId } from '../config';
import { isRecord, unwrapEnvelope } from '../domain/envelope';
import type { ProjectSession } from '../store/sessionStore';
import { ApiError, request } from './http';

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined);

/** Each backend has its own login contract; this maps all three to one session shape. */
export async function loginToProject(project: ProjectId, identifier: string, password: string): Promise<ProjectSession> {
  const signedInAt = new Date().toISOString();

  if (project === 'urux') {
    // { success, data: { token, admin: { username, name } } }
    const raw = await request(project, '/api/admin/login', { method: 'POST', auth: false, body: { username: identifier, password } });
    const data = unwrapEnvelope(raw);
    const token = isRecord(data) ? str(data.token) : undefined;
    if (!token) throw new ApiError('badResponse', 200, project);
    const admin = isRecord(data) && isRecord(data.admin) ? data.admin : {};
    return { token, displayName: str(admin.name) ?? str(admin.username) ?? identifier, signedInAt };
  }

  if (project === 'dnanir') {
    // { success, user: { role, name }, tokens: { accessToken, refreshToken } } — only admin roles may use the panel.
    const raw = await request(project, '/api/auth/login', { method: 'POST', auth: false, body: { phone: identifier, password } });
    const user = isRecord(raw) && isRecord(raw.user) ? raw.user : {};
    const token = isRecord(raw) && isRecord(raw.tokens) ? str(raw.tokens.accessToken) : undefined;
    const refreshToken = isRecord(raw) && isRecord(raw.tokens) ? str(raw.tokens.refreshToken) : undefined;
    if (!token) throw new ApiError('badResponse', 200, project);
    if (!['admin', 'manager', 'super_admin'].includes(String(user.role))) throw new ApiError('notAdmin', 403, project);
    return { token, refreshToken, displayName: str(user.name) ?? str(user.phone) ?? identifier, signedInAt };
  }

  // urfit: { token, refreshToken, user: { name, phone } }
  const raw = unwrapEnvelope(
    await request(project, '/api/auth/admin-login', { method: 'POST', auth: false, body: { phone: identifier, password } }),
  );
  const token = isRecord(raw) ? str(raw.token) : undefined;
  if (!token) throw new ApiError('badResponse', 200, project);
  // Present once the server issues refresh tokens; older servers send only `token`.
  const refreshToken = isRecord(raw) ? str(raw.refreshToken) : undefined;
  const user = isRecord(raw) && isRecord(raw.user) ? raw.user : {};
  return { token, refreshToken, displayName: str(user.name) ?? str(user.phone) ?? identifier, signedInAt };
}
