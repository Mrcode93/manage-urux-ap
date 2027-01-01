import { useId, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

import { toLatinDigits } from '@/utils/format';

import { Icon, type IconName } from './Icon';

export interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'md' | 'sm';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
}

const BUTTON = {
  primary: 'bg-accent text-on-accent hover:bg-accent-pressed border border-transparent',
  secondary: 'bg-background text-ink border border-line hover:bg-surface',
  danger: 'bg-background text-danger border border-danger/40 hover:bg-danger/5',
  ghost: 'bg-transparent text-ink-2 hover:bg-surface hover:text-ink border border-transparent',
} as const;

export function Spinner({ className = '' }: { className?: string }) {
  return <span className={`inline-block size-4 rounded-full border-2 border-current border-t-transparent animate-spin ${className}`} aria-hidden />;
}

export function AppButton({ label, onPress, variant = 'primary', size = 'md', icon, loading, disabled, className = '', type = 'button' }: AppButtonProps) {
  return (
    <button
      type={type}
      onClick={onPress}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${BUTTON[variant]} ${size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm'} inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${className}`}
    >
      {loading ? <Spinner /> : icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} /> : null}
      <span>{label}</span>
    </button>
  );
}

/** Square icon-only button (headers, row actions). */
export function IconButton({ icon, label, onPress, active, tone = 'default', className = '' }: { icon: IconName; label: string; onPress: () => void; active?: boolean; tone?: 'default' | 'danger'; className?: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onPress}
      className={`size-9 inline-flex items-center justify-center rounded-lg border transition-colors ${
        active ? 'border-accent/50 bg-accent/10 text-accent' : tone === 'danger' ? 'border-line text-danger hover:bg-danger/5' : 'border-line text-ink-2 hover:bg-surface hover:text-ink'
      } ${className}`}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

export interface AppInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'autoCorrect'> {
  label?: string;
  icon?: IconName;
  value: string;
  onChangeText?: (value: string) => void;
  multiline?: boolean;
  secureTextEntry?: boolean;
  onSubmitEditing?: () => void;
  keyboardType?: string;
  autoCorrect?: boolean;
  returnKeyType?: string;
  textContentType?: string;
  hint?: string;
  rows?: number;
}

export function AppInput({
  label,
  icon,
  value,
  onChangeText,
  multiline,
  secureTextEntry,
  onSubmitEditing,
  keyboardType,
  autoCorrect: _ac,
  returnKeyType: _rk,
  textContentType: _tc,
  autoCapitalize: _cap,
  hint,
  rows = 4,
  className = '',
  ...rest
}: AppInputProps) {
  const id = useId();
  const change = (v: string) => onChangeText?.(toLatinDigits(v));
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !multiline && onSubmitEditing) {
      e.preventDefault();
      onSubmitEditing();
    }
  };
  const type = secureTextEntry ? 'password' : keyboardType === 'email-address' ? 'email' : keyboardType === 'url' ? 'url' : keyboardType === 'phone-pad' ? 'tel' : 'text';
  const inputMode = keyboardType === 'number-pad' ? 'numeric' : keyboardType === 'decimal-pad' ? 'decimal' : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label ? (
        <label htmlFor={id} className="text-[13px] font-medium text-ink-2">
          {label}
        </label>
      ) : null}
      <div className="flex items-start gap-2 rounded-lg border border-line bg-background px-3 transition-colors focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15">
        {icon ? <Icon name={icon} size={18} color="textTertiary" className="mt-[11px]" /> : null}
        {multiline ? (
          <textarea
            id={id}
            value={value}
            rows={rows}
            onChange={(e) => change(e.target.value)}
            placeholder={rest.placeholder}
            disabled={rest.disabled}
            dir={rest.dir}
            maxLength={rest.maxLength}
            className="min-h-24 w-full resize-y bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-ink-3"
          />
        ) : (
          <input
            id={id}
            {...rest}
            type={rest.type ?? type}
            inputMode={inputMode}
            value={value}
            onChange={(e) => change(e.target.value)}
            onKeyDown={onKeyDown}
            className="h-10 w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
          />
        )}
      </div>
      {hint ? <p className="text-xs text-ink-3">{hint}</p> : null}
    </div>
  );
}

export interface SegmentedProps<T extends string> {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}

export function Segmented<T extends string>({ value, options, onChange, className = '' }: SegmentedProps<T>) {
  return (
    <div role="tablist" className={`inline-flex max-w-full overflow-x-auto no-scrollbar rounded-lg bg-surface p-1 gap-1 ${className}`}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(o.value)}
            className={`h-8 whitespace-nowrap rounded-md px-3 text-[13px] transition-colors ${
              selected ? 'bg-background font-semibold text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)]' : 'font-medium text-ink-2 hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** A line of chips that wraps on desktop. */
export function ChipRow({ children, className = '' }: { children: ReactNode; inset?: boolean; className?: string }) {
  return <div className={`flex flex-wrap items-center gap-2 ${className}`}>{children}</div>;
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <button
      type="button"
      aria-pressed={!!selected}
      onClick={onPress}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors ${
        selected ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-background font-medium text-ink hover:bg-surface'
      }`}
    >
      {icon ? <Icon name={icon} size={14} /> : null}
      {label}
    </button>
  );
}

/** One choice in a single-select list (radio row). */
export function OptionRow({ label, detail, selected, onPress }: { label: string; detail?: string; selected: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPress}
      className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-4 text-start text-sm transition-colors ${
        selected ? 'border-accent bg-accent/5 font-semibold' : 'border-line bg-background hover:bg-surface'
      }`}
    >
      <span className="flex-1">{label}</span>
      {detail ? <span className="text-[13px] text-ink-2">{detail}</span> : null}
      {selected ? <Icon name="check" size={18} color="accent" /> : null}
    </button>
  );
}

export function Switch({ value, onValueChange, label, disabled }: { value: boolean; onValueChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onValueChange(!value);
      }}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${value ? 'bg-accent' : 'bg-line-strong'}`}
    >
      <span
        className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${value ? 'start-[22px]' : 'start-0.5'}`}
      />
    </button>
  );
}

/** Native select styled like the inputs. */
export function SelectInput<T extends string>({ label, value, options, onChange }: { label?: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="text-[13px] font-medium text-ink-2">
          {label}
        </label>
      ) : null}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-10 rounded-lg border border-line bg-background px-3 text-sm text-ink outline-none focus:border-accent"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
