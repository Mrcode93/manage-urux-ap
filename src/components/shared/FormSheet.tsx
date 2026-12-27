import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AppButton, AppInput, Chip, Icon, Switch } from '@/components/ui';

import { useErrorText } from './feedback';
import { Drawer } from './Modal';

/**
 * One drawer for every create / edit form. Screens describe their fields; the
 * drawer renders them, checks required ones, and hands back plain values.
 * Errors show inside it, and it closes itself on success.
 */

export type FormValue = string | boolean | string[];
export type FormValues = Record<string, FormValue>;

/** A picked file, ready to append to FormData. `uri` is a preview URL. */
export interface PickedFile {
  uri: string;
  name: string;
  type: string;
  file: File;
}

type Base = { key: string; label: string; hint?: string; /** Hidden (and not checked) while this returns false. */ showIf?: (values: FormValues) => boolean };
export type FieldSpec =
  | (Base & { kind: 'text' | 'number' | 'decimal' | 'multiline' | 'email' | 'phone' | 'password' | 'url'; required?: boolean; placeholder?: string })
  /** Value: "2026-12-27T17:30" in this computer's time (see `localDateTime`). */
  | (Base & { kind: 'datetime'; required?: boolean })
  | (Base & { kind: 'switch' })
  | (Base & { kind: 'select'; options: readonly { value: string; label: string }[]; required?: boolean })
  | (Base & { kind: 'multiselect'; options: readonly { value: string; label: string }[] })
  /**
   * With `upload`: uploads on pick and stores the returned URL (one, or several with `multiple`).
   * Without: keeps the picked file; the caller sends it with the form (see `localFile`).
   */
  | (Base & { kind: 'image'; multiple?: boolean; upload?: (file: PickedFile) => Promise<string> });

export interface FormSheetProps {
  visible: boolean;
  title: string;
  fields: readonly FieldSpec[];
  initial?: FormValues;
  submitLabel: string;
  /** Throw to keep the drawer open and show the message. */
  onSubmit: (values: FormValues) => Promise<void>;
  onClose: () => void;
  intro?: ReactNode;
}

// Files picked but not uploaded, by their preview URL, so `localFile` can hand them back.
const pickedFiles = new Map<string, PickedFile>();

export function toPicked(file: File): PickedFile {
  const picked = { uri: URL.createObjectURL(file), name: file.name, type: file.type || 'application/octet-stream', file };
  pickedFiles.set(picked.uri, picked);
  return picked;
}

export function FormSheet({ visible, title, fields, initial, submitLabel, onSubmit, onClose, intro }: FormSheetProps) {
  return (
    <Drawer open={visible} onClose={onClose} title={title}>
      {visible ? <FormBody fields={fields} initial={initial} submitLabel={submitLabel} onSubmit={onSubmit} onClose={onClose} intro={intro} /> : null}
    </Drawer>
  );
}

function FormBody({ fields, initial, submitLabel, onSubmit, onClose, intro }: Omit<FormSheetProps, 'visible' | 'title'>) {
  const { t } = useTranslation();
  const [values, setValues] = useState<FormValues>(() => {
    const start: FormValues = {};
    for (const f of fields) start[f.key] = initial?.[f.key] ?? (f.kind === 'switch' ? false : f.kind === 'multiselect' || (f.kind === 'image' && f.multiple) ? [] : '');
    return start;
  });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const errorText = useErrorText();
  const set = (key: string, v: FormValue) => setValues((s) => ({ ...s, [key]: v }));

  const shown = fields.filter((f) => f.showIf?.(values) !== false);

  const submit = async () => {
    const missing = shown.find((f) => 'required' in f && f.required && !String(values[f.key] ?? '').trim());
    if (missing) {
      setError(t('form.required', { field: missing.label }));
      return;
    }
    const badNumber = shown.find((f) => (f.kind === 'number' || f.kind === 'decimal') && String(values[f.key]).trim() && !Number.isFinite(Number(values[f.key])));
    if (badNumber) {
      setError(t('form.number', { field: badNumber.label }));
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await onSubmit(values);
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {intro}
      {shown.map((f) => (
        <Field key={f.key} field={f} value={values[f.key] ?? ''} onChange={(v) => set(f.key, v)} onError={setError} />
      ))}
      {error ? (
        <div className="flex items-center gap-2 rounded-lg bg-danger/8 px-3 py-2.5 text-sm text-danger">
          <Icon name="info" size={16} />
          <span className="flex-1">{error}</span>
        </div>
      ) : null}
      <div className="flex justify-end gap-2 pt-1">
        <AppButton label={t('common.cancel')} variant="secondary" onPress={onClose} />
        <AppButton label={submitLabel} icon="check" type="submit" onPress={() => {}} loading={busy} />
      </div>
    </form>
  );
}

const KEYBOARD: Partial<Record<FieldSpec['kind'], string>> = {
  number: 'number-pad',
  decimal: 'decimal-pad',
  email: 'email-address',
  phone: 'phone-pad',
  url: 'url',
};

function Field({ field, value, onChange, onError }: { field: FieldSpec; value: FormValue; onChange: (v: FormValue) => void; onError: (m: string) => void }) {
  const hint = field.hint ? <p className="text-xs text-ink-3">{field.hint}</p> : null;

  switch (field.kind) {
    case 'switch':
      return (
        <div className="flex items-center gap-4 rounded-xl border border-line bg-background p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">{field.label}</p>
            {hint}
          </div>
          <Switch value={value === true} onValueChange={onChange} label={field.label} />
        </div>
      );
    case 'select':
    case 'multiselect': {
      const selected = field.kind === 'multiselect' ? (Array.isArray(value) ? value : []) : [String(value)];
      return (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-medium text-ink-2">{field.label}</p>
          <div className="flex flex-wrap gap-2">
            {field.options.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={selected.includes(o.value)}
                onPress={() =>
                  field.kind === 'multiselect'
                    ? onChange(selected.includes(o.value) ? selected.filter((v) => v !== o.value) : [...selected, o.value])
                    : onChange(o.value)
                }
              />
            ))}
          </div>
          {hint}
        </div>
      );
    }
    case 'datetime':
      return <AppInput type="datetime-local" label={field.label} value={String(value)} onChangeText={onChange} hint={field.hint} />;
    case 'image':
      return <ImageField field={field} value={value} onChange={onChange} onError={onError} />;
    default:
      return (
        <AppInput
          label={field.label}
          value={String(value)}
          onChangeText={onChange}
          placeholder={field.placeholder}
          multiline={field.kind === 'multiline'}
          secureTextEntry={field.kind === 'password'}
          keyboardType={KEYBOARD[field.kind]}
          hint={field.hint}
        />
      );
  }
}

function ImageField({
  field,
  value,
  onChange,
  onError,
}: {
  field: Extract<FieldSpec, { kind: 'image' }>;
  value: FormValue;
  onChange: (v: FormValue) => void;
  onError: (m: string) => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const errorText = useErrorText();
  const urls = Array.isArray(value) ? value : value ? [String(value)] : [];

  const picked = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const out: string[] = [];
      for (const f of Array.from(files)) {
        const file = toPicked(f);
        out.push(field.upload ? await field.upload(file) : file.uri);
      }
      onChange(field.multiple ? [...urls, ...out] : (out[0] ?? ''));
    } catch (e) {
      onError(errorText(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const remove = (url: string) => onChange(field.multiple ? urls.filter((u) => u !== url) : '');

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-medium text-ink-2">{field.label}</p>
      {urls.length ? (
        <div className="flex flex-wrap gap-2">
          {urls.map((u) => (
            <div key={u} className="relative">
              <img src={u} alt="" className="size-24 rounded-lg border border-line bg-muted object-cover" />
              <button
                type="button"
                aria-label={t('form.removeImage')}
                onClick={() => remove(u)}
                className="absolute end-1 top-1 inline-flex size-6 items-center justify-center rounded-full bg-ink text-background"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <input ref={input} type="file" accept="image/*" multiple={!!field.multiple} className="hidden" onChange={(e) => void picked(e.target.files)} />
      <div>
        <AppButton
          label={urls.length && !field.multiple ? t('form.replaceImage') : t('form.pickImage')}
          icon="image"
          variant="secondary"
          size="sm"
          onPress={() => input.current?.click()}
          loading={busy}
        />
      </div>
      {field.hint ? <p className="text-xs text-ink-3">{field.hint}</p> : null}
    </div>
  );
}

/** FormData for one picked file. */
export function fileForm(file: PickedFile, fieldName = 'image', extra?: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(extra ?? {})) fd.append(k, v);
  appendFile(fd, fieldName, file);
  return fd;
}

/** A form image value that was picked here and not yet uploaded. */
export function localFile(value: FormValue | undefined): PickedFile | undefined {
  if (typeof value !== 'string' || !value || /^https?:/i.test(value)) return undefined;
  return pickedFiles.get(value);
}

export function appendFile(fd: FormData, fieldName: string, file: PickedFile): void {
  fd.append(fieldName, file.file, file.name);
}

/** A date as a `datetime` field wants it, in this computer's time. */
export const localDateTime = (date: Date): string => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** Form value helpers: the form hands back strings; these shape them for an API body. */
export const fv = {
  str: (v: FormValue | undefined) => (typeof v === 'string' ? v.trim() : ''),
  optStr: (v: FormValue | undefined) => (typeof v === 'string' && v.trim() ? v.trim() : undefined),
  num: (v: FormValue | undefined) => (typeof v === 'string' && v.trim() ? Number(v) : undefined),
  bool: (v: FormValue | undefined) => v === true,
  list: (v: FormValue | undefined) => (Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? [v.trim()] : []),
  lines: (v: FormValue | undefined) => (typeof v === 'string' ? v.split('\n').map((l) => l.trim()).filter(Boolean) : []),
};

/** Opens the browser's file picker; resolves with the picked files (empty on cancel). */
export function pickFiles(opts: { accept?: string; multiple?: boolean } = {}): Promise<File[]> {
  return new Promise((resolve) => {
    const el = document.createElement('input');
    el.type = 'file';
    if (opts.accept) el.accept = opts.accept;
    el.multiple = !!opts.multiple;
    el.onchange = () => resolve(Array.from(el.files ?? []));
    el.oncancel = () => resolve([]);
    el.click();
  });
}
