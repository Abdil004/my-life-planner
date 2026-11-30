import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------- модальное окно ----------
export function Modal({ open, onClose, title, children, footer, size = 'md' }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // фокус и блокировка прокрутки — только при открытии, а не при каждой перерисовке
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => {
      // не перехватываем фокус, если пользователь уже начал вводить в окне
      if (ref.current && !ref.current.contains(document.activeElement)) ref.current.querySelector<HTMLElement>('input,textarea,select')?.focus();
    }, 30);
    return () => { clearTimeout(t); document.removeEventListener('keydown', h); document.body.style.overflow = prev; };
  }, [open]);
  if (!open) return null;
  const w = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={title}>
      <div ref={ref} className={cx('card flex max-h-[92vh] w-full flex-col animate-scaleIn rounded-b-none sm:rounded-2xl', w)}>
        <div className="flex items-center justify-between gap-4 border-b border-ink-100 px-5 py-4 dark:border-ink-800">
          <h2 className="font-display text-base font-semibold">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-ink-100 px-5 py-3 dark:border-ink-800" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>{footer}</div>}
      </div>
    </div>
  );
}

// ---------- подтверждение ----------
interface ConfirmOpts { title: string; text?: string; confirmLabel?: string; danger?: boolean; requireText?: string }
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(() => Promise.resolve(false));

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState('');
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => { setTyped(''); setState({ ...o, resolve }); }), []);
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  const blocked = !!state?.requireText && typed.trim() !== state.requireText;
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal open={!!state} onClose={() => close(false)} title={state?.title ?? ''} size="sm" footer={<>
        <button className="btn-secondary" onClick={() => close(false)}>Отмена</button>
        <button className={state?.danger ? 'btn-danger' : 'btn-primary'} disabled={blocked} onClick={() => close(true)}>{state?.confirmLabel ?? 'Подтвердить'}</button>
      </>}>
        <div className="flex gap-3">
          {state?.danger && <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-500/15"><AlertTriangle size={20} /></div>}
          <div className="min-w-0 space-y-3 text-sm text-ink-600 dark:text-ink-300">
            {state?.text && <p>{state.text}</p>}
            {state?.requireText && (
              <div>
                <label className="label" htmlFor="confirm-type">Введите «{state.requireText}», чтобы подтвердить</label>
                <input id="confirm-type" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} />
              </div>
            )}
          </div>
        </div>
      </Modal>
    </ConfirmCtx.Provider>
  );
}
export const useConfirm = () => useContext(ConfirmCtx);

// ---------- мелкие элементы ----------
export function Progress({ value, className, tone = 'brand', size = 'md' }: { value: number; className?: string; tone?: 'brand' | 'ok' | 'warn' | 'danger'; size?: 'sm' | 'md' }) {
  const color = { brand: 'bg-brand-600', ok: 'bg-emerald-500', warn: 'bg-amber-500', danger: 'bg-rose-500' }[tone];
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800', size === 'sm' ? 'h-1.5' : 'h-2', className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx('h-full rounded-full transition-[width] duration-500', color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Ring({ value, size = 64, stroke = 7, label }: { value: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-ink-100 dark:stroke-ink-800" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className="stroke-brand-600 transition-[stroke-dashoffset] duration-700 dark:stroke-brand-400" strokeDasharray={c} strokeDashoffset={c - (c * Math.min(100, value)) / 100} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num font-display text-sm font-semibold">{value}%</span>
        {label && <span className="text-[10px] text-ink-500">{label}</span>}
      </div>
    </div>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('chip', className ?? 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300')}>{children}</span>;
}

export function DemoBadge({ show }: { show?: boolean }) {
  if (!show) return null;
  return <span className="chip bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" title="Демонстрационная запись">Пример</span>;
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink-200 px-6 py-10 text-center dark:border-ink-700">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Icon size={22} /></div>
      <div>
        <p className="font-semibold">{title}</p>
        {text && <p className="mt-1 max-w-sm text-sm text-ink-500">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'brand' }: { icon: LucideIcon; label: string; value: ReactNode; hint?: ReactNode; tone?: 'brand' | 'ok' | 'warn' | 'danger' | 'sky' }) {
  const t = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300',
    ok: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    warn: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
    danger: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300',
    sky: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300',
  }[tone];
  return (
    <div className="card flex items-start gap-3 p-4">
      <div className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', t)}><Icon size={19} /></div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-500">{label}</p>
        <p className="num mt-0.5 truncate font-display text-xl font-semibold">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-ink-500">{hint}</p>}
      </div>
    </div>
  );
}

export function Field({ label, children, className, htmlFor }: { label: string; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={cx('min-w-0', className)}>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('card min-w-0 p-5', className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Checkbox({ checked, onChange, label, size = 20 }: { checked: boolean; onChange: () => void; label: string; size?: number }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => { e.stopPropagation(); onChange(); }}
      className={cx('flex shrink-0 items-center justify-center rounded-md border-2 transition',
        checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-ink-300 hover:border-brand-500 dark:border-ink-600')}
      style={{ width: size, height: size }}
    >
      {checked && <svg viewBox="0 0 12 12" width={size * 0.6} height={size * 0.6}><path d="M2 6.5 4.8 9 10 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </button>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[] }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((i) => (
        <button key={i.value} role="tab" aria-selected={value === i.value} className={cx('tab', value === i.value && 'tab-active')} onClick={() => onChange(i.value)}>{i.label}</button>
      ))}
    </div>
  );
}

/** Крупные кнопки выбора одного варианта (удобно пальцем). */
export function Chips<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
          className={cx('rounded-xl border-2 px-4 py-2 text-sm font-semibold transition', value === v ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'border-ink-200 text-ink-600 hover:border-ink-300 dark:border-ink-700 dark:text-ink-300')}>
          {l}
        </button>
      ))}
    </div>
  );
}
