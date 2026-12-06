import { extractList, unwrapEnvelope } from '@/features/projects/domain/envelope';
import { request } from '@/features/projects/services/http';

import type { PaymentMethod, PlanLike, SaleType, Tier } from './domain/activation';

export interface DnanirStats {
  totalUsers: number;
  proUsers: number;
  basicUsers?: number;
  freeUsers: number;
}

export interface DnanirUsage {
  todayUsers: number;
  todayOpens: number;
  newUsersToday: number;
  users7Days: number;
  users30Days: number;
}

export interface DnanirUser {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  isPro: boolean;
  isActive: boolean;
  subscriptionTier?: 'FREE' | 'BASIC' | 'PRO';
  subscriptionStatus?: string;
  subscriptionStartedAt?: string | null;
  subscriptionExpiresAt?: string | null;
  proExpiresAt?: string | null;
  daysLeft?: number | null;
  referralCount?: number;
  smartAddUsedTotal?: number;
  googleId?: string;
  appleId?: string;
  createdAt?: string;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pages: number;
  total: number;
}

export interface DnanirHealth {
  status: string;
  services?: Record<string, { status: string }>;
  server?: { uptime: string; cpuLoad: string; memory: { heapUsed: string; rss: string } };
  performance?: { internalLatency: string };
}

export interface DnanirPlan extends PlanLike {
  _id: string;
  description?: string;
  badge?: string;
  type?: 'recurring' | 'one-time';
  features?: string[];
  sortOrder?: number;
}

export interface PromoBanner {
  _id: string;
  title: string;
  text: string;
  imageUrl?: string;
  buttonText?: string;
  actionType: 'url' | 'screen';
  actionValue?: string;
  url?: string;
  enabled: boolean;
  order: number;
  clicks?: number;
  buttonClicks?: number;
}

export interface NotificationTemplate {
  _id: string;
  label?: string;
  title: string;
  body: string;
  category?: string;
}

export interface ScheduledNotification {
  _id: string;
  title: string;
  body: string;
  scheduledFor: string;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  targetType: 'all' | 'specific_user';
}

export type DraftGoal = 'engage' | 'tip' | 'feature' | 'upgrade' | 'reminder';
export type DraftTone = 'friendly' | 'professional' | 'playful' | 'urgent';

export interface SaleRow {
  _id: string;
  sale_Ref: string;
  customerName: string;
  subscriptionType: string;
  totalAmount: number;
  paymentMethod: string;
  status: 'completed' | 'pending' | 'cancelled' | string;
  notes?: string;
  createdAt: string;
  user?: { _id: string; name?: string; phone?: string } | null;
}

type Bucket = { _id: string; count: number; total: number };

export interface SalesStats {
  summary: { totalRevenue: number; totalSalesCount: number; averageSaleValue: number };
  topSubscriptions: { _id: string; totalQuantity: number; totalRevenue: number }[];
  bySource?: Bucket[];
  byPaymentMethod?: Bucket[];
  daily?: { _id: string; total: number; count: number }[];
  previous?: { totalRevenue: number; totalSalesCount: number } | null;
}

export interface SaleInput {
  customerName: string;
  subscriptionType: SaleType | 'other';
  totalAmount: number;
  paymentMethod: PaymentMethod;
  /** Line item, e.g. "Pro — 3 months"; the server recomputes the total from it. */
  itemName: string;
  notes?: string;
}

export interface PromoCode {
  _id: string;
  code: string;
  rewardDays: number;
  usedCount: number;
  maxUses: number;
  isActive: boolean;
  expiresAt?: string;
  createdAt?: string;
}

export interface RaffleWinner {
  _id: string;
  name?: string;
  phone?: string;
  email?: string;
  raffleName: string;
  reward: string;
  createdAt: string;
}

export interface AppUpdate {
  _id: string;
  version: string;
  description: string;
  platform: 'ios' | 'android' | 'all';
  mandatory: boolean;
  releaseDate: string;
  status: 'active' | 'inactive';
}

/** Which users a list shows. `subscribed` = paid tiers, `expiring` = paid and ending soon. */
export type UserFilter = 'all' | 'subscribed' | 'free' | 'pro' | 'basic' | 'expiring';

const FILTER_QUERY: Record<UserFilter, Record<string, string | boolean | undefined>> = {
  all: {},
  subscribed: { isPro: true },
  free: { subscriptionTier: 'FREE' },
  pro: { subscriptionTier: 'PRO' },
  basic: { subscriptionTier: 'BASIC' },
  expiring: { expiringSoon: true },
};

const get = async <T>(path: string, query?: Record<string, string | number | boolean | undefined>) =>
  unwrapEnvelope(await request('dnanir', path, { query })) as T;

export const dnanirApi = {
  stats: () => get<DnanirStats>('/api/admin/stats'),
  usage: () => get<DnanirUsage>('/api/admin/app-usage'),
  health: () => get<DnanirHealth>('/api/admin/health'),

  async users(page: number, search: string, filter: UserFilter = 'all'): Promise<Paged<DnanirUser>> {
    const res = await get<{ users: DnanirUser[]; pagination: { page: number; pages: number; total: number } }>('/api/admin/users', {
      page,
      limit: 20,
      search: search || undefined,
      ...FILTER_QUERY[filter],
    });
    return { items: res.users ?? [], page: res.pagination?.page ?? page, pages: res.pagination?.pages ?? 1, total: res.pagination?.total ?? 0 };
  },

  async updateUser(id: string, body: Record<string, unknown>): Promise<void> {
    await request('dnanir', `/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body });
  },

  async plans(): Promise<DnanirPlan[]> {
    return extractList<DnanirPlan>(unwrapEnvelope(await request('dnanir', '/api/admin/plans')));
  },

  /** Records a manual activation in accounting (same payload as the web panel). */
  async recordSale(input: {
    user: DnanirUser;
    saleType: SaleType;
    amount: number;
    paymentMethod: PaymentMethod;
    itemName: string;
    notes: string;
  }): Promise<void> {
    await request('dnanir', '/api/sales', {
      method: 'POST',
      body: {
        user: input.user._id,
        customerName: input.user.name || input.user.phone || input.user.email || 'مستخدم',
        subscriptionType: input.saleType,
        durationUnits: 1,
        totalAmount: input.amount,
        paymentMethod: input.paymentMethod,
        status: 'completed',
        items: [{ name: input.itemName, quantity: 1, price: input.amount }],
        notes: input.notes,
      },
    });
  },

  /** Accounting summary for a date range (excludes cancelled sales, sums `totalAmount`). */
  async salesStats(range: { from?: string; to?: string }): Promise<SalesStats> {
    return unwrapEnvelope(await request('dnanir', '/api/sales/stats', { query: range })) as SalesStats;
  },
  async sales(page: number, range: { from?: string; to?: string }, search: string): Promise<Paged<SaleRow>> {
    const res = unwrapEnvelope(
      await request('dnanir', '/api/sales', { query: { page, limit: 20, ...range, search: search || undefined } }),
    ) as { sales?: SaleRow[]; pagination?: { currentPage: number; totalPages: number; totalItems: number } };
    return { items: res.sales ?? [], page: res.pagination?.currentPage ?? page, pages: res.pagination?.totalPages ?? 1, total: res.pagination?.totalItems ?? 0 };
  },
  async createSale(input: SaleInput): Promise<void> {
    await request('dnanir', '/api/sales', {
      method: 'POST',
      body: {
        customerName: input.customerName,
        subscriptionType: input.subscriptionType,
        totalAmount: input.totalAmount,
        paymentMethod: input.paymentMethod,
        notes: input.notes || undefined,
        durationUnits: 1,
        status: 'completed',
        items: [{ name: input.itemName, quantity: 1, price: input.totalAmount }],
      },
    });
  },
  async deleteSale(id: string): Promise<void> {
    await request('dnanir', `/api/sales/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async broadcast(title: string, body: string): Promise<number | undefined> {
    const res = unwrapEnvelope(await request('dnanir', '/api/notifications/send', { method: 'POST', body: { title, body, isBroadcast: true } }));
    return (res as { sent?: number }).sent;
  },

  async notifyUser(userId: string, title: string, body: string): Promise<void> {
    await request('dnanir', '/api/notifications/send', { method: 'POST', body: { title, body, userId, isBroadcast: false } });
  },

  async templates(): Promise<NotificationTemplate[]> {
    return extractList<NotificationTemplate>(unwrapEnvelope(await request('dnanir', '/api/admin/notifications/templates')));
  },
  async saveTemplate(title: string, body: string): Promise<void> {
    await request('dnanir', '/api/admin/notifications/templates', { method: 'POST', body: { label: title, title, body, category: 'manual' } });
  },
  async deleteTemplate(id: string): Promise<void> {
    await request('dnanir', `/api/admin/notifications/templates/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async scheduled(): Promise<ScheduledNotification[]> {
    const rows = extractList<ScheduledNotification>(unwrapEnvelope(await request('dnanir', '/api/admin/notifications/scheduled')));
    return rows.filter((r) => r.status === 'pending').sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
  },
  async schedule(title: string, body: string, when: Date): Promise<void> {
    await request('dnanir', '/api/admin/notifications/scheduled', {
      method: 'POST',
      body: { title, body, scheduledFor: when.toISOString(), targetType: 'all' },
    });
  },
  async cancelScheduled(id: string): Promise<void> {
    await request('dnanir', `/api/admin/notifications/scheduled/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  /** AI drafts (not saved); the admin picks what to send or keep. */
  async aiDrafts(input: { brief: string; goal: DraftGoal; tone: DraftTone; count: number }): Promise<{ title: string; body: string }[]> {
    const res = await request('dnanir', '/api/admin/ai/notification-drafts', {
      method: 'POST',
      body: { brief: input.brief || undefined, goal: input.goal, tone: input.tone, dialect: 'iraqi', count: input.count },
    });
    return extractList<{ title: string; body: string }>(unwrapEnvelope(res), ['data', 'drafts']);
  },

  async updatePlan(id: string, body: Partial<Pick<DnanirPlan, 'isActive' | 'price' | 'badge' | 'name'>>): Promise<void> {
    await request('dnanir', `/api/admin/plans/${encodeURIComponent(id)}`, { method: 'PATCH', body });
  },

  async promoCodes(): Promise<PromoCode[]> {
    return extractList<PromoCode>(unwrapEnvelope(await request('dnanir', '/api/admin/promo-codes')), ['data', 'codes', 'promoCodes']);
  },
  async createPromoCode(input: { code: string; rewardDays: number; maxUses: number; expiresAt?: string }): Promise<void> {
    await request('dnanir', '/api/admin/promo-codes', { method: 'POST', body: { ...input, expiresAt: input.expiresAt || undefined } });
  },
  async deletePromoCode(id: string): Promise<void> {
    await request('dnanir', `/api/admin/promo-codes/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  /** A random sample of users (optionally only Pro / only free) to draw winners from. */
  async raffleUsers(limit: number, isPro?: boolean): Promise<DnanirUser[]> {
    return extractList<DnanirUser>(unwrapEnvelope(await request('dnanir', '/api/admin/raffle-users', { query: { limit, isPro } })));
  },
  async raffleWinners(): Promise<RaffleWinner[]> {
    return extractList<RaffleWinner>(unwrapEnvelope(await request('dnanir', '/api/admin/raffle-winners')));
  },
  /** Saves winners; with `grantProDays` the server also grants them Pro for that many days. */
  async saveRaffleWinners(input: { userIds: string[]; raffleName: string; reward: string; grantProDays?: number }): Promise<void> {
    await request('dnanir', '/api/admin/raffle-winners', {
      method: 'POST',
      body: {
        winners: input.userIds.map((userId) => ({ userId })),
        raffleName: input.raffleName || undefined,
        reward: input.reward || undefined,
        grantProDays: input.grantProDays,
      },
    });
  },
  async deleteRaffleWinner(id: string): Promise<void> {
    await request('dnanir', `/api/admin/raffle-winners/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async updates(): Promise<AppUpdate[]> {
    return extractList<AppUpdate>(unwrapEnvelope(await request('dnanir', '/api/admin/updates')));
  },
  async createUpdate(input: { version: string; description: string; platform: AppUpdate['platform']; mandatory: boolean }): Promise<void> {
    await request('dnanir', '/api/admin/updates', { method: 'POST', body: { ...input, releaseDate: new Date().toISOString() } });
  },
  async deleteUpdate(id: string): Promise<void> {
    await request('dnanir', `/api/admin/updates/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async banners(): Promise<PromoBanner[]> {
    const rows = extractList<PromoBanner>(unwrapEnvelope(await request('dnanir', '/api/admin/promo-banners')));
    return rows.sort((a, b) => a.order - b.order);
  },
  /** The PATCH route also takes multipart for images; a JSON body updates only the given fields. */
  async setBannerEnabled(id: string, enabled: boolean): Promise<void> {
    await request('dnanir', `/api/admin/promo-banners/${encodeURIComponent(id)}`, { method: 'PATCH', body: { enabled } });
  },
};

export type { Tier };
