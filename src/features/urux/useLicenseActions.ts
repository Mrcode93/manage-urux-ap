import { useTranslation } from 'react-i18next';

import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { queryClient } from '@/services/queryClient';

import { uruxApi } from './api';

type Action = 'extend30' | 'extend90' | 'extend365' | 'resetTrial' | 'revoke' | 'copy';

/**
 * The web panel's license actions as one native menu: extend, reset trial,
 * revoke (confirmed — it stops the app on that device) and copy the device ID.
 */
export function useLicenseActions() {
  const { t } = useTranslation();
  const errorText = useErrorText();

  return async (deviceId: string, appId?: string) => {
    const short = deviceId.length > 14 ? `${deviceId.slice(0, 6)}…${deviceId.slice(-6)}` : deviceId;
    const action = await chooseAction<Action>(t('urux.actionsFor', { device: short }), [
      { key: 'extend30', label: t('urux.extend', { count: 30 }) },
      { key: 'extend90', label: t('urux.extend', { count: 90 }) },
      { key: 'extend365', label: t('urux.extend', { count: 365 }) },
      { key: 'resetTrial', label: t('urux.resetTrial') },
      { key: 'copy', label: t('urux.copyDevice') },
      { key: 'revoke', label: t('urux.revoke'), destructive: true },
    ]);
    if (!action) return;

    if (action === 'copy') {
      await navigator.clipboard.writeText(deviceId);
      notify(t('common.copied'), deviceId);
      return;
    }
    if (action === 'revoke') {
      const ok = await confirmAction({ title: t('urux.revoke'), message: t('urux.revokeConfirm', { device: short }), confirmLabel: t('urux.revoke'), destructive: true });
      if (!ok) return;
    }
    if (action === 'resetTrial') {
      const ok = await confirmAction({ title: t('urux.resetTrial'), message: t('urux.resetTrialConfirm', { device: short }), confirmLabel: t('urux.resetTrial') });
      if (!ok) return;
    }

    try {
      if (action === 'revoke') await uruxApi.revokeLicense(deviceId, t('urux.revokeReason'));
      else if (action === 'resetTrial') await uruxApi.resetTrial(deviceId, appId);
      else await uruxApi.extendLicense(deviceId, Number(action.replace('extend', '')));
      void queryClient.invalidateQueries({ queryKey: ['urux'] });
      notify(t('urux.done'));
    } catch (e) {
      notify(errorText(e));
    }
  };
}
