import { CURRENCY_SYMBOL } from './labels';
import type { AppData, Currency, Goal, Habit, ISODate, Project, Settings, Stage, Task, Transaction } from './types';
import { addDays, diffDays, fromISO, startOfWeek, today } from './date';

export const uid = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const nowISO = () => new Date().toISOString();

export const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n));
export const pct = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);

/** Прогресс по этапам: 4 этапа, 2 выполнено = 50%. */
export function stageProgress(stages: Stage[]): number {
  return pct(stages.filter((s) => s.status === 'done').length, stages.length);
}

export function currentStage(stages: Stage[]): Stage | undefined {
  return stages.find((s) => s.status === 'in_progress') ?? stages.find((s) => s.status !== 'done');
}

export function nextStage(stages: Stage[]): Stage | undefined {
  const cur = currentStage(stages);
  if (!cur) return undefined;
  const idx = stages.indexOf(cur);
  return stages.slice(idx + 1).find((s) => s.status !== 'done');
}

/** Прогресс задачи: завершена — 100%; иначе этапы + подзадачи. */
export function taskProgress(t: Task): number {
  if (t.status === 'done') return 100;
  const parts = t.stages.length + t.subtasks.length;
  if (!parts) return t.status === 'review' ? 75 : t.status === 'in_progress' ? 50 : 0;
  const done = t.stages.filter((s) => s.status === 'done').length + t.subtasks.filter((s) => s.done).length;
  return pct(done, parts);
}

export function goalProgress(g: Goal, tasks: Task[]): number {
  if (g.completedAt) return 100;
  const linked = tasks.filter((t) => t.goalId === g.id);
  const parts = g.stages.length + linked.length;
  if (!parts) return 0;
  const done = g.stages.filter((s) => s.status === 'done').length + linked.filter((t) => t.status === 'done').length;
  return pct(done, parts);
}

export function projectProgress(p: Project, tasks: Task[]): number {
  if (p.status === 'done') return 100;
  const linked = tasks.filter((t) => t.projectId === p.id);
  const parts = p.stages.length + linked.length;
  if (!parts) return 0;
  const done = p.stages.filter((s) => s.status === 'done').length + linked.filter((t) => t.status === 'done').length;
  return pct(done, parts);
}

export const isOverdue = (t: Task, ref: ISODate = today()) => !!t.date && t.date < ref && t.status !== 'done';

/** Продуктивность за день — доля выполненных задач с этой датой. */
export function dayProductivity(tasks: Task[], day: ISODate) {
  const list = tasks.filter((t) => t.date === day);
  const done = list.filter((t) => t.status === 'done').length;
  return { total: list.length, done, value: pct(done, list.length) };
}

export function rangeProductivity(tasks: Task[], from: ISODate, to: ISODate) {
  const list = tasks.filter((t) => t.date && t.date >= from && t.date <= to);
  const done = list.filter((t) => t.status === 'done').length;
  return { total: list.length, done, value: pct(done, list.length) };
}

export function productivitySeries(tasks: Task[], days: number, end: ISODate = today()) {
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(end, i - days + 1);
    const p = dayProductivity(tasks, d);
    return { date: d, ...p };
  });
}

// ---------- привычки ----------
export function habitStreak(h: Habit, ref: ISODate = today()): number {
  let n = 0;
  let d = h.log[ref] ? ref : addDays(ref, -1); // сегодня ещё можно отметить
  while (h.log[d]) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function habitBestStreak(h: Habit): number {
  const days = Object.keys(h.log).filter((k) => h.log[k]).sort();
  let best = 0;
  let cur = 0;
  let prev = '';
  for (const d of days) {
    cur = prev && diffDays(d, prev) === 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}

export function habitRate(h: Habit, from: ISODate, to: ISODate): number {
  const start = h.createdAt.slice(0, 10) > from ? h.createdAt.slice(0, 10) : from;
  const end = to > today() ? today() : to;
  if (start > end) return 0;
  const total = diffDays(end, start) + 1;
  let done = 0;
  for (let i = 0; i < total; i++) if (h.log[addDays(start, i)]) done++;
  return pct(done, total);
}

export function habitWeekCount(h: Habit, ref: ISODate, weekStart: 0 | 1): number {
  const s = startOfWeek(ref, weekStart);
  let n = 0;
  for (let i = 0; i < 7; i++) if (h.log[addDays(s, i)]) n++;
  return n;
}

export function habitMisses(h: Habit, days = 30): ISODate[] {
  const created = h.createdAt.slice(0, 10);
  const res: ISODate[] = [];
  for (let i = 1; i <= days; i++) {
    const d = addDays(today(), -i);
    if (d < created) break;
    if (!h.log[d]) res.push(d);
  }
  return res;
}

// ---------- финансы ----------
export function convert(amount: number, from: Currency, to: Currency, rates: Settings['rates']): number {
  if (from === to) return amount;
  const inKgs = amount * (rates[from] || 1);
  return inKgs / (rates[to] || 1);
}

export function formatMoney(amount: number, currency: Currency): string {
  const s = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(amount);
  return currency === 'KGS' ? `${s} сом` : currency === 'USD' ? `$${s}` : `${s} ${CURRENCY_SYMBOL[currency]}`;
}

/** Суммы по каждой валюте отдельно — без смешивания. */
export function totalsByCurrency(list: Transaction[]) {
  const map = new Map<Currency, { income: number; expense: number }>();
  for (const t of list) {
    const r = map.get(t.currency) ?? { income: 0, expense: 0 };
    r[t.type] += t.amount;
    map.set(t.currency, r);
  }
  return map;
}

/** Суммы, приведённые к основной валюте по курсам, введённым вручную. */
export function totalsConverted(list: Transaction[], to: Currency, rates: Settings['rates']) {
  let income = 0;
  let expense = 0;
  for (const t of list) {
    const v = convert(t.amount, t.currency, to, rates);
    if (t.type === 'income') income += v;
    else expense += v;
  }
  return { income, expense, balance: income - expense };
}

export function monthKey(d: ISODate) {
  return d.slice(0, 7);
}

export function monthRange(year: number, month: number): [ISODate, ISODate] {
  const from = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const last = new Date(year, month + 1, 0).getDate();
  return [from, `${year}-${String(month + 1).padStart(2, '0')}-${String(last).padStart(2, '0')}`];
}

export function isActive<T extends { archived?: boolean }>(x: T) {
  return !x.archived;
}

export function weekdayIndex(d: ISODate) {
  return fromISO(d).getDay();
}

export function countAll(data: AppData) {
  return {
    tasks: data.tasks.length,
    goals: data.goals.length,
    habits: data.habits.length,
    projects: data.projects.length,
    transactions: data.transactions.length,
    savings: data.savings.length,
    notes: data.notes.length,
    events: data.events.length,
    employees: data.employees.length,
    purchases: data.purchases.length,
    orders: data.orders.length,
  };
}
