'use client';

import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { CaretDownIcon, MagnifyingGlassIcon } from '@phosphor-icons/react';

export type FieldOption = { value: string; label: string };

const SHELL =
  'h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 outline-none transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
const FOCUS = 'focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30';

function optionsOf(options: (string | FieldOption)[]): FieldOption[] {
  return options.map(o => (typeof o === 'string' ? { value: o, label: o } : o));
}

export function AppButton({
  variant = 'default',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' }) {
  return (
    <button
      className={'btn ' + (variant === 'primary' ? 'btn-primary ' : '') + className}
      {...props}
    />
  );
}

export function SearchField({
  label,
  value,
  onChange,
  placeholder,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={'relative min-w-[220px] flex-1 ' + className}>
      <span className="sr-only">{label}</span>
      <MagnifyingGlassIcon
        size={14}
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
      />
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className={SHELL + ' ' + FOCUS + ' w-full pl-8'}
      />
    </label>
  );
}

export function TextField({
  label,
  value,
  onChange,
  type = 'text',
  className = '',
  hideLabel = false,
  ...rest
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: 'text' | 'number';
  className?: string;
  hideLabel?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'className'>) {
  return (
    <label className={'block text-sm ' + className}>
      <span className={hideLabel ? 'sr-only' : 'mb-1 block text-slate-500'}>{label}</span>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        className={SHELL + ' ' + FOCUS + ' w-full'}
        {...rest}
      />
    </label>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={
        SHELL +
        ' ' +
        FOCUS +
        ' inline-flex items-center gap-2 px-2.5 ' +
        (checked ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400' : 'text-slate-600 dark:text-slate-300')
      }
    >
      <span
        className={
          'flex h-4 w-4 items-center justify-center rounded border text-[10px] leading-none ' +
          (checked
            ? 'border-brand-500 bg-brand-600 text-white'
            : 'border-slate-400 bg-transparent text-transparent')
        }
        aria-hidden
      >
        ✓
      </span>
      {label}
    </button>
  );
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  className = '',
}: {
  label: string;
  value: string;
  options: (string | FieldOption)[];
  onChange: (value: string) => void;
  className?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const items = optionsOf(options);
  const current = items.find(o => o.value === value) ?? items[0];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={'relative ' + className}>
      <span id={id} className="sr-only">
        {label}
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={id}
        onClick={() => setOpen(o => !o)}
        className={SHELL + ' ' + FOCUS + ' inline-flex min-w-[7.5rem] max-w-[16rem] items-center gap-2'}
      >
        <span className="min-w-0 flex-1 truncate text-left">{current?.label ?? label}</span>
        <CaretDownIcon size={12} className={'shrink-0 text-slate-400 transition ' + (open ? 'rotate-180' : '')} />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-64 min-w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {items.map(item => (
            <li key={item.value} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={item.value === value}
                className={
                  'flex w-full px-3 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 ' +
                  (item.value === value ? 'text-brand-600 dark:text-brand-400' : '')
                }
                onClick={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MenuButton({
  open,
  controlsId,
  onClick,
}: {
  open: boolean;
  controlsId: string;
  onClick: () => void;
}) {
  const bar =
    'absolute left-0 h-0.5 w-4 origin-center bg-current transition-transform duration-200 ';
  return (
    <button
      type="button"
      aria-label={open ? 'Close menu' : 'Open menu'}
      aria-expanded={open}
      aria-controls={controlsId}
      aria-haspopup="true"
      onClick={onClick}
      className={
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 outline-none transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 ' +
        FOCUS
      }
    >
      <span className="relative block h-4 w-4" aria-hidden>
        <span className={bar + 'top-1 ' + (open ? 'translate-y-[3px] rotate-45' : '')} />
        <span className={bar + 'top-[10px] ' + (open ? '-translate-y-[3px] -rotate-45' : '')} />
      </span>
    </button>
  );
}

export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-2">{children}</div>;
}
