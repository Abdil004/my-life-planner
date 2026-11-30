import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Circle, CircleDot, Plus, Trash2, Wand2 } from 'lucide-react';
import type { Stage, StageStatus, Subtask } from '@/lib/types';
import { STAGE_STATUS } from '@/lib/labels';
import { currentStage, nextStage, stageProgress, uid } from '@/lib/calc';
import { Checkbox, Progress, cx } from './ui';
import { formatDate } from '@/lib/date';
import { useSettings } from '@/store/AppStore';

const TEMPLATE = ['Подготовка', 'Планирование', 'Начало работы', 'Выполнение', 'Проверка', 'Завершение'];
const NEXT_STATUS: Record<StageStatus, StageStatus> = { todo: 'in_progress', in_progress: 'done', done: 'todo' };

export function StageIcon({ status }: { status: StageStatus }) {
  if (status === 'done') return <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white"><Check size={12} strokeWidth={3} /></span>;
  if (status === 'in_progress') return <CircleDot size={20} className="text-brand-600 dark:text-brand-300" />;
  return <Circle size={20} className="text-ink-300 dark:text-ink-600" />;
}

/** Редактор этапов: добавление, удаление, редактирование, порядок, статус. */
export function StageEditor({ stages, onChange }: { stages: Stage[]; onChange: (s: Stage[]) => void }) {
  const [title, setTitle] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const latest = useRef(stages); // самый свежий список, даже до перерисовки
  latest.current = stages;
  const upd = (id: string, p: Partial<Stage>) => onChange(stages.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= stages.length) return;
    const n = [...stages];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };
  const add = (value = title) => {
    if (!value.trim()) return;
    const next: Stage[] = [...latest.current, { id: uid(), title: value.trim(), description: '', date: '', status: 'todo' }];
    latest.current = next;
    onChange(next);
    setTitle('');
  };
  const p = stageProgress(stages);
  return (
    <div className="space-y-3">
      {stages.length > 0 && (
        <div className="flex items-center gap-3">
          <Progress value={p} tone={p === 100 ? 'ok' : 'brand'} />
          <span className="num shrink-0 text-xs font-semibold text-ink-500">{stages.filter((s) => s.status === 'done').length} из {stages.length} · {p}%</span>
        </div>
      )}
      <ol className="space-y-1.5">
        {stages.map((s, i) => (
          <li key={s.id} className="rounded-xl border border-ink-100 bg-ink-50/60 dark:border-ink-800 dark:bg-ink-850">
            <div className="flex items-center gap-2 px-2 py-1.5">
              <button type="button" onClick={() => upd(s.id, { status: NEXT_STATUS[s.status] })} title={`Статус: ${STAGE_STATUS[s.status]}. Нажмите, чтобы изменить`} aria-label={`Статус этапа: ${STAGE_STATUS[s.status]}`}><StageIcon status={s.status} /></button>
              <input className="min-w-0 flex-1 bg-transparent px-1 py-1 text-sm outline-none" value={s.title} onChange={(e) => upd(s.id, { title: e.target.value })} aria-label="Название этапа" />
              <select className="hidden rounded-lg border-0 bg-transparent text-xs text-ink-500 sm:block" value={s.status} onChange={(e) => upd(s.id, { status: e.target.value as StageStatus })} aria-label="Статус этапа">
                {Object.entries(STAGE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button type="button" className="icon-btn h-7 w-7" onClick={() => setOpen(open === s.id ? null : s.id)} aria-label="Подробнее" title="Описание и дата">⋯</button>
              <button type="button" className="icon-btn h-7 w-7" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Выше"><ArrowUp size={14} /></button>
              <button type="button" className="icon-btn h-7 w-7" onClick={() => move(i, 1)} disabled={i === stages.length - 1} aria-label="Ниже"><ArrowDown size={14} /></button>
              <button type="button" className="icon-btn h-7 w-7 hover:text-rose-600" onClick={() => onChange(stages.filter((x) => x.id !== s.id))} aria-label="Удалить этап"><Trash2 size={14} /></button>
            </div>
            {open === s.id && (
              <div className="grid gap-2 border-t border-ink-100 p-2 sm:grid-cols-[1fr_160px] dark:border-ink-800">
                <textarea className="input min-h-[60px]" placeholder="Описание этапа" value={s.description} onChange={(e) => upd(s.id, { description: e.target.value })} />
                <div className="space-y-2">
                  <input type="date" className="input" value={s.date} onChange={(e) => upd(s.id, { date: e.target.value })} aria-label="Дата этапа" />
                  <select className="input sm:hidden" value={s.status} onChange={(e) => upd(s.id, { status: e.target.value as StageStatus })} aria-label="Статус этапа">
                    {Object.entries(STAGE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <input className="input flex-1" placeholder="Новый этап" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(e.currentTarget.value); } }} />
        <button type="button" className="btn-secondary" onClick={() => add()}><Plus size={16} />Этап</button>
        {stages.length === 0 && (
          <button type="button" className="btn-ghost" onClick={() => onChange(TEMPLATE.map((t) => ({ id: uid(), title: t, description: '', date: '', status: 'todo' })))}>
            <Wand2 size={16} />Типовые этапы
          </button>
        )}
      </div>
    </div>
  );
}

/** Сводка: шкала, процент, текущий и следующий этап. */
export function StageSummary({ stages, compact }: { stages: Stage[]; compact?: boolean }) {
  const { dateFormat } = useSettings();
  if (!stages.length) return null;
  const p = stageProgress(stages);
  const cur = currentStage(stages);
  const nxt = nextStage(stages);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <Progress value={p} tone={p === 100 ? 'ok' : 'brand'} size="sm" />
        <span className="num shrink-0 text-xs font-semibold">{p}%</span>
      </div>
      {!compact && (
        <div className="grid gap-1 text-xs text-ink-500 sm:grid-cols-2">
          <p className="truncate">Текущий: <span className="font-semibold text-ink-700 dark:text-ink-200">{cur ? cur.title : 'все этапы выполнены'}</span>{cur?.date ? ` · ${formatDate(cur.date, dateFormat)}` : ''}</p>
          <p className="truncate">Следующий: <span className="font-semibold text-ink-700 dark:text-ink-200">{nxt ? nxt.title : '—'}</span></p>
        </div>
      )}
    </div>
  );
}

/** Интерактивный список этапов для карточек (только смена статуса). */
export function StageList({ stages, onChange }: { stages: Stage[]; onChange: (s: Stage[]) => void }) {
  const { dateFormat } = useSettings();
  return (
    <ol className="space-y-1">
      {stages.map((s) => (
        <li key={s.id} className="flex items-start gap-2 text-sm">
          <button type="button" className="mt-0.5" onClick={() => onChange(stages.map((x) => (x.id === s.id ? { ...x, status: NEXT_STATUS[x.status] } : x)))} aria-label={`Изменить статус этапа «${s.title}»`}>
            <StageIcon status={s.status} />
          </button>
          <div className="min-w-0 flex-1">
            <p className={cx('break-words', s.status === 'done' && 'text-ink-400 line-through')}>{s.title}</p>
            {(s.description || s.date) && <p className="text-xs text-ink-500">{[s.date && formatDate(s.date, dateFormat), s.description].filter(Boolean).join(' · ')}</p>}
          </div>
          <span className="shrink-0 text-[11px] text-ink-400">{STAGE_STATUS[s.status]}</span>
        </li>
      ))}
    </ol>
  );
}

export function SubtaskEditor({ items, onChange }: { items: Subtask[]; onChange: (s: Subtask[]) => void }) {
  const [title, setTitle] = useState('');
  const latest = useRef(items);
  latest.current = items;
  const add = (value = title) => {
    if (!value.trim()) return;
    const next = [...latest.current, { id: uid(), title: value.trim(), done: false }];
    latest.current = next;
    onChange(next);
    setTitle('');
  };
  return (
    <div className="space-y-2">
      <ul className="space-y-1">
        {items.map((s) => (
          <li key={s.id} className="flex items-center gap-2 rounded-lg px-1 py-0.5 hover:bg-ink-50 dark:hover:bg-ink-850">
            <Checkbox checked={s.done} onChange={() => onChange(items.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} label={s.title} size={18} />
            <input className={cx('min-w-0 flex-1 bg-transparent py-1 text-sm outline-none', s.done && 'text-ink-400 line-through')} value={s.title} onChange={(e) => onChange(items.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))} aria-label="Подзадача" />
            <button type="button" className="icon-btn h-7 w-7 hover:text-rose-600" onClick={() => onChange(items.filter((x) => x.id !== s.id))} aria-label="Удалить подзадачу"><Trash2 size={14} /></button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input className="input" placeholder="Новая подзадача" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(e.currentTarget.value); } }} />
        <button type="button" className="btn-secondary" onClick={() => add()} aria-label="Добавить подзадачу"><Plus size={16} /></button>
      </div>
    </div>
  );
}
