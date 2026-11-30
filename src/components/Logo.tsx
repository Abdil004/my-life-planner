export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <div className="flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5 9 17 20 6" /></svg>
    </div>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <div className="leading-tight">
        <p className="font-display text-[13px] font-bold tracking-tight">MY LIFE PLANNER</p>
        <p className="text-[10px] font-bold tracking-[0.2em] text-brand-600 dark:text-brand-300">PRO</p>
      </div>
    </div>
  );
}
