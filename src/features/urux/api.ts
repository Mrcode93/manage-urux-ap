import { fileForm, type PickedFile } from '@/components/shared/FormSheet';
import { extractList, isRecord, unwrapEnvelope } from '@/features/projects/domain/envelope';
import { request } from '@/features/projects/services/http';

export interface ActivationCode {
  _id: string;
  code: string;
  type: string;
  used: boolean;
  current_uses: number;
  max_uses: number;
  features?: string[];
  expires_at?: string;
  created_at: string;
  app?: { _id: string; name: string } | null;
}

export interface UruxLicense {
  _id?: string;
  device_id: string;
  type: string;
  features?: string[];
  status?: 'active' | 'expired' | 'revoked';
  is_active: boolean;
  expires_at?: string;
  issued_at?: string;
  activation_code?: string;
  revoked_reason?: string;
  days_until_expiry?: number | null;
  /** Set on /api/licenses entries. */
  app?: { _id: string; name: string } | null;
  /** Set on the license nested in a /api/devices entry: the app this license belongs to. */
  app_id?: string | null;
}

/** A license moving to another device (from the old device itself, or issued by support). */
export interface UruxTransfer {
  code: string;
  expires_at: string;
  from_device: string;
  to_device: string | null;
  by: 'self' | 'admin';
  redeemed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  owner?: { name: string; phone: string };
}

export interface UruxDevice {
  _id: string;
  device_id: string;
  activated_at: string;
  name?: string | null;
  phone?: string | null;
  ip?: string;
  activation_code?: string;
  location?: string | { country?: string; city?: string };
  app?: { _id: string; name: string } | null;
  license?: UruxLicense;
}

export interface UruxApp {
  _id: string;
  name: string;
}

export interface UruxFeature {
  _id: string;
  name: string;
  description?: string;
  category?: string;
}

/** End users of the desktop apps (accounts tied to a device). */
export interface UruxUser {
  _id: string;
  username: string;
  passwordDisplay?: string;
  device_id?: string;
  created_at?: string;
}

export interface UruxSale {
  _id: string;
  customer_info: { name: string; phone: string };
  product_info: { code: string; code_type: string };
  app?: { name: string } | null;
  pricing: { final_price: number; currency: string };
  payment_info: { payment_status: 'pending' | 'completed' | 'failed' | 'refunded' };
  status: string;
  created_at?: string;
  createdAt?: string;
}

export interface SalesStats {
  statistics: { totalSales: number; totalRevenue: number; totalProfit: number; totalExpenses: number };
  recentSales?: UruxSale[];
}

export interface UruxAppFull {
  _id: string;
  name: string;
  description?: string;
  icon?: string;
  is_active: boolean;
}

/** The server's feature tiers. */
export const FEATURE_CATEGORIES = ['basic', 'advanced', 'premium', 'enterprise'] as const;
export type FeatureCategory = (typeof FEATURE_CATEGORIES)[number];

export interface AppInput {
  name: string;
  description: string;
  icon: string;
  is_active: boolean;
}

export interface FeatureInput {
  /** The key the desktop app checks (e.g. resto_waiter_app). */
  name: string;
  description: string;
  category: FeatureCategory;
  app_id: string;
  is_active: boolean;
}

export interface UruxFeatureFull extends UruxFeature {
  is_active: boolean;
  app?: { _id: string; name: string } | null;
}

export interface DesktopUpdate {
  _id: string;
  platform: string;
  version: string;
  app?: { _id: string; name: string } | null;
  fileName: string;
  fileSize: number;
  isActive?: boolean;
  downloadCount?: number;
  releaseNotes?: string;
  createdAt: string;
}

export interface UruxAdmin {
  _id: string;
  username: string;
  name: string;
  role: string;
  permissions: string[];
  lastLogin?: string;
  isActive: boolean;
}

export interface UruxBackup {
  filename: string;
  size: number;
  createdAt: string;
}

export interface UruxBackupStats {
  totalBackups: number;
  totalSizeFormatted: string;
  newestBackup: string | null;
}

export interface AdminActivity {
  id: string;
  adminName: string;
  adminUsername: string;
  action: string;
  description?: string;
  timestamp: string;
  metadata?: { method?: string; path?: string; statusCode?: number };
}

/** Matches the web panel: lifetime, time-limited with chosen features, lifetime with chosen features, first activation. */
export const CODE_TYPES = ['lifetime', 'custom', 'custom-lifetime', 'first-activation'] as const;
export type CodeType = (typeof CODE_TYPES)[number];

export interface CodeRequest {
  type: CodeType;
  appId?: string;
  features?: string[];
  days?: number;
}

/** Urux wraps most admin responses as `{ data }`, sometimes without `success`. */
function dataOf(payload: unknown): unknown {
  const unwrapped = unwrapEnvelope(payload);
  return isRecord(unwrapped) && 'data' in unwrapped ? unwrapped.data : unwrapped;
}

/** Pulls code strings out of whatever shape the generate endpoints answer with. */
function codesFrom(payload: unknown): string[] {
  const data = unwrapEnvelope(payload);
  if (isRecord(data) && typeof data.code === 'string') return [data.code];
  if (isRecord(data) && isRecord(data.code) && typeof data.code.code === 'string') return [data.code.code];
  return extractList<unknown>(data, ['codes', 'data'])
    .map((c) => (typeof c === 'string' ? c : isRecord(c) && typeof c.code === 'string' ? c.code : undefined))
    .filter((c): c is string => !!c);
}

export const uruxApi = {
  async codes(): Promise<ActivationCode[]> {
    return extractList<ActivationCode>(await request('urux', '/api/activation-codes'), ['data', 'codes']);
  },
  async devices(): Promise<UruxDevice[]> {
    return extractList<UruxDevice>(await request('urux', '/api/devices'), ['data', 'devices']);
  },
  async usersCount(): Promise<number> {
    return (await uruxApi.users()).length;
  },
  async users(): Promise<UruxUser[]> {
    return extractList<UruxUser>(await request('urux', '/api/users'), ['data', 'users']);
  },
  async resetPassword(userId: string): Promise<string | undefined> {
    const data = dataOf(await request('urux', `/api/users/${encodeURIComponent(userId)}/reset-password`, { method: 'POST' }));
    return isRecord(data) && typeof data.newPassword === 'string' ? data.newPassword : undefined;
  },

  async apps(): Promise<UruxApp[]> {
    return extractList<UruxApp>(await request('urux', '/api/apps', { query: { active: 'true' } }), ['data', 'apps']);
  },
  async features(appId?: string): Promise<UruxFeature[]> {
    return extractList<UruxFeature>(await request('urux', '/api/features', { query: { active: true, app_id: appId || undefined } }), ['data', 'features']);
  },

  /** One code. Returns the new code when the server sends it back. */
  async generateCode(req: CodeRequest): Promise<string | undefined> {
    const raw = await request('urux', '/api/generate-code', {
      method: 'POST',
      body: {
        type: req.type,
        app_id: req.appId || undefined,
        features: req.type === 'lifetime' ? undefined : req.features,
        expires_in_days: req.type === 'custom' ? req.days : undefined,
      },
    });
    return codesFrom(raw)[0];
  },
  /** Up to 100 codes at once (server limit). */
  async generateBulk(req: CodeRequest, quantity: number): Promise<string[]> {
    const raw = await request('urux', '/api/generate-codes', {
      method: 'POST',
      body: {
        quantity,
        type: req.type,
        app_id: req.appId || undefined,
        features: req.type === 'lifetime' ? undefined : req.features,
        duration: req.type === 'custom' ? req.days : undefined,
      },
    });
    return codesFrom(raw);
  },
  async deleteCode(id: string): Promise<void> {
    await request('urux', `/api/activation-codes/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async licenses(): Promise<UruxLicense[]> {
    return extractList<UruxLicense>(await request('urux', '/api/licenses'), ['data', 'licenses']);
  },
  async extendLicense(deviceId: string, days: number): Promise<void> {
    await request('urux', `/api/license/${encodeURIComponent(deviceId)}/extend`, { method: 'POST', body: { days } });
  },
  async revokeLicense(deviceId: string, reason: string): Promise<void> {
    await request('urux', `/api/license/${encodeURIComponent(deviceId)}/revoke`, { method: 'POST', body: { reason } });
  },
  /** Support moves a broken or lost device's license: revokes it, gives a code for the new one. */
  async transferCode(deviceId: string, appId?: string): Promise<UruxTransfer> {
    const res = await request<{ data: UruxTransfer }>('urux', `/api/license/${encodeURIComponent(deviceId)}/transfer-code`, { method: 'POST', body: { app_id: appId } });
    return res.data;
  },
  /** Moves from or to this device, newest first. */
  async transfers(deviceId: string): Promise<UruxTransfer[]> {
    const res = await request<{ data: UruxTransfer[] }>('urux', '/api/transfers', { query: { device_id: deviceId } });
    return res.data;
  },
  async resetTrial(deviceId: string, appId?: string): Promise<void> {
    await request('urux', `/api/devices/${encodeURIComponent(deviceId)}/reset-trial`, { method: 'POST', body: {}, query: { app_id: appId } });
  },

  /** Push to the users of one app, or every app when `appId` is empty. */
  async notify(title: string, body: string, appId?: string): Promise<number | undefined> {
    const res = unwrapEnvelope(await request('urux', '/api/notifications/send', { method: 'POST', body: { title, body, appId: appId || undefined } }));
    return isRecord(res) && typeof res.sent === 'number' ? res.sent : undefined;
  },

  async allApps(): Promise<UruxAppFull[]> {
    return extractList<UruxAppFull>(await request('urux', '/api/apps'), ['data', 'apps']);
  },
  async setAppActive(id: string, isActive: boolean): Promise<void> {
    await request('urux', `/api/apps/${encodeURIComponent(id)}`, { method: 'PUT', body: { is_active: isActive } });
  },
  /** Uploads an app icon to the server's storage; returns its URL. */
  async uploadAppIcon(file: PickedFile): Promise<string> {
    const res = await request('urux', '/api/app-icons/upload', { method: 'POST', body: fileForm(file, 'icon'), timeoutMs: 60_000 });
    const data = unwrapEnvelope(res);
    const url = isRecord(data) && typeof data.url === 'string' ? data.url : undefined;
    if (!url) throw new Error('upload');
    return url;
  },
  /** A new app (no id) or changes to one. */
  async saveApp(id: string | undefined, body: AppInput): Promise<void> {
    await request('urux', id ? `/api/apps/${encodeURIComponent(id)}` : '/api/apps', { method: id ? 'PUT' : 'POST', body });
  },
  /** A new feature (no id) or changes to one. */
  async saveFeature(id: string | undefined, body: FeatureInput): Promise<void> {
    await request('urux', id ? `/api/features/${encodeURIComponent(id)}` : '/api/features', { method: id ? 'PUT' : 'POST', body });
  },
  async allFeatures(): Promise<UruxFeatureFull[]> {
    return extractList<UruxFeatureFull>(await request('urux', '/api/features'), ['data', 'features']);
  },
  async setFeatureActive(id: string, isActive: boolean): Promise<void> {
    await request('urux', `/api/features/${encodeURIComponent(id)}`, { method: 'PUT', body: { is_active: isActive } });
  },

  /** Desktop app releases (Tauri updater). */
  async desktopUpdates(): Promise<DesktopUpdate[]> {
    return extractList<DesktopUpdate>(await request('urux', '/api/s3-updates/list'), ['updates', 'data']);
  },
  /** Turns a release on or off for the auto-updater (same batch endpoints as the web panel). */
  async setUpdateActive(update: Pick<DesktopUpdate, 'platform' | 'version'>, active: boolean): Promise<void> {
    await request('urux', `/api/s3-updates/batch/${active ? 'activate' : 'deactivate'}`, {
      method: 'POST',
      body: { updates: [{ platform: update.platform, version: update.version }] },
    });
  },

  async admins(): Promise<UruxAdmin[]> {
    return extractList<UruxAdmin>(await request('urux', '/api/admin/users'), ['data', 'users']);
  },
  async setAdminActive(id: string, isActive: boolean): Promise<void> {
    await request('urux', `/api/admin/users/${encodeURIComponent(id)}/toggle-status`, { method: 'PUT', body: { isActive } });
  },

  async backups(): Promise<UruxBackup[]> {
    return extractList<UruxBackup>(await request('urux', '/api/backup'), ['data', 'backups']);
  },
  async backupStats(): Promise<UruxBackupStats> {
    return dataOf(await request('urux', '/api/backup/stats')) as UruxBackupStats;
  },
  /** The server dumps the whole database; allow it the same 2 minutes the web panel does. */
  async createBackup(): Promise<void> {
    await request('urux', '/api/backup', { method: 'POST', body: {}, timeoutMs: 120_000 });
  },

  async salesStats(): Promise<SalesStats> {
    return dataOf(await request('urux', '/api/accountant/stats')) as SalesStats;
  },
  async sales(page: number): Promise<{ items: UruxSale[]; page: number; pages: number; total: number }> {
    const res = dataOf(await request('urux', '/api/accountant/sales', { query: { page, limit: 20, sort_by: 'created_at', sort_order: 'desc' } })) as {
      sales?: UruxSale[];
      pagination?: { current_page: number; total_pages: number; total_items: number };
    };
    return { items: res.sales ?? [], page: res.pagination?.current_page ?? page, pages: res.pagination?.total_pages ?? 1, total: res.pagination?.total_items ?? 0 };
  },

  async activities(page: number): Promise<{ items: AdminActivity[]; page: number; pages: number; total: number }> {
    const res = dataOf(await request('urux', '/api/logs/activities', { query: { page, limit: 30 } })) as {
      activities?: AdminActivity[];
      pagination?: { page: number; pages: number; total: number };
    };
    return { items: res.activities ?? [], page: res.pagination?.page ?? page, pages: res.pagination?.pages ?? 1, total: res.pagination?.total ?? 0 };
  },
};
