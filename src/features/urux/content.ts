import { extractList, unwrapEnvelope } from '@/features/projects/domain/envelope';
import { PROJECTS } from '@/features/projects/config';
import { request } from '@/features/projects/services/http';

import { sendFile } from './releases';

export interface Bilingual {
  ar: string;
  en: string;
}

/** The apps a file or an article can belong to: their keys on urux.dev. */
export const CONTENT_APPS = ['urcash', 'urcash-resto', 'mandobeen', 'dnanir', 'urfit', 'hader', 'suknah', 'doo', 'nomi'] as const;
export type ContentApp = (typeof CONTENT_APPS)[number] | '';

export const FILE_CATEGORIES = ['guide', 'program', 'form', 'other'] as const;
export type FileCategory = (typeof FILE_CATEGORIES)[number];

export interface FileInput {
  name: Bilingual;
  description: Bilingual;
  category: FileCategory;
  app: ContentApp;
}

export interface SiteFile extends FileInput {
  id: string;
  fileName: string;
  size: number;
  createdAt: string;
  visible: boolean;
  downloads: number;
}

export interface ArticleInput {
  slug: string;
  title: Bilingual;
  summary: Bilingual;
  /** Markdown */
  body: Bilingual;
  cover: string;
  app: ContentApp;
}

export interface Article extends ArticleInput {
  id: string;
  status: 'draft' | 'published';
  /** The first time it was published; its address is fixed from then on. */
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const isSlug = (v: string) => v.length <= 80 && SLUG.test(v);
/** "How to Choose a POS" → "how-to-choose-a-pos"; '' when nothing Latin is left. */
export const toSlug = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');

export const articleUrl = (slug: string) => `https://urux.dev/blog/${slug}`;
export const fileUrl = (id: string) => `${PROJECTS.urux.baseUrl}/api/content/files/${id}/download`;

const BASE = '/api/content/admin';
const filePath = (id: string, rest = '') => `${BASE}/files/${encodeURIComponent(id)}${rest}`;
const postPath = (id: string, rest = '') => `${BASE}/posts/${encodeURIComponent(id)}${rest}`;
interface Upload {
  uploadUrl: string;
  contentType: string;
}

const IMAGE_MAX_SIDE = 1600;

/** Phone photos are far bigger than a page needs: at most 1600px, as JPEG. */
async function shrinkImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas');
  // JPEG has no transparency
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('image');
  return new File([blob], 'image.jpg', { type: 'image/jpeg' });
}

/** The files and articles of urux.dev. */
export const contentApi = {
  async files(): Promise<SiteFile[]> {
    return extractList<SiteFile>(await request('urux', `${BASE}/files`));
  },
  async addFile(file: File, input: FileInput, visible: boolean, onProgress: (done: number) => void): Promise<void> {
    const start = unwrapEnvelope(await request('urux', `${BASE}/files`, { method: 'POST', body: { ...input, fileName: file.name, size: file.size } })) as Upload & { id: string };
    await sendFile(start.uploadUrl, file, start.contentType, onProgress);
    await request('urux', filePath(start.id, '/finish'), { method: 'POST', body: { visible }, timeoutMs: 60_000 });
  },
  async updateFile(id: string, input: FileInput | { visible: boolean }): Promise<void> {
    await request('urux', filePath(id), { method: 'PUT', body: input });
  },
  async removeFile(id: string): Promise<void> {
    await request('urux', filePath(id), { method: 'DELETE' });
  },

  /** Uploads a picture for an article and returns its address. */
  async addImage(picked: File): Promise<string> {
    const file = await shrinkImage(picked);
    const start = unwrapEnvelope(await request('urux', `${BASE}/images`, { method: 'POST', body: { fileName: file.name, size: file.size } })) as Upload & { url: string };
    await sendFile(start.uploadUrl, file, start.contentType, () => {});
    return start.url;
  },

  async articles(): Promise<Article[]> {
    return extractList<Article>(await request('urux', `${BASE}/posts`));
  },
  async article(id: string): Promise<Article> {
    return unwrapEnvelope(await request('urux', postPath(id))) as Article;
  },
  async saveArticle(id: string | undefined, input: ArticleInput): Promise<Article> {
    return unwrapEnvelope(await request('urux', id ? postPath(id) : `${BASE}/posts`, { method: id ? 'PUT' : 'POST', body: input })) as Article;
  },
  async publishArticle(id: string, on: boolean): Promise<Article> {
    return unwrapEnvelope(await request('urux', postPath(id, on ? '/publish' : '/unpublish'), { method: 'POST', body: {} })) as Article;
  },
  async removeArticle(id: string): Promise<void> {
    await request('urux', postPath(id), { method: 'DELETE' });
  },
};
