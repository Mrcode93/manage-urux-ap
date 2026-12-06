import { extractList, isRecord, unwrapEnvelope } from '@/features/projects/domain/envelope';
import { request } from '@/features/projects/services/http';

import type { DnanirPlan, Paged } from './api';

/**
 * The Dnanir web panel's remaining screens (analytics, system, admins,
 * backups, devices, events, WhatsApp) and the create / edit / delete calls
 * the app's list screens use. Same endpoints and bodies as the web panel.
 */

type Pagination = { page?: number; pages?: number; total?: number };
const paged = <T>(items: T[] | undefined, p: Pagination | undefined, page: number): Paged<T> => ({
  items: items ?? [],
  page: p?.page ?? page,
  pages: p?.pages ?? 1,
  total: p?.total ?? 0,
});

const get = async <T>(path: string, query?: Record<string, string | number | boolean | undefined>) =>
  unwrapEnvelope(await request('dnanir', path, { query })) as T;
const send = async <T = unknown>(path: string, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', body?: unknown, timeoutMs?: number) =>
  unwrapEnvelope(await request('dnanir', path, { method, body, timeoutMs })) as T;
const id = (v: string) => encodeURIComponent(v);

// ── Analytics ────────────────────────────────────────────────────────────────

export type AnalyticsPeriod = '7d' | '30d' | '90d' | '1y';
export interface DnanirAnalytics {
  growth: { _id: string; count: number }[];
  proStats?: { pro: number; free: number; total: number };
  referrals?: { total: number; top: { name?: string; phone?: string; email?: string; referralCount: number }[] };
  aiUsage?: { top: { name?: string; phone?: string; smartAddUsedTotal: number }[] };
  countries?: { _id: string; count: number }[];
}
export interface RevenueStats {
  dailySales: { _id: string; total: number; count: number }[];
  summary: { currentMonth: number; lastMonth: number; growth: string; forecast: number };
  currency: string;
}
export interface AppUsage {
  todayUsers: number;
  todayOpens: number;
  newUsersToday: number;
  users7Days: number;
  users30Days: number;
  platforms?: { _id: string; count: number }[];
  versions?: { _id: string; count: number }[];
}

// ── System ───────────────────────────────────────────────────────────────────

export interface ActivityLog {
  _id: string;
  adminId?: { _id: string; name?: string; username?: string } | null;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: string;
  ipAddress?: string;
  createdAt: string;
}
export type MetricsPeriod = 'day' | 'week' | 'month';
export interface RequestMetrics {
  totalToday: number;
  chart: { label: string; requests: number }[];
  statusCodes: { '2xx': number; '4xx': number; '5xx': number };
  topRoutes: { route: string; count: number }[];
  latency: { p50: string; p95: string; p99: string; avg: string } | null;
}
export type AdminRole = 'admin' | 'manager' | 'super_admin';
export interface DnanirAdmin {
  _id: string;
  username: string;
  name: string;
  email?: string;
  role: AdminRole;
  isActive: boolean;
  createdAt?: string;
}
export interface DnanirBackup {
  _id: string;
  filename: string;
  backupName?: string;
  size: number;
  storageType?: string;
  createdAt: string;
}
export interface SystemSettings {
  subscriptions?: {
    enabled: boolean;
    launchAt?: string;
    /** Lifetime limit for guests (no account). */
    freeTransactionLimit: number;
    /** Days of unlimited use from account creation; 0 turns the trial off. */
    trialDays?: number;
    /** Free transactions per month for signed-in users after the trial. */
    monthlyFreeTransactions?: number;
    earlyUserAccessDays: number;
    earlyUsersGrantedAt?: string;
  };
  maintenanceMode?: { enabled: boolean; message?: string; estimatedEndTime?: string };
}
export interface LaunchPreview {
  eligibleUsers: number;
  launchAt: string;
  expiresAt: string;
  accessDays: number;
}

// ── Devices, events, WhatsApp ────────────────────────────────────────────────

export interface PushDevice {
  _id: string;
  token: string;
  userId?: string;
  userName?: string;
  platform?: string;
  appId?: string;
  createdAt: string;
  updatedAt?: string;
}
export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
export type Outcome = 'home' | 'draw' | 'away';
export interface EventMatch {
  _id: string;
  homeTeam: string;
  awayTeam: string;
  homeTeamAr?: string;
  awayTeamAr?: string;
  startsAt: string;
  status: MatchStatus;
  homeScore?: number | null;
  awayScore?: number | null;
  homeScorePenalty?: number | null;
  awayScorePenalty?: number | null;
  resultOutcome?: Outcome | null;
  round?: string;
  predictionsCount?: number;
  correctCount?: number;
  isKnockout?: boolean;
  winningSide?: Outcome | null;
  needsManualWinner?: boolean;
}
export interface LeaderRow {
  rank: number;
  userId: string;
  name: string;
  phone?: string | null;
  totalCoins: number;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
}
export interface EventsData {
  event?: { _id: string; title: string; description?: string; lastMatchesSyncAt?: string | null; lastResultsSyncAt?: string | null } | null;
  matches: EventMatch[];
  leaderboard: LeaderRow[];
}
export type WhatsAppState = 'disconnected' | 'initializing' | 'qr_ready' | 'connected';
export interface WhatsAppStatus {
  state: WhatsAppState;
  qr: string | null;
  phone: string | null;
}
export interface BroadcastJob {
  id: string;
  startedAt: string;
  status: 'running' | 'completed' | 'failed' | 'stopped';
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  message: string;
  filterLabel?: string;
}

// ── Users ────────────────────────────────────────────────────────────────────

export interface SyncRecord {
  _id: string;
  table: string;
  device_id?: string;
  sync_status?: 'synced' | 'conflict';
  is_deleted?: boolean;
  data?: Record<string, unknown>;
  createdAt: string;
}
export interface CloudSummary {
  v2: { count: number };
  v1: { expenses: number; incomes: number; items: number };
  snapshot: { exportedAt: string } | null;
}

export type PlanInput = Partial<Pick<DnanirPlan, 'name' | 'description' | 'price' | 'currency' | 'durationValue' | 'durationUnit' | 'tier' | 'badge' | 'type' | 'features'>> & {
  sortOrder?: number;
  isActive?: boolean;
};

export const dnanirAdminApi = {
  analytics: (period: AnalyticsPeriod) => get<DnanirAnalytics>('/api/admin/analytics', { period }),
  revenue: () => get<RevenueStats>('/api/admin/revenue-stats'),
  usage: () => get<AppUsage>('/api/admin/app-usage'),

  async activityLogs(page: number): Promise<Paged<ActivityLog>> {
    const res = await get<{ logs: ActivityLog[]; pagination: Pagination }>('/api/admin/activity-logs', { page, limit: 30 });
    return paged(res.logs, res.pagination, page);
  },
  metrics: (period: MetricsPeriod) => get<RequestMetrics>('/api/admin/request-metrics', { period }),

  async admins(): Promise<DnanirAdmin[]> {
    return extractList<DnanirAdmin>(await get('/api/admin/admins'), ['admins', 'data']);
  },
  createAdmin: (body: { name: string; username: string; email?: string; password: string; role: AdminRole; isActive: boolean }) => send('/api/admin/admins', 'POST', body),
  updateAdmin: (adminId: string, body: Partial<{ name: string; username: string; email: string; password: string; role: AdminRole; isActive: boolean }>) =>
    send(`/api/admin/admins/${id(adminId)}`, 'PATCH', body),
  deleteAdmin: (adminId: string) => send(`/api/admin/admins/${id(adminId)}`, 'DELETE'),

  async backups(): Promise<DnanirBackup[]> {
    return extractList<DnanirBackup>(await get('/api/admin/backups'), ['backups', 'data']);
  },
  createBackup: () => send('/api/admin/backups', 'POST', undefined, 120_000),
  restoreBackup: (backupId: string) => send(`/api/admin/backups/${id(backupId)}/restore`, 'POST', undefined, 180_000),
  deleteBackup: (backupId: string) => send(`/api/admin/backups/${id(backupId)}`, 'DELETE'),

  settings: () => get<SystemSettings>('/api/admin/system-settings'),
  saveSettings: (patch: SystemSettings) => send<SystemSettings>('/api/admin/system-settings', 'PATCH', patch),
  launchPreview: () => get<LaunchPreview>('/api/admin/subscriptions/launch-preview'),
  launch: () => send<{ grantedUsers: number; launchAt: string; expiresAt: string }>('/api/admin/subscriptions/launch', 'POST', { confirm: true }),

  async pushDevices(page: number, search: string): Promise<Paged<PushDevice> & { stats?: { ios: number; android: number } }> {
    const res = await get<{ devices: PushDevice[]; pagination: Pagination; stats?: { ios: number; android: number } }>('/api/notifications/devices', {
      page,
      limit: 20,
      search: search || undefined,
    });
    return { ...paged(res.devices, res.pagination, page), stats: res.stats };
  },

  async events(): Promise<EventsData> {
    const res = await get<Partial<EventsData>>('/api/admin/events');
    return { event: res.event ?? null, matches: res.matches ?? [], leaderboard: res.leaderboard ?? [] };
  },
  syncMatches: () => send<{ upserted: number; skipped: number }>('/api/admin/events/sync-matches', 'POST', undefined, 60_000),
  syncResults: () => send<{ updated: number; scored: number }>('/api/admin/events/sync-results', 'POST', undefined, 60_000),
  updateMatch: (matchId: string, body: Partial<EventMatch>) => send(`/api/admin/events/matches/${id(matchId)}`, 'PATCH', body),
  removeFromLeaderboard: (userId: string) => send(`/api/admin/events/leaderboard/${id(userId)}`, 'DELETE'),

  whatsappStatus: () => get<WhatsAppStatus>('/api/whatsapp/status'),
  whatsappConnect: () => send('/api/whatsapp/connect', 'POST'),
  whatsappDisconnect: () => send('/api/whatsapp/disconnect', 'POST'),
  whatsappBroadcast: (body: { message: string; filter?: { isPro?: boolean; limit?: number } }) => send<{ jobId: string }>('/api/whatsapp/broadcast', 'POST', body),
  async whatsappJobs(): Promise<BroadcastJob[]> {
    return extractList<BroadcastJob>(await get('/api/whatsapp/jobs'), ['jobs', 'data']);
  },
  whatsappStop: (jobId: string) => send(`/api/whatsapp/jobs/${id(jobId)}/stop`, 'POST'),

  createUser: (body: { name: string; phone: string; password: string }) => send('/api/admin/users', 'POST', body),
  deleteUser: (userId: string) => send(`/api/admin/users/${id(userId)}`, 'DELETE'),
  async syncData(userId: string, page: number): Promise<Paged<SyncRecord>> {
    const res = await get<{ records: SyncRecord[]; pagination: Pagination }>(`/api/admin/users/${id(userId)}/sync-data`, { page, limit: 30 });
    return paged(res.records, res.pagination, page);
  },
  deleteSyncData: (userId: string) => send(`/api/admin/users/${id(userId)}/sync-data`, 'DELETE'),
  async cloudSummary(userId: string): Promise<CloudSummary | undefined> {
    const res = await get<unknown>(`/api/admin/users/${id(userId)}/cloud-summary`);
    const data = isRecord(res) && isRecord(res.data) ? res.data : res;
    return isRecord(data) && isRecord(data.v1) ? (data as unknown as CloudSummary) : undefined;
  },

  createPlan: (body: PlanInput) => send('/api/admin/plans', 'POST', body),
  updatePlan: (planId: string, body: PlanInput) => send(`/api/admin/plans/${id(planId)}`, 'PATCH', body),
  /** Soft delete: the plan is hidden from the app but kept for past sales. */
  deletePlan: (planId: string) => send(`/api/admin/plans/${id(planId)}`, 'DELETE'),
  deletePlanForever: (planId: string) => send(`/api/admin/plans/${id(planId)}/permanent`, 'DELETE'),

  /** Multipart like the web panel: banner fields plus an optional `promoImage` file. */
  saveBanner: (bannerId: string | undefined, form: FormData) =>
    request('dnanir', bannerId ? `/api/admin/promo-banners/${id(bannerId)}` : '/api/admin/promo-banners', { method: bannerId ? 'PATCH' : 'POST', body: form, timeoutMs: 60_000 }),
  deleteBanner: (bannerId: string) => send(`/api/admin/promo-banners/${id(bannerId)}`, 'DELETE'),
};
