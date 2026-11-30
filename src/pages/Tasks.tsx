import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownUp, CalendarClock, CheckSquare, Download, Filter, Plus, Search, X } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Hint, HINTS } from '@/components/Hint';
import { useTaskEditor } from '@/components/TaskForm';
import { TaskRow } from '@/components/TaskRow';
import { EmptyState, PageHeader, StatCard, cx } from '@/components/ui';
import { PRIORITY, PRIORITY_ORDER, TASK_STATUS } from '@/lib/labels';
import { isOverdue } from '@/lib/calc';
import { addDays, startOfWeek, today } from '@/lib/date';
import { exportTasksCSV } from '@/lib/export';
import type { Priority, Task, TaskStatus } from '@/lib/types';
import { AlertTriangle, CheckCircle2, Loader, ListTodo } from 'lucide-react';

type Period = 'all' | 'today' | 'tomorrow' | 'week' | 'overdue' | 'nodate' | 'upcoming';
type Sort = 'date' | 'priority' | 'created' | 'title' | 'status';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'all', label: 'Все' }, { value: 'today', label: 'Сегодня' }, { value: 'tomorrow', label: 'Завтра' },
  { value: 'week', label: 'Эта неделя' }, { value: 'upcoming', label: 'Предстоящие' }, { value: 'overdue', label: 'Просроченные' }, { value: 'nodate', label: 'Без даты' },
];

export function TasksPage() {
  const { data, patch, set, toast } = useStore();
  const openTask = useTaskEditor();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const period = (params.get('filter') as Period) || 'all';
  const [status, setStatus] = useState<TaskStatus | 'all' | 'open'>('open');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<Sort>('date');
  const [quick, setQuick] = useState('');
  const t = today();
  const advanced = data.settings.mode === 'advanced';
  // ярлык «Новая задача» на значке приложения
  useEffect(() => {
    if (params.get('new')) { openTask(); setParams({}, { replace: true }); }
  }, [params, openTask, setParams]);

  const tasks = data.tasks.filter((x) => !x.archived);
  const categories = Array.from(new Set(tasks.map((x) => x.category).filter(Boolean))).sort();
  const overdueList = tasks.filter((x) => isOverdue(x, t));

  const list = useMemo(() => {
    const ws = startOfWeek(t, data.settings.weekStart);
    const we = addDays(ws, 6);
    const s = q.trim().toLowerCase();
    const res = tasks.filter((x) => {
      if (s && ![x.title, x.description, x.notes, x.category, ...x.subtasks.map((y) => y.title)].some((f) => f?.toLowerCase().includes(s))) return false;
      if (status === 'open' && x.status === 'done') return false;
      if (status !== 'all' && status !== 'open' && x.status !== status) return false;
      if (priority !== 'all' && x.priority !== priority) return false;
      if (category !== 'all' && x.category !== category) return false;
      switch (period) {
        case 'today': return x.date === t;
        case 'tomorrow': return x.date === addDays(t, 1);
        case 'week': return !!x.date && x.date >= ws && x.date <= we;
        case 'upcoming': return !!x.date && x.date > t;
        case 'overdue': return isOverdue(x, t);
        case 'nodate': return !x.date;
        default: return true;
      }
    });
    const cmp: Record<Sort, (a: Task, b: Task) => number> = {
      date: (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.startTime || '99').localeCompare(b.startTime || '99'),
      priority: (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority],
      created: (a, b) => b.createdAt.localeCompare(a.createdAt),
      title: (a, b) => a.title.localeCompare(b.title, 'ru'),
      status: (a, b) => Object.keys(TASK_STATUS).indexOf(a.status) - Object.keys(TASK_STATUS).indexOf(b.status),
    };
    return res.sort(cmp[sort]);
  }, [tasks, q, status, priority, category, period, sort, t, data.settings.weekStart]);

  const addQuick = () => {
    if (!quick.trim()) return;
    openTask({ title: quick.trim(), date: period === 'nodate' ? '' : period === 'tomorrow' ? addDays(t, 1) : t });
    setQuick('');
  };

  const moveOverdue = () => {
    const ids = new Set(overdueList.map((x) => x.id));
    set((d) => ({ ...d, tasks: d.tasks.map((x) => (ids.has(x.id) ? { ...x, date: t, updatedAt: new Date().toISOString() } : x)) }));
    toast(`Перенесено на сегодня: ${ids.size}`);
  };

  const filtersActive = q || status !== 'open' || priority !== 'all' || category !== 'all' || period !== 'all';
  const reset = () => { setQ(''); setStatus('open'); setPriority('all'); setCategory('all'); setParams({}); };

  return (
    <div>
      <PageHeader title="Мои задачи" subtitle="Создавайте, фильтруйте, переносите и отмечайте выполнение" actions={<>
        {advanced && <button className="btn-secondary" onClick={() => { exportTasksCSV(data); toast('Файл CSV с задачами сохранён'); }}><Download size={16} />CSV</button>}
        <button className="btn-primary" onClick={() => openTask()}><Plus size={16} />Новая задача</button>
      </>} />
      <Hint id="tasks" {...HINTS.tasks} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={ListTodo} label="Всего активных" value={tasks.filter((x) => x.status !== 'done').length} />
        <StatCard icon={Loader} label="В работе" value={tasks.filter((x) => x.status === 'in_progress').length} tone="sky" />
        <StatCard icon={CheckCircle2} label="Завершено" value={tasks.filter((x) => x.status === 'done').length} tone="ok" />
        <StatCard icon={AlertTriangle} label="Просрочено" value={overdueList.length} tone={overdueList.length ? 'danger' : 'ok'} />
      </div>

      <div className="card mb-4 space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input className="input !pl-9" placeholder="Поиск по задачам" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск по задачам" />
          </div>
          <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Статус">
            <option value="open">Незавершённые</option>
            <option value="all">Все статусы</option>
            {Object.entries(TASK_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {advanced && (<>
          <select className="input !w-auto" value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)} aria-label="Приоритет">
            <option value="all">Любой приоритет</option>
            {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="input !w-auto" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Категория">
            <option value="all">Все категории</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="relative">
            <ArrowDownUp size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <select className="input !w-auto !pl-8" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Сортировка">
              <option value="date">По дате</option><option value="priority">По приоритету</option><option value="status">По статусу</option>
              <option value="created">Сначала новые</option><option value="title">По названию</option>
            </select>
          </div>
          </>)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter size={14} className="mr-1 text-ink-400" />
          {PERIODS.map((p) => (
            <button key={p.value} onClick={() => setParams(p.value === 'all' ? {} : { filter: p.value })}
              className={cx('rounded-full px-3 py-1 text-xs font-semibold transition', period === p.value ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-300 dark:hover:bg-ink-700')}>
              {p.label}{p.value === 'overdue' && overdueList.length > 0 && ` · ${overdueList.length}`}
            </button>
          ))}
          {filtersActive && <button className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-ink-500 hover:text-ink-800" onClick={reset}><X size={13} />Сбросить фильтры</button>}
        </div>
      </div>

      {period === 'overdue' && overdueList.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm dark:border-rose-500/20 dark:bg-rose-500/10">
          <span className="font-semibold text-rose-700 dark:text-rose-300">Просроченных задач: {overdueList.length}</span>
          <button className="btn-secondary !py-1.5" onClick={moveOverdue}><CalendarClock size={15} />Перенести все на сегодня</button>
        </div>
      )}

      <div className="card p-2 sm:p-3">
        <div className="flex gap-2 p-1 pb-3">
          <input className="input" placeholder="Быстро добавить задачу и нажать Enter" value={quick} onChange={(e) => setQuick(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addQuick()} aria-label="Быстрое добавление задачи" />
          <button className="btn-secondary" onClick={addQuick} aria-label="Добавить"><Plus size={16} /></button>
        </div>
        {list.length === 0 ? (
          <EmptyState icon={CheckSquare} title={filtersActive ? 'По этим фильтрам задач нет' : 'Задач пока нет'} text={filtersActive ? 'Измените фильтры или сбросьте их.' : 'Создайте первую задачу — с датой, временем, приоритетом и подзадачами.'}
            action={filtersActive ? <button className="btn-secondary" onClick={reset}>Сбросить фильтры</button> : <button className="btn-primary" onClick={() => openTask()}><Plus size={16} />Новая задача</button>} />
        ) : (
          <div className="divide-y divide-ink-100 dark:divide-ink-800">
            {list.map((x) => (
              <div key={x.id} className="flex items-center gap-1 py-0.5">
                <div className="min-w-0 flex-1"><TaskRow task={x} /></div>
                {x.status !== 'done' && (
                  <div className="no-print hidden shrink-0 items-center gap-1 pr-2 md:flex">
                    <select className="rounded-lg border border-ink-200 bg-transparent px-2 py-1 text-xs dark:border-ink-700" value={x.status} onChange={(e) => patch('tasks', x.id, { status: e.target.value as TaskStatus })} aria-label="Статус задачи">
                      {Object.entries(TASK_STATUS).filter(([k]) => k !== 'done').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <button className="icon-btn h-8 w-8" title="Перенести на завтра" aria-label="Перенести на завтра" onClick={() => { patch('tasks', x.id, { date: addDays(x.date && x.date > t ? x.date : t, 1) }); toast('Задача перенесена на следующий день'); }}><CalendarClock size={15} /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="px-3 pb-1 pt-3 text-xs text-ink-500">Показано задач: {list.length}</p>
      </div>
    </div>
  );
}
