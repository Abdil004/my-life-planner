import { AlarmClock, AlertCircle, Clock, Folder, ListChecks, Repeat, Target } from 'lucide-react';
import type { Task } from '@/lib/types';
import { PRIORITY, PRIORITY_STYLE, STATUS_STYLE, TASK_STATUS } from '@/lib/labels';
import { isOverdue, taskProgress } from '@/lib/calc';
import { formatDate, relativeDay } from '@/lib/date';
import { useStore } from '@/store/AppStore';
import { useTaskEditor } from './TaskForm';
import { Badge, Checkbox, DemoBadge, Progress, cx } from './ui';

export function TaskRow({ task, showDate = true, compact, draggable }: { task: Task; showDate?: boolean; compact?: boolean; draggable?: boolean }) {
  const { data, setTaskStatus, toast } = useStore();
  const open = useTaskEditor();
  const done = task.status === 'done';
  const overdue = isOverdue(task);
  const prog = taskProgress(task);
  const goal = task.goalId ? data.goals.find((g) => g.id === task.goalId) : undefined;
  const project = task.projectId ? data.projects.find((p) => p.id === task.projectId) : undefined;
  const subDone = task.subtasks.filter((s) => s.done).length;

  const toggle = () => {
    setTaskStatus(task.id, done ? 'todo' : 'done');
    if (!done) toast(task.repeat !== 'none' ? 'Выполнено. Следующее повторение создано' : 'Задача выполнена');
  };

  return (
    <div
      draggable={draggable}
      onDragStart={(e) => { e.dataTransfer.setData('text/task', task.id); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={() => open({ id: task.id })}
      onKeyDown={(e) => { if (e.key === 'Enter') open({ id: task.id }); }}
      tabIndex={0}
      role="button"
      aria-label={`Открыть задачу «${task.title}»`}
      className={cx('group flex cursor-pointer items-start gap-3 rounded-xl border border-transparent px-3 py-2.5 transition hover:border-ink-200 hover:bg-ink-50 dark:hover:border-ink-700 dark:hover:bg-ink-850',
        draggable && 'active:cursor-grabbing')}
    >
      <div className="pt-0.5"><Checkbox checked={done} onChange={toggle} label={done ? 'Отметить как невыполненную' : 'Отметить выполненной'} /></div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className={cx('break-words text-sm font-semibold', done && 'text-ink-400 line-through')}>{task.title}</p>
          <DemoBadge show={task.demo} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
          {!compact && <Badge className={PRIORITY_STYLE[task.priority]}>{PRIORITY[task.priority]}</Badge>}
          {!compact && task.status !== 'todo' && !done && <Badge className={STATUS_STYLE[task.status]}>{TASK_STATUS[task.status]}</Badge>}
          {(task.startTime || task.endTime) && <span className="num inline-flex items-center gap-1"><Clock size={12} />{task.startTime}{task.endTime && `–${task.endTime}`}</span>}
          {showDate && task.date && <span className={cx('inline-flex items-center gap-1', overdue && 'font-semibold text-rose-600')}>{overdue && <AlertCircle size={12} />}{relativeDay(task.date)} · {formatDate(task.date, data.settings.dateFormat)}</span>}
          {!compact && task.category && <span>{task.category}</span>}
          {task.subtasks.length > 0 && <span className="num inline-flex items-center gap-1"><ListChecks size={12} />{subDone}/{task.subtasks.length}</span>}
          {task.repeat !== 'none' && <Repeat size={12} aria-label="Повторяется" />}
          {!done && task.remind !== false && task.startTime && task.date && <span className="inline-flex items-center gap-0.5 text-brand-600 dark:text-brand-300" title="Будильник включён"><AlarmClock size={12} />{task.snoozeUntil && new Date(task.snoozeUntil) > new Date() ? 'отложено' : ''}</span>}
          {!compact && goal && <span className="inline-flex items-center gap-1"><Target size={12} />{goal.title}</span>}
          {!compact && project && <span className="inline-flex items-center gap-1"><Folder size={12} />{project.title}</span>}
        </div>
        {!compact && !done && (task.stages.length > 0 || task.subtasks.length > 0) && (
          <div className="mt-2 flex max-w-xs items-center gap-2"><Progress value={prog} size="sm" /><span className="num text-[11px] font-semibold text-ink-500">{prog}%</span></div>
        )}
      </div>
    </div>
  );
}
