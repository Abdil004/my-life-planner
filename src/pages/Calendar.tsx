import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, Flag, FolderKanban, Plus, Star, Target, Trash2, Trophy } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Hint, HINTS } from '@/components/Hint';
import { useTaskEditor } from '@/components/TaskForm';
import { TaskRow } from '@/components/TaskRow';
import { Checkbox, EmptyState, Field, Modal, PageHeader, Progress, Ring, Section, StatCard, Tabs, cx, useConfirm } from '@/components/ui';
import { useChartTheme } from '@/components/charts';
import { goalProgress, monthRange, nowISO, pct, projectProgress, rangeProductivity, uid } from '@/lib/calc';
import {
  MONTHS, MONTHS_SHORT, addDays, addMonths, formatDate, fromISO, longDate, monthGrid, today, weekDays, weekdayHeaders, WEEKDAYS_SHORT,
} from '@/lib/date';
import type { CalendarEvent, Goal, ISODate } from '@/lib/types';
import { CheckSquare } from 'lucide-react';

type View = 'day' | 'week' | 'month' | 'year';

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const view = (params.get('view') as View) || 'week';
  const date = params.get('date') || today();
  const go = (v: View, d: ISODate = date) => setParams({ view: v, date: d }, { replace: true });
  const [eventDraft, setEventDraft] = useState<CalendarEvent | null>(null);

  const shift = (n: number) => {
    if (view === 'day') go(view, addDays(date, n));
    if (view === 'week') go(view, addDays(date, 7 * n));
    if (view === 'month') go(view, addMonths(date, n));
    if (view === 'year') go(view, addMonths(date, 12 * n));
  };
  const d = fromISO(date);
  const title = view === 'day' ? longDate(date) : view === 'week'
    ? weekTitle(date) : view === 'month' ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : `${d.getFullYear()} год`;

  const newEvent = (day: ISODate = date) => setEventDraft({ id: uid(), createdAt: nowISO(), updatedAt: nowISO(), title: '', date: day, time: '', description: '' });

  return (
    <div>
      <PageHeader title="Календарь" subtitle="Планирование на день, неделю, месяц и год" actions={<>
        <button className="btn-secondary" onClick={() => newEvent()}><CalendarPlus size={16} />Событие</button>
      </>} />
      <Hint id="calendar" {...HINTS.calendar} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={view} onChange={(v) => go(v)} items={[{ value: 'day', label: 'День' }, { value: 'week', label: 'Неделя' }, { value: 'month', label: 'Месяц' }, { value: 'year', label: 'Год' }]} />
        <div className="flex items-center gap-1">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Назад"><ChevronLeft size={18} /></button>
          <button className="btn-secondary !py-1.5" onClick={() => go(view, today())}>Сегодня</button>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Вперёд"><ChevronRight size={18} /></button>
          <p className="ml-2 font-display text-sm font-semibold sm:text-base">{title}</p>
        </div>
      </div>
      {view === 'day' && <DayView date={date} onEvent={setEventDraft} newEvent={newEvent} />}
      {view === 'week' && <WeekView date={date} onOpenDay={(x) => go('day', x)} onEvent={setEventDraft} />}
      {view === 'month' && <MonthView date={date} onOpenDay={(x) => go('day', x)} newEvent={newEvent} />}
      {view === 'year' && <YearView date={date} onOpenMonth={(x) => go('month', x)} />}
      {eventDraft && <EventModal initial={eventDraft} onClose={() => setEventDraft(null)} />}
    </div>
  );
}

function weekTitle(date: ISODate) {
  const days = weekDays(date, 1);
  const a = fromISO(days[0]);
  const b = fromISO(days[6]);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} ${MONTHS_SHORT[a.getMonth()]} ${b.getFullYear()}`
    : `${a.getDate()} ${MONTHS_SHORT[a.getMonth()]} – ${b.getDate()} ${MONTHS_SHORT[b.getMonth()]} ${b.getFullYear()}`;
}

// ---------- ДЕНЬ ----------
function DayView({ date, onEvent, newEvent }: { date: ISODate; onEvent: (e: CalendarEvent) => void; newEvent: (d: ISODate) => void }) {
  const { data } = useStore();
  const openTask = useTaskEditor();
  const tasks = data.tasks.filter((t) => !t.archived && t.date === date);
  const timed = tasks.filter((t) => t.startTime).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const untimed = tasks.filter((t) => !t.startTime);
  const done = tasks.filter((t) => t.status === 'done').length;
  const events = data.events.filter((e) => !e.archived && e.date === date).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const hours = Array.from(new Set(timed.map((t) => t.startTime.slice(0, 2))));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Section title="План дня" action={<button className="btn-primary !py-1.5" onClick={() => openTask({ date })}><Plus size={16} />Задача</button>}>
        {tasks.length === 0 ? (
          <EmptyState icon={CheckSquare} title="На этот день задач нет" text="Добавьте задачи с временем начала и окончания — они выстроятся по часам." action={<button className="btn-primary" onClick={() => openTask({ date })}><Plus size={16} />Добавить задачу</button>} />
        ) : (
          <div className="space-y-5">
            {hours.map((h) => (
              <div key={h} className="flex gap-3">
                <p className="num w-12 shrink-0 pt-2.5 text-xs font-bold text-ink-400">{h}:00</p>
                <div className="-mr-3 min-w-0 flex-1 border-l border-ink-200 pl-1 dark:border-ink-800">
                  {timed.filter((t) => t.startTime.startsWith(h)).map((t) => <TaskRow key={t.id} task={t} showDate={false} />)}
                </div>
              </div>
            ))}
            {untimed.length > 0 && (
              <div className="flex gap-3">
                <p className="w-12 shrink-0 pt-2.5 text-xs font-bold text-ink-400">Без времени</p>
                <div className="-mr-3 min-w-0 flex-1 border-l border-dashed border-ink-200 pl-1 dark:border-ink-800">
                  {untimed.map((t) => <TaskRow key={t.id} task={t} showDate={false} />)}
                </div>
              </div>
            )}
          </div>
        )}
      </Section>
      <div className="min-w-0 space-y-6">
        <Section title="Выполнение за день">
          <div className="flex items-center gap-4">
            <Ring value={pct(done, tasks.length)} size={84} stroke={8} />
            <div className="text-sm">
              <p>Выполнено <b className="num">{done}</b> из <b className="num">{tasks.length}</b></p>
              <p className="text-ink-500">В работе: <span className="num">{tasks.filter((t) => t.status === 'in_progress').length}</span></p>
            </div>
          </div>
        </Section>
        <Section title="События" action={<button className="icon-btn" onClick={() => newEvent(date)} aria-label="Добавить событие"><Plus size={18} /></button>}>
          {events.length === 0 ? <p className="text-sm text-ink-500">Событий нет.</p> : (
            <ul className="space-y-2">
              {events.map((e) => (
                <li key={e.id}>
                  <button className="flex w-full items-start gap-3 rounded-xl bg-amber-50 p-3 text-left dark:bg-amber-500/10" onClick={() => onEvent(e)}>
                    <Star size={16} className="mt-0.5 shrink-0 text-amber-500" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{e.title}</p>
                      <p className="text-xs text-ink-500">{[e.time, e.description].filter(Boolean).join(' · ')}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}

// ---------- НЕДЕЛЯ ----------
function WeekView({ date, onOpenDay, onEvent }: { date: ISODate; onOpenDay: (d: ISODate) => void; onEvent: (e: CalendarEvent) => void }) {
  const { data, patch, upsert, remove, toast } = useStore();
  const openTask = useTaskEditor();
  const ws = data.settings.weekStart;
  const days = weekDays(date, ws);
  const [over, setOver] = useState<string | null>(null);
  const [goalText, setGoalText] = useState('');
  const t = today();
  const weekTasks = data.tasks.filter((x) => !x.archived && x.date >= days[0] && x.date <= days[6]);
  const prod = rangeProductivity(weekTasks, days[0], days[6]);
  const weekGoals = data.goals.filter((g) => !g.archived && g.horizon === 'short' && g.deadline >= days[0] && g.deadline <= days[6]);

  const drop = (day: ISODate, e: React.DragEvent) => {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData('text/task');
    const task = data.tasks.find((x) => x.id === id);
    if (task && task.date !== day) {
      patch('tasks', id, { date: day });
      toast(`Задача перенесена на ${formatDate(day, data.settings.dateFormat)}`);
    }
  };

  const addWeekGoal = () => {
    if (!goalText.trim()) return;
    const now = nowISO();
    const g: Goal = {
      id: uid(), createdAt: now, updatedAt: now, title: goalText.trim(), description: '', category: 'personal', horizon: 'short',
      startDate: days[0], deadline: days[6], targetResult: '', currentResult: '', stages: [],
    };
    upsert('goals', g);
    setGoalText('');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-4 p-4 sm:col-span-1">
          <Ring value={prod.value} size={64} />
          <div><p className="text-xs font-semibold text-ink-500">Выполнение недели</p><p className="num text-sm"><b>{prod.done}</b> из <b>{prod.total}</b> задач</p></div>
        </div>
        <StatCard icon={Clock} label="В работе" value={weekTasks.filter((x) => x.status === 'in_progress').length} tone="sky" />
        <StatCard icon={Target} label="Цели недели" value={`${weekGoals.filter((g) => g.completedAt).length}/${weekGoals.length}`} tone="ok" />
      </div>

      <p className="text-xs text-ink-500">Перетащите задачу на другой день, чтобы перенести её. На телефоне откройте задачу и измените дату.</p>
      <div className="grid gap-3 md:grid-cols-7">
        {days.map((day, i) => {
          const list = data.tasks.filter((x) => !x.archived && x.date === day).sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'));
          const events = data.events.filter((e) => !e.archived && e.date === day);
          const p = pct(list.filter((x) => x.status === 'done').length, list.length);
          return (
            <div key={day}
              onDragOver={(e) => { e.preventDefault(); setOver(day); }}
              onDragLeave={() => setOver((o) => (o === day ? null : o))}
              onDrop={(e) => drop(day, e)}
              className={cx('card flex min-h-[140px] min-w-0 flex-col p-2 transition md:min-h-[320px]', over === day && 'ring-2 ring-brand-500', day === t && 'border-brand-300 dark:border-brand-500/50')}>
              <div className="flex items-center justify-between px-1 pb-2">
                <button className="text-left" onClick={() => onOpenDay(day)}>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">{WEEKDAYS_SHORT[(i + ws) % 7]}</p>
                  <p className={cx('num font-display text-lg font-semibold', day === t && 'text-brand-600 dark:text-brand-300')}>{fromISO(day).getDate()}</p>
                </button>
                <button className="icon-btn h-7 w-7" onClick={() => openTask({ date: day })} aria-label="Добавить задачу на этот день"><Plus size={15} /></button>
              </div>
              {list.length > 0 && <Progress value={p} size="sm" tone={p === 100 ? 'ok' : 'brand'} className="mb-2" />}
              {events.map((e) => (
                <button key={e.id} onClick={() => onEvent(e)} className="mb-1 flex items-center gap-1 truncate rounded-lg bg-amber-50 px-2 py-1 text-left text-[11px] font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"><Star size={10} className="shrink-0" />{e.title}</button>
              ))}
              <div className="-mx-1 flex-1 space-y-0.5">
                {list.map((x) => (
                  <div key={x.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/task', x.id)} onClick={() => openTask({ id: x.id })}
                    className={cx('cursor-grab rounded-lg border-l-[3px] bg-ink-50 px-2 py-1.5 text-xs hover:bg-ink-100 dark:bg-ink-850 dark:hover:bg-ink-800',
                      x.priority === 'urgent' ? 'border-rose-500' : x.priority === 'high' ? 'border-amber-500' : x.priority === 'medium' ? 'border-sky-500' : 'border-ink-300')}>
                    <p className={cx('break-words font-semibold', x.status === 'done' && 'text-ink-400 line-through')}>{x.title}</p>
                    {x.startTime && <p className="num text-[10px] text-ink-500">{x.startTime}{x.endTime && `–${x.endTime}`}</p>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Section title="Недельные цели">
        <ul className="mb-3 space-y-1">
          {weekGoals.length === 0 && <li className="text-sm text-ink-500">Сформулируйте 2–3 главных результата на эту неделю.</li>}
          {weekGoals.map((g) => (
            <li key={g.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-ink-50 dark:hover:bg-ink-850">
              <Checkbox checked={!!g.completedAt} onChange={() => patch('goals', g.id, { completedAt: g.completedAt ? undefined : nowISO() })} label={g.title} />
              <Link to={`/goals?open=${g.id}`} className={cx('min-w-0 flex-1 truncate text-sm font-medium', g.completedAt && 'text-ink-400 line-through')}>{g.title}</Link>
              <button className="icon-btn h-7 w-7 hover:text-rose-600" onClick={() => remove('goals', g.id)} aria-label="Удалить цель"><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input className="input" placeholder="Новая цель на неделю" value={goalText} onChange={(e) => setGoalText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addWeekGoal()} />
          <button className="btn-secondary" onClick={addWeekGoal}><Plus size={16} />Добавить</button>
        </div>
      </Section>
    </div>
  );
}

// ---------- МЕСЯЦ ----------
function MonthView({ date, onOpenDay, newEvent }: { date: ISODate; onOpenDay: (d: ISODate) => void; newEvent: (d: ISODate) => void }) {
  const { data } = useStore();
  const ws = data.settings.weekStart;
  const d = fromISO(date);
  const grid = monthGrid(d.getFullYear(), d.getMonth(), ws);
  const [from, to] = monthRange(d.getFullYear(), d.getMonth());
  const t = today();
  const tasks = data.tasks.filter((x) => !x.archived);
  const monthTasks = tasks.filter((x) => x.date >= from && x.date <= to);
  const prod = rangeProductivity(monthTasks, from, to);
  const goals = data.goals.filter((g) => !g.archived && g.deadline >= from && g.deadline <= to);
  const projects = data.projects.filter((p) => !p.archived && p.deadline >= from && p.deadline <= to);
  const events = data.events.filter((e) => !e.archived && e.date >= from && e.date <= to).sort((a, b) => a.date.localeCompare(b.date));
  const deadlines = [
    ...monthTasks.filter((x) => x.status !== 'done' && (x.priority === 'urgent' || x.priority === 'high')).map((x) => ({ id: x.id, title: x.title, date: x.date, kind: 'Задача' })),
    ...goals.map((g) => ({ id: g.id, title: g.title, date: g.deadline, kind: 'Цель' })),
    ...projects.map((p) => ({ id: p.id, title: p.title, date: p.deadline, kind: 'Проект' })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="card min-w-0 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-ink-100 dark:border-ink-800">
          {weekdayHeaders(ws).map((w) => <p key={w} className="py-2 text-center text-[11px] font-bold uppercase tracking-wider text-ink-400">{w}</p>)}
        </div>
        <div className="grid grid-cols-7">
          {grid.map((day) => {
            const inMonth = day >= from && day <= to;
            const list = tasks.filter((x) => x.date === day);
            const done = list.filter((x) => x.status === 'done').length;
            const ev = data.events.filter((e) => !e.archived && e.date === day);
            const dl = deadlines.filter((x) => x.date === day && x.kind !== 'Задача');
            return (
              <button key={day} onClick={() => onOpenDay(day)} onDoubleClick={() => newEvent(day)}
                className={cx('flex min-h-[64px] min-w-0 flex-col items-stretch gap-1 border-b border-r border-ink-100 p-1.5 text-left transition hover:bg-ink-50 dark:border-ink-800 dark:hover:bg-ink-850 sm:min-h-[104px]', !inMonth && 'bg-ink-50/50 text-ink-300 dark:bg-ink-950/40 dark:text-ink-600')}>
                <span className={cx('num flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold', day === t && 'bg-brand-600 text-white')}>{fromISO(day).getDate()}</span>
                {list.length > 0 && (
                  <span className={cx('num truncate rounded-md px-1 text-[10px] font-semibold', done === list.length ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200')}>
                    <span className="sm:hidden">{list.length}</span><span className="hidden sm:inline">{done}/{list.length} задач</span>
                  </span>
                )}
                {ev.slice(0, 2).map((e) => <span key={e.id} className="hidden truncate rounded-md bg-amber-50 px-1 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300 sm:block">★ {e.title}</span>)}
                {dl.slice(0, 2).map((x) => <span key={x.id} className="hidden truncate rounded-md bg-rose-50 px-1 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:block">⚑ {x.title}</span>)}
                {(ev.length > 0 || dl.length > 0) && <span className="flex gap-0.5 sm:hidden">{ev.length > 0 && <i className="h-1.5 w-1.5 rounded-full bg-amber-500" />}{dl.length > 0 && <i className="h-1.5 w-1.5 rounded-full bg-rose-500" />}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-w-0 space-y-6">
        <Section title="Статистика месяца">
          <div className="flex items-center gap-4">
            <Ring value={prod.value} size={76} />
            <div className="grid flex-1 grid-cols-2 gap-2 text-sm">
              <div><p className="text-xs text-ink-500">Задач</p><p className="num font-semibold">{monthTasks.length}</p></div>
              <div><p className="text-xs text-ink-500">Выполнено</p><p className="num font-semibold">{prod.done}</p></div>
              <div><p className="text-xs text-ink-500">Событий</p><p className="num font-semibold">{events.length}</p></div>
              <div><p className="text-xs text-ink-500">Дедлайнов</p><p className="num font-semibold">{deadlines.length}</p></div>
            </div>
          </div>
        </Section>
        <Section title="Основные цели месяца" action={<Link to="/goals?new=1" className="icon-btn" aria-label="Новая цель"><Plus size={18} /></Link>}>
          {goals.length === 0 ? <p className="text-sm text-ink-500">Нет целей с дедлайном в этом месяце.</p> : (
            <ul className="space-y-3">{goals.map((g) => { const p = goalProgress(g, data.tasks); return (
              <li key={g.id}><Link to={`/goals?open=${g.id}`}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{g.title}</span><span className="num text-xs font-bold">{p}%</span></div><Progress value={p} size="sm" /></Link></li>
            ); })}</ul>
          )}
        </Section>
        <Section title="Важные события" action={<button className="icon-btn" onClick={() => newEvent(from > t ? from : t)} aria-label="Добавить событие"><Plus size={18} /></button>}>
          {events.length === 0 ? <p className="text-sm text-ink-500">Событий нет. Дважды щёлкните по дню, чтобы добавить.</p> : (
            <ul className="space-y-2 text-sm">{events.map((e) => <li key={e.id} className="flex gap-2"><Star size={14} className="mt-0.5 shrink-0 text-amber-500" /><span className="num shrink-0 font-semibold">{formatDate(e.date, data.settings.dateFormat).slice(0, 5)}</span><span className="min-w-0 truncate">{e.title}</span></li>)}</ul>
          )}
        </Section>
        <Section title="Дедлайны">
          {deadlines.length === 0 ? <p className="text-sm text-ink-500">В этом месяце дедлайнов нет.</p> : (
            <ul className="space-y-2 text-sm">{deadlines.map((x) => <li key={x.kind + x.id} className="flex gap-2"><Flag size={14} className="mt-0.5 shrink-0 text-rose-500" /><span className="num shrink-0 font-semibold">{formatDate(x.date, data.settings.dateFormat).slice(0, 5)}</span><span className="min-w-0 flex-1 truncate">{x.title}</span><span className="shrink-0 text-xs text-ink-400">{x.kind}</span></li>)}</ul>
          )}
        </Section>
      </div>
    </div>
  );
}

// ---------- ГОД ----------
function YearView({ date, onOpenMonth }: { date: ISODate; onOpenMonth: (d: ISODate) => void }) {
  const { data } = useStore();
  const chart = useChartTheme();
  const y = fromISO(date).getFullYear();
  const from = `${y}-01-01`;
  const to = `${y}-12-31`;
  const tasks = data.tasks.filter((x) => x.date >= from && x.date <= to);
  const longGoals = data.goals.filter((g) => !g.archived && (g.horizon === 'long' || g.horizon === 'medium') && (!g.deadline || g.deadline >= from) && (!g.startDate || g.startDate <= to));
  const yearProjects = data.projects.filter((p) => !p.archived && (!p.deadline || (p.deadline >= from && p.deadline <= to)));
  const results = [
    ...data.goals.filter((g) => g.completedAt && g.completedAt.slice(0, 4) === String(y)).map((g) => ({ id: g.id, title: g.title, kind: 'Цель достигнута', date: g.completedAt!.slice(0, 10) })),
    ...data.projects.filter((p) => p.status === 'done' && p.completedAt?.slice(0, 4) === String(y)).map((p) => ({ id: p.id, title: p.title, kind: 'Проект завершён', date: p.completedAt!.slice(0, 10) })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const monthly = useMemo(() => MONTHS_SHORT.map((m, i) => {
    const [a, b] = monthRange(y, i);
    const list = tasks.filter((x) => x.date >= a && x.date <= b);
    const done = list.filter((x) => x.status === 'done').length;
    return { month: m, Запланировано: list.length, Выполнено: done, pct: pct(done, list.length) };
  }), [tasks, y]);
  const yp = pct(tasks.filter((x) => x.status === 'done').length, tasks.length);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card flex items-center gap-4 p-4"><Ring value={yp} size={64} /><div><p className="text-xs font-semibold text-ink-500">Прогресс года</p><p className="num text-sm"><b>{tasks.filter((x) => x.status === 'done').length}</b> из <b>{tasks.length}</b> задач</p></div></div>
        <StatCard icon={Target} label="Долгосрочные цели" value={longGoals.length} />
        <StatCard icon={FolderKanban} label="Проекты года" value={yearProjects.length} tone="sky" />
        <StatCard icon={Trophy} label="Основные результаты" value={results.length} tone="ok" />
      </div>
      <Section title="Сравнение результатов по месяцам">
        <div className="h-64">
          <ResponsiveContainer>
            <BarChart data={monthly} margin={{ left: -20, right: 6, top: 6 }} onClick={(e) => { if (e?.activeTooltipIndex !== undefined) onOpenMonth(`${y}-${String(Number(e.activeTooltipIndex) + 1).padStart(2, '0')}-01`); }}>
              <CartesianGrid stroke={chart.grid} vertical={false} />
              <XAxis dataKey="month" tick={{ fill: chart.axis, fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: chart.axis, fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip {...chart.tooltip} cursor={{ fill: chart.grid }} />
              <Legend wrapperStyle={{ fontSize: 12, color: chart.axis }} />
              <Bar dataKey="Запланировано" fill={chart.grid === '#272b3d' ? '#3f4560' : '#c0c5d6'} radius={[6, 6, 0, 0]} />
              <Bar dataKey="Выполнено" fill={chart.brand} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-ink-500">Нажмите на столбец, чтобы открыть месяц.</p>
      </Section>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Долгосрочные цели" action={<Link to="/goals?new=1" className="icon-btn" aria-label="Новая цель"><Plus size={18} /></Link>}>
          {longGoals.length === 0 ? <p className="text-sm text-ink-500">Добавьте средне- и долгосрочные цели в разделе «Мои цели».</p> : (
            <ul className="space-y-3">{longGoals.map((g) => { const p = goalProgress(g, data.tasks); return (
              <li key={g.id}><Link to={`/goals?open=${g.id}`}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{g.title}</span><span className="num text-xs font-bold">{p}%</span></div><Progress value={p} size="sm" /></Link></li>
            ); })}</ul>
          )}
        </Section>
        <Section title="Годовые проекты">
          {yearProjects.length === 0 ? <p className="text-sm text-ink-500">Нет проектов с дедлайном в этом году.</p> : (
            <ul className="space-y-3">{yearProjects.map((p) => { const v = projectProgress(p, data.tasks); return (
              <li key={p.id}><Link to={`/projects?open=${p.id}`}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{p.title}</span><span className="num text-xs font-bold">{v}%</span></div><Progress value={v} size="sm" tone="ok" /></Link></li>
            ); })}</ul>
          )}
        </Section>
        <Section title="Основные результаты">
          {results.length === 0 ? <p className="text-sm text-ink-500">Здесь появятся достигнутые цели и завершённые проекты.</p> : (
            <ul className="space-y-2 text-sm">{results.map((r) => <li key={r.id} className="flex gap-2"><Trophy size={14} className="mt-0.5 shrink-0 text-amber-500" /><div className="min-w-0"><p className="truncate font-semibold">{r.title}</p><p className="text-xs text-ink-500">{r.kind} · {formatDate(r.date, data.settings.dateFormat)}</p></div></li>)}</ul>
          )}
        </Section>
      </div>
    </div>
  );
}

// ---------- событие ----------
function EventModal({ initial, onClose }: { initial: CalendarEvent; onClose: () => void }) {
  const { data, upsert, remove, toast } = useStore();
  const confirm = useConfirm();
  const [e, setE] = useState(initial);
  const exists = data.events.some((x) => x.id === initial.id);
  const save = () => {
    if (!e.title.trim() || !e.date) return;
    upsert('events', { ...e, title: e.title.trim() });
    toast(exists ? 'Событие сохранено' : 'Событие добавлено');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={exists ? 'Событие' : 'Новое событие'} size="sm" footer={<>
      {exists && <button className="icon-btn mr-auto hover:text-rose-600" aria-label="Удалить событие" onClick={async () => { if (await confirm({ title: 'Удалить событие?', danger: true, confirmLabel: 'Удалить' })) { remove('events', e.id); onClose(); } }}><Trash2 size={17} /></button>}
      <button className="btn-secondary" onClick={onClose}>Отмена</button>
      <button className="btn-primary" disabled={!e.title.trim() || !e.date} onClick={save}>Сохранить</button>
    </>}>
      <div className="space-y-3">
        <Field label="Название" htmlFor="ev-t"><input id="ev-t" className="input" value={e.title} onChange={(x) => setE({ ...e, title: x.target.value })} placeholder="День рождения, встреча, поездка…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Дата" htmlFor="ev-d"><input id="ev-d" type="date" className="input" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} /></Field>
          <Field label="Время" htmlFor="ev-tm"><input id="ev-tm" type="time" className="input" value={e.time} onChange={(x) => setE({ ...e, time: x.target.value })} /></Field>
        </div>
        <Field label="Описание" htmlFor="ev-ds"><textarea id="ev-ds" className="input min-h-[80px]" value={e.description} onChange={(x) => setE({ ...e, description: x.target.value })} /></Field>
      </div>
    </Modal>
  );
}
