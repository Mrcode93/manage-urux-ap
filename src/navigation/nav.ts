import type { TFunction } from 'i18next';

import type { IconName } from '@/components/ui';
import type { ProjectId } from '@/features/projects/config';

import { routes } from './routes';

export interface NavItem {
  title: string;
  subtitle: string;
  icon: IconName;
  href: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

/** Every page of each project, grouped by area: drives the sidebar and the project overview. */
export function projectNav(project: ProjectId, t: TFunction): NavSection[] {
  if (project === 'dnanir')
    return [
      {
        title: t('hub.daily'),
        items: [
          { title: t('dnanir.users'), subtitle: t('dnanir.usersDesc'), icon: 'users', href: routes.dnanirUsers },
          { title: t('sub.subscriptions'), subtitle: t('sub.subscriptionsDesc'), icon: 'shield', href: routes.dnanirSubscriptions },
          { title: t('acc.title'), subtitle: t('acc.desc'), icon: 'money', href: routes.dnanirAccounting },
          { title: t('acc.recordSale'), subtitle: t('acc.recordSaleDesc'), icon: 'plus', href: routes.dnanirRecordSale },
          { title: t('dAnalytics.title'), subtitle: t('dAnalytics.desc'), icon: 'chart', href: routes.dnanirAnalytics },
        ],
      },
      {
        title: t('hub.marketing'),
        items: [
          { title: t('nc.title'), subtitle: t('nc.desc'), icon: 'bell', href: routes.dnanirNotify },
          { title: t('banners.title'), subtitle: t('banners.desc'), icon: 'image', href: routes.dnanirBanners },
          { title: t('promo.title'), subtitle: t('promo.desc'), icon: 'tag', href: routes.dnanirPromoCodes },
          { title: t('raffle.title'), subtitle: t('raffle.desc'), icon: 'star', href: routes.dnanirRaffle },
          { title: t('dEvents.title'), subtitle: t('dEvents.desc'), icon: 'flag', href: routes.dnanirEvents },
          { title: t('wa.title'), subtitle: t('wa.desc'), icon: 'chat', href: routes.dnanirWhatsApp },
        ],
      },
      {
        title: t('hub.appSettings'),
        items: [
          { title: t('plans.title'), subtitle: t('plans.desc'), icon: 'shield', href: routes.dnanirPlans },
          { title: t('updates.title'), subtitle: t('updates.desc'), icon: 'download', href: routes.dnanirUpdates },
          { title: t('dSystem.title'), subtitle: t('dSystem.desc'), icon: 'tune', href: routes.dnanirSystem },
        ],
      },
      {
        title: t('hub.admin'),
        items: [
          { title: t('dnanir.health'), subtitle: t('dnanir.healthDesc'), icon: 'activity', href: routes.dnanirHealth },
          { title: t('dMetrics.title'), subtitle: t('dMetrics.desc'), icon: 'chart', href: routes.dnanirMetrics },
          { title: t('dDevices.title'), subtitle: t('dDevices.desc'), icon: 'device', href: routes.dnanirDevices },
          { title: t('dLogs.title'), subtitle: t('dLogs.desc'), icon: 'notes', href: routes.dnanirLogs },
          { title: t('dAdmins.title'), subtitle: t('dAdmins.desc'), icon: 'key', href: routes.dnanirAdmins },
          { title: t('dBackups.title'), subtitle: t('dBackups.desc'), icon: 'upload', href: routes.dnanirBackups },
        ],
      },
    ];

  if (project === 'urfit')
    return [
      {
        title: t('hub.daily'),
        items: [
          { title: t('urfit.orders'), subtitle: t('urfit.ordersDesc'), icon: 'cart', href: routes.urfitOrders },
          { title: t('urfit.users'), subtitle: t('urfit.usersDesc'), icon: 'users', href: routes.urfitUsers },
          { title: t('sub.subscriptions'), subtitle: t('sub.subscriptionsDesc'), icon: 'shield', href: routes.urfitSubscriptions },
          { title: t('uInsights.title'), subtitle: t('uInsights.desc'), icon: 'info', href: routes.urfitInsights },
        ],
      },
      {
        title: t('hub.finance'),
        items: [
          { title: t('acc.title'), subtitle: t('acc.desc'), icon: 'money', href: routes.urfitAccounting },
          { title: t('analytics.title'), subtitle: t('analytics.desc'), icon: 'chart', href: routes.urfitAnalytics },
          { title: t('sakinah.title'), subtitle: t('sakinah.desc'), icon: 'star', href: routes.urfitSakinah },
        ],
      },
      {
        title: t('hub.storeMarketing'),
        items: [
          { title: t('products.title'), subtitle: t('products.desc'), icon: 'tag', href: routes.urfitProducts },
          { title: t('store.title'), subtitle: t('store.desc'), icon: 'tune', href: routes.urfitStore },
          { title: t('nc.title'), subtitle: t('nc.desc'), icon: 'bell', href: routes.urfitNotify },
          { title: t('uAnnounce.title'), subtitle: t('uAnnounce.desc'), icon: 'flag', href: routes.urfitAnnouncements },
          { title: t('banners.title'), subtitle: t('banners.desc'), icon: 'image', href: routes.urfitBanners },
        ],
      },
      {
        title: t('hub.content'),
        items: [
          { title: t('uEx.title'), subtitle: t('uEx.desc'), icon: 'activity', href: routes.urfitExercises },
          { title: t('content.challenges'), subtitle: t('content.challengesDesc'), icon: 'flag', href: routes.urfitChallenges },
          { title: t('content.coaches'), subtitle: t('content.coachesDesc'), icon: 'person', href: routes.urfitCoaches },
          { title: t('content.gyms'), subtitle: t('content.gymsDesc'), icon: 'home', href: routes.urfitGyms },
          { title: t('uImport.title'), subtitle: t('uImport.desc'), icon: 'upload', href: routes.urfitImport },
        ],
      },
      {
        title: t('hub.admin'),
        items: [
          { title: t('system.title'), subtitle: t('system.desc'), icon: 'activity', href: routes.urfitSystem },
          { title: t('admins.title'), subtitle: t('admins.desc'), icon: 'key', href: routes.urfitAdmins },
          { title: t('backups.title'), subtitle: t('backups.desc'), icon: 'download', href: routes.urfitBackups },
        ],
      },
    ];

  return [
    {
      title: t('hub.licenses'),
      items: [
        { title: t('urux.generate'), subtitle: t('urux.generateDesc'), icon: 'plus', href: routes.uruxGenerate },
        { title: t('urux.codes'), subtitle: t('urux.codesDesc'), icon: 'key', href: routes.uruxCodes },
        { title: t('urux.licenses'), subtitle: t('urux.licensesDesc'), icon: 'shield', href: routes.uruxLicenses },
        { title: t('urux.devices'), subtitle: t('urux.devicesDesc'), icon: 'device', href: routes.uruxDevices },
        { title: t('urux.apps'), subtitle: t('urux.appsDesc'), icon: 'grid', href: routes.uruxApps },
        { title: t('urux.plans'), subtitle: t('urux.plansDesc'), icon: 'tag', href: routes.uruxStorePlans },
      ],
    },
    {
      title: t('hub.people'),
      items: [
        { title: t('shop.title'), subtitle: t('shop.desc'), icon: 'cart', href: routes.uruxStore },
        { title: t('urux.customers'), subtitle: t('urux.customersDesc'), icon: 'users', href: routes.uruxCustomers },
        { title: t('urux.sales'), subtitle: t('urux.salesDesc'), icon: 'money', href: routes.uruxSales },
      ],
    },
    {
      title: t('hub.marketing'),
      items: [
        { title: t('site.title'), subtitle: t('site.desc'), icon: 'globe', href: routes.uruxSite },
        { title: t('cms.title'), subtitle: t('cms.desc'), icon: 'notes', href: routes.uruxContent },
        { title: t('nc.title'), subtitle: t('urux.notifyDesc'), icon: 'bell', href: routes.uruxNotify },
      ],
    },
    {
      title: t('hub.system'),
      items: [
        { title: t('releases.title'), subtitle: t('releases.desc'), icon: 'upload', href: routes.uruxReleases },
        { title: t('urux.updates'), subtitle: t('urux.updatesDesc'), icon: 'download', href: routes.uruxUpdates },
        { title: t('urux.admins'), subtitle: t('urux.adminsDesc'), icon: 'shield', href: routes.uruxAdmins },
        { title: t('urux.backups'), subtitle: t('urux.backupsDesc'), icon: 'upload', href: routes.uruxBackups },
        { title: t('urux.logs'), subtitle: t('urux.logsDesc'), icon: 'activity', href: routes.uruxLogs },
      ],
    },
  ];
}
