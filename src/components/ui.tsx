import { useEffect, useState, type ReactNode } from 'react';

export const fmtNum = (v: number, digits = 2) => {
  if (!Number.isFinite(v)) return '–';
  if (Math.abs(v) < 1e-9) return '0';
  return v.toLocaleString(undefined, { maximumFractionDigits: digits });
};

/** Compact number for dense tables: 3 significant figures, "·" for zero. */
export const fmtCell = (v: number) => {
  if (Math.abs(v) < 1e-9) return '·';
  const a = Math.abs(v);
  if (a >= 1000) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  if (a >= 0.01) return v.toFixed(3).replace(/\.?0+$/, '');
  if (a >= 0.0001) return v.toFixed(4).replace(/\.?0+$/, '');
  return v.toExponential(0);
};

export function Card({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-stone-200 bg-white p-4 shadow-sm ${className}`}>
      {(title || actions) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold text-stone-800">{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

interface NumInputProps {
  value: number | null;
  onChange: (v: number | null) => void;
  allowEmpty?: boolean;
  step?: number;
  min?: number;
  className?: string;
  label?: string;
}

/** Number input that lets you type freely ("0.", "") and only commits valid values. */
export function NumInput({ value, onChange, allowEmpty, step, min, className = '', label }: NumInputProps) {
  const [text, setText] = useState(value === null ? '' : String(value));
  useEffect(() => {
    const parsed = text.trim() === '' ? null : Number(text);
    if (parsed !== value) setText(value === null ? '' : String(value));
  }, [value]);
  const invalid = text.trim() === '' ? !allowEmpty : !Number.isFinite(Number(text)) || (min !== undefined && Number(text) < min);
  return (
    <input
      type="number"
      inputMode="decimal"
      aria-label={label}
      step={step ?? 'any'}
      value={text}
      placeholder={allowEmpty ? '—' : undefined}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        if (t.trim() === '') {
          if (allowEmpty) onChange(null);
          return;
        }
        const v = Number(t);
        if (Number.isFinite(v) && (min === undefined || v >= min)) onChange(v);
      }}
      className={`w-full rounded-md border px-2 py-1 text-right text-sm tabular-nums outline-none focus:ring-2 focus:ring-emerald-500/40 ${
        invalid ? 'border-red-400 bg-red-50' : 'border-stone-300 bg-white'
      } ${className}`}
    />
  );
}

export function Button({ children, onClick, variant = 'secondary', title, disabled }: { children: ReactNode; onClick: () => void; variant?: 'primary' | 'secondary' | 'ghost'; title?: string; disabled?: boolean }) {
  const styles = {
    primary: 'bg-emerald-700 text-white hover:bg-emerald-800',
    secondary: 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50',
    ghost: 'text-stone-600 hover:bg-stone-100',
  }[variant];
  return (
    <button type="button" title={title} disabled={disabled} onClick={onClick} className={`rounded-md px-2.5 py-1 text-xs font-medium transition disabled:opacity-40 ${styles}`}>
      {children}
    </button>
  );
}
