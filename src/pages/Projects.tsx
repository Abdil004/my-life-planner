import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, CalendarDays, FolderKanban, ListChecks, Plus, Trash2 } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Hint, HINTS } from '@/components/Hint';
import { useTaskEditor } from '@/components/TaskForm';
import { TaskRow } from '@/components/TaskRow';
import { DemoBadge, EmptyState, Field, Modal, PageHeader, Progress, Tabs, cx, useConfirm } from '@/components/ui';
import { StageEditor, StageSummary } from '@/components/Stages';
import { PROJECT_CATEGORIES, PROJECT_STATUS } from '@/lib/labels';
import { nowISO, projectProgress, uid } from '@/lib/calc';
import { diffDays, formatDate, today } from '@/lib/date';
import type { Project, ProjectStatus } from '@/lib/types';

export const newProject = (p: Partial<Project> = {}): Project => ({
  id: uid(), createdAt: nowISO(), updatedAt: nowISO(), title: '', description: '', deadline: '', category: 'Работа', status: 'planned', stages: [], ...p,
});

const COLS: ProjectStatus[] = ['planned', 'in_progress', 'review', 'done'];
const COL_DOT: Record<ProjectStatus, string> = { planned: 'bg-ink-400', in_progress: 'bg-brand-600', review: 'bg-amber-500', done: 'bg-emerald-500' };

export function ProjectsPage() {
  const { data, patch, toast } = useStore();
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState<'all' | 'personal' | 'business'>('all');
  const [draft, setDraft] = useState<Project | null>(null);
  const [over, setOver] = useState<ProjectStatus | null>(null);

  useEffect(() => {
    const id = params.get('open');
    if (id) { const p = data.projects.find((x) => x.id === id); if (p) setDraft(structuredClone(p)); }
    if (params.get('new')) setDraft(newProject());
    if (id || params.get('new')) setParams({}, { replace: true });
  }, [params, data.projects, setParams]);

  const list = data.projects.filter((p) => !p.archived && (scope === 'all' || (scope === 'business' ? p.business : !p.business)));

  const moveTo = (id: string, status: ProjectStatus) => {
    const p = data.projects.find((x) => x.id === id);
    if (!p || p.status === status) return;
    patch('projects', id, { status, completedAt: status === 'done' ? nowISO() : undefined });
    toast(`Проект перемещён: ${PROJECT_STATUS[status]}`);
  };

  return (
    <div>
      <PageHeader title="Проекты" subtitle="Доска проектов: перетаскивайте карточки между колонками" actions={<>
        <Tabs value={scope} onChange={setScope} items={[{ value: 'all', label: 'Все' }, { value: 'personal', label: 'Личные' }, { value: 'business', label: 'Бизнес' }]} />
        <button className="btn-primary" onClick={() => setDraft(newProject({ business: scope === 'business', category: scope === 'business' ? 'Бизнес' : 'Работа' }))}><Plus size={16} />Новый проект</button>
      </>} />
      <Hint id="projects" {...HINTS.projects} />

      {list.length === 0 && <div className="mb-6"><EmptyState icon={FolderKanban} title="Проектов пока нет" text="Создайте проект, разбейте его на этапы и задачи, отслеживайте прогресс на доске." action={<button className="btn-primary" onClick={() => setDraft(newProject())}><Plus size={16} />Создать проект</button>} /></div>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLS.map((col) => {
          const items = list.filter((p) => p.status === col);
          return (
            <div key={col}
              onDragOver={(e) => { e.preventDefault(); setOver(col); }}
              onDragLeave={() => setOver((o) => (o === col ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); moveTo(e.dataTransfer.getData('text/project'), col); }}
              className={cx('flex min-h-[200px] flex-col rounded-2xl bg-ink-100/70 p-3 transition dark:bg-ink-900/60', over === col && 'ring-2 ring-brand-500')}>
              <div className="mb-3 flex items-center gap-2 px-1">
                <span className={cx('h-2 w-2 rounded-full', COL_DOT[col])} />
                <p className="text-sm font-bold">{PROJECT_STATUS[col]}</p>
                <span className="num ml-auto rounded-full bg-white px-2 text-xs font-semibold text-ink-500 dark:bg-ink-800">{items.length}</span>
              </div>
              <div className="flex flex-1 flex-col gap-2">
                {items.map((p) => <ProjectCard key={p.id} project={p} onOpen={() => setDraft(structuredClone(p))} onMove={(s) => moveTo(p.id, s)} />)}
                <button className="rounded-xl border border-dashed border-ink-300 py-2 text-sm font-semibold text-ink-500 hover:border-brand-500 hover:text-brand-600 dark:border-ink-700" onClick={() => setDraft(newProject({ status: col, business: scope === 'business' }))}>
                  + Добавить
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {draft && <ProjectModal key={draft.id} initial={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}

export function ProjectCard({ project: p, onOpen, onMove }: { project: Project; onOpen: () => void; onMove?: (s: ProjectStatus) => void }) {
  const { data } = useStore();
  const pr = projectProgress(p, data.tasks);
  const tasks = data.tasks.filter((t) => t.projectId === p.id);
  const left = p.deadline ? diffDays(p.deadline, today()) : null;
  return (
    <div draggable onDragStart={(e) => e.dataTransfer.setData('text/project', p.id)} onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className="card cursor-pointer space-y-3 p-4 transition hover:shadow-pop active:cursor-grabbing">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="chip bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300">{p.category}</span>
        {p.business && <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">Бизнес</span>}
        <DemoBadge show={p.demo} />
      </div>
      <div>
        <p className="break-words font-semibold">{p.title}</p>
        {p.description && <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{p.description}</p>}
      </div>
      <div className="flex items-center gap-2"><Progress value={pr} size="sm" tone={pr === 100 ? 'ok' : 'brand'} /><span className="num text-xs font-bold">{pr}%</span></div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
        <span className="inline-flex items-center gap-1"><ListChecks size={12} />{tasks.filter((t) => t.status === 'done').length}/{tasks.length}</span>
        {p.deadline && <span className={cx('inline-flex items-center gap-1', p.status !== 'done' && left! < 0 && 'font-semibold text-rose-600', p.status !== 'done' && left! >= 0 && left! <= 7 && 'font-semibold text-amber-600')}><CalendarDays size={12} />{formatDate(p.deadline, data.settings.dateFormat)}</span>}
      </div>
      {onMove && (
        <select className="w-full rounded-lg border border-ink-200 bg-transparent px-2 py-1 text-xs dark:border-ink-700 md:hidden" value={p.status} onClick={(e) => e.stopPropagation()} onChange={(e) => onMove(e.target.value as ProjectStatus)} aria-label="Переместить в колонку">
          {COLS.map((c) => <option key={c} value={c}>{PROJECT_STATUS[c]}</option>)}
        </select>
      )}
    </div>
  );
}

export function ProjectModal({ initial, onClose }: { initial: Project; onClose: () => void }) {
  const { data, upsert, remove, archive, toast } = useStore();
  const openTask = useTaskEditor();
  const confirm = useConfirm();
  const [p, setP] = useState(initial);
  const [err, setErr] = useState('');
  const exists = data.projects.some((x) => x.id === p.id);
  const set = (x: Partial<Project>) => setP((y) => ({ ...y, ...x }));
  const tasks = data.tasks.filter((t) => t.projectId === p.id && !t.archived);
  const notes = data.notes.filter((n) => n.projectId === p.id && !n.archived);
  const pr = projectProgress(p, data.tasks);

  const save = () => {
    if (!p.title.trim()) { setErr('Введите название проекта.'); return false; }
    upsert('projects', { ...p, title: p.title.trim(), completedAt: p.status === 'done' ? p.completedAt ?? nowISO() : undefined });
    return true;
  };

  return (
    <Modal open onClose={onClose} title={exists ? 'Проект' : 'Новый проект'} size="lg" footer={<>
      {exists && <div className="mr-auto flex gap-1">
        <button className="icon-btn hover:text-rose-600" aria-label="Удалить" title="Удалить" onClick={async () => { if (await confirm({ title: 'Удалить проект?', text: 'Задачи проекта сохранятся, но потеряют связь с ним.', danger: true, confirmLabel: 'Удалить' })) { remove('projects', p.id); toast('Проект удалён'); onClose(); } }}><Trash2 size={17} /></button>
        <button className="icon-btn" aria-label="В архив" title="В архив" onClick={() => { save(); archive('projects', p.id); toast('Проект перемещён в архив'); onClose(); }}><Archive size={17} /></button>
      </div>}
      <button className="btn-secondary" onClick={onClose}>Отмена</button>
      <button className="btn-primary" onClick={() => { if (save()) { toast(exists ? 'Проект сохранён' : 'Проект создан'); onClose(); } }}>Сохранить</button>
    </>}>
      <div className="space-y-5">
        <input className="input !py-3 !text-base font-semibold" placeholder="Название проекта" value={p.title} onChange={(e) => { set({ title: e.target.value }); setErr(''); }} aria-label="Название проекта" />
        {err && <p className="text-sm font-medium text-rose-600">{err}</p>}
        <div className="flex items-center gap-3"><Progress value={pr} tone={pr === 100 ? 'ok' : 'brand'} /><span className="num shrink-0 text-sm font-bold">{pr}%</span></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Описание" className="sm:col-span-2" htmlFor="p-d"><textarea id="p-d" className="input min-h-[64px]" value={p.description} onChange={(e) => set({ description: e.target.value })} /></Field>
          <Field label="Статус" htmlFor="p-s">
            <select id="p-s" className="input" value={p.status} onChange={(e) => set({ status: e.target.value as ProjectStatus })}>
              {COLS.map((c) => <option key={c} value={c}>{PROJECT_STATUS[c]}</option>)}
            </select>
          </Field>
          <Field label="Дедлайн" htmlFor="p-dl"><input id="p-dl" type="date" className="input" value={p.deadline} onChange={(e) => set({ deadline: e.target.value })} /></Field>
          <Field label="Категория" htmlFor="p-c">
            <input id="p-c" className="input" list="proj-cats" value={p.category} onChange={(e) => set({ category: e.target.value })} />
            <datalist id="proj-cats">{PROJECT_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!p.business} onChange={(e) => set({ business: e.target.checked })} />Бизнес-проект</label>
        </div>
        <div>
          <p className="mb-2 font-display text-sm font-semibold">Этапы проекта</p>
          <StageEditor stages={p.stages} onChange={(stages) => set({ stages })} />
          {p.stages.length > 0 && <div className="mt-3"><StageSummary stages={p.stages} /></div>}
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="font-display text-sm font-semibold">Задачи проекта · {tasks.length}</p>
            <button className="btn-ghost !py-1 text-xs" onClick={() => { if (save()) openTask({ projectId: p.id, business: p.business, category: p.business ? 'Бизнес' : p.category }); }}><Plus size={14} />Задача</button>
          </div>
          {tasks.length === 0 ? <p className="text-sm text-ink-500">Задач нет. Добавьте задачи с подзадачами — прогресс проекта учтёт их выполнение.</p>
            : <div className="-mx-3">{tasks.map((t) => <TaskRow key={t.id} task={t} />)}</div>}
        </div>
        {notes.length > 0 && (
          <div>
            <p className="mb-2 font-display text-sm font-semibold">Заметки проекта</p>
            <ul className="space-y-2">{notes.map((n) => <li key={n.id} className="rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-850"><p className="font-semibold">{n.title}</p><p className="line-clamp-2 text-xs text-ink-500">{n.content}</p></li>)}</ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
