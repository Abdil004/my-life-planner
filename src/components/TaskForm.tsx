import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlarmClock, Archive, CalendarPlus, ChevronDown, SlidersHorizontal, Copy, Download, Repeat as RepeatIcon, Trash2 } from 'lucide-react';
import { REMIND_OPTIONS, alarmTime, exportICS, googleCalendarUrl, occurrenceKey } from '@/lib/reminders';
import { formatDate, toISO } from '@/lib/date';
import type { Repeat, Task, TaskStatus } from '@/lib/types';
import { REPEAT, TASK_CATEGORIES, TASK_STATUS } from '@/lib/labels';
import { nowISO, taskProgress, uid } from '@/lib/calc';
import { addDays, today } from '@/lib/date';
import { useStore } from '@/store/AppStore';
import { Chips, Field, Modal, Progress, Tabs, useConfirm } from './ui';
import { StageEditor, SubtaskEditor } from './Stages';

export function newTask(p: Partial<Task> = {}): Task {
  const now = nowISO();
  return {
    id: uid(), createdAt: now, updatedAt: now, title: '', description: '', date: today(), startTime: '', endTime: '',
    category: 'Работа', priority: 'medium', status: 'todo', subtasks: [], stages: [], notes: '', repeat: 'none', remind: true, ...p,
  };
}

export function duplicateTask(t: Task): Task {
  const now = nowISO();
  return {
    ...t, id: uid(), title: `${t.title} (копия)`, createdAt: now, updatedAt: now, status: 'todo', completedAt: undefined, demo: false, archived: false,
    subtasks: t.subtasks.map((s) => ({ ...s, id: uid(), done: false })), stages: t.stages.map((s) => ({ ...s, id: uid(), status: 'todo' })),
  };
}

type Open = (t?: Partial<Task> & { id?: string }) => void;
const Ctx = createContext<Open>(() => {});
export const useTaskEditor = () => useContext(Ctx);

export function TaskEditorProvider({ children }: { children: ReactNode }) {
  const { data } = useStore();
  const [draft, setDraft] = useState<Task | null>(null);
  const [isNew, setIsNew] = useState(true);
  const open = useCallback<Open>((t) => {
    const existing = t?.id ? data.tasks.find((x) => x.id === t.id) : undefined;
    setIsNew(!existing);
    setDraft(existing ? structuredClone(existing) : newTask({ remindBefore: data.settings.alarm.defaultBefore, ...t }));
  }, [data.tasks, data.settings.alarm.defaultBefore]);
  return (
    <Ctx.Provider value={open}>
      {children}
      {draft && <TaskFormModal key={draft.id} initial={draft} isNew={isNew} onClose={() => setDraft(null)} />}
    </Ctx.Provider>
  );
}

function TaskFormModal({ initial, isNew, onClose }: { initial: Task; isNew: boolean; onClose: () => void }) {
  const { data, upsert, remove, archive, setTaskStatus, toast } = useStore();
  const confirm = useConfirm();
  const [t, setT] = useState<Task>(initial);
  const [tab, setTab] = useState<'main' | 'sub' | 'stages' | 'notes'>('main');
  const [error, setError] = useState('');
  const advanced = data.settings.mode === 'advanced';
  const [more, setMore] = useState(() => advanced && !isNew);
  const set = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }));
  const whenKey = !t.date ? 'none' : t.date === today() ? 'today' : t.date === addDays(today(), 1) ? 'tomorrow' : 'other';

  const categories = Array.from(new Set([...TASK_CATEGORIES, ...data.tasks.map((x) => x.category).filter(Boolean)]));

  const save = () => {
    if (!t.title.trim()) { setError('Напишите, что нужно сделать.'); return; }
    if (t.startTime && t.endTime && t.endTime < t.startTime) { setError('Время окончания раньше времени начала.'); setMore(true); setTab('main'); return; }
    const statusChanged = !isNew && initial.status !== t.status;
    const item: Task = { ...t, title: t.title.trim(), completedAt: t.status === 'done' ? t.completedAt ?? nowISO() : undefined };
    // новое время — будильник снова взведён
    if (isNew || occurrenceKey(initial) !== occurrenceKey(item)) { item.snoozeUntil = undefined; item.alarmDoneFor = undefined; }
    if (statusChanged) {
      upsert('tasks', { ...item, status: initial.status });
      setTaskStatus(item.id, t.status); // логика повторений
    } else upsert('tasks', item);
    toast(isNew ? 'Задача создана' : 'Изменения сохранены');
    onClose();
  };

  const del = async () => {
    if (await confirm({ title: 'Удалить задачу?', text: `«${initial.title}» будет удалена без возможности восстановления. Чтобы сохранить её, переместите в архив.`, danger: true, confirmLabel: 'Удалить' })) {
      remove('tasks', initial.id);
      toast('Задача удалена');
      onClose();
    }
  };

  const goals = data.goals.filter((g) => !g.archived);
  const projects = data.projects.filter((p) => !p.archived);
  const prog = taskProgress(t);

  return (
    <Modal open onClose={onClose} title={isNew ? 'Новая задача' : 'Редактирование задачи'} size="lg" footer={<>
      {!isNew && (
        <div className="mr-auto flex flex-wrap gap-1">
          <button className="icon-btn hover:text-rose-600" onClick={del} title="Удалить" aria-label="Удалить"><Trash2 size={17} /></button>
          <button className="icon-btn" onClick={() => { upsert('tasks', duplicateTask(t)); toast('Создана копия задачи'); onClose(); }} title="Дублировать" aria-label="Дублировать"><Copy size={17} /></button>
          <button className="icon-btn" onClick={() => { archive('tasks', t.id); toast('Задача перемещена в архив'); onClose(); }} title="В архив" aria-label="В архив"><Archive size={17} /></button>
        </div>
      )}
      <button className="btn-secondary" onClick={onClose}>Отмена</button>
      <button className="btn-primary" onClick={save}>{isNew ? 'Создать задачу' : 'Сохранить'}</button>
    </>}>
      <div className="space-y-5">
        <div>
          <label className="label !text-sm" htmlFor="t-title">Что нужно сделать?</label>
          <input id="t-title" className="input !py-3 !text-base font-semibold" placeholder="Например: позвонить маме" value={t.title} onChange={(e) => { set({ title: e.target.value }); setError(''); }} onKeyDown={(e) => e.key === 'Enter' && save()} aria-label="Название задачи" />
        </div>
        {error && <p className="text-sm font-medium text-rose-600">{error}</p>}

        <div>
          <p className="label !text-sm">Когда выполнить?</p>
          <div className="flex flex-wrap items-center gap-2">
            <Chips value={whenKey} onChange={(v) => set({ date: v === 'today' ? today() : v === 'tomorrow' ? addDays(today(), 1) : v === 'none' ? '' : t.date || addDays(today(), 2) })}
              items={[['today', 'Сегодня'], ['tomorrow', 'Завтра'], ['other', 'Другой день'], ['none', 'Без срока']]} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-sm">
            <Field label="Дата" htmlFor="t-date"><input id="t-date" type="date" className="input" value={t.date} onChange={(e) => set({ date: e.target.value })} /></Field>
            <Field label="Во сколько? (необязательно)" htmlFor="t-start"><input id="t-start" type="time" className="input" value={t.startTime} onChange={(e) => set({ startTime: e.target.value })} /></Field>
          </div>
        </div>

        <div>
          <p className="label !text-sm">Насколько это важно?</p>
          <Chips value={t.priority} onChange={(priority) => set({ priority })} items={[['low', 'Не срочно'], ['medium', 'Обычно'], ['high', 'Важно'], ['urgent', 'Срочно']]} />
        </div>

        <ReminderBox t={t} set={set} />

        <div className="rounded-xl border border-ink-200 dark:border-ink-700">
          <button type="button" className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold" onClick={() => setMore(!more)} aria-expanded={more}>
            <SlidersHorizontal size={16} className="text-ink-500" />Дополнительные параметры
            <span className="ml-1 text-xs font-normal text-ink-500">описание, подзадачи, повтор{advanced ? ', этапы' : ''}…</span>
            <ChevronDown size={16} className={`ml-auto transition ${more ? 'rotate-180' : ''}`} />
          </button>
          {more && (
            <div className="space-y-4 border-t border-ink-200 p-4 dark:border-ink-700">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Tabs value={tab} onChange={setTab} items={[
                  { value: 'main', label: 'Параметры' },
                  { value: 'sub', label: `Подзадачи${t.subtasks.length ? ` · ${t.subtasks.length}` : ''}` },
                  ...(advanced || t.stages.length ? [{ value: 'stages' as const, label: `Этапы${t.stages.length ? ` · ${t.stages.length}` : ''}` }] : []),
                  { value: 'notes', label: 'Заметки' },
                ]} />
                <div className="flex w-36 items-center gap-2"><Progress value={prog} size="sm" tone={prog === 100 ? 'ok' : 'brand'} /><span className="num text-xs font-semibold">{prog}%</span></div>
              </div>
              {tab === 'main' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Описание" className="sm:col-span-2" htmlFor="t-desc">
                    <textarea id="t-desc" className="input min-h-[72px]" value={t.description} onChange={(e) => set({ description: e.target.value })} placeholder="Подробности задачи" />
                  </Field>
                  <Field label="Время окончания" htmlFor="t-end"><input id="t-end" type="time" className="input" value={t.endTime} onChange={(e) => set({ endTime: e.target.value })} /></Field>
                  <Field label="Статус" htmlFor="t-st">
                    <select id="t-st" className="input" value={t.status} onChange={(e) => set({ status: e.target.value as TaskStatus })}>
                      {Object.entries(TASK_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </Field>
                  <Field label="Категория" htmlFor="t-cat">
                    <input id="t-cat" className="input" list="task-cats" value={t.category} onChange={(e) => set({ category: e.target.value })} />
                    <datalist id="task-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
                  </Field>
                  <Field label="Повторять" htmlFor="t-rep">
                    <div className="relative">
                      <select id="t-rep" className="input pr-8" value={t.repeat} onChange={(e) => set({ repeat: e.target.value as Repeat })}>
                        {Object.entries(REPEAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <RepeatIcon size={14} className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 text-ink-400" />
                    </div>
                  </Field>
                  <Field label="Относится к цели" htmlFor="t-goal">
                    <select id="t-goal" className="input" value={t.goalId ?? ''} onChange={(e) => set({ goalId: e.target.value || undefined })}>
                      <option value="">Без цели</option>
                      {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                    </select>
                  </Field>
                  <Field label="Проект" htmlFor="t-proj">
                    <select id="t-proj" className="input" value={t.projectId ?? ''} onChange={(e) => set({ projectId: e.target.value || undefined })}>
                      <option value="">Без проекта</option>
                      {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                    </select>
                  </Field>
                  {advanced && (
                    <>
                      <Field label="Исполнитель (бизнес)" htmlFor="t-emp">
                        <select id="t-emp" className="input" value={t.assigneeId ?? ''} onChange={(e) => set({ assigneeId: e.target.value || undefined })}>
                          <option value="">Я сам(а)</option>
                          {data.employees.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                      </Field>
                      <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!t.business} onChange={(e) => set({ business: e.target.checked })} />Рабочая задача бизнеса</label>
                    </>
                  )}
                </div>
              )}
              {tab === 'sub' && <SubtaskEditor items={t.subtasks} onChange={(subtasks) => set({ subtasks })} />}
              {tab === 'stages' && <StageEditor stages={t.stages} onChange={(stages) => set({ stages })} />}
              {tab === 'notes' && <textarea className="input min-h-[160px]" value={t.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Заметки по задаче" aria-label="Заметки по задаче" />}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

/** Блок «Напоминание»: будильник на сайте + добавление в календарь телефона. */
function ReminderBox({ t, set }: { t: Task; set: (p: Partial<Task>) => void }) {
  const { data, toast } = useStore();
  const on = t.remind !== false;
  const ready = !!t.date && !!t.startTime;
  const at = ready ? alarmTime({ ...t, alarmDoneFor: undefined, snoozeUntil: undefined, status: 'todo', archived: false, remind: true }) : null;
  const past = at ? at.getTime() < Date.now() : false;
  const gUrl = ready ? googleCalendarUrl(t) : null;
  const hhmm = at ? `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` : '';
  return (
    <div className={`rounded-xl border p-3 sm:col-span-2 ${on ? 'border-brand-200 bg-brand-50/60 dark:border-brand-500/30 dark:bg-brand-500/10' : 'border-ink-200 dark:border-ink-700'}`}>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={on} onChange={(e) => set({ remind: e.target.checked })} />
        <AlarmClock size={16} className="text-brand-600 dark:text-brand-300" />Напомнить (будильник)
      </label>
      {on && (
        <div className="mt-3 space-y-2">
          <select className="input" value={t.remindBefore ?? 0} onChange={(e) => set({ remindBefore: Number(e.target.value) })} aria-label="Когда напомнить">
            {REMIND_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {!ready
            ? <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">Укажите дату и время начала — тогда будильник сработает.</p>
            : <p className={`text-xs ${past ? 'font-semibold text-amber-700 dark:text-amber-300' : 'text-ink-600 dark:text-ink-300'}`}>
                {past ? 'Это время уже прошло — будильник покажется сразу как пропущенный.' : `Прозвенит ${formatDate(toISO(at!), data.settings.dateFormat)} в ${hhmm}, пока сайт открыт.`}
              </p>}
          {ready && (
            <div className="flex flex-wrap gap-2 pt-1">
              {gUrl && <a href={gUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary !py-1.5 text-xs"><CalendarPlus size={14} />В Google Календарь</a>}
              <button type="button" className="btn-secondary !py-1.5 text-xs" onClick={() => { exportICS([t], `napominanie-${t.date}.ics`); toast('Файл для календаря сохранён — откройте его на телефоне'); }}><Download size={14} />В календарь телефона (файл)</button>
            </div>
          )}
          {ready && <p className="text-[11px] text-ink-500">Календарь телефона напомнит, даже если сайт и браузер закрыты.</p>}
        </div>
      )}
    </div>
  );
}
