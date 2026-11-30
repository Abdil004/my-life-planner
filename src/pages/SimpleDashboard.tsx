import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronDown, ListTodo, Plus, Target } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { useTaskEditor } from '@/components/TaskForm';
import { TaskRow } from '@/components/TaskRow';
import { EmptyState, Progress, Ring, cx } from '@/components/ui';
import { Hint, HINTS } from '@/components/Hint';
import { goalProgress, isOverdue } from '@/lib/calc';
import { formatDate, greeting, longDate, today } from '@/lib/date';

/** Главная в простом режиме: приветствие, прогресс дня, задачи на сегодня, ближайшие цели и две главные кнопки. */
export function SimpleDashboard() {
  const { data } = useStore();
  const openTask = useTaskEditor();
  const [showDone, setShowDone] = useState(false);
  const s = data.settings;
  const t = today();
  const tasks = data.tasks.filter((x) => !x.archived);
  const todayTasks = tasks.filter((x) => x.date === t).sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'));
  const open = todayTasks.filter((x) => x.status !== 'done');
  const done = todayTasks.filter((x) => x.status === 'done');
  const overdue = tasks.filter((x) => isOverdue(x, t));
  const progress = todayTasks.length ? Math.round((done.length / todayTasks.length) * 100) : 0;
  const goals = data.goals.filter((g) => !g.archived && !g.completedAt)
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')).slice(0, 3);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <p className="text-sm font-semibold text-ink-500">{longDate(t)}</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{greeting()}{s.name ? `, ${s.name.split(' ')[0]}` : ''}!</h1>
      </div>
      <Hint id="home" {...HINTS.home} />

      <div className="grid grid-cols-2 gap-3">
        <button className="btn-primary !py-4 !text-base" onClick={() => openTask({ date: t })}><Plus size={20} />Добавить задачу</button>
        <Link to="/goals?new=1" className="btn-secondary !py-4 !text-base"><Target size={20} />Создать цель</Link>
      </div>

      <section className="card flex items-center gap-5 p-5">
        <Ring value={progress} size={84} stroke={8} />
        <div className="min-w-0">
          <p className="font-display text-base font-semibold">Прогресс за день</p>
          <p className="mt-1 text-sm text-ink-500">
            {todayTasks.length === 0 ? 'На сегодня задач нет.' : progress === 100 ? 'Все задачи на сегодня выполнены. Отличная работа!' : `Выполнено ${done.length} из ${todayTasks.length}. Осталось: ${open.length}.`}
          </p>
        </div>
      </section>

      {overdue.length > 0 && (
        <Link to="/tasks?filter=overdue" className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertTriangle size={18} />Просроченных задач: {overdue.length}. Нажмите, чтобы перенести или выполнить.
        </Link>
      )}

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">Задачи на сегодня</h2>
          <Link to="/tasks" className="text-sm font-semibold text-brand-600 dark:text-brand-300">Все задачи</Link>
        </div>
        {todayTasks.length === 0 ? (
          <EmptyState icon={ListTodo} title="Пока пусто" text="Добавьте то, что хотите сделать сегодня. Это займёт несколько секунд." action={<button className="btn-primary" onClick={() => openTask({ date: t })}><Plus size={16} />Добавить задачу</button>} />
        ) : (
          <>
            <div className="-mx-3">{open.map((x) => <TaskRow key={x.id} task={x} showDate={false} compact />)}</div>
            {open.length === 0 && <p className="flex items-center gap-2 py-2 text-sm font-semibold text-emerald-600"><CheckCircle2 size={18} />Всё сделано!</p>}
            {done.length > 0 && (
              <div className="mt-3 border-t border-ink-100 pt-3 dark:border-ink-800">
                <button className="flex w-full items-center gap-2 text-sm font-semibold text-ink-500" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
                  <CheckCircle2 size={16} className="text-emerald-500" />Выполненные · {done.length}
                  <ChevronDown size={16} className={cx('ml-auto transition', showDone && 'rotate-180')} />
                </button>
                {showDone && <div className="-mx-3 mt-1">{done.map((x) => <TaskRow key={x.id} task={x} showDate={false} compact />)}</div>}
              </div>
            )}
          </>
        )}
      </section>

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">Ближайшие цели</h2>
          <Link to="/goals" className="text-sm font-semibold text-brand-600 dark:text-brand-300">Все цели</Link>
        </div>
        {goals.length === 0 ? (
          <p className="text-sm text-ink-500">Целей пока нет. <Link to="/goals?new=1" className="font-semibold text-brand-600 dark:text-brand-300">Поставить первую цель</Link></p>
        ) : (
          <ul className="space-y-4">
            {goals.map((g) => {
              const p = goalProgress(g, data.tasks);
              return (
                <li key={g.id}>
                  <Link to={`/goals?open=${g.id}`} className="block">
                    <div className="mb-1.5 flex items-baseline justify-between gap-3"><p className="truncate text-sm font-semibold">{g.title}</p><span className="num shrink-0 text-xs font-bold">{p}%</span></div>
                    <Progress value={p} tone={p === 100 ? 'ok' : 'brand'} size="sm" />
                    {g.deadline && <p className="mt-1 text-xs text-ink-500">Срок: {formatDate(g.deadline, s.dateFormat)}</p>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
