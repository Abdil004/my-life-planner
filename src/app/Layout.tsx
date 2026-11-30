import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, BellOff, CalendarDays, CheckCheck, CheckSquare, ChevronDown, CloudOff, FileText, FolderKanban, Home, Menu, Moon, MoreHorizontal, NotebookPen, Plus, RefreshCw, Search, Sun, Target, Trash2, Wallet, X,
} from 'lucide-react';
import { MORE, NAV } from './nav';
import { Logo, LogoMark } from '@/components/Logo';
import { InstallButton } from '@/components/InstallButton';
import { usePWA } from './pwa';
import { useStore } from '@/store/AppStore';
import { useTaskEditor } from '@/components/TaskForm';
import { cx } from '@/components/ui';
import { formatDateTime, today } from '@/lib/date';
import { formatMoney } from '@/lib/calc';
import { useReminders } from './useReminders';
import { AlarmCenter } from './Alarm';

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { data } = useStore();
  const loc = useLocation();
  const [more, setMore] = useState(() => MORE.some((m) => loc.pathname.startsWith(m.to)));
  const overdue = data.tasks.filter((t) => !t.archived && t.status !== 'done' && t.date && t.date < today()).length;
  const item = ({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Home }) => (
    <NavLink key={to} to={to} end={to === '/'} onClick={onNavigate}
      className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition lg:py-2 lg:text-sm',
        isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-850 dark:hover:text-ink-100')}>
      <Icon size={19} />
      <span className="flex-1">{label}</span>
      {to === '/tasks' && overdue > 0 && <span className="num rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white" title="Просрочено">{overdue}</span>}
    </NavLink>
  );
  return (
    <nav className="flex h-full flex-col gap-0.5 p-3" aria-label="Основное меню">
      <div className="mb-4 mt-1 px-2"><Logo /></div>
      {NAV.map(item)}
      <button className="mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold text-ink-500 hover:bg-ink-100 dark:hover:bg-ink-850 lg:py-2 lg:text-sm" onClick={() => setMore(!more)} aria-expanded={more}>
        <MoreHorizontal size={19} /><span className="flex-1 text-left">Ещё</span><ChevronDown size={16} className={cx('transition', more && 'rotate-180')} />
      </button>
      {more && <div className="ml-3 border-l border-ink-200 pl-2 dark:border-ink-800">{MORE.map(item)}</div>}
      <div className="mt-auto space-y-2 pt-4">
        <InstallButton className="w-full" />
        <div className="rounded-xl bg-ink-100/70 p-3 text-xs text-ink-500 dark:bg-ink-900">
          <p className="font-semibold text-ink-700 dark:text-ink-300">Бесплатно навсегда</p>
          <p className="mt-0.5">Данные хранятся только на вашем устройстве.</p>
        </div>
      </div>
    </nav>
  );
}

/** Нижнее меню на телефоне: самые нужные разделы и большая кнопка «+». */
function BottomNav({ onMenu }: { onMenu: () => void }) {
  const openTask = useTaskEditor();
  const cls = ({ isActive }: { isActive: boolean }) => cx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', isActive ? 'text-brand-600 dark:text-brand-300' : 'text-ink-500');
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white/95 backdrop-blur dark:border-ink-800 dark:bg-ink-950/95 lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }} aria-label="Нижнее меню">
      <div className="mx-auto flex max-w-lg items-end">
        <NavLink to="/" end className={cls}><Home size={22} />Главная</NavLink>
        <NavLink to="/tasks" className={cls}><CheckSquare size={22} />Задачи</NavLink>
        <div className="flex flex-1 justify-center">
          <button className="-mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-pop active:scale-95" onClick={() => openTask()} aria-label="Добавить задачу"><Plus size={28} /></button>
        </div>
        <NavLink to="/calendar" className={cls}><CalendarDays size={22} />Календарь</NavLink>
        <button className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-ink-500" onClick={onMenu}><Menu size={22} />Меню</button>
      </div>
    </nav>
  );
}

type Hit = { type: string; icon: typeof Search; title: string; sub: string; to: string };

function GlobalSearch({ mobile, setMobile }: { mobile: boolean; setMobile: (v: boolean) => void }) {
  const { data } = useStore();
  const openTask = useTaskEditor();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setMobile(true); setTimeout(() => ref.current?.querySelector('input')?.focus(), 0); }
    };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [setMobile]);
  useEffect(() => { if (mobile) setTimeout(() => ref.current?.querySelector('input')?.focus(), 0); }, [mobile]);

  const hits = useMemo<(Hit & { id?: string })[]>(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const m = (...f: (string | undefined)[]) => f.some((x) => x?.toLowerCase().includes(s));
    const res: (Hit & { id?: string })[] = [];
    data.tasks.filter((t) => m(t.title, t.description, t.notes, t.category)).slice(0, 6).forEach((t) => res.push({ type: 'Задача', icon: CheckSquare, title: t.title, sub: t.category, to: '', id: t.id }));
    data.goals.filter((g) => m(g.title, g.description)).slice(0, 4).forEach((g) => res.push({ type: 'Цель', icon: Target, title: g.title, sub: g.targetResult, to: `/goals?open=${g.id}` }));
    data.projects.filter((p) => m(p.title, p.description)).slice(0, 4).forEach((p) => res.push({ type: 'Проект', icon: FolderKanban, title: p.title, sub: p.category, to: `/projects?open=${p.id}` }));
    data.notes.filter((n) => m(n.title, n.content)).slice(0, 4).forEach((n) => res.push({ type: 'Заметка', icon: NotebookPen, title: n.title || 'Без названия', sub: n.content.slice(0, 60), to: `/notes?open=${n.id}` }));
    data.transactions.filter((t) => m(t.title, t.category)).slice(0, 4).forEach((t) => res.push({ type: t.type === 'income' ? 'Доход' : 'Расход', icon: Wallet, title: t.title, sub: formatMoney(t.amount, t.currency), to: '/finance' }));
    data.employees.filter((e) => m(e.name, e.position)).slice(0, 3).forEach((e) => res.push({ type: 'Сотрудник', icon: FileText, title: e.name, sub: e.position, to: '/business?tab=team' }));
    return res;
  }, [q, data]);

  const go = (h: Hit & { id?: string }) => {
    setOpen(false); setQ(''); setMobile(false);
    if (h.id) openTask({ id: h.id }); else nav(h.to);
  };

  return (
    <div ref={ref} className={cx(mobile ? 'absolute inset-x-3 top-3 z-30 bg-white dark:bg-ink-950 sm:relative sm:inset-auto sm:top-auto' : 'relative hidden sm:block', 'sm:w-72 lg:w-96')}>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
      <input
        className="input !rounded-xl !pl-9 !pr-9"
        placeholder="Поиск задач, целей, заметок…"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) go(hits[0]); if (e.key === 'Escape') { setOpen(false); setMobile(false); } }}
        aria-label="Поиск"
      />
      {mobile && <button className="icon-btn absolute right-0.5 top-1/2 h-8 w-8 -translate-y-1/2 sm:hidden" onClick={() => { setMobile(false); setQ(''); }} aria-label="Закрыть поиск"><X size={16} /></button>}
      {open && q.trim().length >= 2 && (
        <div className="card absolute left-0 right-0 top-full z-40 mt-2 max-h-96 overflow-y-auto p-1.5 shadow-pop animate-fadeIn">
          {hits.length === 0 && <p className="px-3 py-4 text-center text-sm text-ink-500">Ничего не найдено</p>}
          {hits.map((h, i) => (
            <button key={i} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-ink-50 dark:hover:bg-ink-850" onClick={() => go(h)}>
              <h.icon size={16} className="shrink-0 text-ink-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{h.title}</p>
                {h.sub && <p className="truncate text-xs text-ink-500">{h.sub}</p>}
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-ink-400">{h.type}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const { data, set } = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = data.notifications.filter((n) => !n.read).length;
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const markAll = () => set((d) => ({ ...d, notifications: d.notifications.map((n) => ({ ...n, read: true })) }));
  return (
    <div ref={ref} className="relative">
      <button className="icon-btn relative" onClick={() => setOpen(!open)} aria-label={`Уведомления${unread ? `: ${unread} новых` : ''}`}>
        <Bell size={19} />
        {unread > 0 && <span className="num absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="card fixed inset-x-3 top-16 z-40 p-2 shadow-pop animate-fadeIn sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between px-2 py-1.5">
            <p className="font-display text-sm font-semibold">Уведомления</p>
            <div className="flex gap-1">
              <button className="icon-btn h-8 w-8" onClick={markAll} title="Отметить все прочитанными" aria-label="Отметить все прочитанными"><CheckCheck size={16} /></button>
              <button className="icon-btn h-8 w-8" onClick={() => set((d) => ({ ...d, notifications: [] }))} title="Очистить" aria-label="Очистить уведомления"><Trash2 size={16} /></button>
            </div>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {data.notifications.length === 0 && (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-ink-500"><BellOff size={22} />Новых уведомлений нет. Здесь появятся напоминания о задачах, дедлайнах и привычках.</div>
            )}
            {data.notifications.map((n) => (
              <button key={n.id} className={cx('flex w-full gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-ink-50 dark:hover:bg-ink-850', !n.read && 'bg-brand-50/60 dark:bg-brand-500/10')}
                onClick={() => { set((d) => ({ ...d, notifications: d.notifications.map((x) => (x.id === n.id ? { ...x, read: true } : x)) })); if (n.link) nav(n.link); setOpen(false); }}>
                <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brand-600')} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="text-xs text-ink-500">{n.body}</p>
                  <p className="mt-0.5 text-[11px] text-ink-400">{formatDateTime(n.createdAt, data.settings.dateFormat)}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toasts pointer-events-none fixed left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2 sm:left-auto sm:right-4 sm:translate-x-0" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cx('pointer-events-auto flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-pop animate-fadeIn',
          t.tone === 'error' ? 'bg-rose-600' : t.tone === 'info' ? 'bg-ink-800' : 'bg-ink-900 dark:bg-ink-700')}>
          <span className="flex-1">{t.text}</span>
          {t.action && <button className="rounded-lg bg-white/15 px-2 py-1 text-xs hover:bg-white/25" onClick={() => { t.action!.run(); dismissToast(t.id); }}>{t.action.label}</button>}
          <button onClick={() => dismissToast(t.id)} aria-label="Закрыть"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

export function Layout() {
  const { data, updateSettings, saveError, loadError } = useStore();
  const openTask = useTaskEditor();
  const nav = useNavigate();
  const loc = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pwa = usePWA();
  useReminders();
  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [loc.pathname]);

  const dark = document.documentElement.classList.contains('dark');
  const s = data.settings;
  const initials = (s.name || 'Я').split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-ink-200/70 bg-white dark:border-ink-800 dark:bg-ink-950 lg:block">
        <Sidebar />
      </aside>
      {drawer && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] overflow-y-auto bg-white shadow-pop animate-fadeIn dark:bg-ink-950">
            <button className="icon-btn absolute right-2 top-3" onClick={() => setDrawer(false)} aria-label="Закрыть меню"><X size={18} /></button>
            <Sidebar onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <header className="no-print sticky top-0 z-20 border-b border-ink-200/70 bg-white/85 backdrop-blur dark:border-ink-800 dark:bg-ink-950/85">
        <div className="relative flex h-16 items-center gap-2 px-4 sm:px-6">
          <button className="hidden items-center gap-2 sm:flex lg:hidden" onClick={() => setDrawer(true)} aria-label="Открыть меню"><Menu size={20} /></button>
          <div className="flex items-center gap-2 lg:hidden"><LogoMark size={30} /><span className="font-display text-sm font-bold sm:hidden">LIFE PLANNER</span></div>
          <div className="ml-auto flex items-center gap-1 sm:ml-0 sm:flex-1">
            <GlobalSearch mobile={searchOpen} setMobile={setSearchOpen} />
            <button className="icon-btn sm:hidden" onClick={() => setSearchOpen(true)} aria-label="Поиск"><Search size={19} /></button>
          </div>
          <button className="btn-primary hidden !px-3 sm:inline-flex" onClick={() => openTask()}><Plus size={16} />Задача</button>
          <InstallButton compact className="lg:hidden" />
          <button className="icon-btn hidden sm:inline-flex" onClick={() => updateSettings({ theme: dark ? 'light' : 'dark' })} aria-label={dark ? 'Светлая тема' : 'Тёмная тема'} title={dark ? 'Светлая тема' : 'Тёмная тема'}>
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <Notifications />
          <button className="ml-1 flex items-center gap-2 rounded-xl p-1 hover:bg-ink-100 dark:hover:bg-ink-850" onClick={() => nav('/settings')} aria-label="Профиль">
            {s.avatar
              ? <img src={s.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
              : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-200">{initials}</span>}
            <span className="hidden max-w-[120px] truncate pr-1 text-sm font-semibold xl:block">{s.name || 'Профиль'}</span>
          </button>
        </div>
      </header>

      {pwa.updateReady && (
        <div className="no-print mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm dark:border-brand-500/30 dark:bg-brand-500/10 sm:mx-6">
          <RefreshCw size={16} className="text-brand-600" /><span className="flex-1 font-semibold">Доступна новая версия приложения.</span>
          <button className="btn-primary !py-1.5" onClick={pwa.applyUpdate}>Обновить</button>
        </div>
      )}
      {pwa.offline && (
        <div className="no-print mx-4 mt-4 flex items-center gap-2 rounded-xl bg-ink-100 px-4 py-2.5 text-sm text-ink-600 dark:bg-ink-900 dark:text-ink-300 sm:mx-6">
          <CloudOff size={16} />Нет интернета. Всё работает — изменения сохраняются на устройстве.
        </div>
      )}
      {(saveError || loadError) && (
        <div className="no-print mx-4 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 sm:mx-6">
          {saveError || loadError}
        </div>
      )}

      <main className="mx-auto max-w-[1400px] px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:pb-10">
        <div key={loc.pathname} className="animate-fadeIn"><Outlet /></div>
      </main>
      <BottomNav onMenu={() => setDrawer(true)} />
      <Toasts />
      <AlarmCenter />
    </div>
  );
}
