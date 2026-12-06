import type { Paged } from '@/features/dnanir/api';
import { extractList, unwrapEnvelope } from '@/features/projects/domain/envelope';
import { request } from '@/features/projects/services/http';

export const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface UrfitStats {
  users: { total: number; newThisMonth: number; activeSubscriptions: number; freeUsers: number; growth: number };
  orders: { total: number; pending: number };
  revenue: { total: number; thisMonth: number };
  products: { total: number; lowStock: number };
}

export interface UrfitOrder {
  _id: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  items: { productId: string; name: string; price: number; quantity: number }[];
  totalPrice: number;
  status: OrderStatus;
  paymentMethod: 'cod' | 'wallet';
  deliveryFee?: number;
  notes?: string;
  createdAt: string;
}

export type UrfitPlan = 'free' | 'trial' | 'monthly' | 'quarterly' | 'annual';

export interface UrfitUser {
  _id: string;
  id?: string;
  name: string;
  phone: string;
  email?: string;
  isBlocked?: boolean;
  isAdmin?: boolean;
  unlimitedAI?: boolean;
  goal?: string;
  subscription?: { plan: UrfitPlan; isActive: boolean; startDate?: string; endDate?: string; trialEndsAt?: string };
  createdAt?: string;
}

export interface UrfitUserDetail {
  user: UrfitUser;
  orders: UrfitOrder[];
}

export type NotifyTarget = 'all' | 'premium' | 'free';

/** Quick actions the web panel offers on a user (POST /users/:id/subscription-action). */
export const SUBSCRIPTION_ACTIONS = ['activate_monthly', 'activate_annual', 'start_trial', 'cancel', 'make_free'] as const;
export type SubscriptionAction = (typeof SUBSCRIPTION_ACTIONS)[number] | 'extend';

export const PAID_PLANS = ['monthly', 'quarterly', 'annual'] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];

export const PAYMENT_SOURCES = ['cash', 'zain_cash', 'fastpay', 'purecash', 'bank_transfer', 'manual'] as const;
export type PaymentSource = (typeof PAYMENT_SOURCES)[number];

export interface PaymentPreview {
  amount: number;
  currency: string;
  months: number;
  endDate: string;
  previousEndDate?: string | null;
}

export interface SubscriptionStats {
  activeByPlan?: { _id: string; count: number }[];
  newPaidThisMonth: number;
  expiringSoon: number;
  activeTrials: number;
  revenueBySource?: { _id: string; currency: string; amount: number; count: number }[];
}

export type MemberStatus = 'active' | 'expired' | 'trial_active' | '';

export interface UrfitBanner {
  _id: string;
  title: string;
  text: string;
  imageUrl?: string;
  buttonText?: string;
  actionType: 'url' | 'screen' | 'none';
  isActive: boolean;
  order: number;
}

export interface NotificationRecord {
  _id: string;
  title: string;
  body: string;
  target: NotifyTarget;
  recipientCount: number;
  createdAt: string;
}

export interface UrfitTemplate {
  _id: string;
  name: string;
  title: string;
  body: string;
}

type Pagination = { page: number; pages: number; total: number };

export const PRODUCT_CATEGORIES = ['equipment', 'supplements', 'clothing'] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface UrfitProduct {
  _id: string;
  name: string;
  price: number;
  originalPrice?: number;
  category: ProductCategory;
  images: string[];
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  brand?: string;
}

export interface StoreSettings {
  status: 'open' | 'coming_soon';
  comingSoonEndsAt: string | null;
  comingSoonMessage: string | null;
  deliveryFee: number;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number | null;
}

export interface Coach {
  _id: string;
  name: string;
  bio?: string;
  experience?: string;
  specialties?: string[] | string;
  rating?: number;
  isVerified?: boolean;
  profileImage?: string;
}

export interface Gym {
  _id: string;
  name: string;
  address?: string;
  rating?: number;
  images?: string[];
}

export interface Challenge {
  _id: string;
  title: string;
  description: string;
  durationDays: number;
  isGlobal: boolean;
  participantCount?: number;
}

export interface SakinahDonation {
  id: string;
  referenceId: string;
  amount: number;
  currency: string;
  donorName?: string;
  note?: string;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  createdAt: string;
}

export interface SakinahStats {
  totalAmount: number;
  totalDonors: number;
  totalAttempts: number;
  donations: SakinahDonation[];
}

type MonthKey = { year: number; month: number };
export interface UrfitAnalytics {
  userGrowth: { _id: MonthKey; count: number }[];
  orderGrowth: { _id: MonthKey; count: number; revenue: number }[];
  revenueByMonth: { _id: MonthKey; total: number }[];
  ordersByStatus: { _id: string; count: number }[];
  usersByGoal: { _id: string; count: number }[];
}

export interface SystemInfo {
  system: { nodeVersion: string; uptime: number; environment: string };
  database: { status: string; totalUsers: number; totalOrders: number; totalProducts: number };
}

export interface AdminItem {
  id: string;
  name: string;
  phone: string;
  isBlocked: boolean;
  adminRole: string;
  adminPermissions: string[];
  createdAt: string;
}

export interface BackupItem {
  name: string;
  sizeMb: number | null;
  createdAt: string | null;
  collections: string | null;
  totalDocs: string | null;
}

type CurrencyTotal = { _id: string; total: number; count: number };

export interface AccountingSummary {
  totalRevenue: CurrencyTotal[];
  monthRevenue: CurrencyTotal[];
  byStatus: { _id: 'pending' | 'completed' | 'failed' | 'cancelled'; count: number; amount: number }[];
  byPlan: { _id: string; currency: string; count: number; amount: number }[];
  bySource?: { _id: string; currency: string; count: number; amount: number }[];
}

export interface PaymentTransaction {
  _id: string;
  user?: { _id?: string; id?: string; name?: string; phone?: string };
  plan: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  paymentSource?: string;
  createdAt: string;
}

/** Same filters the web panel offers (plan / status query params). */
export type UrfitUserFilter = 'all' | 'subscribed' | 'free' | 'trial' | 'expired';
const USER_FILTER_QUERY: Record<UrfitUserFilter, Record<string, string>> = {
  all: {},
  subscribed: { status: 'active' },
  free: { plan: 'free' },
  trial: { status: 'trial_active' },
  expired: { status: 'expired' },
};

const get = async <T>(path: string, query?: Record<string, string | number | undefined>) =>
  unwrapEnvelope(await request('urfit', path, { query })) as T;

const paged = <T>(items: T[] | undefined, p: Pagination | undefined, page: number): Paged<T> => ({
  items: items ?? [],
  page: p?.page ?? page,
  pages: p?.pages ?? 1,
  total: p?.total ?? 0,
});

/** The backend sends `id`; lists key on `_id`. */
const withId = (u: UrfitUser): UrfitUser => ({ ...u, _id: u._id ?? u.id ?? '' });

export const urfitApi = {
  stats: () => get<UrfitStats>('/api/admin/stats'),

  async orders(page: number, status?: OrderStatus): Promise<Paged<UrfitOrder>> {
    const res = await get<{ orders: UrfitOrder[]; pagination: Pagination }>('/api/admin/orders', { page, limit: 20, status });
    return paged(res.orders, res.pagination, page);
  },
  async setOrderStatus(id: string, status: OrderStatus): Promise<void> {
    await request('urfit', `/api/admin/orders/${encodeURIComponent(id)}/status`, { method: 'PUT', body: { status } });
  },

  async users(page: number, search: string, filter: UrfitUserFilter = 'all'): Promise<Paged<UrfitUser>> {
    const res = await get<{ users: UrfitUser[]; pagination: Pagination }>('/api/admin/users', {
      page,
      limit: 20,
      search: search || undefined,
      ...USER_FILTER_QUERY[filter],
    });
    return paged(res.users?.map(withId), res.pagination, page);
  },
  async user(id: string): Promise<UrfitUserDetail> {
    const res = await get<{ user: UrfitUser; orders?: UrfitOrder[] }>(`/api/admin/users/${encodeURIComponent(id)}`);
    return { user: withId(res.user), orders: res.orders ?? [] };
  },
  async subscriptionAction(id: string, action: SubscriptionAction, days?: number): Promise<void> {
    await request('urfit', `/api/admin/users/${encodeURIComponent(id)}/subscription-action`, { method: 'POST', body: { action, days } });
  },
  paymentPreview: (userId: string, plan: PaidPlan) => get<PaymentPreview>('/api/admin/accounting/subscription-preview', { userId, plan }),
  /** Records the payment in accounting and activates the plan in one step (same as the web panel). */
  async recordPayment(input: { userId: string; plan: PaidPlan; source: PaymentSource; amount: number; currency: string; note: string }): Promise<void> {
    await request('urfit', '/api/admin/accounting/subscription-payment', {
      method: 'POST',
      body: { userId: input.userId, plan: input.plan, paymentSource: input.source, amount: input.amount, currency: input.currency, note: input.note },
    });
  },

  /** Payments (subscriptions) with totals; dates are local days, interpreted in Baghdad time by the server. */
  async accounting(page: number, days: { dateFrom?: string; dateTo?: string }): Promise<Paged<PaymentTransaction> & { summary?: AccountingSummary }> {
    const res = await get<{ summary: AccountingSummary; transactions: PaymentTransaction[]; pagination: Pagination }>('/api/admin/accounting', {
      page,
      limit: 20,
      ...days,
    });
    return { ...paged(res.transactions, res.pagination, page), summary: res.summary };
  },

  async products(page: number, search: string, category?: ProductCategory): Promise<Paged<UrfitProduct>> {
    const res = await get<{ products: UrfitProduct[]; pagination: Pagination }>('/api/admin/products', { page, limit: 20, search: search || undefined, category });
    return paged(res.products, res.pagination, page);
  },
  /** PUT with only the changed fields (the web panel does the same for its on/off toggle). */
  async updateProduct(id: string, body: Partial<Pick<UrfitProduct, 'isActive' | 'price' | 'stock' | 'isFeatured'>>): Promise<void> {
    await request('urfit', `/api/admin/products/${encodeURIComponent(id)}`, { method: 'PUT', body });
  },
  storeSettings: () => get<StoreSettings>('/api/admin/store/settings'),
  async saveStoreSettings(settings: StoreSettings): Promise<void> {
    await request('urfit', '/api/admin/store/settings', { method: 'PUT', body: settings });
  },

  async coaches(): Promise<Coach[]> {
    return extractList<Coach>(await get('/api/coaches'), ['data', 'coaches']);
  },
  async deleteCoach(id: string): Promise<void> {
    await request('urfit', `/api/coaches/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async gyms(page: number): Promise<Paged<Gym>> {
    const res = await get<{ gyms: Gym[]; pagination: Pagination }>('/api/gyms', { page, limit: 20 });
    return paged(res.gyms, res.pagination, page);
  },
  async deleteGym(id: string): Promise<void> {
    await request('urfit', `/api/gyms/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async challenges(): Promise<Challenge[]> {
    return extractList<Challenge>(await get('/api/challenges/admin-stats'), ['data', 'challenges']);
  },
  async deleteChallenge(id: string): Promise<void> {
    await request('urfit', `/api/challenges/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  sakinah: () => get<SakinahStats>('/api/payments/sakinah-donations'),
  analytics: (months: number) => get<UrfitAnalytics>('/api/admin/analytics', { months }),
  systemInfo: () => get<SystemInfo>('/api/admin/settings'),
  async admins(): Promise<AdminItem[]> {
    return extractList<AdminItem>(await get('/api/admin/admins'), ['admins', 'data']);
  },
  async backups(): Promise<BackupItem[]> {
    return extractList<BackupItem>(await get('/api/admin/backup/list'), ['items', 'data']);
  },
  /** Runs a backup now; returns how many collections and MB were saved. */
  async runBackup(): Promise<{ ok: boolean; collections?: number; sizeMb?: number; error?: string }> {
    return unwrapEnvelope(await request('urfit', '/api/admin/backup/run', { method: 'POST' })) as { ok: boolean; collections?: number; sizeMb?: number; error?: string };
  },

  subscriptionStats: () => get<SubscriptionStats>('/api/admin/subscriptions'),
  async members(page: number, search: string, status: MemberStatus): Promise<Paged<UrfitUser>> {
    const res = await get<{ users: UrfitUser[]; pagination: Pagination }>('/api/admin/subscriptions/members', {
      page,
      limit: 20,
      search: search || undefined,
      status: status || undefined,
    });
    return paged(res.users?.map(withId), res.pagination, page);
  },

  async banners(): Promise<UrfitBanner[]> {
    return extractList<UrfitBanner>(await get('/api/admin/banners')).sort((a, b) => a.order - b.order);
  },
  async setBannerActive(id: string, isActive: boolean): Promise<void> {
    await request('urfit', `/api/admin/banners/${encodeURIComponent(id)}`, { method: 'PUT', body: { isActive } });
  },

  async notify(title: string, body: string, target: NotifyTarget): Promise<number | undefined> {
    const res = unwrapEnvelope(await request('urfit', '/api/admin/notifications', { method: 'POST', body: { title, body, target } }));
    return (res as { recipientCount?: number }).recipientCount;
  },
  async history(): Promise<NotificationRecord[]> {
    return extractList<NotificationRecord>(await get('/api/admin/notifications'));
  },
  /** AI-written samples from a free-text prompt (not saved). */
  async aiDrafts(prompt: string, count: number): Promise<{ title: string; body: string }[]> {
    const res = await request('urfit', '/api/admin/notifications/generate', { method: 'POST', body: { prompt, count } });
    return extractList<{ title: string; body: string }>(unwrapEnvelope(res), ['samples', 'data']);
  },
  async templates(): Promise<UrfitTemplate[]> {
    return extractList<UrfitTemplate>(await get('/api/admin/notification-templates'));
  },
};
