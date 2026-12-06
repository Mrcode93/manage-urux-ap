import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { ListBody } from '@/components/shared/ListBody';
import { AppInput, Badge, ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { uruxApi, type UruxDevice } from '@/features/urux/api';
import { licenseState } from '@/features/urux/domain/licenses';
import { useLicenseActions } from '@/features/urux/useLicenseActions';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatDateTime } from '@/utils/format';

function place(location: UruxDevice['location']): string | undefined {
  if (!location) return undefined;
  if (typeof location === 'string') return location;
  return [location.city, location.country].filter(Boolean).join(', ') || undefined;
}

export default function UruxDevicesScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const openActions = useLicenseActions();
  const [search, setSearch] = useState('');
  const devices = useQuery({ queryKey: keys.uruxDevices, queryFn: uruxApi.devices });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(devices.data ?? [])]
      .filter((d) => !q || [d.name, d.phone, d.device_id, d.app?.name].some((v) => (v ?? '').toLowerCase().includes(q)))
      .sort((a, b) => (b.activated_at ?? '').localeCompare(a.activated_at ?? ''));
  }, [devices.data, search]);

  return (
    <ProjectScreen project="urux" title={t('urux.devices')} subtitle={devices.data ? formatCount(rows.length, lang) : undefined}>
      <div className="lg:w-96">
        <AppInput icon="search" value={search} onChangeText={setSearch} placeholder={t('urux.searchDevice')} type="search" />
      </div>
      <ListBody
        query={devices}
        rows={rows}
        emptyIcon="device"
        render={(item) => {
          const state = item.license ? licenseState(item.license, new Date()) : undefined;
          return (
            <ListRow
              key={item._id}
              icon="device"
              title={item.name || item.phone || t('urux.unknownDevice')}
              subtitle={[item.app?.name, place(item.location), formatDateTime(item.activated_at, lang)].filter(Boolean).join(' · ')}
              trailing={state ? <Badge label={t(`urux.state.${state}`)} tone={state === 'active' ? 'success' : state === 'expired' ? 'warning' : 'danger'} /> : undefined}
              onPress={() => void openActions(item.device_id, item.license?.app_id ?? item.app?._id)}
            />
          );
        }}
      />
    </ProjectScreen>
  );
}
