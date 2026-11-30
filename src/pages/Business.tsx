import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Briefcase, CalendarClock, CheckSquare, ClipboardList, FolderKanban, Pencil, Plus, ShoppingCart, Target, Trash2, TrendingUp, Users, Wallet,
} from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { useTaskEditor } from '@/components/TaskForm';
import { TaskRow } from '@/components/TaskRow';
import { DemoBadge, EmptyState, Field, Modal, PageHeader, Progress, Section, StatCard, Tabs, cx, useConfirm } from '@/components/ui';
import { useChartTheme } from '@/components/charts';
import { ProjectCard, ProjectModal, newProject } from './Projects';
import { GoalModal, newGoal } from './Goals';
import { FinancePage } from './Finance';
import { CURRENCIES, EMPLOYEE_STATUS, ORDER_STATUS, PURCHASE_STATUS } from '@/lib/labels';
import { formatMoney, goalProgress, nowISO, totalsConverted, uid, monthRange } from '@/lib/calc';
import { MONTHS_SHORT, addMonths, diffDays, formatDate, fromISO, relativeDay, today } from '@/lib/date';
import type { Currency, Employee, EmployeeStatus, Goal, Order, OrderStatus, Project, Purchase, PurchaseStatus } from '@/lib/types';

type Tab = 'overview' | 'projects' | 'tasks' | 'goals' | 'finance' | 'purchases' | 'orders' | 'team' | 'deadlines';

export function BusinessPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  return (
    <div>
      <PageHeader title="Бизнес" subtitle="Личная система учёта бизнеса: проекты, задачи, финансы, закупки, заказы и команда" />
      <div className="-mx-4 mb-6 overflow-x-auto px-4">
        <Tabs value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} items={[
          { value: 'overview', label: 'Обзор' }, { value: 'projects', label: 'Проекты' }, { value: 'tasks', label: 'Рабочие задачи' },
          { value: 'goals', label: 'Бизнес-цели' }, { value: 'finance', label: 'Финансы' }, { value: 'purchases', label: 'Закупки' },
          { value: 'orders', label: 'Заказы' }, { value: 'team', label: 'Сотрудники' }, { value: 'deadlines', label: 'Сроки' },
        ]} />
      </div>
      {tab === 'overview' && <Overview go={(t) => setParams({ tab: t })} />}
      {tab === 'projects' && <BizProjects />}
      {tab === 'tasks' && <BizTasks />}
      {tab === 'goals' && <BizGoals />}
      {tab === 'finance' && <FinancePage businessOnly />}
      {tab === 'purchases' && <Purchases />}
      {tab === 'orders' && <Orders />}
      {tab === 'team' && <Team />}
      {tab === 'deadlines' && <Deadlines />}
    </div>
  );
}

function Overview({ go }: { go: (t: Tab) => void }) {
  const { data } = useStore();
  const chart = useChartTheme();
  const s = data.settings;
  const t = today();
  const d = fromISO(t);
  const [from, to] = monthRange(d.getFullYear(), d.getMonth());
  const tx = data.transactions.filter((x) => x.business && !x.archived);
  const month = totalsConverted(tx.filter((x) => x.date >= from && x.date <= to), s.currency, s.rates);
  const orders = data.orders.filter((o) => !o.archived);
  const activeOrders = orders.filter((o) => o.status === 'new' || o.status === 'in_progress' || o.status === 'ready');
  const tasks = data.tasks.filter((x) => x.business && !x.archived);
  const projects = data.projects.filter((p) => p.business && !p.archived);

  const series = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const m = fromISO(addMonths(t, i - 5));
    const [a, b] = monthRange(m.getFullYear(), m.getMonth());
    const r = totalsConverted(tx.filter((x) => x.date >= a && x.date <= b), s.currency, s.rates);
    const ord = orders.filter((o) => o.date >= a && o.date <= b && o.status !== 'cancelled').length;
    return { name: MONTHS_SHORT[m.getMonth()], Прибыль: Math.round(r.balance), Заказы: ord };
  }), [tx, orders, t, s.currency, s.rates]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button onClick={() => go('finance')} className="text-left"><StatCard icon={TrendingUp} label="Выручка за месяц" value={formatMoney(Math.round(month.income), s.currency)} tone="ok" hint={`Расходы: ${formatMoney(Math.round(month.expense), s.currency)}`} /></button>
        <button onClick={() => go('finance')} className="text-left"><StatCard icon={Wallet} label="Прибыль за месяц" value={formatMoney(Math.round(month.balance), s.currency)} tone={month.balance >= 0 ? 'sky' : 'danger'} /></button>
        <button onClick={() => go('orders')} className="text-left"><StatCard icon={ClipboardList} label="Активные заказы" value={activeOrders.length} tone="warn" hint={`Всего заказов: ${orders.length}`} /></button>
        <button onClick={() => go('team')} className="text-left"><StatCard icon={Users} label="Сотрудники" value={data.employees.filter((e) => !e.archived && e.status === 'active').length} hint={`Всего: ${data.employees.filter((e) => !e.archived).length}`} /></button>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Section title={`Прибыль по месяцам, ${s.currency}`}>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={series} margin={{ left: 0, right: 6, top: 6 }}>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: chart.axis, fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: chart.axis, fontSize: 11 }} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => new Intl.NumberFormat('ru-RU', { notation: 'compact' }).format(v)} />
                <Tooltip {...chart.tooltip} cursor={{ fill: chart.grid }} formatter={(v: number, n: string) => (n === 'Прибыль' ? formatMoney(v, s.currency) : v)} />
                <Bar dataKey="Прибыль" radius={[6, 6, 0, 0]} fill={chart.brand} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title="Статистика бизнеса">
          <ul className="space-y-3 text-sm">
            <Row label="Бизнес-проекты в работе" value={projects.filter((p) => p.status !== 'done').length} onClick={() => go('projects')} />
            <Row label="Завершённые проекты" value={projects.filter((p) => p.status === 'done').length} onClick={() => go('projects')} />
            <Row label="Рабочие задачи открыты" value={tasks.filter((x) => x.status !== 'done').length} onClick={() => go('tasks')} />
            <Row label="Просроченные рабочие задачи" value={tasks.filter((x) => x.status !== 'done' && x.date && x.date < t).length} onClick={() => go('tasks')} danger />
            <Row label="Бизнес-цели" value={data.goals.filter((g) => !g.archived && (g.business || g.category === 'business')).length} onClick={() => go('goals')} />
            <Row label="Закупки в ожидании" value={data.purchases.filter((p) => !p.archived && (p.status === 'planned' || p.status === 'ordered')).length} onClick={() => go('purchases')} />
            <Row label="Средний чек заказа" value={orders.length ? formatMoney(Math.round(orders.filter((o) => o.currency === s.currency).reduce((a, o) => a + o.amount, 0) / Math.max(1, orders.filter((o) => o.currency === s.currency).length)), s.currency) : '—'} onClick={() => go('orders')} />
          </ul>
        </Section>
      </div>
      <Section title="Карточки бизнес-проектов" action={<button className="text-sm font-semibold text-brand-600 dark:text-brand-300" onClick={() => go('projects')}>Все проекты</button>}>
        {projects.length === 0 ? <p className="text-sm text-ink-500">Бизнес-проектов пока нет.</p> : <BizProjectCards projects={projects.slice(0, 6)} />}
      </Section>
    </div>
  );
}

function Row({ label, value, onClick, danger }: { label: string; value: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <li><button className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-0.5 text-left hover:bg-ink-50 dark:hover:bg-ink-850" onClick={onClick}>
      <span className="text-ink-600 dark:text-ink-300">{label}</span><span className={cx('num font-semibold', danger && Number(value) > 0 && 'text-rose-600')}>{value}</span>
    </button></li>
  );
}

function BizProjectCards({ projects }: { projects: Project[] }) {
  const [draft, setDraft] = useState<Project | null>(null);
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{projects.map((p) => <ProjectCard key={p.id} project={p} onOpen={() => setDraft(structuredClone(p))} />)}</div>
      {draft && <ProjectModal key={draft.id} initial={draft} onClose={() => setDraft(null)} />}
    </>
  );
}

function BizProjects() {
  const { data } = useStore();
  const [draft, setDraft] = useState<Project | null>(null);
  const projects = data.projects.filter((p) => p.business && !p.archived);
  return (
    <div>
      <div className="mb-4 flex justify-end"><button className="btn-primary" onClick={() => setDraft(newProject({ business: true, category: 'Бизнес' }))}><Plus size={16} />Бизнес-проект</button></div>
      {projects.length === 0 ? <EmptyState icon={FolderKanban} title="Бизнес-проектов нет" text="Каждый бизнес-проект получает свою карточку с этапами, задачами и прогрессом." /> : <BizProjectCards projects={projects} />}
      {draft && <ProjectModal key={draft.id} initial={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}

function BizTasks() {
  const { data } = useStore();
  const openTask = useTaskEditor();
  const [emp, setEmp] = useState('all');
  const tasks = data.tasks.filter((x) => x.business && !x.archived && (emp === 'all' || (emp === 'me' ? !x.assigneeId : x.assigneeId === emp)))
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.date || '9999').localeCompare(b.date || '9999'));
  return (
    <div className="card p-3">
      <div className="mb-2 flex flex-wrap gap-2 p-1">
        <select className="input !w-auto" value={emp} onChange={(e) => setEmp(e.target.value)} aria-label="Исполнитель">
          <option value="all">Все исполнители</option><option value="me">Мои задачи</option>
          {data.employees.filter((e) => !e.archived).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <button className="btn-primary ml-auto" onClick={() => openTask({ business: true, category: 'Бизнес' })}><Plus size={16} />Рабочая задача</button>
      </div>
      {tasks.length === 0 ? <EmptyState icon={CheckSquare} title="Рабочих задач нет" text="Отметьте у задачи «Рабочая задача бизнеса» или создайте её здесь." /> : (
        <div className="divide-y divide-ink-100 dark:divide-ink-800">{tasks.map((x) => {
          const a = data.employees.find((e) => e.id === x.assigneeId);
          return <div key={x.id} className="flex items-center"><div className="min-w-0 flex-1"><TaskRow task={x} /></div>{a && <span className="hidden shrink-0 pr-3 text-xs font-semibold text-ink-500 sm:block">{a.name}</span>}</div>;
        })}</div>
      )}
    </div>
  );
}

function BizGoals() {
  const { data } = useStore();
  const [draft, setDraft] = useState<Goal | null>(null);
  const goals = data.goals.filter((g) => !g.archived && (g.business || g.category === 'business'));
  return (
    <div>
      <div className="mb-4 flex justify-end"><button className="btn-primary" onClick={() => setDraft(newGoal({ category: 'business', business: true, horizon: 'medium' }))}><Plus size={16} />Бизнес-цель</button></div>
      {goals.length === 0 ? <EmptyState icon={Target} title="Бизнес-целей нет" text="Например: выручка 1 000 000 сом в месяц, 100 постоянных клиентов." /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((g) => { const p = goalProgress(g, data.tasks); return (
            <button key={g.id} className="card space-y-3 p-5 text-left hover:shadow-pop" onClick={() => setDraft(structuredClone(g))}>
              <p className="flex items-center gap-2 font-semibold">{g.title}<DemoBadge show={g.demo} /></p>
              {(g.targetResult || g.currentResult) && <p className="text-xs text-ink-500">{g.currentResult || '—'} → {g.targetResult || '—'}</p>}
              <div className="flex items-center gap-2"><Progress value={p} size="sm" /><span className="num text-xs font-bold">{p}%</span></div>
              {g.deadline && <p className="text-xs text-ink-500">Дедлайн: {formatDate(g.deadline, data.settings.dateFormat)}</p>}
            </button>
          ); })}
        </div>
      )}
      {draft && <GoalModal key={draft.id} initial={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}

// ---------- закупки ----------
function Purchases() {
  const { data, upsert, remove, patch, toast } = useStore();
  const confirm = useConfirm();
  const s = data.settings;
  const [draft, setDraft] = useState<Purchase | null>(null);
  const [st, setSt] = useState<PurchaseStatus | 'all'>('all');
  const list = data.purchases.filter((p) => !p.archived && (st === 'all' || p.status === st)).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const planned = data.purchases.filter((p) => !p.archived && p.status !== 'received' && p.status !== 'cancelled');
  const sum = new Map<Currency, number>();
  planned.forEach((p) => sum.set(p.currency, (sum.get(p.currency) ?? 0) + p.amount));
  const blank = (): Purchase => ({ id: uid(), createdAt: nowISO(), updatedAt: nowISO(), title: '', supplier: '', quantity: 1, amount: 0, currency: s.currency, date: today(), status: 'planned' });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input !w-auto" value={st} onChange={(e) => setSt(e.target.value as typeof st)} aria-label="Статус"><option value="all">Все статусы</option>{Object.entries(PURCHASE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <p className="text-sm text-ink-500">Запланировано к оплате: {sum.size ? Array.from(sum).map(([c, v]) => formatMoney(v, c)).join(' + ') : '—'}</p>
        <button className="btn-primary ml-auto" onClick={() => setDraft(blank())}><Plus size={16} />Закупка</button>
      </div>
      {list.length === 0 ? <EmptyState icon={ShoppingCart} title="Закупок нет" text="Планируйте закупки товаров и материалов: поставщик, количество, сумма и дата." /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-ink-100 text-left text-xs font-bold text-ink-500 dark:border-ink-800"><th className="p-3">Наименование</th><th className="p-3">Поставщик</th><th className="p-3 text-right">Кол-во</th><th className="p-3 text-right">Сумма</th><th className="p-3">Дата</th><th className="p-3">Статус</th><th className="p-3" /></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id} className="border-b border-ink-100 last:border-0 dark:border-ink-800">
                <td className="p-3 font-semibold">{p.title}</td><td className="p-3 text-ink-600 dark:text-ink-300">{p.supplier || '—'}</td>
                <td className="num p-3 text-right">{p.quantity}</td><td className="num p-3 text-right font-semibold">{formatMoney(p.amount, p.currency)}</td>
                <td className="num p-3">{formatDate(p.date, s.dateFormat)}</td>
                <td className="p-3"><select className="rounded-lg border border-ink-200 bg-transparent px-2 py-1 text-xs dark:border-ink-700" value={p.status} onChange={(e) => patch('purchases', p.id, { status: e.target.value as PurchaseStatus })} aria-label="Статус закупки">{Object.entries(PURCHASE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                <td className="whitespace-nowrap p-3 text-right">
                  <button className="icon-btn h-8 w-8" onClick={() => setDraft(structuredClone(p))} aria-label="Редактировать"><Pencil size={15} /></button>
                  <button className="icon-btn h-8 w-8 hover:text-rose-600" onClick={async () => { if (await confirm({ title: 'Удалить закупку?', danger: true, confirmLabel: 'Удалить' })) remove('purchases', p.id); }} aria-label="Удалить"><Trash2 size={15} /></button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {draft && (
        <Modal open onClose={() => setDraft(null)} title="Закупка" size="sm" footer={<>
          <button className="btn-secondary" onClick={() => setDraft(null)}>Отмена</button>
          <button className="btn-primary" disabled={!draft.title.trim()} onClick={() => { upsert('purchases', { ...draft, title: draft.title.trim() }); toast('Закупка сохранена'); setDraft(null); }}>Сохранить</button>
        </>}>
          <div className="space-y-3">
            <Field label="Наименование" htmlFor="pu-t"><input id="pu-t" className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <Field label="Поставщик" htmlFor="pu-s"><input id="pu-s" className="input" value={draft.supplier} onChange={(e) => setDraft({ ...draft, supplier: e.target.value })} /></Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Количество" htmlFor="pu-q"><input id="pu-q" type="number" min={0} className="input" value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: Number(e.target.value) })} /></Field>
              <Field label="Сумма" htmlFor="pu-a"><input id="pu-a" type="number" min={0} className="input" value={draft.amount || ''} onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) })} /></Field>
              <Field label="Валюта" htmlFor="pu-c"><select id="pu-c" className="input" value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Дата" htmlFor="pu-d"><input id="pu-d" type="date" className="input" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></Field>
              <Field label="Статус" htmlFor="pu-st"><select id="pu-st" className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as PurchaseStatus })}>{Object.entries(PURCHASE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------- заказы ----------
const ORDER_STYLE: Record<OrderStatus, string> = {
  new: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300', in_progress: 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200',
  ready: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300', delivered: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  cancelled: 'bg-ink-100 text-ink-500 dark:bg-ink-800 dark:text-ink-400',
};

function Orders() {
  const { data, upsert, remove, patch, toast } = useStore();
  const confirm = useConfirm();
  const s = data.settings;
  const [draft, setDraft] = useState<Order | null>(null);
  const [st, setSt] = useState<OrderStatus | 'active' | 'all'>('active');
  const t = today();
  const list = data.orders.filter((o) => !o.archived && (st === 'all' || (st === 'active' ? !['delivered', 'cancelled'].includes(o.status) : o.status === st)))
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  const blank = (): Order => ({ id: uid(), createdAt: nowISO(), updatedAt: nowISO(), client: '', title: '', amount: 0, currency: s.currency, date: t, deadline: '', status: 'new' });

  const save = (o: Order) => {
    const prev = data.orders.find((x) => x.id === o.id);
    upsert('orders', o);
    toast('Заказ сохранён');
    if (o.status === 'delivered' && prev?.status !== 'delivered' && o.amount > 0) offerIncome(o);
  };
  const offerIncome = (o: Order) => toast('Заказ выдан. Записать оплату в доходы бизнеса?', 'info', {
    label: 'Записать', run: () => {
      upsert('transactions', { id: uid(), createdAt: nowISO(), updatedAt: nowISO(), type: 'income', title: `Заказ: ${o.title || o.client}`, amount: o.amount, currency: o.currency, date: today(), category: 'Бизнес', business: true });
      toast('Доход записан');
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input !w-auto" value={st} onChange={(e) => setSt(e.target.value as typeof st)} aria-label="Статус"><option value="active">Активные</option><option value="all">Все</option>{Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-primary ml-auto" onClick={() => setDraft(blank())}><Plus size={16} />Заказ</button>
      </div>
      {list.length === 0 ? <EmptyState icon={ClipboardList} title="Заказов нет" text="Контролируйте заказы клиентов: сумма, срок, статус выполнения." /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((o) => {
            const late = o.deadline && o.deadline < t && !['delivered', 'cancelled'].includes(o.status);
            return (
              <div key={o.id} className="card space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="truncate font-semibold">{o.title || 'Заказ'}</p><p className="text-xs text-ink-500">{o.client || 'Клиент не указан'}</p></div>
                  <span className={cx('chip', ORDER_STYLE[o.status])}>{ORDER_STATUS[o.status]}</span>
                </div>
                <p className="num font-display text-lg font-semibold">{formatMoney(o.amount, o.currency)}</p>
                <p className={cx('text-xs', late ? 'font-semibold text-rose-600' : 'text-ink-500')}>Принят {formatDate(o.date, s.dateFormat)}{o.deadline && ` · срок ${formatDate(o.deadline, s.dateFormat)}`}{late && ' · просрочен'}</p>
                <div className="flex items-center gap-1 pt-1">
                  <select className="flex-1 rounded-lg border border-ink-200 bg-transparent px-2 py-1 text-xs dark:border-ink-700" value={o.status} onChange={(e) => { const ns = e.target.value as OrderStatus; patch('orders', o.id, { status: ns }); if (ns === 'delivered' && o.status !== 'delivered' && o.amount > 0) offerIncome(o); }} aria-label="Статус заказа">
                    {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <button className="icon-btn h-8 w-8" onClick={() => setDraft(structuredClone(o))} aria-label="Редактировать"><Pencil size={15} /></button>
                  <button className="icon-btn h-8 w-8 hover:text-rose-600" onClick={async () => { if (await confirm({ title: 'Удалить заказ?', danger: true, confirmLabel: 'Удалить' })) remove('orders', o.id); }} aria-label="Удалить"><Trash2 size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {draft && (
        <Modal open onClose={() => setDraft(null)} title="Заказ" size="sm" footer={<>
          <button className="btn-secondary" onClick={() => setDraft(null)}>Отмена</button>
          <button className="btn-primary" disabled={!draft.title.trim() && !draft.client.trim()} onClick={() => { save({ ...draft, title: draft.title.trim(), client: draft.client.trim() }); setDraft(null); }}>Сохранить</button>
        </>}>
          <div className="space-y-3">
            <Field label="Что заказано" htmlFor="or-t"><input id="or-t" className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <Field label="Клиент" htmlFor="or-c"><input id="or-c" className="input" value={draft.client} onChange={(e) => setDraft({ ...draft, client: e.target.value })} /></Field>
            <div className="grid grid-cols-[1fr_100px] gap-2">
              <Field label="Сумма" htmlFor="or-a"><input id="or-a" type="number" min={0} className="input" value={draft.amount || ''} onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) })} /></Field>
              <Field label="Валюта" htmlFor="or-cu"><select id="or-cu" className="input" value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Дата заказа" htmlFor="or-d"><input id="or-d" type="date" className="input" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></Field>
              <Field label="Срок выполнения" htmlFor="or-dl"><input id="or-dl" type="date" className="input" value={draft.deadline} onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} /></Field>
            </div>
            <Field label="Статус" htmlFor="or-s"><select id="or-s" className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as OrderStatus })}>{Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------- сотрудники ----------
function Team() {
  const { data, upsert, remove, toast } = useStore();
  const openTask = useTaskEditor();
  const confirm = useConfirm();
  const [draft, setDraft] = useState<Employee | null>(null);
  const list = data.employees.filter((e) => !e.archived);
  const blank = (): Employee => ({ id: uid(), createdAt: nowISO(), updatedAt: nowISO(), name: '', position: '', status: 'active', phone: '' });
  const ST: Record<EmployeeStatus, string> = { active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300', vacation: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300', sick: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300', inactive: 'bg-ink-100 text-ink-500 dark:bg-ink-800 dark:text-ink-400' };
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><button className="btn-primary" onClick={() => setDraft(blank())}><Plus size={16} />Сотрудник</button></div>
      {list.length === 0 ? <EmptyState icon={Users} title="Список сотрудников пуст" text="Добавьте сотрудников, чтобы назначать им рабочие задачи." /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => {
            const tasks = data.tasks.filter((x) => x.assigneeId === e.id && !x.archived);
            const open = tasks.filter((x) => x.status !== 'done');
            return (
              <div key={e.id} className="card space-y-3 p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-200">{e.name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold">{e.name}<DemoBadge show={e.demo} /></p>
                    <p className="text-xs text-ink-500">{e.position || 'Должность не указана'}</p>
                    {e.phone && <p className="num select-all text-xs text-ink-500">{e.phone}</p>}
                  </div>
                  <span className={cx('chip', ST[e.status])}>{EMPLOYEE_STATUS[e.status]}</span>
                </div>
                <div>
                  <p className="mb-1 text-xs font-semibold text-ink-500">Назначенные задачи: {open.length} открыто, {tasks.length - open.length} выполнено</p>
                  <ul className="space-y-1 text-sm">{open.slice(0, 3).map((x) => <li key={x.id}><button className="w-full truncate text-left hover:text-brand-600" onClick={() => openTask({ id: x.id })}>• {x.title}{x.date && <span className="text-xs text-ink-400"> · {relativeDay(x.date)}</span>}</button></li>)}</ul>
                </div>
                <div className="flex gap-1">
                  <button className="btn-secondary flex-1 !py-1.5 text-xs" onClick={() => openTask({ assigneeId: e.id, business: true, category: 'Бизнес' })}><Plus size={14} />Задача</button>
                  <button className="icon-btn h-9 w-9" onClick={() => setDraft(structuredClone(e))} aria-label="Редактировать"><Pencil size={15} /></button>
                  <button className="icon-btn h-9 w-9 hover:text-rose-600" onClick={async () => { if (await confirm({ title: `Удалить сотрудника «${e.name}»?`, text: 'Назначенные задачи останутся без исполнителя.', danger: true, confirmLabel: 'Удалить' })) remove('employees', e.id); }} aria-label="Удалить"><Trash2 size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {draft && (
        <Modal open onClose={() => setDraft(null)} title="Сотрудник" size="sm" footer={<>
          <button className="btn-secondary" onClick={() => setDraft(null)}>Отмена</button>
          <button className="btn-primary" disabled={!draft.name.trim()} onClick={() => { upsert('employees', { ...draft, name: draft.name.trim() }); toast('Сотрудник сохранён'); setDraft(null); }}>Сохранить</button>
        </>}>
          <div className="space-y-3">
            <Field label="Имя" htmlFor="em-n"><input id="em-n" className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
            <Field label="Должность" htmlFor="em-p"><input id="em-p" className="input" value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value })} /></Field>
            <Field label="Телефон" htmlFor="em-ph"><input id="em-ph" className="input" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="+996 …" /></Field>
            <Field label="Статус" htmlFor="em-s"><select id="em-s" className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as EmployeeStatus })}>{Object.entries(EMPLOYEE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------- сроки ----------
function Deadlines() {
  const { data } = useStore();
  const openTask = useTaskEditor();
  const s = data.settings;
  const t = today();
  const items = [
    ...data.tasks.filter((x) => x.business && !x.archived && x.status !== 'done' && x.date).map((x) => ({ id: x.id, title: x.title, date: x.date, kind: 'Задача', task: true })),
    ...data.projects.filter((p) => p.business && !p.archived && p.status !== 'done' && p.deadline).map((p) => ({ id: p.id, title: p.title, date: p.deadline, kind: 'Проект', task: false })),
    ...data.orders.filter((o) => !o.archived && o.deadline && !['delivered', 'cancelled'].includes(o.status)).map((o) => ({ id: o.id, title: `${o.title} — ${o.client}`, date: o.deadline, kind: 'Заказ', task: false })),
    ...data.purchases.filter((p) => !p.archived && p.date && (p.status === 'planned' || p.status === 'ordered')).map((p) => ({ id: p.id, title: p.title, date: p.date, kind: 'Закупка', task: false })),
    ...data.goals.filter((g) => !g.archived && !g.completedAt && g.deadline && (g.business || g.category === 'business')).map((g) => ({ id: g.id, title: g.title, date: g.deadline, kind: 'Цель', task: false })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  if (!items.length) return <EmptyState icon={CalendarClock} title="Рабочих сроков нет" text="Здесь собираются сроки бизнес-задач, проектов, заказов, закупок и целей." />;
  return (
    <div className="card divide-y divide-ink-100 dark:divide-ink-800">
      {items.map((x) => {
        const n = diffDays(x.date, t);
        const row = (
          <div className="flex items-center gap-3 px-4 py-3">
            <span className={cx('num w-24 shrink-0 text-sm font-semibold', n < 0 ? 'text-rose-600' : n <= 2 ? 'text-amber-600' : '')}>{formatDate(x.date, s.dateFormat)}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{x.title}</p><p className="text-xs text-ink-500">{x.kind} · {n < 0 ? `просрочено на ${-n} дн.` : relativeDay(x.date)}</p></div>
            <Briefcase size={15} className="shrink-0 text-ink-300" />
          </div>
        );
        return x.task ? <button key={x.kind + x.id} className="block w-full text-left hover:bg-ink-50 dark:hover:bg-ink-850" onClick={() => openTask({ id: x.id })}>{row}</button> : <div key={x.kind + x.id}>{row}</div>;
      })}
    </div>
  );
}
