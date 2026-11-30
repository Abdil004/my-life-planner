import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, CircleDashed, Flame, FolderKanban, ListTodo, NotebookPen, Pin, Plus, Repeat, Target, Wallet,
} from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { SimpleDashboard } from './SimpleDashboard';
import { Hint, HINTS } from '@/components/Hint';
import { useTaskEditor } from '@/components/TaskForm';
import { TaskRow } from '@/components/TaskRow';
import { Checkbox, EmptyState, Progress, Ring, Section, StatCard, Tabs, cx } from '@/components/ui';
import { useChartTheme } from '@/components/charts';
import {
  formatMoney, goalProgress, habitStreak, habitWeekCount, isOverdue, monthRange, productivitySeries, projectProgress, rangeProductivity, totalsConverted,
} from '@/lib/calc';
import { diffDays, formatDate, fromISO, greeting, longDate, relativeDay, shortDay, today } from '@/lib/date';
import { PROJECT_STATUS, STATUS_STYLE } from '@/lib/labels';

export function Dashboard() {
  const { data } = useStore();
  return data.settings.mode === 'simple' ? <SimpleDashboard /> : <FullDashboard />;
}

function FullDashboard() {
  const { data, patch, toast } = useStore();
  const openTask = useTaskEditor();
  const chart = useChartTheme();
  const [period, setPeriod] = useState<'7' | '30'>('7');
  const s = data.settings;
  const t = today();

  const tasks = data.tasks.filter((x) => !x.archived);
  const todayTasks = tasks.filter((x) => x.date === t).sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'));
  const doneToday = todayTasks.filter((x) => x.status === 'done').length;
  const overdue = tasks.filter((x) => isOverdue(x, t));
  const unfinishedToday = todayTasks.length - doneToday;
  const week = rangeProductivity(tasks, ...lastDays(7));
  const series = useMemo(() => productivitySeries(tasks, Number(period)).map((d) => ({ ...d, value: d.total ? d.value : null, label: shortDay(d.date) })), [tasks, period]);

  const deadlines = useMemo(() => {
    const items: { id: string; title: string; date: string; kind: string; to?: string; taskId?: string }[] = [];
    tasks.filter((x) => x.status !== 'done' && x.date && x.date >= t && (x.priority === 'high' || x.priority === 'urgent'))
      .forEach((x) => items.push({ id: x.id, title: x.title, date: x.date, kind: 'Задача', taskId: x.id }));
    data.goals.filter((g) => !g.archived && !g.completedAt && g.deadline && g.deadline >= t).forEach((g) => items.push({ id: g.id, title: g.title, date: g.deadline, kind: 'Цель', to: `/goals?open=${g.id}` }));
    data.projects.filter((p) => !p.archived && p.status !== 'done' && p.deadline && p.deadline >= t).forEach((p) => items.push({ id: p.id, title: p.title, date: p.deadline, kind: 'Проект', to: `/projects?open=${p.id}` }));
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  }, [tasks, data.goals, data.projects, t]);

  const [mFrom, mTo] = monthRange(fromISO(t).getFullYear(), fromISO(t).getMonth());
  const monthGoals = data.goals.filter((g) => !g.archived && !g.completedAt && (!g.deadline || g.deadline >= mFrom) && (!g.startDate || g.startDate <= mTo)).slice(0, 4);
  const habits = data.habits.filter((h) => !h.archived);
  const projects = data.projects.filter((p) => !p.archived && p.status !== 'done').slice(0, 4);
  const notes = [...data.notes.filter((n) => !n.archived)].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  const monthTx = data.transactions.filter((x) => !x.archived && x.date >= mFrom && x.date <= mTo);
  const fin = totalsConverted(monthTx, s.currency, s.rates);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-ink-500">{longDate(t)} · {formatDate(t, s.dateFormat)}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{greeting()}{s.name ? `, ${s.name.split(' ')[0]}` : ''}!</h1>
          <p className="mt-1 text-sm text-ink-500">
            {todayTasks.length ? `Сегодня запланировано задач: ${todayTasks.length}, выполнено: ${doneToday}.` : 'На сегодня задач пока нет — самое время спланировать день.'}
          </p>
        </div>
        <div className="no-print flex gap-2">
          <Link to="/calendar" className="btn-secondary"><CalendarClock size={16} />План дня</Link>
          <button className="btn-primary" onClick={() => openTask({ date: t })}><Plus size={16} />Новая задача</button>
        </div>
      </div>

      <Hint id="home" {...HINTS.home} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={ListTodo} label="Задачи на сегодня" value={todayTasks.length} hint={`Не завершено: ${unfinishedToday}`} />
        <StatCard icon={CheckCircle2} label="Выполнено сегодня" value={doneToday} tone="ok" hint={todayTasks.length ? `${Math.round((doneToday / todayTasks.length) * 100)}% от плана` : 'Нет задач'} />
        <StatCard icon={CircleDashed} label="Незавершённые" value={tasks.filter((x) => x.status !== 'done' && (!x.date || x.date >= t)).length} tone="sky" hint="Все будущие и без даты" />
        <Link to="/tasks?filter=overdue" className="block"><StatCard icon={AlertTriangle} label="Просрочено" value={overdue.length} tone={overdue.length ? 'danger' : 'ok'} hint={overdue.length ? 'Требуют внимания' : 'Всё вовремя'} /></Link>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Section title="Задачи на сегодня" className="xl:col-span-2" action={<Link to="/tasks" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 dark:text-brand-300">Все задачи<ArrowRight size={14} /></Link>}>
          {todayTasks.length === 0
            ? <EmptyState icon={ListTodo} title="На сегодня ничего не запланировано" text="Добавьте первую задачу — она появится здесь и в календаре." action={<button className="btn-primary" onClick={() => openTask({ date: t })}><Plus size={16} />Добавить задачу</button>} />
            : <div className="-mx-3 space-y-0.5">{todayTasks.map((x) => <TaskRow key={x.id} task={x} showDate={false} />)}</div>}
          {overdue.length > 0 && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-500/20 dark:bg-rose-500/5">
              <p className="mb-1 px-1 text-xs font-bold uppercase tracking-wider text-rose-600">Просрочено</p>
              <div className="-mx-1">{overdue.slice(0, 3).map((x) => <TaskRow key={x.id} task={x} compact />)}</div>
            </div>
          )}
        </Section>

        <Section title="Продуктивность">
          <div className="flex items-center gap-5">
            <Ring value={week.value} size={96} stroke={9} label="за 7 дней" />
            <div className="space-y-1 text-sm">
              <p><span className="num font-semibold">{week.done}</span> из <span className="num font-semibold">{week.total}</span> задач выполнено за неделю</p>
              <p className="text-ink-500">Сегодня: <span className="num font-semibold text-ink-800 dark:text-ink-100">{todayTasks.length ? Math.round((doneToday / todayTasks.length) * 100) : 0}%</span></p>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between">
            <p className="text-xs font-semibold text-ink-500">Выполнение задач, %</p>
            <Tabs value={period} onChange={setPeriod} items={[{ value: '7', label: '7 дней' }, { value: '30', label: '30 дней' }]} />
          </div>
          <div className="mt-2 h-40">
            <ResponsiveContainer>
              <AreaChart data={series} margin={{ left: -24, right: 14, top: 6, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashProd" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chart.brand} stopOpacity={0.35} /><stop offset="100%" stopColor={chart.brand} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: chart.axis, fontSize: 10 }} tickLine={false} axisLine={false} interval={period === '7' ? 0 : 6} />
                <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fill: chart.axis, fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip {...chart.tooltip} formatter={(v: number, _n, p) => [p.payload.total ? `${v}% (${p.payload.done} из ${p.payload.total})` : 'нет задач', 'Выполнено']} />
                <Area type="monotone" dataKey="value" stroke={chart.brand} strokeWidth={2} fill="url(#dashProd)" connectNulls dot={{ r: 3, fill: chart.brand, strokeWidth: 0 }} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Section title="Ближайшие дедлайны">
          {deadlines.length === 0 ? <p className="text-sm text-ink-500">Ближайших дедлайнов нет.</p> : (
            <ul className="space-y-2">
              {deadlines.map((d) => {
                const n = diffDays(d.date, t);
                const inner = (
                  <div className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-ink-50 dark:hover:bg-ink-850">
                    <div className={cx('num flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-bold', n <= 1 ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10' : n <= 7 ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300')}>
                      <span className="text-sm leading-none">{fromISO(d.date).getDate()}</span>
                      <span className="text-[9px] font-semibold uppercase">{shortDay(d.date).split(' ')[1]}</span>
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate text-sm font-semibold">{d.title}</p>
                      <p className="text-xs text-ink-500">{d.kind} · {relativeDay(d.date)}</p>
                    </div>
                  </div>
                );
                return <li key={d.kind + d.id}>{d.taskId ? <button className="w-full" onClick={() => openTask({ id: d.taskId })}>{inner}</button> : <Link to={d.to!}>{inner}</Link>}</li>;
              })}
            </ul>
          )}
        </Section>

        <Section title="Цели месяца" action={<Link to="/goals" className="text-sm font-semibold text-brand-600 dark:text-brand-300">Все цели</Link>}>
          {monthGoals.length === 0 ? <EmptyState icon={Target} title="Целей пока нет" action={<Link to="/goals?new=1" className="btn-secondary"><Plus size={16} />Поставить цель</Link>} /> : (
            <ul className="space-y-4">
              {monthGoals.map((g) => {
                const p = goalProgress(g, data.tasks);
                return (
                  <li key={g.id}>
                    <Link to={`/goals?open=${g.id}`} className="block">
                      <div className="mb-1.5 flex items-baseline justify-between gap-3">
                        <p className="truncate text-sm font-semibold">{g.title}</p>
                        <span className="num shrink-0 text-xs font-bold">{p}%</span>
                      </div>
                      <Progress value={p} tone={p === 100 ? 'ok' : 'brand'} size="sm" />
                      {g.deadline && <p className="mt-1 text-xs text-ink-500">До {formatDate(g.deadline, s.dateFormat)}</p>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title="Привычки сегодня" action={<Link to="/habits" className="text-sm font-semibold text-brand-600 dark:text-brand-300">Трекер</Link>}>
          {habits.length === 0 ? <EmptyState icon={Repeat} title="Привычек пока нет" action={<Link to="/habits?new=1" className="btn-secondary"><Plus size={16} />Добавить привычку</Link>} /> : (
            <>
              <div className="mb-3 flex items-center gap-3">
                <Progress value={Math.round((habits.filter((h) => h.log[t]).length / habits.length) * 100)} tone="ok" />
                <span className="num shrink-0 text-xs font-semibold">{habits.filter((h) => h.log[t]).length}/{habits.length}</span>
              </div>
              <ul className="space-y-1">
                {habits.slice(0, 6).map((h) => (
                  <li key={h.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-ink-50 dark:hover:bg-ink-850">
                    <Checkbox checked={!!h.log[t]} onChange={() => { patch('habits', h.id, { log: { ...h.log, [t]: !h.log[t] } }); if (!h.log[t]) toast(`Отмечено: ${h.title}`); }} label={h.title} />
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: h.color }} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{h.title}</span>
                    <span className="num inline-flex items-center gap-0.5 text-xs text-ink-500" title="Серия дней"><Flame size={12} className="text-amber-500" />{habitStreak(h)}</span>
                    <span className="num hidden text-xs text-ink-400 sm:inline">{habitWeekCount(h, t, s.weekStart)}/{h.weeklyTarget}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Section>

        <Section title="Финансы за месяц" action={<Link to="/finance" className="text-sm font-semibold text-brand-600 dark:text-brand-300">Подробнее</Link>}>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-500/10"><p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Доходы</p><p className="num mt-1 font-display text-base font-semibold">{formatMoney(Math.round(fin.income), s.currency)}</p></div>
            <div className="rounded-xl bg-rose-50 p-3 dark:bg-rose-500/10"><p className="text-xs font-semibold text-rose-700 dark:text-rose-300">Расходы</p><p className="num mt-1 font-display text-base font-semibold">{formatMoney(Math.round(fin.expense), s.currency)}</p></div>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl border border-ink-100 px-3 py-2.5 dark:border-ink-800">
            <span className="text-sm text-ink-500">Остаток</span>
            <span className={cx('num font-display font-semibold', fin.balance < 0 ? 'text-rose-600' : 'text-emerald-600')}>{formatMoney(Math.round(fin.balance), s.currency)}</span>
          </div>
          {s.monthlyBudget > 0 && (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs text-ink-500"><span>Бюджет месяца</span><span className="num">{Math.round((fin.expense / s.monthlyBudget) * 100)}%</span></div>
              <Progress value={(fin.expense / s.monthlyBudget) * 100} tone={fin.expense > s.monthlyBudget ? 'danger' : fin.expense > s.monthlyBudget * 0.8 ? 'warn' : 'ok'} size="sm" />
            </div>
          )}
          {data.savings.filter((x) => !x.archived).slice(0, 2).map((g) => (
            <div key={g.id} className="mt-3">
              <div className="mb-1 flex justify-between gap-2 text-xs"><span className="flex items-center gap-1 truncate font-semibold"><Wallet size={12} />{g.title}</span><span className="num shrink-0 text-ink-500">{formatMoney(g.saved, g.currency)} из {formatMoney(g.target, g.currency)}</span></div>
              <Progress value={(g.saved / (g.target || 1)) * 100} tone="ok" size="sm" />
            </div>
          ))}
        </Section>

        <Section title="Активные проекты" action={<Link to="/projects" className="text-sm font-semibold text-brand-600 dark:text-brand-300">Доска</Link>}>
          {projects.length === 0 ? <EmptyState icon={FolderKanban} title="Активных проектов нет" action={<Link to="/projects?new=1" className="btn-secondary"><Plus size={16} />Создать проект</Link>} /> : (
            <ul className="space-y-4">
              {projects.map((p) => {
                const pr = projectProgress(p, data.tasks);
                return (
                  <li key={p.id}>
                    <Link to={`/projects?open=${p.id}`} className="block">
                      <div className="mb-1.5 flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-semibold">{p.title}</p>
                        <span className={cx('chip', STATUS_STYLE[p.status])}>{PROJECT_STATUS[p.status]}</span>
                      </div>
                      <div className="flex items-center gap-2"><Progress value={pr} size="sm" /><span className="num text-xs font-bold">{pr}%</span></div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title="Последние заметки" action={<Link to="/notes" className="text-sm font-semibold text-brand-600 dark:text-brand-300">Все заметки</Link>}>
          {notes.length === 0 ? <EmptyState icon={NotebookPen} title="Заметок пока нет" action={<Link to="/notes?new=1" className="btn-secondary"><Plus size={16} />Новая заметка</Link>} /> : (
            <ul className="space-y-2">
              {notes.map((n) => (
                <li key={n.id}>
                  <Link to={`/notes?open=${n.id}`} className="block rounded-xl border border-ink-100 p-3 hover:border-ink-200 dark:border-ink-800 dark:hover:border-ink-700">
                    <p className="flex items-center gap-1.5 truncate text-sm font-semibold">{n.pinned && <Pin size={12} className="text-brand-600" />}{n.title || 'Без названия'}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{n.content}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}

function lastDays(n: number): [string, string] {
  const t = today();
  const d = fromISO(t);
  d.setDate(d.getDate() - n + 1);
  const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return [from, t];
}
