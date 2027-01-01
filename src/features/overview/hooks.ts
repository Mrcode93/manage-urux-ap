import { useQuery } from '@tanstack/react-query';

import { dnanirApi } from '@/features/dnanir/api';
import { periodRange } from '@/features/overview/domain/period';
import { useProjectSession } from '@/features/projects/store/sessionStore';
import { urfitApi } from '@/features/urfit/api';
import { uruxApi } from '@/features/urux/api';
import { countActivationsToday, countCodes } from '@/features/urux/domain/stats';

/** Query keys start with the project id so signing out of one project can drop only its cache. */
export const keys = {
  uruxCodes: ['urux', 'codes'] as const,
  uruxDevices: ['urux', 'devices'] as const,
  uruxUsers: ['urux', 'usersCount'] as const,
  uruxApps: ['urux', 'apps'] as const,
  uruxLicenses: ['urux', 'licenses'] as const,
  uruxUsersList: ['urux', 'users'] as const,
  uruxFeatures: (appId: string) => ['urux', 'features', appId] as const,
  uruxSalesStats: ['urux', 'salesStats'] as const,
  uruxSales: () => ['urux', 'sales'] as const,
  uruxLogs: () => ['urux', 'logs'] as const,
  uruxAllApps: ['urux', 'allApps'] as const,
  uruxAllFeatures: ['urux', 'allFeatures'] as const,
  uruxDesktopUpdates: ['urux', 'desktopUpdates'] as const,
  uruxStoreStats: ['urux', 'store', 'stats'] as const,
  uruxStoreFiles: ['urux', 'store', 'files'] as const,
  uruxStorePlans: ['urux', 'store', 'plans'] as const,
  uruxStoreOrders: (search: string, filter: string) => ['urux', 'store', 'orders', filter, search] as const,
  uruxReleases: ['urux', 'releases'] as const,
  uruxSiteStats: (days: number) => ['urux', 'site', 'stats', days] as const,
  uruxSiteSettings: ['urux', 'site', 'settings'] as const,
  uruxSiteGoogle: (days: number) => ['urux', 'site', 'google', days] as const,
  uruxArticles: ['urux', 'content', 'articles'] as const,
  uruxArticle: (id: string) => ['urux', 'content', 'article', id] as const,
  uruxSiteFiles: ['urux', 'content', 'files'] as const,
  uruxAdmins: ['urux', 'admins'] as const,
  uruxBackups: ['urux', 'backups'] as const,
  dnanirStats: ['dnanir', 'stats'] as const,
  dnanirUsage: ['dnanir', 'usage'] as const,
  dnanirMonthSales: ['dnanir', 'sales', 'stats', 'this_month'] as const,
  dnanirSalesStats: (period: string) => ['dnanir', 'sales', 'stats', period] as const,
  dnanirSales: (period: string, search: string) => ['dnanir', 'sales', 'list', period, search] as const,
  dnanirHealth: ['dnanir', 'health'] as const,
  dnanirUsers: (search: string, filter = 'all') => ['dnanir', 'users', filter, search] as const,
  dnanirPlans: ['dnanir', 'plans'] as const,
  dnanirPromoCodes: ['dnanir', 'promoCodes'] as const,
  dnanirRaffleWinners: ['dnanir', 'raffleWinners'] as const,
  dnanirUpdates: ['dnanir', 'updates'] as const,
  dnanirBanners: ['dnanir', 'banners'] as const,
  dnanirTemplates: ['dnanir', 'templates'] as const,
  dnanirScheduled: ['dnanir', 'scheduled'] as const,
  urfitStats: ['urfit', 'stats'] as const,
  urfitOrders: (status: string) => ['urfit', 'orders', status] as const,
  urfitUsers: (search: string, filter = 'all') => ['urfit', 'users', filter, search] as const,
  urfitUser: (id: string) => ['urfit', 'user', id] as const,
  urfitSubStats: ['urfit', 'subStats'] as const,
  urfitMembers: (search: string, status: string) => ['urfit', 'members', status, search] as const,
  urfitBanners: ['urfit', 'banners'] as const,
  urfitAnnouncements: ['urfit', 'announcements'] as const,
  urfitHistory: ['urfit', 'history'] as const,
  urfitTemplates: ['urfit', 'templates'] as const,
  urfitProducts: (search: string, category: string) => ['urfit', 'products', category, search] as const,
  urfitStore: ['urfit', 'store'] as const,
  urfitCoaches: ['urfit', 'coaches'] as const,
  urfitGyms: ['urfit', 'gyms'] as const,
  urfitChallenges: ['urfit', 'challenges'] as const,
  urfitSakinah: ['urfit', 'sakinah'] as const,
  urfitAnalytics: (months: number) => ['urfit', 'analytics', months] as const,
  urfitSystem: ['urfit', 'system'] as const,
  urfitAdmins: ['urfit', 'admins'] as const,
  urfitBackups: ['urfit', 'backups'] as const,
};

export function useUruxOverview() {
  const enabled = !!useProjectSession('urux');
  const codes = useQuery({ queryKey: keys.uruxCodes, queryFn: uruxApi.codes, enabled });
  const devices = useQuery({ queryKey: keys.uruxDevices, queryFn: uruxApi.devices, enabled });
  const users = useQuery({ queryKey: keys.uruxUsers, queryFn: uruxApi.usersCount, enabled });
  const now = new Date();
  return {
    enabled,
    isLoading: codes.isLoading || devices.isLoading,
    error: codes.error ?? devices.error ?? null,
    refetch: () => Promise.all([codes.refetch(), devices.refetch(), users.refetch()]),
    isRefetching: codes.isRefetching || devices.isRefetching,
    codes: codes.data ? countCodes(codes.data, now) : undefined,
    devices: devices.data?.length,
    activationsToday: devices.data ? countActivationsToday(devices.data, now) : undefined,
    users: users.data,
  };
}

export function useDnanirOverview() {
  const enabled = !!useProjectSession('dnanir');
  const stats = useQuery({ queryKey: keys.dnanirStats, queryFn: dnanirApi.stats, enabled });
  const usage = useQuery({ queryKey: keys.dnanirUsage, queryFn: dnanirApi.usage, enabled });
  // Month revenue comes from the sales stats: /admin/revenue-stats sums a field sales don't have, and needs super admin.
  const month = useQuery({
    queryKey: keys.dnanirMonthSales,
    queryFn: () => dnanirApi.salesStats(periodRange('this_month', new Date())),
    enabled,
  });
  return {
    enabled,
    isLoading: stats.isLoading,
    error: stats.error ?? null,
    refetch: () => Promise.all([stats.refetch(), usage.refetch(), month.refetch()]),
    isRefetching: stats.isRefetching,
    stats: stats.data,
    usage: usage.data,
    monthRevenue: month.data?.summary.totalRevenue,
    monthSales: month.data?.summary.totalSalesCount,
  };
}

export function useUrfitOverview() {
  const enabled = !!useProjectSession('urfit');
  const stats = useQuery({ queryKey: keys.urfitStats, queryFn: urfitApi.stats, enabled });
  return {
    enabled,
    isLoading: stats.isLoading,
    error: stats.error ?? null,
    refetch: () => stats.refetch(),
    isRefetching: stats.isRefetching,
    stats: stats.data,
  };
}
