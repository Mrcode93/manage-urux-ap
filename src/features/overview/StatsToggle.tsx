import { useTranslation } from 'react-i18next';
import { create } from 'zustand';

import { IconButton } from '@/components/ui';

/**
 * Whether dashboard numbers are on screen. Hidden at every visit (the screen may
 * be seen by others) and shared by every page, so one click shows or hides them
 * everywhere. Hidden stats are not rendered, so nothing is fetched for them.
 */
export const useStatsVisibility = create<{ shown: boolean }>()(() => ({ shown: false }));

export const toggleStats = () => useStatsVisibility.setState((s) => ({ shown: !s.shown }));

export function StatsToggle() {
  const { t } = useTranslation();
  const shown = useStatsVisibility((s) => s.shown);
  return <IconButton icon={shown ? 'eyeOff' : 'eye'} label={shown ? t('home.hideStats') : t('home.showStats')} active={shown} onPress={toggleStats} />;
}
