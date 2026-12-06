import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { ListBody } from '@/components/shared/ListBody';
import { AppInput, Badge, Chip, ChipRow, ListRow, type BadgeTone } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { uruxApi, type UruxDevice } from '@/features/urux/api';
import { daysLeft, licenseState, type LicenseState } from '@/features/urux/domain/licenses';
import { useLicenseActions } from '@/features/urux/useLicenseActions';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount } from '@/utils/format';

type Filter = LicenseState | 'all';
const FILTERS: Filter[] = ['active', 'expired', 'revoked', 'all'];
const LICENSE_TONE: Record<LicenseState, BadgeTone> = { active: 'success', expired: 'warning', revoked: 'danger' };

export default function UruxLicensesScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const openActions = useLicenseActions();
  const [filter, setFilter] = useState<Filter>('active');
  const [search, setSearch] = useState('');
  const licenses = useQuery({ queryKey: keys.uruxLicenses, queryFn: uruxApi.licenses });
  // Licenses carry only the device ID; the devices list adds a name and app to show.
  const devices = useQuery({ queryKey: keys.uruxDevices, queryFn: uruxApi.devices });

  const byDevice = useMemo(() => new Map<string, UruxDevice>((devices.data ?? []).map((d) => [d.device_id, d])), [devices.data]);
  const rows = useMemo(() => {
    const now = new Date();
    const q = search.trim().toLowerCase();
    return (licenses.data ?? [])
      .map((l) => ({ license: l, state: licenseState(l, now), left: daysLeft(l.expires_at, now), device: byDevice.get(l.device_id) }))
      .filter((r) => filter === 'all' || r.state === filter)
      .filter(
        (r) =>
          !q ||
          r.license.device_id.toLowerCase().includes(q) ||
          (r.license.activation_code ?? '').toLowerCase().includes(q) ||
          (r.device?.name ?? '').toLowerCase().includes(q) ||
          (r.device?.phone ?? '').includes(q),
      );
  }, [licenses.data, byDevice, filter, search]);

  return (
    <ProjectScreen project="urux" title={t('urux.licenses')} subtitle={licenses.data ? formatCount(rows.length, lang) : undefined}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="lg:w-96">
          <AppInput icon="search" value={search} onChangeText={setSearch} placeholder={t('urux.searchDevice')} type="search" />
        </div>
        <ChipRow>
          {FILTERS.map((f) => (
            <Chip key={f} label={f === 'all' ? t('common.all') : t(`urux.state.${f}`)} selected={f === filter} onPress={() => setFilter(f)} />
          ))}
        </ChipRow>
      </div>
      <ListBody
        query={licenses}
        rows={rows}
        emptyIcon="key"
        render={({ license, state, left, device }) => (
          <ListRow
            key={license._id ?? license.device_id}
            icon="key"
            title={device?.name || device?.phone || license.device_id}
            subtitle={[license.app?.name ?? device?.app?.name, license.type, left === undefined ? t('urux.lifetimeLicense') : t('urux.daysLeft', { count: left })]
              .filter(Boolean)
              .join(' · ')}
            trailing={<Badge label={t(`urux.state.${state}`)} tone={LICENSE_TONE[state]} />}
            onPress={() => void openActions(license.device_id, license.app?._id ?? device?.app?._id)}
          />
        )}
      />
    </ProjectScreen>
  );
}
