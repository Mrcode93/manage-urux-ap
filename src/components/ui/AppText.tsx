import type { CSSProperties, ElementType, ReactNode } from 'react';

export type TypographyVariant =
  | 'displaySm'
  | 'headlineLg'
  | 'headlineMd'
  | 'headlineSm'
  | 'titleMd'
  | 'bodyLg'
  | 'bodyMd'
  | 'bodySm'
  | 'labelLg'
  | 'labelMd'
  | 'labelSm'
  | 'mono';
export type TextColor = 'text' | 'textStrong' | 'textSecondary' | 'textTertiary' | 'onInverse' | 'onAccent' | 'accent' | 'danger' | 'success' | 'warning';
export type FontWeightName = 'regular' | 'medium' | 'semibold' | 'bold';

const VARIANT: Record<TypographyVariant, string> = {
  displaySm: 'text-[28px] leading-9 font-semibold tracking-tight',
  headlineLg: 'text-2xl leading-8 font-semibold tracking-tight',
  headlineMd: 'text-xl leading-7 font-semibold',
  headlineSm: 'text-[17px] leading-6 font-semibold',
  titleMd: 'text-[15px] leading-6 font-semibold',
  bodyLg: 'text-[15px] leading-6',
  bodyMd: 'text-sm leading-6',
  bodySm: 'text-[13px] leading-5',
  labelLg: 'text-sm leading-5 font-medium',
  labelMd: 'text-[13px] leading-5 font-medium',
  labelSm: 'text-xs leading-4 font-medium',
  mono: 'font-mono text-[13px] leading-5',
};

const COLOR: Record<TextColor, string> = {
  text: 'text-ink',
  textStrong: 'text-ink',
  textSecondary: 'text-ink-2',
  textTertiary: 'text-ink-3',
  onInverse: 'text-background',
  onAccent: 'text-on-accent',
  accent: 'text-accent',
  danger: 'text-danger',
  success: 'text-success',
  warning: 'text-warning',
};

const WEIGHT: Record<FontWeightName, string> = {
  regular: '!font-normal',
  medium: '!font-medium',
  semibold: '!font-semibold',
  bold: '!font-bold',
};

export interface AppTextProps {
  variant?: TypographyVariant;
  color?: TextColor;
  weight?: FontWeightName;
  align?: 'start' | 'center' | 'end';
  strikethrough?: boolean;
  /** 1 truncates to one line; more clamps. */
  numberOfLines?: number;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  title?: string;
  selectable?: boolean;
  children?: ReactNode;
}

export function AppText({
  variant = 'bodyMd',
  color = 'text',
  weight,
  align = 'start',
  strikethrough,
  numberOfLines,
  as: Tag = 'p',
  className = '',
  style,
  title,
  children,
}: AppTextProps) {
  const clamp = numberOfLines === 1 ? 'truncate' : numberOfLines === 2 ? 'line-clamp-2' : numberOfLines === 3 ? 'line-clamp-3' : numberOfLines ? 'line-clamp-4' : '';
  const alignClass = align === 'center' ? 'text-center' : align === 'end' ? 'text-end' : 'text-start';
  return (
    <Tag
      title={title}
      style={style}
      className={`${VARIANT[variant]} ${COLOR[color]} ${weight ? WEIGHT[weight] : ''} ${alignClass} ${strikethrough ? 'line-through' : ''} ${clamp} min-w-0 ${className}`}
    >
      {children}
    </Tag>
  );
}
