import type { HTMLAttributes } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** `elevated` (default) · `outline`: emphasised edge · `raised`: the one lead card · `filled`: accent fill. */
  variant?: 'elevated' | 'outline' | 'raised' | 'filled';
  /** Drop the inner padding (tables, row lists). */
  flush?: boolean;
}

const VARIANT = {
  elevated: 'card',
  outline: 'bg-background border border-accent/60 rounded-xl',
  raised: 'card shadow-[0_8px_24px_-12px_rgb(0_0_0/0.18)]',
  filled: 'bg-accent text-on-accent rounded-xl',
} as const;

export function Card({ variant = 'elevated', flush, className = '', ...rest }: CardProps) {
  return <div {...rest} className={`${VARIANT[variant]} ${flush ? '' : 'p-5'} flex flex-col gap-3 ${className}`} />;
}

/** Rows that share one surface, separated by hairlines: the desktop list. */
export function RowList({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`card overflow-hidden divide-y divide-line ${className}`} />;
}

/** A stack of settings rows on one surface. */
export function CardGroup({ className = '', ...rest }: HTMLAttributes<HTMLDivElement> & { inset?: boolean; joined?: boolean }) {
  const { inset: _i, joined: _j, ...props } = rest as HTMLAttributes<HTMLDivElement> & { inset?: boolean; joined?: boolean };
  return <div {...props} className={`card overflow-hidden divide-y divide-line ${className}`} />;
}
