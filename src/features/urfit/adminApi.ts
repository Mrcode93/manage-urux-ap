import { fileForm, type PickedFile } from '@/components/shared/FormSheet';
import type { Paged } from '@/features/dnanir/api';
import { extractList, isRecord, unwrapEnvelope } from '@/features/projects/domain/envelope';
import { request } from '@/features/projects/services/http';

import type { OrderStatus, PaidPlan, ProductCategory } from './api';

/**
 * The URFIT web panel's create / edit / delete calls, plus its Exercises,
 * Import and dashboard-alert screens. Same endpoints and bodies as the web.
 */

const get = async <T>(path: string, query?: Record<string, string | number | undefined>) => unwrapEnvelope(await request('urfit', path, { query })) as T;
const send = async <T = unknown>(path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown, timeoutMs?: number) =>
  unwrapEnvelope(await request('urfit', path, { method, body, timeoutMs })) as T;
const id = (v: string) => encodeURIComponent(v);

/** The upload routes answer `{ url }` (sometimes inside `data`). */
async function upload(path: string, file: PickedFile): Promise<string> {
  const res = await request('urfit', path, { method: 'POST', body: fileForm(file), timeoutMs: 60_000 });
  const data = unwrapEnvelope(res);
  const url = isRecord(data) && typeof data.url === 'string' ? data.url : isRecord(res) && typeof res.url === 'string' ? res.url : undefined;
  if (!url) throw new Error('upload');
  return url;
}

// ── Permissions (mirror of the backend's adminPermissions) ───────────────────

export const PERMISSION_KEYS = [
  'dashboard',
  'users',
  'subscriptions',
  'accounting',
  'orders',
  'products',
  'store_settings',
  'notifications',
  'exercises',
  'coaches',
  'gyms',
  'challenges',
  'banners',
  'import',
  'backups',
  'settings',
  'admins',
] as const;
export type PermissionKey = (typeof PERMISSION_KEYS)[number];
export const ADMIN_ROLES = ['super_admin', 'store_manager', 'content_manager', 'support', 'accountant', 'custom'] as const;
export type UrfitAdminRole = (typeof ADMIN_ROLES)[number];
export const ROLE_DEFAULT_PERMISSIONS: Record<UrfitAdminRole, PermissionKey[]> = {
  super_admin: [...PERMISSION_KEYS],
  store_manager: ['dashboard', 'orders', 'products', 'store_settings', 'notifications'],
  content_manager: ['dashboard', 'exercises', 'coaches', 'gyms', 'challenges', 'banners', 'import'],
  support: ['dashboard', 'users', 'subscriptions', 'notifications'],
  accountant: ['dashboard', 'accounting', 'subscriptions', 'orders'],
  custom: ['dashboard'],
};

// ── Types ────────────────────────────────────────────────────────────────────

export const FITNESS_ACTIONS = ['regenerate_meal', 'regenerate_workout', 'regenerate_all', 'reset_plans'] as const;
export type FitnessAction = (typeof FITNESS_ACTIONS)[number];

/** What an announcement's button may open, and its icons. Same lists as the backend's `services/announcements.ts`. */
export const ANNOUNCEMENT_SCREENS = [
  'Ramadan', 'Challenges', 'Upgrade', 'Chat', 'MealPlan', 'WorkoutPlan', 'FoodLog', 'Recipes', 'Statistics', 'BodyProgress', 'Supplements',
] as const;
export const ANNOUNCEMENT_ICONS = ['megaphone', 'sparkles', 'gift', 'trophy', 'moon', 'warning'] as const;

export interface AnnouncementBody {
  title: string;
  text: string;
  buttonText: string | null;
  titleEn: string | null;
  textEn: string | null;
  buttonTextEn: string | null;
  icon: string;
  actionType: 'none' | 'url' | 'screen';
  actionValue: string | null;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
}
export type Announcement = AnnouncementBody & { id: string };

export interface Exercise {
  _id: string;
  name_ar: string;
  name_en: string;
  muscle_group_ar?: string;
  category?: string;
  difficulty?: string;
  image_url?: string;
}

export interface UrfitAlerts {
  pendingOrders: number;
  expiringSubs: number;
  lowStock: number;
  usersNoPlan: number;
  blockedUsers: number;
}
export interface UrfitExtra {
  topProducts?: { id: string; name: string; count: number; revenue: number }[];
  dailyNewUsers?: { date: string; count: number }[];
  subscriptionDistribution?: { plan: string; count: number }[];
  funnel?: { totalUsers: number; trialStarted: number; paidUsers: number; trialConversion: number; paidConversion: number };
}

export const IMPORT_TYPES = ['recipes', 'exercises', 'workout_templates', 'meal_templates', 'supplements'] as const;
export type ImportType = (typeof IMPORT_TYPES)[number];
export type ImportMode = 'skip' | 'upsert' | 'replace';
export interface ImportStats {
  recipes: number;
  exercises: number;
  workoutTemplates: number;
  mealTemplates: number;
  supplements: number;
}
export interface ImportResult {
  total: number;
  inserted: number;
  skipped: number;
  replaced?: number;
  errors?: string[];
}
const IMPORT_ENDPOINT: Record<ImportType, string> = {
  recipes: 'recipes',
  exercises: 'exercises',
  workout_templates: 'workout-templates',
  meal_templates: 'meal-templates',
  supplements: 'supplements',
};
/** Recipes and exercises go up as a JSON `items` array; the others as a file. */
export const importsAsItems = (type: ImportType) => type === 'recipes' || type === 'exercises';

export interface AccountingTxInput {
  plan: PaidPlan | string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  paymentSource: string;
  providerReferenceId?: string;
  note?: string;
}

export const urfitAdminApi = {
  // Users
  createUser: (body: { name: string; phone: string; password: string; isAdmin: boolean; plan: string }) => send('/api/admin/users', 'POST', body),
  updateUser: (userId: string, body: { isAdmin?: boolean; isBlocked?: boolean; unlimitedAI?: boolean }) => send(`/api/admin/users/${id(userId)}`, 'PUT', body),
  deleteUser: (userId: string) => send(`/api/admin/users/${id(userId)}`, 'DELETE'),
  resetExerciseLimit: (userId: string) => send(`/api/admin/users/${id(userId)}/reset-exercise-limit`, 'POST'),
  fitnessAction: (userId: string, action: FitnessAction) => send(`/api/admin/users/${id(userId)}/fitness-action`, 'POST', { action }, 120_000),
  async notifyUser(userId: string, title: string, body: string): Promise<{ hasPushToken?: boolean; message?: string }> {
    const res = await request('urfit', `/api/admin/users/${id(userId)}/notify`, { method: 'POST', body: { title, body } });
    return (isRecord(res) ? res : {}) as { hasPushToken?: boolean; message?: string };
  },

  // Orders
  updateOrder: (
    orderId: string,
    body: { customerName: string; phone: string; city: string; address: string; notes: string; paymentMethod: string; deliveryFee: number; status: OrderStatus },
  ) => send(`/api/admin/orders/${id(orderId)}`, 'PUT', body),
  deleteOrder: (orderId: string) => send(`/api/admin/orders/${id(orderId)}`, 'DELETE'),

  // Products
  uploadProductImage: (file: PickedFile) => upload('/api/admin/upload/products', file),
  saveProduct: (
    productId: string | undefined,
    body: {
      name: string;
      price: number;
      originalPrice: number | null;
      category: ProductCategory;
      description: string;
      stock: number;
      isActive: boolean;
      isFeatured: boolean;
      brand?: string;
      images: string[];
      tags: string[];
    },
  ) => (productId ? send(`/api/admin/products/${id(productId)}`, 'PUT', body) : send('/api/admin/products', 'POST', body)),
  /** The server soft-deletes products that appear in orders. */
  deleteProduct: (productId: string) => send<{ softDeleted?: boolean; message?: string }>(`/api/admin/products/${id(productId)}`, 'DELETE'),

  // Banners
  uploadBannerImage: (file: PickedFile) => upload('/api/admin/upload/banners', file),
  saveBanner: (
    bannerId: string | undefined,
    body: { title: string; text: string; buttonText: string; imageUrl: string; actionType: string; isActive: boolean; order: number; url: string; actionValue: string },
  ) => (bannerId ? send(`/api/admin/banners/${id(bannerId)}`, 'PUT', body) : send('/api/admin/banners', 'POST', body)),
  deleteBanner: (bannerId: string) => send(`/api/admin/banners/${id(bannerId)}`, 'DELETE'),

  // Home screen announcement
  announcements: () => get<{ items: Announcement[]; currentId: string | null }>('/api/admin/announcements'),
  saveAnnouncement: (announcementId: string | undefined, body: AnnouncementBody) =>
    announcementId ? send(`/api/admin/announcements/${id(announcementId)}`, 'PUT', body) : send('/api/admin/announcements', 'POST', body),
  deleteAnnouncement: (announcementId: string) => send(`/api/admin/announcements/${id(announcementId)}`, 'DELETE'),

  // Coaches, gyms, challenges
  saveCoach: (
    coachId: string | undefined,
    body: { name: string; bio: string; experience: string; specialties: string[]; rating: number; isVerified: boolean; profileImage: string },
  ) => (coachId ? send(`/api/coaches/${id(coachId)}`, 'PUT', body) : send('/api/coaches', 'POST', body)),
  saveGym: (
    gymId: string | undefined,
    body: {
      name: string;
      description: string;
      address: string;
      location: { type: 'Point'; coordinates: [number, number] };
      amenities: string[];
      contactInfo: { phone: string };
      rating: number;
      images: string[];
    },
  ) => (gymId ? send(`/api/gyms/${id(gymId)}`, 'PUT', body) : send('/api/gyms', 'POST', body)),
  bulkGyms: (gyms: unknown[]) => send<{ inserted?: number; count?: number }>('/api/gyms/bulk', 'POST', gyms, 60_000),
  saveChallenge: (
    challengeId: string | undefined,
    body: { title: string; description: string; durationDays: number; icon: string; color: string; isGlobal: boolean },
  ) => (challengeId ? send(`/api/challenges/${id(challengeId)}`, 'PUT', body) : send('/api/challenges/custom', 'POST', body)),
  seedChallenges: () => send('/api/challenges/seed', 'POST'),

  // Admins
  createAdmin: (body: { name: string; phone: string; password: string; role: UrfitAdminRole; permissions: string[] }) => send('/api/admin/admins', 'POST', body),
  updateAdmin: (adminId: string, body: { name: string; role: UrfitAdminRole; permissions: string[]; isBlocked: boolean; password?: string }) =>
    send(`/api/admin/admins/${id(adminId)}`, 'PUT', body),
  deleteAdmin: (adminId: string) => send(`/api/admin/admins/${id(adminId)}`, 'DELETE'),

  // Backups
  deleteBackup: (filename: string) => send(`/api/admin/backup/${id(filename)}`, 'DELETE'),
  restoreBackup: (filename: string, mode: 'merge' | 'replace') =>
    send<{ ok?: boolean; restored?: number; collections?: number; error?: string }>('/api/admin/backup/restore', 'POST', { filename, mode }, 300_000),

  // Accounting
  updateTransaction: (txId: string, body: AccountingTxInput) => send(`/api/admin/accounting/transactions/${id(txId)}`, 'PUT', body),
  deleteTransaction: (txId: string) => send(`/api/admin/accounting/transactions/${id(txId)}`, 'DELETE'),

  // Exercises
  async exercises(query: string, muscle: string): Promise<Exercise[]> {
    const rows = extractList<Exercise & { id?: string }>(await get('/api/exercises/search', { query, muscle_group: muscle || undefined, limit: 200 }), ['exercises', 'data']);
    // Some rows come back with `id` instead of `_id`.
    return rows.map((e) => ({ ...e, _id: e._id ?? e.id ?? '' }));
  },
  saveExercise: (exerciseId: string | undefined, body: Omit<Exercise, '_id'>) =>
    exerciseId ? send<Exercise>(`/api/exercises/${id(exerciseId)}`, 'PUT', body) : send<Exercise>('/api/exercises', 'POST', body),
  /** Uploads an exercise image; the server matches it to the exercise by its Arabic name. */
  uploadExerciseImage: (exerciseName: string, file: PickedFile) =>
    request('urfit', '/api/workout-plans/exercises/upload-manual', { method: 'POST', body: fileForm(file, 'image', { exerciseName }), timeoutMs: 60_000 }),
  deleteExercise: (exerciseId: string) => send(`/api/workout-plans/exercises/${id(exerciseId)}`, 'DELETE'),
  syncExerciseBucket: () => send<{ message?: string; updated?: number }>('/api/workout-plans/exercises/sync-bucket', 'POST', undefined, 120_000),
  clearExerciseImages: () => send<{ message?: string; deleted?: number }>('/api/workout-plans/exercises/clear-images-bucket', 'POST', undefined, 120_000),

  // Import
  importStats: () => get<ImportStats>('/api/admin/import/stats'),
  importItems: (type: ImportType, items: unknown[], mode: ImportMode) =>
    send<ImportResult>(`/api/admin/import/${IMPORT_ENDPOINT[type]}`, 'POST', { items, mode }, 180_000),
  async importFile(type: ImportType, file: PickedFile, mode: ImportMode): Promise<ImportResult> {
    const res = await request('urfit', `/api/admin/import/${IMPORT_ENDPOINT[type]}/upload`, { method: 'POST', body: fileForm(file, 'file', { mode }), timeoutMs: 180_000 });
    return unwrapEnvelope(res) as ImportResult;
  },
  clearImport: (type: ImportType) => send<{ deleted: number }>(`/api/admin/import/${IMPORT_ENDPOINT[type]}`, 'DELETE', undefined, 60_000),

  // Dashboard
  alerts: () => get<UrfitAlerts>('/api/admin/alerts'),
  extra: () => get<UrfitExtra>('/api/admin/overview/extra'),
};

export type { Paged };
