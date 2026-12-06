import { unwrapEnvelope } from '@/features/projects/domain/envelope';
import { request } from '@/features/projects/services/http';

export interface SiteCount {
  key: string;
  count: number;
  visitors: number;
}

export type SiteAction = 'download' | 'store' | 'order' | 'guide' | 'click';

export interface SiteStats {
  days: number;
  from: string;
  totals: { views: number; visitors: number; downloads: number; storeViews: number; orders: number; liveNow: number };
  series: { day: string; views: number; visitors: number }[];
  pages: SiteCount[];
  refs: SiteCount[];
  devices: SiteCount[];
  langs: SiteCount[];
  actions: { type: SiteAction; label: string; count: number }[];
}

export interface GaCount {
  key: string;
  count: number;
  users?: number;
}

/** What Google Analytics counted, or why it can't be read yet. */
export type GoogleReport =
  | { ready: false; reason: 'NO_ACCOUNT' | 'NO_PROPERTY' | 'NO_ACCESS' | 'TOKEN' | 'GA' | 'GA_CREDENTIALS'; message?: string; account: string | null }
  | {
      ready: true;
      days: number;
      account: string;
      totals: { users: number; newUsers: number; sessions: number; views: number; avgSessionSeconds: number; engagementRate: number; liveNow: number };
      series: { day: string; users: number; views: number }[];
      countries: GaCount[];
      cities: GaCount[];
      sources: GaCount[];
      pages: GaCount[];
      devices: GaCount[];
      events: { name: string; link: string; count: number }[];
    };

export type BannerTone = 'info' | 'promo' | 'warning';
export interface SiteSettings {
  banner: { on: boolean; text: { ar: string; en: string }; link: string; tone: BannerTone };
  store: { open: boolean; message: { ar: string; en: string } };
  updatedAt: string | null;
  updatedBy: string;
}

export const SITE_RANGES = [1, 7, 30, 90] as const;
export type SiteRange = (typeof SITE_RANGES)[number];
export const BANNER_TONES: readonly BannerTone[] = ['info', 'promo', 'warning'];

const BASE = '/api/site/admin';

/** The urux.dev website: its visits, and what Cockpit switches on it. */
export const siteApi = {
  async stats(days: SiteRange): Promise<SiteStats> {
    return unwrapEnvelope(await request('urux', `${BASE}/stats`, { query: { days } })) as SiteStats;
  },
  async google(days: SiteRange): Promise<GoogleReport> {
    return unwrapEnvelope(await request('urux', `${BASE}/google`, { query: { days }, timeoutMs: 40_000 })) as GoogleReport;
  },
  async settings(): Promise<SiteSettings> {
    return unwrapEnvelope(await request('urux', `${BASE}/settings`)) as SiteSettings;
  },
  async save(input: { banner?: Partial<SiteSettings['banner']>; store?: Partial<SiteSettings['store']> }): Promise<SiteSettings> {
    return unwrapEnvelope(await request('urux', `${BASE}/settings`, { method: 'PUT', body: input })) as SiteSettings;
  },
};
