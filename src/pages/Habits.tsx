import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Archive, Bell, ChevronLeft, ChevronRight, Flame, Pencil, Plus, Repeat, Trash2, Trophy } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Hint, HINTS } from '@/components/Hint';
import { DemoBadge, EmptyState, Field, Modal, PageHeader, Section, StatCard, cx, useConfirm } from '@/components/ui';
import { useChartTheme } from '@/components/charts';
import { habitBestStreak, habitMisses, habitRate, habitStreak, habitWeekCount, monthRange, nowISO, pct, uid } from '@/lib/calc';
import { HABIT_COLORS } from '@/lib/labels';
import { MONTHS, addDays, addMonths, formatDate, fromISO, monthGrid, shortDay, today, weekDays, weekdayHeaders, WEEKDAYS_SHORT } from '@/lib/date';
import type { Habit } from '@/lib/types';

const EXAMPLES = ['Читать книги', 'Заниматься спортом', 'Изучать английский', 'Рано вставать', 'Работать над бизнесом', 'Пить воду', 'Планировать день'];

const newHabit = (p: Partial<Habit> = {}): Habit => ({
  id: uid(), createdAt: nowISO(), updatedAt: nowISO(), title: '', color: HABIT_COLORS[0], weeklyTarget: 7, log: {}, remindTime: '', ...p,
});

export function HabitsPage() {
  const { data, patch, toast } = useStore();
  const chart = useChartTheme();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState<Habit | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [month, setMonth] = useState(today());
  const ws = data.settings.weekStart;
  const t = today();
  const habits = data.habits.filter((h) => !h.archived);
  const week = weekDays(t, ws);
  const sel = habits.find((h) => h.id === selected) ?? habits[0];

  useEffect(() => { if (params.get('new')) { setDraft(newHabit()); setParams({}, { replace: true }); } }, [params, setParams]);

  const toggle = (h: Habit, d: string) => {
    if (d > t) return;
    patch('habits', h.id, { log: { ...h.log, [d]: !h.log[d] } });
    if (!h.log[d] && d === t) toast(`Отлично! Серия: ${habitStreak({ ...h, log: { ...h.log, [d]: true } })} дн.`);
  };

  const series = useMemo(() => Array.from({ length: 30 }, (_, i) => {
    const d = addDays(t, i - 29);
    const active = habits.filter((h) => h.createdAt.slice(0, 10) <= d);
    const done = active.filter((h) => h.log[d]).length;
    return { label: shortDay(d), value: pct(done, active.length), done, total: active.length };
  }), [habits, t]);

  const [mFrom, mTo] = monthRange(fromISO(t).getFullYear(), fromISO(t).getMonth());
  const monthRateAvg = habits.length ? Math.round(habits.reduce((s, h) => s + habitRate(h, mFrom, mTo), 0) / habits.length) : 0;
  const todayDone = habits.filter((h) => h.log[t]).length;

  return (
    <div>
      <PageHeader title="Привычки" subtitle="Ежедневные отметки, серии, статистика и календарь привычек" actions={<button className="btn-primary" onClick={() => setDraft(newHabit())}><Plus size={16} />Новая привычка</button>} />
      <Hint id="habits" {...HINTS.habits} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Repeat} label="Сегодня выполнено" value={`${todayDone}/${habits.length}`} tone="ok" />
        <StatCard icon={Flame} label="Лучшая текущая серия" value={`${Math.max(0, ...habits.map((h) => habitStreak(h)))} дн.`} tone="warn" />
        <StatCard icon={Trophy} label="Рекорд серии" value={`${Math.max(0, ...habits.map((h) => habitBestStreak(h)))} дн.`} />
        <StatCard icon={Bell} label="Выполнение за месяц" value={`${monthRateAvg}%`} tone="sky" />
      </div>

      {habits.length === 0 ? (
        <EmptyState icon={Repeat} title="Привычек пока нет" text="Начните с одной-двух простых привычек." action={
          <div className="flex flex-wrap justify-center gap-2">{EXAMPLES.slice(0, 4).map((e, i) => <button key={e} className="btn-secondary !py-1.5 text-xs" onClick={() => setDraft(newHabit({ title: e, color: HABIT_COLORS[i] }))}>{e}</button>)}</div>
        } />
      ) : (
        <div className="space-y-6">
          <Section title="Эта неделя">
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-ink-400">
                    <th className="pb-2 text-left font-bold">Привычка</th>
                    {week.map((d, i) => <th key={d} className={cx('pb-2 text-center font-bold', d === t && 'text-brand-600 dark:text-brand-300')}>{WEEKDAYS_SHORT[(i + ws) % 7]}<br /><span className="num">{fromISO(d).getDate()}</span></th>)}
                    <th className="pb-2 text-center font-bold">Неделя</th>
                    <th className="pb-2 text-center font-bold">Серия</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {habits.map((h) => {
                    const wc = habitWeekCount(h, t, ws);
                    return (
                      <tr key={h.id} className={cx('border-t border-ink-100 dark:border-ink-800', sel?.id === h.id && 'bg-ink-50/70 dark:bg-ink-850/50')}>
                        <td className="py-2 pr-3">
                          <button className="flex items-center gap-2 text-left" onClick={() => setSelected(h.id)}>
                            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: h.color }} />
                            <span className="font-semibold">{h.title}</span><DemoBadge show={h.demo} />
                          </button>
                        </td>
                        {week.map((d) => (
                          <td key={d} className="py-2 text-center">
                            <button disabled={d > t} onClick={() => toggle(h, d)} aria-label={`${h.title}, ${formatDate(d)}: ${h.log[d] ? 'выполнено' : 'не выполнено'}`}
                              className={cx('h-8 w-8 rounded-lg border-2 transition disabled:opacity-30', h.log[d] ? 'border-transparent text-white' : 'border-ink-200 hover:border-ink-400 dark:border-ink-700')}
                              style={h.log[d] ? { background: h.color } : undefined}>
                              {h.log[d] && <svg viewBox="0 0 12 12" width="14" height="14" className="mx-auto"><path d="M2 6.5 4.8 9 10 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                            </button>
                          </td>
                        ))}
                        <td className="num py-2 text-center"><span className={cx('font-semibold', wc >= h.weeklyTarget && 'text-emerald-600')}>{wc}/{h.weeklyTarget}</span></td>
                        <td className="num py-2 text-center"><span className="inline-flex items-center gap-1 font-semibold"><Flame size={14} className="text-amber-500" />{habitStreak(h)}</span></td>
                        <td className="py-2 text-right"><button className="icon-btn h-8 w-8" onClick={() => setDraft(structuredClone(h))} aria-label="Редактировать привычку"><Pencil size={15} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Section>

          <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
            <Section title="Регулярность за 30 дней, % выполненных привычек">
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={series} margin={{ left: -20, right: 4, top: 6 }}>
                    <CartesianGrid stroke={chart.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: chart.axis, fontSize: 10 }} tickLine={false} axisLine={false} interval={4} />
                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fill: chart.axis, fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip {...chart.tooltip} cursor={{ fill: chart.grid }} formatter={(v: number, _n, p) => [`${v}% (${p.payload.done} из ${p.payload.total})`, 'Выполнено']} />
                    <Bar dataKey="value" fill={chart.ok} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Section>

            {sel && <HabitCalendar habit={sel} month={month} setMonth={setMonth} onToggle={(d) => toggle(sel, d)} />}
          </div>

          {data.settings.mode === 'advanced' && <Section title="Статистика по привычкам">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {habits.map((h) => {
                const misses = habitMisses(h, 30);
                return (
                  <div key={h.id} className="rounded-xl border border-ink-100 p-4 dark:border-ink-800">
                    <p className="flex items-center gap-2 font-semibold"><span className="h-3 w-3 rounded-full" style={{ background: h.color }} />{h.title}</p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div><p className="num font-display text-lg font-semibold">{habitRate(h, addDays(t, -6), t)}%</p><p className="text-[11px] text-ink-500">7 дней</p></div>
                      <div><p className="num font-display text-lg font-semibold">{habitRate(h, mFrom, mTo)}%</p><p className="text-[11px] text-ink-500">Этот месяц</p></div>
                      <div><p className="num font-display text-lg font-semibold">{habitBestStreak(h)}</p><p className="text-[11px] text-ink-500">Рекорд, дн.</p></div>
                    </div>
                    <p className="mt-3 text-xs font-semibold text-ink-500">Пропуски за 30 дней: {misses.length}</p>
                    {misses.length > 0 && <p className="mt-1 line-clamp-2 text-xs text-ink-400">{misses.slice(0, 10).map((d) => formatDate(d, data.settings.dateFormat).slice(0, 5)).join(', ')}{misses.length > 10 && '…'}</p>}
                  </div>
                );
              })}
            </div>
          </Section>}
        </div>
      )}
      {draft && <HabitModal key={draft.id} initial={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}

function HabitCalendar({ habit: h, month, setMonth, onToggle }: { habit: Habit; month: string; setMonth: (m: string) => void; onToggle: (d: string) => void }) {
  const { data } = useStore();
  const ws = data.settings.weekStart;
  const d = fromISO(month);
  const grid = monthGrid(d.getFullYear(), d.getMonth(), ws);
  const [from, to] = monthRange(d.getFullYear(), d.getMonth());
  const t = today();
  return (
    <Section title={`Календарь: ${h.title}`} action={
      <div className="flex items-center gap-1">
        <button className="icon-btn h-8 w-8" onClick={() => setMonth(addMonths(month, -1))} aria-label="Предыдущий месяц"><ChevronLeft size={16} /></button>
        <span className="w-28 text-center text-sm font-semibold">{MONTHS[d.getMonth()]} {d.getFullYear()}</span>
        <button className="icon-btn h-8 w-8" onClick={() => setMonth(addMonths(month, 1))} aria-label="Следующий месяц"><ChevronRight size={16} /></button>
      </div>
    }>
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdayHeaders(ws).map((w) => <span key={w} className="text-[11px] font-bold text-ink-400">{w}</span>)}
        {grid.map((day) => {
          const inM = day >= from && day <= to;
          const done = !!h.log[day];
          return (
            <button key={day} disabled={day > t || !inM} onClick={() => onToggle(day)}
              className={cx('num aspect-square rounded-lg text-xs font-semibold transition', !inM && 'invisible', done ? 'text-white' : 'bg-ink-50 hover:bg-ink-100 dark:bg-ink-850 dark:hover:bg-ink-800', day > t && 'opacity-40', day === t && !done && 'ring-2 ring-brand-500')}
              style={done ? { background: h.color } : undefined} aria-label={`${formatDate(day)}: ${done ? 'выполнено' : 'нет отметки'}`}>
              {fromISO(day).getDate()}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-ink-500">Выполнение за месяц: <b className="num">{habitRate(h, from, to)}%</b> · Текущая серия: <b className="num">{habitStreak(h)}</b> дн.</p>
    </Section>
  );
}

function HabitModal({ initial, onClose }: { initial: Habit; onClose: () => void }) {
  const { data, upsert, remove, archive, toast } = useStore();
  const confirm = useConfirm();
  const [h, setH] = useState(initial);
  const exists = data.habits.some((x) => x.id === h.id);
  const save = () => {
    if (!h.title.trim()) return;
    upsert('habits', { ...h, title: h.title.trim(), weeklyTarget: Math.min(7, Math.max(1, h.weeklyTarget || 7)) });
    toast(exists ? 'Привычка сохранена' : 'Привычка добавлена');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={exists ? 'Привычка' : 'Новая привычка'} size="sm" footer={<>
      {exists && <div className="mr-auto flex gap-1">
        <button className="icon-btn hover:text-rose-600" aria-label="Удалить" title="Удалить" onClick={async () => { if (await confirm({ title: 'Удалить привычку?', text: 'Вся история отметок будет удалена.', danger: true, confirmLabel: 'Удалить' })) { remove('habits', h.id); onClose(); } }}><Trash2 size={17} /></button>
        <button className="icon-btn" aria-label="В архив" title="В архив" onClick={() => { archive('habits', h.id); toast('Привычка перемещена в архив'); onClose(); }}><Archive size={17} /></button>
      </div>}
      <button className="btn-secondary" onClick={onClose}>Отмена</button>
      <button className="btn-primary" disabled={!h.title.trim()} onClick={save}>Сохранить</button>
    </>}>
      <div className="space-y-4">
        <Field label="Название" htmlFor="h-t">
          <input id="h-t" className="input" list="habit-ex" value={h.title} onChange={(e) => setH({ ...h, title: e.target.value })} placeholder="Например: Читать книги" />
          <datalist id="habit-ex">{EXAMPLES.map((e) => <option key={e} value={e} />)}</datalist>
        </Field>
        <Field label="Цвет">
          <div className="flex flex-wrap gap-2">{HABIT_COLORS.map((c) => <button key={c} type="button" onClick={() => setH({ ...h, color: c })} className={cx('h-8 w-8 rounded-full transition', h.color === c && 'ring-2 ring-offset-2 ring-ink-900 dark:ring-white dark:ring-offset-ink-900')} style={{ background: c }} aria-label={`Цвет ${c}`} />)}</div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Цель в неделю, раз" htmlFor="h-w"><input id="h-w" type="number" min={1} max={7} className="input" value={h.weeklyTarget} onChange={(e) => setH({ ...h, weeklyTarget: Number(e.target.value) })} /></Field>
          <Field label="Напоминание" htmlFor="h-r"><input id="h-r" type="time" className="input" value={h.remindTime} onChange={(e) => setH({ ...h, remindTime: e.target.value })} /></Field>
        </div>
      </div>
    </Modal>
  );
}
