import { useState } from 'react';
import { Archive as ArchiveIcon, ArchiveRestore, PackageCheck, Trash2 } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { EmptyState, PageHeader, Tabs, useConfirm } from '@/components/ui';
import { formatDate, formatDateTime } from '@/lib/date';
import { nowISO } from '@/lib/calc';
import type { CollectionKey } from '@/lib/types';

type Kind = 'tasks' | 'projects' | 'goals' | 'notes' | 'other';

export function ArchivePage() {
  const { data, set, archive, remove, toast } = useStore();
  const confirm = useConfirm();
  const [kind, setKind] = useState<Kind>('tasks');
  const fmt = data.settings.dateFormat;

  const doneTasks = data.tasks.filter((t) => !t.archived && t.status === 'done');
  const doneProjects = data.projects.filter((p) => !p.archived && p.status === 'done');
  const doneGoals = data.goals.filter((g) => !g.archived && g.completedAt);
  const oldNotes = data.notes.filter((n) => !n.archived && !n.pinned && Date.now() - new Date(n.updatedAt).getTime() > 90 * 86400000);

  const items: { key: CollectionKey; id: string; title: string; sub: string }[] = (() => {
    switch (kind) {
      case 'tasks': return data.tasks.filter((t) => t.archived).map((t) => ({ key: 'tasks' as const, id: t.id, title: t.title, sub: `${t.category} · ${formatDate(t.date, fmt)}` }));
      case 'projects': return data.projects.filter((p) => p.archived).map((p) => ({ key: 'projects' as const, id: p.id, title: p.title, sub: p.category }));
      case 'goals': return data.goals.filter((g) => g.archived).map((g) => ({ key: 'goals' as const, id: g.id, title: g.title, sub: g.completedAt ? `Достигнута ${formatDate(g.completedAt.slice(0, 10), fmt)}` : 'Не завершена' }));
      case 'notes': return data.notes.filter((n) => n.archived).map((n) => ({ key: 'notes' as const, id: n.id, title: n.title || 'Без названия', sub: n.content.slice(0, 80) }));
      default: return ([...data.habits.filter((h) => h.archived).map((h) => ({ key: 'habits' as const, id: h.id, title: h.title, sub: 'Привычка' })),
        ...data.events.filter((e) => e.archived).map((e) => ({ key: 'events' as const, id: e.id, title: e.title, sub: 'Событие' })),
        ...data.savings.filter((e) => e.archived).map((e) => ({ key: 'savings' as const, id: e.id, title: e.title, sub: 'Финансовая цель' }))]);
    }
  })();
  const archivedAt = (key: CollectionKey, id: string) => (data[key] as { id: string; archivedAt?: string }[]).find((x) => x.id === id)?.archivedAt;

  const bulk = (key: 'tasks' | 'projects' | 'goals' | 'notes', ids: string[], label: string) => {
    if (!ids.length) return;
    const s = new Set(ids);
    set((d) => ({ ...d, [key]: (d[key] as { id: string }[]).map((x) => (s.has(x.id) ? { ...x, archived: true, archivedAt: nowISO() } : x)) }));
    toast(`${label}: ${ids.length}`);
  };

  return (
    <div>
      <PageHeader title="Архив" subtitle="Завершённое и старое хранится здесь — любой элемент можно восстановить" />
      <div className="card mb-6 p-4">
        <p className="mb-3 text-sm font-semibold">Отправить в архив</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" disabled={!doneTasks.length} onClick={() => bulk('tasks', doneTasks.map((x) => x.id), 'Завершённых задач в архиве')}><PackageCheck size={16} />Завершённые задачи · {doneTasks.length}</button>
          <button className="btn-secondary" disabled={!doneProjects.length} onClick={() => bulk('projects', doneProjects.map((x) => x.id), 'Завершённых проектов в архиве')}><PackageCheck size={16} />Завершённые проекты · {doneProjects.length}</button>
          <button className="btn-secondary" disabled={!doneGoals.length} onClick={() => bulk('goals', doneGoals.map((x) => x.id), 'Достигнутых целей в архиве')}><PackageCheck size={16} />Достигнутые цели · {doneGoals.length}</button>
          <button className="btn-secondary" disabled={!oldNotes.length} onClick={() => bulk('notes', oldNotes.map((x) => x.id), 'Старых заметок в архиве')}><PackageCheck size={16} />Заметки старше 90 дней · {oldNotes.length}</button>
        </div>
      </div>
      <div className="mb-4"><Tabs value={kind} onChange={setKind} items={[
        { value: 'tasks', label: `Задачи · ${data.tasks.filter((x) => x.archived).length}` },
        { value: 'projects', label: `Проекты · ${data.projects.filter((x) => x.archived).length}` },
        { value: 'goals', label: `Цели · ${data.goals.filter((x) => x.archived).length}` },
        { value: 'notes', label: `Заметки · ${data.notes.filter((x) => x.archived).length}` },
        { value: 'other', label: 'Другое' },
      ]} /></div>
      {items.length === 0 ? <EmptyState icon={ArchiveIcon} title="В этом разделе архива пусто" /> : (
        <div className="card divide-y divide-ink-100 dark:divide-ink-800">
          {items.map((x) => (
            <div key={x.key + x.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{x.title}</p>
                <p className="truncate text-xs text-ink-500">{x.sub}{archivedAt(x.key, x.id) && ` · в архиве с ${formatDateTime(archivedAt(x.key, x.id)!, fmt)}`}</p>
              </div>
              <button className="btn-secondary !py-1.5" onClick={() => { archive(x.key, x.id, false); toast('Восстановлено из архива'); }}><ArchiveRestore size={15} />Восстановить</button>
              <button className="icon-btn hover:text-rose-600" aria-label="Удалить навсегда" title="Удалить навсегда" onClick={async () => {
                if (await confirm({ title: 'Удалить навсегда?', text: `«${x.title}» будет удалено без возможности восстановления.`, danger: true, confirmLabel: 'Удалить' })) { remove(x.key, x.id); toast('Удалено'); }
              }}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
