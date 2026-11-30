import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CheckCircle2, ListTodo, Loader, Printer, Target, Trophy, Zap } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Hint, HINTS } from '@/components/Hint';
import { PageHeader, Section, StatCard, Tabs } from '@/components/ui';
import { useChartTheme } from '@/components/charts';
import { CHART_COLORS, PRIORITY } from '@/lib/labels';
import { formatMoney, goalProgress, habitRate, isOverdue, monthRange, pct, totalsConverted } from '@/lib/calc';
import { MONTHS_SHORT, addDays, diffDays, formatDate, fromISO, shortDay, startOfWeek, today } from '@/lib/date';
import type { Priority } from '@/lib/types';

type Period = 'today' | 'week' | 'month' | 'year' | 'custom';

export function AnalyticsPage() {
  const { data } = useStore();
  const chart = useChartTheme();
  const s = data.settings;
  const t = today();
  const adv = s.mode === 'advanced';
  const [period, setPeriod] = useState<Period>('month');
  const [custom, setCustom] = useState({ from: addDays(t, -29), to: t });

  const [from, to] = useMemo<[string, string]>(() => {
    const d = fromISO(t);
    switch (period) {
      case 'today': return [t, t];
      case 'week': { const a = startOfWeek(t, s.weekStart); return [a, addDays(a, 6)]; }
      case 'month': return monthRange(d.getFullYear(), d.getMonth());
      case 'year': return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`];
      default: return custom.from <= custom.to ? [custom.from, custom.to] : [custom.to, custom.from];
    }
  }, [period, custom, t, s.weekStart]);

  const tasks = data.tasks.filter((x) => x.date && x.date >= from && x.date <= to);
  const done = tasks.filter((x) => x.status === 'done').length;
  const inWork = tasks.filter((x) => x.status === 'in_progress' || x.status === 'review').length;
  const overdue = tasks.filter((x) => isOverdue(x, t)).length;
  const goals = data.goals.filter((g) => !g.archived || g.completedAt);
  const activeGoals = goals.filter((g) => !g.completedAt && !g.archived).length;
  const completedGoals = data.goals.filter((g) => g.completedAt && g.completedAt.slice(0, 10) >= from && g.completedAt.slice(0, 10) <= to).length;
  const days = diffDays(to, from) + 1;

  const prodSeries = useMemo(() => {
    if (days > 62) {
      const y0 = fromISO(from);
      const n = (fromISO(to).getFullYear() - y0.getFullYear()) * 12 + fromISO(to).getMonth() - y0.getMonth() + 1;
      return Array.from({ length: n }, (_, i) => {
        const m = new Date(y0.getFullYear(), y0.getMonth() + i, 1);
        const [a, b] = monthRange(m.getFullYear(), m.getMonth());
        const l = tasks.filter((x) => x.date >= a && x.date <= b);
        const dn = l.filter((x) => x.status === 'done').length;
        return { label: `${MONTHS_SHORT[m.getMonth()]}${n > 12 ? ` ${String(m.getFullYear()).slice(2)}` : ''}`, value: l.length ? pct(dn, l.length) : null, done: dn, total: l.length };
      });
    }
    return Array.from({ length: days }, (_, i) => {
      const d = addDays(from, i);
      const l = tasks.filter((x) => x.date === d);
      const dn = l.filter((x) => x.status === 'done').length;
      return { label: shortDay(d), value: l.length ? pct(dn, l.length) : null, done: dn, total: l.length };
    });
  }, [tasks, from, to, days]);

  const byCategory = useMemo(() => {
    const m = new Map<string, { total: number; done: number }>();
    tasks.forEach((x) => { const r = m.get(x.category || 'Без категории') ?? { total: 0, done: 0 }; r.total++; if (x.status === 'done') r.done++; m.set(x.category || 'Без категории', r); });
    return Array.from(m, ([name, v]) => ({ name, value: v.total, done: v.done })).sort((a, b) => b.value - a.value);
  }, [tasks]);

  const byPriority = (['urgent', 'high', 'medium', 'low'] as Priority[]).map((p) => {
    const l = tasks.filter((x) => x.priority === p);
    return { name: PRIORITY[p], Всего: l.length, Выполнено: l.filter((x) => x.status === 'done').length };
  });

  const goalBars = data.goals.filter((g) => !g.archived).map((g) => ({ name: g.title.length > 22 ? g.title.slice(0, 22) + '…' : g.title, value: goalProgress(g, data.tasks) })).slice(0, 10);
  const habitBars = data.habits.filter((h) => !h.archived).map((h) => ({ name: h.title, value: habitRate(h, from, to), color: h.color }));

  const tx = data.transactions.filter((x) => !x.archived && x.date >= from && x.date <= to);
  const fin = totalsConverted(tx, s.currency, s.rates);
  const finSeries = useMemo(() => {
    if (days > 62) {
      return prodSeries.map((_, i) => {
        const y0 = fromISO(from);
        const m = new Date(y0.getFullYear(), y0.getMonth() + i, 1);
        const [a, b] = monthRange(m.getFullYear(), m.getMonth());
        const r = totalsConverted(tx.filter((x) => x.date >= a && x.date <= b), s.currency, s.rates);
        return { label: MONTHS_SHORT[m.getMonth()], Доходы: Math.round(r.income), Расходы: Math.round(r.expense) };
      });
    }
    const step = days > 14 ? 7 : 1;
    const res = [];
    for (let i = 0; i < days; i += step) {
      const a = addDays(from, i);
      const b = addDays(from, Math.min(days - 1, i + step - 1));
      const r = totalsConverted(tx.filter((x) => x.date >= a && x.date <= b), s.currency, s.rates);
      res.push({ label: step === 1 ? shortDay(a) : `${shortDay(a)}`, Доходы: Math.round(r.income), Расходы: Math.round(r.expense) });
    }
    return res;
  }, [tx, from, days, prodSeries, s.currency, s.rates]);

  const axis = { tick: { fill: chart.axis, fontSize: 11 }, tickLine: false, axisLine: false } as const;
  const compact = (v: number) => new Intl.NumberFormat('ru-RU', { notation: 'compact' }).format(v);

  return (
    <div>
      <PageHeader title="Статистика" subtitle={`Период: ${formatDate(from, s.dateFormat)} — ${formatDate(to, s.dateFormat)}`} actions={
        <button className="btn-secondary" onClick={() => window.print()}><Printer size={16} />Печать отчёта</button>
      } />
      <Hint id="stats" {...HINTS.stats} />
      <div className="print-only mb-4"><h2 className="text-lg font-bold">Отчёт MY LIFE PLANNER PRO{s.name ? ` — ${s.name}` : ''}</h2></div>
      <div className="no-print mb-6 flex flex-wrap items-center gap-3">
        <Tabs value={period} onChange={setPeriod} items={[{ value: 'today', label: 'Сегодня' }, { value: 'week', label: 'Неделя' }, { value: 'month', label: 'Месяц' }, { value: 'year', label: 'Год' }, { value: 'custom', label: 'Период' }]} />
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <input type="date" className="input !w-auto" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} aria-label="С даты" />
            <span className="text-ink-400">—</span>
            <input type="date" className="input !w-auto" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} aria-label="По дату" />
          </div>
        )}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard icon={ListTodo} label="Всего задач" value={tasks.length} />
        <StatCard icon={CheckCircle2} label="Выполнено" value={done} tone="ok" />
        {adv && <StatCard icon={Loader} label="В работе" value={inWork} tone="sky" />}
        <StatCard icon={AlertTriangle} label="Просрочено" value={overdue} tone={overdue ? 'danger' : 'ok'} />
        {adv && <StatCard icon={Target} label="Активные цели" value={activeGoals} />}
        {adv && <StatCard icon={Trophy} label="Завершено целей" value={completedGoals} tone="ok" hint="за период" />}
        <StatCard icon={Zap} label="Продуктивность" value={`${pct(done, tasks.length)}%`} tone="warn" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title={days > 62 ? 'Продуктивность по месяцам, %' : 'Продуктивность по дням, %'}>
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={prodSeries} margin={{ left: -20, right: 14, top: 6 }}>
                <defs><linearGradient id="anProd" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={chart.brand} stopOpacity={0.35} /><stop offset="100%" stopColor={chart.brand} stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={16} />
                <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} {...axis} />
                <Tooltip {...chart.tooltip} formatter={(v: number, _n, p) => [p.payload.total ? `${v}% (${p.payload.done} из ${p.payload.total})` : 'нет задач', 'Выполнено']} />
                <Area type="monotone" dataKey="value" stroke={chart.brand} strokeWidth={2} fill="url(#anProd)" connectNulls dot={{ r: 3, fill: chart.brand, strokeWidth: 0 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Section>

        {adv && (
        <Section title={`Доходы и расходы, ${s.currency}`}>
          <div className="mb-2 flex flex-wrap gap-4 text-sm">
            <span>Доходы: <b className="num text-emerald-600">{formatMoney(Math.round(fin.income), s.currency)}</b></span>
            <span>Расходы: <b className="num text-rose-600">{formatMoney(Math.round(fin.expense), s.currency)}</b></span>
            <span>Итог: <b className="num">{formatMoney(Math.round(fin.balance), s.currency)}</b></span>
          </div>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={finSeries} margin={{ left: 0, right: 6, top: 6 }}>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={12} />
                <YAxis {...axis} width={44} tickFormatter={compact} />
                <Tooltip {...chart.tooltip} cursor={{ fill: chart.grid }} formatter={(v: number) => formatMoney(v, s.currency)} />
                <Legend wrapperStyle={{ fontSize: 12, color: chart.axis }} />
                <Bar dataKey="Доходы" fill={chart.ok} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Расходы" fill={chart.danger} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        )}

        {adv && (
        <Section title="Задачи по категориям">
          {byCategory.length === 0 ? <p className="text-sm text-ink-500">Нет задач за выбранный период.</p> : (
            <div className="grid items-center gap-4 sm:grid-cols-2">
              <div className="h-52">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2} stroke="none">
                      {byCategory.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip {...chart.tooltip} formatter={(v: number, n: string) => [`${v} задач`, n]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-1.5 text-sm">
                {byCategory.map((c, i) => <li key={c.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} /><span className="min-w-0 flex-1 truncate">{c.name}</span><span className="num text-ink-500">{c.done}/{c.value}</span></li>)}
              </ul>
            </div>
          )}
        </Section>
        )}

        {adv && (
        <Section title="Задачи по приоритетам">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={byPriority} margin={{ left: -20, right: 6, top: 6 }}>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis dataKey="name" {...axis} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip {...chart.tooltip} cursor={{ fill: chart.grid }} />
                <Legend wrapperStyle={{ fontSize: 12, color: chart.axis }} />
                <Bar dataKey="Всего" fill={chart.dark ? '#3f4560' : '#c0c5d6'} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Выполнено" fill={chart.brand} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        )}

        <Section title="Выполнение целей, %">
          {goalBars.length === 0 ? <p className="text-sm text-ink-500">Целей нет.</p> : (
            <div style={{ height: Math.max(120, goalBars.length * 36) }}>
              <ResponsiveContainer>
                <BarChart data={goalBars} layout="vertical" margin={{ left: 0, right: 24, top: 0 }}>
                  <CartesianGrid stroke={chart.grid} horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} {...axis} />
                  <YAxis type="category" dataKey="name" width={150} {...axis} />
                  <Tooltip {...chart.tooltip} cursor={{ fill: chart.grid }} formatter={(v: number) => [`${v}%`, 'Прогресс']} />
                  <Bar dataKey="value" fill={chart.brand} radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>

        <Section title="Привычки: выполнение за период, %">
          {habitBars.length === 0 ? <p className="text-sm text-ink-500">Привычек нет.</p> : (
            <div style={{ height: Math.max(120, habitBars.length * 36) }}>
              <ResponsiveContainer>
                <BarChart data={habitBars} layout="vertical" margin={{ left: 0, right: 24, top: 0 }}>
                  <CartesianGrid stroke={chart.grid} horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} {...axis} />
                  <YAxis type="category" dataKey="name" width={150} {...axis} />
                  <Tooltip {...chart.tooltip} cursor={{ fill: chart.grid }} formatter={(v: number) => [`${v}%`, 'Выполнено']} />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={16}>{habitBars.map((h, i) => <Cell key={i} fill={h.color} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
