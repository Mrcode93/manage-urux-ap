import { AppButton, type IconName } from '@/components/ui';

/** A page header action (add, refresh…): on desktop, a labelled button. */
export function HeaderButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return <AppButton icon={icon} label={label} onPress={onPress} variant={icon === 'plus' ? 'primary' : 'secondary'} />;
}
