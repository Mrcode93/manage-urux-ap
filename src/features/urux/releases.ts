import { extractList, isRecord, unwrapEnvelope } from '@/features/projects/domain/envelope';
import { ApiError, request } from '@/features/projects/services/http';
import { apiFetch, isDesktop } from '@/services/net';

import type { PlannedFile, ReleaseFileKind, ReleaseTarget } from './domain/releaseFiles';

export interface ReleaseAsset {
  target: ReleaseTarget;
  kind: ReleaseFileKind;
  fileName: string;
  size: number;
  signed: boolean;
  downloads: number;
}

export interface AppRelease {
  id: string;
  version: string;
  notes: string;
  status: 'draft' | 'published';
  publishedAt?: string | null;
  createdAt: string;
  assets: ReleaseAsset[];
}

/** The desktop apps released this way, by their slug on the server. */
export const RELEASE_APPS = ['urcash-v2', 'urcash-resto'] as const;
export type ReleaseApp = (typeof RELEASE_APPS)[number];

const base = (app: ReleaseApp) => `/api/releases/${app}`;
const path = (app: ReleaseApp, version: string, rest = '') => `${base(app)}/${encodeURIComponent(version)}${rest}`;

/**
 * Sends the file straight to the bucket (not through the server) and reports 0–1.
 * The desktop app sends it through Rust (the bucket's CORS knows only the web
 * origin), which reports no progress: just 0, then 1 when it lands.
 */
export async function sendFile(url: string, file: File, contentType: string, onProgress: (done: number) => void): Promise<void> {
  if (isDesktop) {
    onProgress(0);
    let res: Response;
    try {
      res = await apiFetch(url, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file });
    } catch {
      throw new ApiError('network', 0, 'urux');
    }
    if (res.status !== 200 && res.status !== 201) throw new ApiError(`HTTP ${res.status}`, res.status, 'urux');
    onProgress(1);
    return;
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(Math.min(1, e.loaded / e.total));
    };
    xhr.onload = () => (xhr.status === 200 || xhr.status === 201 ? resolve() : reject(new ApiError(`HTTP ${xhr.status}`, xhr.status, 'urux')));
    xhr.onerror = () => reject(new ApiError('network', 0, 'urux'));
    xhr.send(file);
  });
}

/** Releases of the new UrCash apps: their website downloads and their built-in updater. */
export const releasesApi = {
  async list(app: ReleaseApp): Promise<AppRelease[]> {
    return extractList<AppRelease>(await request('urux', base(app)));
  },
  async create(app: ReleaseApp, version: string, notes: string): Promise<void> {
    await request('urux', base(app), { method: 'POST', body: { version, notes } });
  },
  async publish(app: ReleaseApp, version: string, on: boolean): Promise<void> {
    await request('urux', path(app, version, on ? '/publish' : '/unpublish'), { method: 'POST', body: {} });
  },
  async remove(app: ReleaseApp, version: string): Promise<void> {
    await request('urux', path(app, version), { method: 'DELETE' });
  },
  async upload(app: ReleaseApp, version: string, plan: PlannedFile<File>, onProgress: (done: number) => void): Promise<void> {
    const size = plan.file.size;
    const signature = plan.signature ? await plan.signature.text() : undefined;
    const started = unwrapEnvelope(
      await request('urux', path(app, version, '/uploads'), {
        method: 'POST',
        body: { target: plan.target, kind: plan.kind, fileName: plan.fileName, size, signature },
      }),
    );
    if (!isRecord(started) || typeof started.id !== 'string' || typeof started.uploadUrl !== 'string') throw new ApiError('badResponse', 0, 'urux');
    await sendFile(started.uploadUrl, plan.file, typeof started.contentType === 'string' ? started.contentType : 'application/octet-stream', onProgress);
    await request('urux', path(app, version, `/uploads/${encodeURIComponent(started.id)}/finish`), { method: 'POST', body: {}, timeoutMs: 60_000 });
  },
};
