import { extractList, isRecord, unwrapEnvelope } from '@/features/projects/domain/envelope';
import { ApiError, request } from '@/features/projects/services/http';

import { sendFile } from './releases';

export interface StorePlan {
  _id: string;
  app: { _id: string; name: string } | null;
  name: { ar: string; en?: string };
  price: number;
  /** Before a discount, shown crossed out on the website. Missing or null = no discount. */
  oldPrice?: number | null;
  /** null = for good. */
  durationDays: number | null;
  features: string[];
  isActive: boolean;
  sortOrder: number;
}

export type StoreOrderStatus = 'pending' | 'paid' | 'delivered' | 'refunded' | 'failed';
export const ORDER_FILTERS = ['all', 'delivered', 'outdated', 'issue', 'pending', 'refunded'] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];

/** What a version changed, one change to a line. */
export interface VersionNotes {
  ar: string;
  en: string;
}

export interface StoreOrder {
  _id: string;
  plan: { appName: string; name: { ar: string; en?: string }; price: number; durationDays: number | null };
  customer: { name: string; phone: string };
  source: 'wayl' | 'manual';
  status: StoreOrderStatus;
  test: boolean;
  code: string | null;
  /** The buyer's page, for something sold as a file. */
  link?: string;
  /** The version the buyer last downloaded. */
  downloadedVersion?: string | null;
  /** The version there is now, and what changed since the buyer's. */
  file?: { version: string; news: { version: string; notes: VersionNotes }[] };
  issue: 'mismatch' | 'delivery' | 'link' | null;
  note?: string;
  createdBy?: string;
  createdAt: string;
  paidAt?: string | null;
}

export interface StoreStats {
  month: { app: string; count: number; revenue: number }[];
  all: { app: string; count: number; revenue: number }[];
  issues: number;
  /** null: online payment is not set up on the server. */
  payments: 'live' | 'test' | null;
}

export interface PlanInput {
  app?: string;
  name: { ar: string; en: string };
  price: number;
  oldPrice: number | null;
  durationDays: number | null;
  features: string[];
  sortOrder: number;
}

const BASE = '/api/store/admin';
const orderPath = (id: string, action: string) => `${BASE}/orders/${encodeURIComponent(id)}/${action}`;

/** The apps sold by code; the server refuses any other. */
export const STORE_APP_IDS = ['68f0056a19bdc937b84fa942', '6929e5211c86e2ec6c2023f4', '6b10aad39fdcc38faaaaaecc'] as const;

/**
 * Sold as a file to download, so its plans have no days and no features. The server creates the app with its first upload.
 * The Asas starter: local, Supabase, complete.
 */
export const STORE_FILE_APP_IDS = ['a5a54c1fbe9d2e7306f8b140', 'a5a54c1fbe9d2e7306f8b141', 'a5a54c1fbe9d2e7306f8b142'] as const;
export const isFileApp = (id?: string) => (STORE_FILE_APP_IDS as readonly string[]).includes(id ?? '');

export interface StoreFile {
  app: string;
  appId: string;
  name: string;
  current: { version: string; size: number; uploadedAt: string } | null;
}

export const storeApi = {
  async plans(): Promise<StorePlan[]> {
    return extractList<StorePlan>(await request('urux', `${BASE}/plans`));
  },
  async savePlan(id: string | undefined, input: PlanInput): Promise<void> {
    await request('urux', id ? `${BASE}/plans/${encodeURIComponent(id)}` : `${BASE}/plans`, { method: id ? 'PUT' : 'POST', body: input });
  },
  /** Refused (409 PLAN_SOLD) once anyone ordered it: turn it off instead. */
  async deletePlan(id: string): Promise<void> {
    await request('urux', `${BASE}/plans/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async setPlanActive(id: string, isActive: boolean): Promise<void> {
    await request('urux', `${BASE}/plans/${encodeURIComponent(id)}`, { method: 'PUT', body: { isActive } });
  },
  async files(): Promise<StoreFile[]> {
    return extractList<StoreFile>(await request('urux', `${BASE}/files`));
  },
  /** Replaces the file: earlier buyers download this one too. */
  async uploadFile(app: string, version: string, notes: VersionNotes, file: File, onProgress: (done: number) => void): Promise<void> {
    const path = `${BASE}/files/${encodeURIComponent(app)}`;
    const started = unwrapEnvelope(await request('urux', path, { method: 'POST', body: { version, notes, fileName: file.name, size: file.size } }));
    if (!isRecord(started) || typeof started.id !== 'string' || typeof started.uploadUrl !== 'string') throw new ApiError('badResponse', 0, 'urux');
    await sendFile(started.uploadUrl, file, 'application/zip', onProgress);
    await request('urux', `${path}/${encodeURIComponent(started.id)}/finish`, { method: 'POST', body: {}, timeoutMs: 60_000 });
  },
  async stats(): Promise<StoreStats> {
    return unwrapEnvelope(await request('urux', `${BASE}/stats`)) as StoreStats;
  },
  async orders(page: number, search: string, filter: OrderFilter): Promise<{ items: StoreOrder[]; page: number; pages: number; total: number }> {
    return unwrapEnvelope(
      await request('urux', `${BASE}/orders`, { query: { page, search, status: filter === 'all' ? undefined : filter } }),
    ) as { items: StoreOrder[]; page: number; pages: number; total: number };
  },
  /** Issues a code for someone who paid another way. The same `requestId` never issues twice. */
  async issue(input: { planId: string; name: string; phone: string; note: string; requestId: string }): Promise<StoreOrder> {
    return unwrapEnvelope(await request('urux', `${BASE}/orders`, { method: 'POST', body: input })) as StoreOrder;
  },
  async retry(id: string): Promise<StoreOrder> {
    return unwrapEnvelope(await request('urux', orderPath(id, 'retry'), { method: 'POST', body: {}, timeoutMs: 40_000 })) as StoreOrder;
  },
  /** Marks it refunded and stops the code; returns the devices that already used it. */
  async refund(id: string): Promise<string[]> {
    const data = unwrapEnvelope(await request('urux', orderPath(id, 'refund'), { method: 'POST', body: {} })) as { devices?: string[] };
    return data.devices ?? [];
  },
};
