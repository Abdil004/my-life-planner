import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Download, Pencil, PiggyBank, Plus, Scale, Search, Trash2, Wallet } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Hint, HINTS } from '@/components/Hint';
import { DemoBadge, EmptyState, Field, Modal, PageHeader, Progress, Section, StatCard, Tabs, cx, useConfirm } from '@/components/ui';
import { useChartTheme } from '@/components/charts';
import { CHART_COLORS, CURRENCIES, CURRENCY_NAME, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/labels';
import { convert, formatMoney, monthRange, nowISO, totalsByCurrency, totalsConverted, uid } from '@/lib/calc';
import { MONTHS, MONTHS_SHORT, addMonths, diffDays, formatDate, fromISO, today } from '@/lib/date';
import { exportFinanceCSV } from '@/lib/export';
import type { Currency, SavingsGoal, Transaction } from '@/lib/types';

const newTx = (p: Partial<Transaction>): Transaction => ({
  id: uid(), createdAt: nowISO(), updatedAt: nowISO(), type: 'expense', title: '', amount: 0, currency: 'KGS', date: today(), category: 'Другое', ...p,
});

export function FinancePage({ businessOnly = false }: { businessOnly?: boolean }) {
  const { data, toast } = useStore();
  const s = data.settings;
  const [tab, setTab] = useState<'overview' | 'list' | 'savings' | 'rates'>('overview');
  const advanced = s.mode === 'advanced';
  const [month, setMonth] = useState(today());
  const [draft, setDraft] = useState<Transaction | null>(null);
  const d = fromISO(month);
  const [from, to] = monthRange(d.getFullYear(), d.getMonth());
  const all = data.transactions.filter((x) => !x.archived && (!businessOnly || x.business));
  const monthTx = all.filter((x) => x.date >= from && x.date <= to);

  return (
    <div>
      {!businessOnly && (
        <PageHeader title="Финансы" subtitle="Доходы, расходы, бюджет и накопления. Валюты не смешиваются без вашего курса" actions={<>
          {advanced && <button className="btn-secondary" onClick={() => { exportFinanceCSV(data); toast('Файл CSV с финансами сохранён'); }}><Download size={16} />CSV</button>}
          <button className="btn-secondary" onClick={() => setDraft(newTx({ type: 'income', currency: s.currency, category: 'Зарплата' }))}><ArrowDownLeft size={16} />Доход</button>
          <button className="btn-primary" onClick={() => setDraft(newTx({ type: 'expense', currency: s.currency, category: 'Продукты' }))}><ArrowUpRight size={16} />Расход</button>
        </>} />
      )}
      {!businessOnly && <Hint id="finance" {...HINTS.finance} />}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'overview', label: 'Обзор' }, { value: 'list', label: 'Операции' }, ...(!businessOnly ? [{ value: 'savings' as const, label: 'Накопления' }] : []), ...(!businessOnly && advanced ? [{ value: 'rates' as const, label: 'Курсы валют' }] : [])]} />
        <div className="flex items-center gap-1">
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Предыдущий месяц"><ChevronLeft size={18} /></button>
          <span className="w-36 text-center text-sm font-semibold">{MONTHS[d.getMonth()]} {d.getFullYear()}</span>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Следующий месяц"><ChevronRight size={18} /></button>
          {businessOnly && <button className="btn-primary ml-2 !py-1.5" onClick={() => setDraft(newTx({ business: true, currency: s.currency, category: 'Бизнес' }))}><Plus size={16} />Операция</button>}
        </div>
      </div>
      {tab === 'overview' && <Overview monthTx={monthTx} all={all} month={month} businessOnly={businessOnly} />}
      {tab === 'list' && <TxList list={monthTx} onEdit={(t) => setDraft(structuredClone(t))} onAdd={() => setDraft(newTx({ currency: s.currency, business: businessOnly }))} />}
      {tab === 'savings' && <Savings />}
      {tab === 'rates' && <Rates />}
      {draft && <TxModal key={draft.id} initial={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}

function Overview({ monthTx, all, month, businessOnly }: { monthTx: Transaction[]; all: Transaction[]; month: string; businessOnly: boolean }) {
  const { data } = useStore();
  const s = data.settings;
  const chart = useChartTheme();
  const byCur = totalsByCurrency(monthTx);
  const conv = totalsConverted(monthTx, s.currency, s.rates);
  const multi = byCur.size > 1 || (byCur.size === 1 && !byCur.has(s.currency));
  const savedTotal = data.savings.filter((x) => !x.archived).reduce((sum, g) => sum + convert(g.saved, g.currency, s.currency, s.rates), 0);

  const months = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const m = addMonths(month, i - 5);
    const dd = fromISO(m);
    const [a, b] = monthRange(dd.getFullYear(), dd.getMonth());
    const r = totalsConverted(all.filter((x) => x.date >= a && x.date <= b), s.currency, s.rates);
    return { name: MONTHS_SHORT[dd.getMonth()], Доходы: Math.round(r.income), Расходы: Math.round(r.expense) };
  }), [all, month, s.currency, s.rates]);

  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    monthTx.filter((x) => x.type === 'expense').forEach((x) => m.set(x.category, (m.get(x.category) ?? 0) + convert(x.amount, x.currency, s.currency, s.rates)));
    return Array.from(m, ([name, value]) => ({ name, value: Math.round(value) })).sort((a, b) => b.value - a.value);
  }, [monthTx, s.currency, s.rates]);

  const budget = s.monthlyBudget;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={ArrowDownLeft} label="Общий доход" value={formatMoney(Math.round(conv.income), s.currency)} tone="ok" hint={multi ? 'по вашим курсам' : undefined} />
        <StatCard icon={ArrowUpRight} label="Общие расходы" value={formatMoney(Math.round(conv.expense), s.currency)} tone="danger" hint={multi ? 'по вашим курсам' : undefined} />
        <StatCard icon={Scale} label="Остаток" value={formatMoney(Math.round(conv.balance), s.currency)} tone={conv.balance >= 0 ? 'sky' : 'danger'} />
        {businessOnly
          ? <StatCard icon={Wallet} label="Рентабельность" value={conv.income ? `${Math.round((conv.balance / conv.income) * 100)}%` : '—'} />
          : <StatCard icon={PiggyBank} label="Накопления" value={formatMoney(Math.round(savedTotal), s.currency)} hint={`Целей: ${data.savings.filter((x) => !x.archived).length}`} />}
      </div>

      {byCur.size > 0 && (
        <Section title="По валютам (без конвертации)">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from(byCur).map(([cur, v]) => (
              <div key={cur} className="rounded-xl border border-ink-100 p-3 dark:border-ink-800">
                <p className="text-xs font-bold text-ink-500">{CURRENCY_NAME[cur]}</p>
                <p className="num mt-1 text-sm">Доход: <b className="text-emerald-600">{formatMoney(v.income, cur)}</b></p>
                <p className="num text-sm">Расход: <b className="text-rose-600">{formatMoney(v.expense, cur)}</b></p>
                <p className="num text-sm">Итого: <b>{formatMoney(v.income - v.expense, cur)}</b></p>
              </div>
            ))}
          </div>
          {multi && <p className="mt-3 text-xs text-ink-500">Итоговые суммы выше пересчитаны в {CURRENCY_NAME[s.currency].toLowerCase()} по курсам, которые вы указали на вкладке «Курсы валют».</p>}
        </Section>
      )}

      {!businessOnly && (
        <Section title="Бюджет месяца">
          {budget > 0 ? (
            <div>
              <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><span>Потрачено <b className="num">{formatMoney(Math.round(conv.expense), s.currency)}</b> из <b className="num">{formatMoney(budget, s.currency)}</b></span>
                <span className={cx('num font-semibold', conv.expense > budget ? 'text-rose-600' : 'text-emerald-600')}>{conv.expense > budget ? `Превышение: ${formatMoney(Math.round(conv.expense - budget), s.currency)}` : `Осталось: ${formatMoney(Math.round(budget - conv.expense), s.currency)}`}</span></div>
              <Progress value={(conv.expense / budget) * 100} tone={conv.expense > budget ? 'danger' : conv.expense > budget * 0.8 ? 'warn' : 'ok'} />
            </div>
          ) : <BudgetForm />}
          {budget > 0 && <div className="mt-3"><BudgetForm compact /></div>}
        </Section>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Section title={`Доходы и расходы за 6 месяцев, ${CURRENCY_NAME[s.currency].toLowerCase()}`}>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={months} margin={{ left: 0, right: 6, top: 6 }}>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: chart.axis, fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: chart.axis, fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => new Intl.NumberFormat('ru-RU', { notation: 'compact' }).format(v)} width={48} />
                <Tooltip {...chart.tooltip} cursor={{ fill: chart.grid }} formatter={(v: number) => formatMoney(v, s.currency)} />
                <Legend wrapperStyle={{ fontSize: 12, color: chart.axis }} />
                <Bar dataKey="Доходы" fill={chart.ok} radius={[6, 6, 0, 0]} />
                <Bar dataKey="Расходы" fill={chart.danger} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title="Расходы по категориям">
          {byCat.length === 0 ? <p className="text-sm text-ink-500">В этом месяце расходов нет.</p> : (
            <>
              <div className="h-48">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={byCat} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={2} stroke="none">
                      {byCat.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip {...chart.tooltip} formatter={(v: number) => formatMoney(v, s.currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1.5 text-sm">
                {byCat.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} /><span className="flex-1">{c.name}</span><span className="num font-semibold">{formatMoney(c.value, s.currency)}</span></li>
                ))}
              </ul>
            </>
          )}
        </Section>
      </div>
    </div>
  );
}

function BudgetForm({ compact }: { compact?: boolean }) {
  const { data, updateSettings, toast } = useStore();
  const [v, setV] = useState(String(data.settings.monthlyBudget || ''));
  return (
    <div className={cx('flex flex-wrap items-end gap-2', !compact && 'max-w-md')}>
      <Field label={`Месячный бюджет расходов, ${CURRENCY_NAME[data.settings.currency].toLowerCase()}`} className="flex-1" htmlFor="budget">
        <input id="budget" type="number" min={0} className="input" value={v} onChange={(e) => setV(e.target.value)} placeholder="Например, 40000" />
      </Field>
      <button className="btn-secondary" onClick={() => { updateSettings({ monthlyBudget: Math.max(0, Number(v) || 0) }); toast('Бюджет сохранён'); }}>Сохранить</button>
    </div>
  );
}

function TxList({ list, onEdit, onAdd }: { list: Transaction[]; onEdit: (t: Transaction) => void; onAdd: () => void }) {
  const { data } = useStore();
  const [type, setType] = useState<'all' | 'income' | 'expense'>('all');
  const [cur, setCur] = useState<Currency | 'all'>('all');
  const [q, setQ] = useState('');
  const items = list.filter((x) => (type === 'all' || x.type === type) && (cur === 'all' || x.currency === cur) && (!q || `${x.title} ${x.category}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-[180px] flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" /><input className="input !pl-9" placeholder="Поиск операций" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск операций" /></div>
        <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Тип"><option value="all">Все операции</option><option value="income">Доходы</option><option value="expense">Расходы</option></select>
        <select className="input !w-auto" value={cur} onChange={(e) => setCur(e.target.value as typeof cur)} aria-label="Валюта"><option value="all">Все валюты</option>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        <button className="btn-primary" onClick={onAdd}><Plus size={16} />Операция</button>
      </div>
      {items.length === 0 ? <EmptyState icon={Wallet} title="Операций нет" text="Добавьте доходы и расходы за этот месяц." /> : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {items.map((x) => (
            <li key={x.id}>
              <button className="flex w-full items-center gap-3 px-1 py-3 text-left hover:bg-ink-50 dark:hover:bg-ink-850" onClick={() => onEdit(x)}>
                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', x.type === 'income' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10' : 'bg-rose-50 text-rose-600 dark:bg-rose-500/10')}>
                  {x.type === 'income' ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate text-sm font-semibold">{x.title}<DemoBadge show={x.demo} />{x.business && <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">Бизнес</span>}</p>
                  <p className="text-xs text-ink-500">{x.category} · {formatDate(x.date, data.settings.dateFormat)}</p>
                </div>
                <span className={cx('num shrink-0 font-semibold', x.type === 'income' ? 'text-emerald-600' : 'text-rose-600')}>{x.type === 'income' ? '+' : '−'}{formatMoney(x.amount, x.currency)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TxModal({ initial, onClose }: { initial: Transaction; onClose: () => void }) {
  const { data, upsert, remove, toast } = useStore();
  const confirm = useConfirm();
  const [t, setT] = useState(initial);
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const exists = data.transactions.some((x) => x.id === t.id);
  const cats = t.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const num = Number(amount.replace(',', '.'));
  const valid = t.title.trim() && num > 0 && t.date;
  const save = () => {
    if (!valid) return;
    upsert('transactions', { ...t, title: t.title.trim(), amount: Math.round(num * 100) / 100 });
    toast(exists ? 'Операция сохранена' : t.type === 'income' ? 'Доход добавлен' : 'Расход добавлен');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={exists ? 'Операция' : t.type === 'income' ? 'Новый доход' : 'Новый расход'} size="sm" footer={<>
      {exists && <button className="icon-btn mr-auto hover:text-rose-600" aria-label="Удалить" onClick={async () => { if (await confirm({ title: 'Удалить операцию?', danger: true, confirmLabel: 'Удалить' })) { remove('transactions', t.id); toast('Операция удалена'); onClose(); } }}><Trash2 size={17} /></button>}
      <button className="btn-secondary" onClick={onClose}>Отмена</button>
      <button className="btn-primary" disabled={!valid} onClick={save}>Сохранить</button>
    </>}>
      <div className="space-y-3">
        <Tabs value={t.type} onChange={(type) => setT({ ...t, type, category: type === 'income' ? 'Зарплата' : 'Продукты' })} items={[{ value: 'expense', label: 'Расход' }, { value: 'income', label: 'Доход' }]} />
        <Field label="Название" htmlFor="tx-t"><input id="tx-t" className="input" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} placeholder={t.type === 'income' ? 'Зарплата, оплата заказа…' : 'Продукты, такси…'} /></Field>
        <div className="grid grid-cols-[1fr_110px] gap-2">
          <Field label="Сумма" htmlFor="tx-a"><input id="tx-a" inputMode="decimal" className="input" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="0" /></Field>
          <Field label="Валюта" htmlFor="tx-c"><select id="tx-c" className="input" value={t.currency} onChange={(e) => setT({ ...t, currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Дата" htmlFor="tx-d"><input id="tx-d" type="date" className="input" value={t.date} onChange={(e) => setT({ ...t, date: e.target.value })} /></Field>
          <Field label="Категория" htmlFor="tx-cat">
            <input id="tx-cat" className="input" list="tx-cats" value={t.category} onChange={(e) => setT({ ...t, category: e.target.value })} />
            <datalist id="tx-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!t.business} onChange={(e) => setT({ ...t, business: e.target.checked })} />Операция бизнеса</label>
      </div>
    </Modal>
  );
}

function Savings() {
  const { data, upsert, patch, remove, toast } = useStore();
  const confirm = useConfirm();
  const s = data.settings;
  const [draft, setDraft] = useState<SavingsGoal | null>(null);
  const [dep, setDep] = useState<Record<string, string>>({});
  const list = data.savings.filter((x) => !x.archived);
  const newGoal = (): SavingsGoal => ({ id: uid(), createdAt: nowISO(), updatedAt: nowISO(), title: '', target: 0, saved: 0, currency: s.currency, deadline: '' });
  const deposit = (g: SavingsGoal, sign: 1 | -1) => {
    const v = Number((dep[g.id] || '').replace(',', '.'));
    if (!(v > 0)) return;
    const saved = Math.max(0, Math.round((g.saved + sign * v) * 100) / 100);
    patch('savings', g.id, { saved });
    setDep({ ...dep, [g.id]: '' });
    toast(sign > 0 ? `Пополнено: ${formatMoney(v, g.currency)}` : `Снято: ${formatMoney(v, g.currency)}`);
    if (saved >= g.target && g.saved < g.target) toast(`Цель «${g.title}» достигнута!`);
  };
  return (
    <div>
      <div className="mb-4 flex justify-end"><button className="btn-primary" onClick={() => setDraft(newGoal())}><Plus size={16} />Финансовая цель</button></div>
      {list.length === 0 ? <EmptyState icon={PiggyBank} title="Финансовых целей нет" text="Копите на важное: укажите сумму и дедлайн, пополняйте по мере накопления." /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((g) => {
            const p = Math.min(100, Math.round((g.saved / (g.target || 1)) * 100));
            const left = g.deadline ? diffDays(g.deadline, today()) : null;
            const perMonth = left && left > 0 && g.target > g.saved ? (g.target - g.saved) / Math.max(1, left / 30) : 0;
            return (
              <div key={g.id} className="card space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="flex items-center gap-2 font-semibold">{g.title}<DemoBadge show={g.demo} /></p>{g.deadline && <p className="text-xs text-ink-500">До {formatDate(g.deadline, s.dateFormat)}{left !== null && left >= 0 ? ` · ${left} дн.` : ' · срок прошёл'}</p>}</div>
                  <div className="flex">
                    <button className="icon-btn h-8 w-8" onClick={() => setDraft(structuredClone(g))} aria-label="Редактировать"><Pencil size={15} /></button>
                    <button className="icon-btn h-8 w-8 hover:text-rose-600" onClick={async () => { if (await confirm({ title: 'Удалить финансовую цель?', danger: true, confirmLabel: 'Удалить' })) remove('savings', g.id); }} aria-label="Удалить"><Trash2 size={15} /></button>
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-sm"><span className="num font-semibold">{formatMoney(g.saved, g.currency)}</span><span className="num text-ink-500">из {formatMoney(g.target, g.currency)}</span></div>
                  <Progress value={p} tone={p >= 100 ? 'ok' : 'brand'} />
                  <p className="num mt-1 text-xs text-ink-500">{p}% · осталось {formatMoney(Math.max(0, g.target - g.saved), g.currency)}{perMonth > 0 && ` · ≈ ${formatMoney(Math.ceil(perMonth), g.currency)} в месяц`}</p>
                </div>
                <div className="flex gap-2">
                  <input className="input" inputMode="decimal" placeholder="Сумма" value={dep[g.id] ?? ''} onChange={(e) => setDep({ ...dep, [g.id]: e.target.value.replace(/[^\d.,]/g, '') })} aria-label="Сумма пополнения" />
                  <button className="btn-secondary !px-3" onClick={() => deposit(g, 1)} aria-label="Пополнить">+</button>
                  <button className="btn-secondary !px-3" onClick={() => deposit(g, -1)} aria-label="Снять">−</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {draft && (
        <Modal open onClose={() => setDraft(null)} title={data.savings.some((x) => x.id === draft.id) ? 'Финансовая цель' : 'Новая финансовая цель'} size="sm" footer={<>
          <button className="btn-secondary" onClick={() => setDraft(null)}>Отмена</button>
          <button className="btn-primary" disabled={!draft.title.trim() || !(draft.target > 0)} onClick={() => { upsert('savings', { ...draft, title: draft.title.trim() }); toast('Финансовая цель сохранена'); setDraft(null); }}>Сохранить</button>
        </>}>
          <div className="space-y-3">
            <Field label="Название цели" htmlFor="sv-t"><input id="sv-t" className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Отпуск, машина, подушка безопасности…" /></Field>
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <Field label="Необходимая сумма" htmlFor="sv-a"><input id="sv-a" type="number" min={0} className="input" value={draft.target || ''} onChange={(e) => setDraft({ ...draft, target: Number(e.target.value) })} /></Field>
              <Field label="Валюта" htmlFor="sv-c"><select id="sv-c" className="input" value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Уже накоплено" htmlFor="sv-s"><input id="sv-s" type="number" min={0} className="input" value={draft.saved || ''} onChange={(e) => setDraft({ ...draft, saved: Number(e.target.value) })} /></Field>
              <Field label="Дедлайн" htmlFor="sv-d"><input id="sv-d" type="date" className="input" value={draft.deadline} onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} /></Field>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function Rates() {
  const { data, updateSettings, toast } = useStore();
  const [rates, setRates] = useState(data.settings.rates);
  const [calc, setCalc] = useState({ amount: '100', from: 'USD' as Currency, to: 'KGS' as Currency });
  const res = convert(Number(calc.amount) || 0, calc.from, calc.to, rates);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Курсы валют (вводятся вручную)">
        <p className="mb-4 text-sm text-ink-500">Приложение не использует платные сервисы курсов. Укажите, сколько сомов стоит 1 единица валюты. Курсы применяются только к итоговым суммам и графикам; сами операции хранятся в исходной валюте.</p>
        <div className="space-y-2">
          {CURRENCIES.filter((c) => c !== 'KGS').map((c) => (
            <div key={c} className="flex items-center gap-3">
              <span className="w-28 text-sm font-semibold">1 {c} =</span>
              <input type="number" min={0} step="0.0001" className="input" value={rates[c]} onChange={(e) => setRates({ ...rates, [c]: Number(e.target.value) })} aria-label={`Курс ${c}`} />
              <span className="text-sm text-ink-500">сом</span>
            </div>
          ))}
        </div>
        <button className="btn-primary mt-4" onClick={() => { if (Object.values(rates).some((v) => !(v > 0))) { toast('Курс должен быть больше нуля', 'error'); return; } updateSettings({ rates: { ...rates, KGS: 1 } }); toast('Курсы сохранены'); }}>Сохранить курсы</button>
      </Section>
      <Section title="Конвертер">
        <div className="grid grid-cols-[1fr_100px] gap-2">
          <input className="input" type="number" value={calc.amount} onChange={(e) => setCalc({ ...calc, amount: e.target.value })} aria-label="Сумма" />
          <select className="input" value={calc.from} onChange={(e) => setCalc({ ...calc, from: e.target.value as Currency })} aria-label="Из валюты">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <div className="mt-2 grid grid-cols-[1fr_100px] gap-2">
          <div className="input num flex items-center font-semibold">{new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(res)}</div>
          <select className="input" value={calc.to} onChange={(e) => setCalc({ ...calc, to: e.target.value as Currency })} aria-label="В валюту">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <p className="mt-3 text-xs text-ink-500">Расчёт по курсам слева (несохранённые изменения тоже учитываются).</p>
      </Section>
    </div>
  );
}
