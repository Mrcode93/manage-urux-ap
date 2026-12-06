import { memo } from 'react';

import { ICONS, type IconGlyph, type IconName } from './icons';

export type IconColor = 'text' | 'textStrong' | 'textSecondary' | 'textTertiary' | 'onInverse' | 'inverse' | 'accent' | 'onAccent' | 'danger' | 'success' | 'warning' | 'current';

const SIZES = { sm: 16, md: 20, lg: 28 } as const;

const COLOR_CLASS: Record<IconColor, string> = {
  text: 'text-ink',
  textStrong: 'text-ink',
  textSecondary: 'text-ink-2',
  textTertiary: 'text-ink-3',
  onInverse: 'text-background',
  inverse: 'text-ink',
  accent: 'text-accent',
  onAccent: 'text-on-accent',
  danger: 'text-danger',
  success: 'text-success',
  warning: 'text-warning',
  current: '',
};

export interface IconProps {
  name: IconName;
  size?: keyof typeof SIZES | number;
  color?: IconColor;
  strokeWidth?: number;
  className?: string;
}

/** Line icon on a 24×24 grid; directional glyphs mirror in right-to-left layouts. */
export const Icon = memo(function Icon({ name, size = 'md', color = 'current', strokeWidth = 1.5, className = '' }: IconProps) {
  const glyph: IconGlyph = ICONS[name];
  const px = typeof size === 'number' ? size : SIZES[size];
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      aria-hidden
      className={`shrink-0 ${COLOR_CLASS[color]} ${glyph.directional ? 'rtl:-scale-x-100' : ''} ${className}`}
    >
      {glyph.strokes.map((d) => (
        <path key={d} d={d} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
      {glyph.fills?.map((d) => <path key={d} d={d} fill="currentColor" />)}
    </svg>
  );
});

export type { IconName };
