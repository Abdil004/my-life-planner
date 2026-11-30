import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, ArrowLeft, CheckSquare, FolderKanban, NotebookPen, Pin, PinOff, Plus, Search, Trash2 } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Hint, HINTS } from '@/components/Hint';
import { useTaskEditor } from '@/components/TaskForm';
import { DemoBadge, EmptyState, Field, PageHeader, cx, useConfirm } from '@/components/ui';
import { NOTE_CATEGORIES } from '@/lib/labels';
import { nowISO, uid } from '@/lib/calc';
import { formatDateTime } from '@/lib/date';
import type { Note } from '@/lib/types';

export function NotesPage() {
  const { data, upsert, patch, remove, archive, toast } = useStore();
  const openTask = useTaskEditor();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const fmt = data.settings.dateFormat;

  const create = () => {
    const n: Note = { id: uid(), createdAt: nowISO(), updatedAt: nowISO(), title: '', content: '', category: cat !== 'all' ? cat : 'Общее', pinned: false };
    upsert('notes', n);
    setActiveId(n.id);
  };

  useEffect(() => {
    const id = params.get('open');
    if (id) setActiveId(id);
    if (params.get('new')) create();
    if (id || params.get('new')) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const notes = data.notes.filter((n) => !n.archived);
  const categories = Array.from(new Set([...NOTE_CATEGORIES, ...notes.map((n) => n.category)]));
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return notes.filter((n) => (cat === 'all' || n.category === cat) && (!s || `${n.title} ${n.content}`.toLowerCase().includes(s)))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, q, cat]);
  const active = notes.find((n) => n.id === activeId);
  const task = active?.taskId ? data.tasks.find((t) => t.id === active.taskId) : undefined;
  const project = active?.projectId ? data.projects.find((p) => p.id === active.projectId) : undefined;

  const del = async (n: Note) => {
    if (await confirm({ title: 'Удалить заметку?', text: 'Чтобы сохранить заметку, переместите её в архив.', danger: true, confirmLabel: 'Удалить' })) {
      remove('notes', n.id); setActiveId(null); toast('Заметка удалена');
    }
  };

  return (
    <div>
      <PageHeader title="Заметки" subtitle="Идеи, мысли и записи — с категориями, закреплением и связью с задачами и проектами" actions={<button className="btn-primary" onClick={create}><Plus size={16} />Новая заметка</button>} />
      <Hint id="notes" {...HINTS.notes} />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className={cx('space-y-3', active && 'hidden lg:block')}>
          <div className="relative"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" /><input className="input !pl-9" placeholder="Поиск по заметкам" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск по заметкам" /></div>
          <div className="flex flex-wrap gap-1.5">
            {['all', ...categories].map((c) => (
              <button key={c} onClick={() => setCat(c)} className={cx('rounded-full px-3 py-1 text-xs font-semibold', cat === c ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-300')}>{c === 'all' ? 'Все' : c}</button>
            ))}
          </div>
          {list.length === 0 ? <EmptyState icon={NotebookPen} title={q ? 'Ничего не найдено' : 'Заметок нет'} action={!q && <button className="btn-secondary" onClick={create}><Plus size={16} />Создать</button>} /> : (
            <ul className="space-y-2">
              {list.map((n) => (
                <li key={n.id}>
                  <button onClick={() => setActiveId(n.id)} className={cx('card w-full p-3.5 text-left transition hover:shadow-pop', activeId === n.id && 'ring-2 ring-brand-500')}>
                    <p className="flex items-center gap-1.5 text-sm font-semibold">{n.pinned && <Pin size={13} className="shrink-0 text-brand-600" />}<span className="truncate">{n.title || 'Без названия'}</span><DemoBadge show={n.demo} /></p>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-500">{n.content || 'Пустая заметка'}</p>
                    <p className="mt-2 text-[11px] text-ink-400">{n.category} · {formatDateTime(n.updatedAt, fmt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {active ? (
          <div className="card flex min-h-[480px] flex-col p-5">
            <div className="mb-4 flex flex-wrap items-center gap-1">
              <button className="icon-btn lg:hidden" onClick={() => setActiveId(null)} aria-label="Назад к списку"><ArrowLeft size={18} /></button>
              <select className="rounded-lg border border-ink-200 bg-transparent px-2 py-1 text-xs font-semibold dark:border-ink-700" value={active.category} onChange={(e) => patch('notes', active.id, { category: e.target.value })} aria-label="Категория">
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <span className="ml-2 text-xs text-ink-400">Создано {formatDateTime(active.createdAt, fmt)}</span>
              <div className="ml-auto flex gap-1">
                <button className="icon-btn" onClick={() => patch('notes', active.id, { pinned: !active.pinned })} title={active.pinned ? 'Открепить' : 'Закрепить'} aria-label={active.pinned ? 'Открепить' : 'Закрепить'}>{active.pinned ? <PinOff size={17} /> : <Pin size={17} />}</button>
                <button className="icon-btn" onClick={() => { archive('notes', active.id); setActiveId(null); toast('Заметка перемещена в архив'); }} title="В архив" aria-label="В архив"><Archive size={17} /></button>
                <button className="icon-btn hover:text-rose-600" onClick={() => del(active)} title="Удалить" aria-label="Удалить"><Trash2 size={17} /></button>
              </div>
            </div>
            <input className="w-full bg-transparent font-display text-xl font-semibold outline-none placeholder:text-ink-300" placeholder="Заголовок" value={active.title} onChange={(e) => patch('notes', active.id, { title: e.target.value })} aria-label="Заголовок заметки" />
            <textarea className="mt-3 min-h-[260px] w-full flex-1 resize-none bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-ink-300" placeholder="Текст заметки…" value={active.content} onChange={(e) => patch('notes', active.id, { content: e.target.value })} aria-label="Текст заметки" />
            <div className="mt-4 grid gap-3 border-t border-ink-100 pt-4 sm:grid-cols-2 dark:border-ink-800">
              <Field label="Связанная задача" htmlFor="n-task">
                <div className="flex gap-1">
                  <select id="n-task" className="input" value={active.taskId ?? ''} onChange={(e) => patch('notes', active.id, { taskId: e.target.value || undefined })}>
                    <option value="">Не связана</option>
                    {data.tasks.filter((t) => !t.archived).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                  </select>
                  {task && <button className="icon-btn" onClick={() => openTask({ id: task.id })} aria-label="Открыть задачу"><CheckSquare size={16} /></button>}
                </div>
              </Field>
              <Field label="Связанный проект" htmlFor="n-proj">
                <div className="flex gap-1">
                  <select id="n-proj" className="input" value={active.projectId ?? ''} onChange={(e) => patch('notes', active.id, { projectId: e.target.value || undefined })}>
                    <option value="">Не связан</option>
                    {data.projects.filter((p) => !p.archived).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                  {project && <a href={`#/projects?open=${project.id}`} className="icon-btn" aria-label="Открыть проект"><FolderKanban size={16} /></a>}
                </div>
              </Field>
            </div>
            <p className="mt-3 text-[11px] text-ink-400">Сохраняется автоматически · изменено {formatDateTime(active.updatedAt, fmt)}</p>
          </div>
        ) : (
          <div className="hidden lg:block"><EmptyState icon={NotebookPen} title="Выберите заметку" text="Или создайте новую — изменения сохраняются автоматически." action={<button className="btn-primary" onClick={create}><Plus size={16} />Новая заметка</button>} /></div>
        )}
      </div>
    </div>
  );
}
