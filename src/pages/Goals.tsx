import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, CalendarRange, CheckCircle2, Plus, Target, Trash2, Trophy, Undo2 } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Hint, HINTS } from '@/components/Hint';
import { useTaskEditor } from '@/components/TaskForm';
import { TaskRow } from '@/components/TaskRow';
import { DemoBadge, EmptyState, Field, Modal, PageHeader, Progress, Ring, StatCard, Tabs, cx, useConfirm } from '@/components/ui';
import { StageEditor, StageSummary } from '@/components/Stages';
import { GOAL_CATEGORY, GOAL_HORIZON, GOAL_HORIZON_HINT } from '@/lib/labels';
import { goalProgress, nowISO, uid } from '@/lib/calc';
import { diffDays, formatDate, today } from '@/lib/date';
import type { Goal, GoalCategory, GoalHorizon } from '@/lib/types';

export const newGoal = (p: Partial<Goal> = {}): Goal => ({
  id: uid(), createdAt: nowISO(), updatedAt: nowISO(), title: '', description: '', category: 'personal', horizon: 'short',
  startDate: today(), deadline: '', targetResult: '', currentResult: '', stages: [], ...p,
});

export function GoalsPage() {
  const { data } = useStore();
  const [params, setParams] = useSearchParams();
  const [horizon, setHorizon] = useState<GoalHorizon | 'all'>('all');
  const [cat, setCat] = useState<GoalCategory | 'all'>('all');
  const [state, setState] = useState<'active' | 'done'>('active');
  const [draft, setDraft] = useState<Goal | null>(null);

  useEffect(() => {
    const id = params.get('open');
    if (id) { const g = data.goals.find((x) => x.id === id); if (g) setDraft(structuredClone(g)); }
    if (params.get('new')) setDraft(newGoal());
    if (id || params.get('new')) setParams({}, { replace: true });
  }, [params, data.goals, setParams]);

  const all = data.goals.filter((g) => !g.archived);
  const list = all.filter((g) => (horizon === 'all' || g.horizon === horizon) && (cat === 'all' || g.category === cat) && (state === 'done' ? !!g.completedAt : !g.completedAt));
  const avg = all.filter((g) => !g.completedAt).length
    ? Math.round(all.filter((g) => !g.completedAt).reduce((s, g) => s + goalProgress(g, data.tasks), 0) / all.filter((g) => !g.completedAt).length) : 0;

  return (
    <div>
      <PageHeader title="Мои цели" subtitle="Краткосрочные, среднесрочные и долгосрочные цели с этапами и связанными задачами" actions={
        <button className="btn-primary" onClick={() => setDraft(newGoal({ horizon: horizon === 'all' ? 'short' : horizon }))}><Plus size={16} />Новая цель</button>
      } />
      <Hint id="goals" {...HINTS.goals} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Target} label="Активные цели" value={all.filter((g) => !g.completedAt).length} />
        <StatCard icon={Trophy} label="Достигнуто" value={all.filter((g) => g.completedAt).length} tone="ok" />
        <StatCard icon={CheckCircle2} label="Средний прогресс" value={`${avg}%`} tone="sky" />
        <StatCard icon={CalendarRange} label="Дедлайн в 30 дней" value={all.filter((g) => !g.completedAt && g.deadline && diffDays(g.deadline, today()) >= 0 && diffDays(g.deadline, today()) <= 30).length} tone="warn" />
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Tabs value={horizon} onChange={setHorizon} items={[{ value: 'all', label: 'Все' }, ...(['short', 'medium', 'long'] as GoalHorizon[]).map((h) => ({ value: h, label: GOAL_HORIZON[h].replace('ая', 'ые') }))]} />
        <select className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)} aria-label="Категория">
          <option value="all">Все категории</option>
          {Object.entries(GOAL_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="ml-auto"><Tabs value={state} onChange={setState} items={[{ value: 'active', label: 'В процессе' }, { value: 'done', label: 'Достигнутые' }]} /></div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={Target} title={state === 'done' ? 'Достигнутых целей пока нет' : 'Целей нет'} text="Сформулируйте цель, задайте желаемый результат, разбейте на этапы и привяжите задачи." action={<button className="btn-primary" onClick={() => setDraft(newGoal())}><Plus size={16} />Поставить цель</button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((g) => <GoalCard key={g.id} goal={g} onOpen={() => setDraft(structuredClone(g))} />)}
        </div>
      )}
      {draft && <GoalModal key={draft.id} initial={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}

function GoalCard({ goal: g, onOpen }: { goal: Goal; onOpen: () => void }) {
  const { data } = useStore();
  const p = goalProgress(g, data.tasks);
  const linked = data.tasks.filter((t) => t.goalId === g.id);
  const left = g.deadline ? diffDays(g.deadline, today()) : null;
  return (
    <button onClick={onOpen} className="card flex flex-col gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-pop">
      <div className="flex items-start gap-4">
        <Ring value={p} size={60} stroke={6} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            <span className="chip bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">{GOAL_CATEGORY[g.category]}</span>
            <span className="chip bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300">{GOAL_HORIZON[g.horizon]}</span>
            <DemoBadge show={g.demo} />
          </div>
          <p className="mt-1.5 break-words font-semibold">{g.title}</p>
          {g.description && <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{g.description}</p>}
        </div>
      </div>
      {(g.targetResult || g.currentResult) && (
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-ink-50 p-3 text-xs dark:bg-ink-850">
          <div><p className="text-ink-500">Сейчас</p><p className="font-semibold">{g.currentResult || '—'}</p></div>
          <div><p className="text-ink-500">Цель</p><p className="font-semibold">{g.targetResult || '—'}</p></div>
        </div>
      )}
      <StageSummary stages={g.stages} />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
        <span>Задач: {linked.filter((t) => t.status === 'done').length}/{linked.length}</span>
        {g.completedAt ? <span className="font-semibold text-emerald-600">Достигнута {formatDate(g.completedAt.slice(0, 10), data.settings.dateFormat)}</span>
          : g.deadline && <span className={cx(left! < 0 ? 'font-semibold text-rose-600' : left! <= 7 && 'font-semibold text-amber-600')}>
            {left! < 0 ? `Дедлайн прошёл ${formatDate(g.deadline, data.settings.dateFormat)}` : `До ${formatDate(g.deadline, data.settings.dateFormat)} · ${left} дн.`}
          </span>}
      </div>
    </button>
  );
}

export function GoalModal({ initial, onClose }: { initial: Goal; onClose: () => void }) {
  const { data, upsert, remove, archive, patch, toast } = useStore();
  const openTask = useTaskEditor();
  const confirm = useConfirm();
  const [g, setG] = useState(initial);
  const [err, setErr] = useState('');
  const exists = data.goals.some((x) => x.id === g.id);
  const set = (p: Partial<Goal>) => setG((x) => ({ ...x, ...p }));
  const linked = data.tasks.filter((t) => t.goalId === g.id && !t.archived);
  const free = data.tasks.filter((t) => !t.goalId && !t.archived && t.status !== 'done');
  const p = goalProgress(g, data.tasks);

  const save = (extra: Partial<Goal> = {}) => {
    if (!g.title.trim()) { setErr('Введите название цели.'); return false; }
    if (g.startDate && g.deadline && g.deadline < g.startDate) { setErr('Дедлайн раньше даты начала.'); return false; }
    upsert('goals', { ...g, ...extra, title: g.title.trim() });
    return true;
  };

  return (
    <Modal open onClose={onClose} title={exists ? 'Цель' : 'Новая цель'} size="lg" footer={<>
      {exists && (
        <div className="mr-auto flex gap-1">
          <button className="icon-btn hover:text-rose-600" title="Удалить" aria-label="Удалить" onClick={async () => {
            if (await confirm({ title: 'Удалить цель?', text: 'Связанные задачи останутся, но потеряют связь с целью.', danger: true, confirmLabel: 'Удалить' })) { remove('goals', g.id); toast('Цель удалена'); onClose(); }
          }}><Trash2 size={17} /></button>
          <button className="icon-btn" title="В архив" aria-label="В архив" onClick={() => { save(); archive('goals', g.id); toast('Цель перемещена в архив'); onClose(); }}><Archive size={17} /></button>
        </div>
      )}
      {g.completedAt
        ? <button className="btn-secondary" onClick={() => { if (save({ completedAt: undefined })) { toast('Цель снова в работе'); onClose(); } }}><Undo2 size={16} />Вернуть в работу</button>
        : exists && <button className="btn-secondary" onClick={() => { if (save({ completedAt: nowISO() })) { toast('Поздравляем! Цель достигнута'); onClose(); } }}><Trophy size={16} />Цель достигнута</button>}
      <button className="btn-primary" onClick={() => { if (save()) { toast(exists ? 'Цель сохранена' : 'Цель создана'); onClose(); } }}>Сохранить</button>
    </>}>
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <Ring value={p} size={56} stroke={6} />
          <input className="input !py-3 !text-base font-semibold" placeholder="Название цели" value={g.title} onChange={(e) => { set({ title: e.target.value }); setErr(''); }} aria-label="Название цели" />
        </div>
        {err && <p className="text-sm font-medium text-rose-600">{err}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Описание" className="sm:col-span-2" htmlFor="g-d"><textarea id="g-d" className="input min-h-[64px]" value={g.description} onChange={(e) => set({ description: e.target.value })} /></Field>
          <Field label="Категория" htmlFor="g-c">
            <select id="g-c" className="input" value={g.category} onChange={(e) => set({ category: e.target.value as GoalCategory })}>
              {Object.entries(GOAL_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Срок" htmlFor="g-h">
            <select id="g-h" className="input" value={g.horizon} onChange={(e) => set({ horizon: e.target.value as GoalHorizon })}>
              {(Object.keys(GOAL_HORIZON) as GoalHorizon[]).map((k) => <option key={k} value={k}>{GOAL_HORIZON[k]} ({GOAL_HORIZON_HINT[k]})</option>)}
            </select>
          </Field>
          <Field label="Дата начала" htmlFor="g-s"><input id="g-s" type="date" className="input" value={g.startDate} onChange={(e) => set({ startDate: e.target.value })} /></Field>
          <Field label="Дедлайн" htmlFor="g-dl"><input id="g-dl" type="date" className="input" value={g.deadline} onChange={(e) => set({ deadline: e.target.value })} /></Field>
          <Field label="Желаемый результат" htmlFor="g-t"><input id="g-t" className="input" placeholder="Например: 21 км, 100 000 сом, уровень B2" value={g.targetResult} onChange={(e) => set({ targetResult: e.target.value })} /></Field>
          <Field label="Текущий результат" htmlFor="g-cr"><input id="g-cr" className="input" value={g.currentResult} onChange={(e) => set({ currentResult: e.target.value })} /></Field>
        </div>

        <div>
          <p className="mb-2 font-display text-sm font-semibold">Этапы</p>
          <StageEditor stages={g.stages} onChange={(stages) => set({ stages })} />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="font-display text-sm font-semibold">Связанные задачи</p>
            <button className="btn-ghost !py-1 text-xs" onClick={() => { if (save()) openTask({ goalId: g.id }); }}><Plus size={14} />Новая задача</button>
          </div>
          {linked.length === 0 ? <p className="text-sm text-ink-500">Нет связанных задач. Прогресс цели учитывает этапы и выполнение связанных задач.</p> : (
            <div className="-mx-3">{linked.map((t) => (
              <div key={t.id} className="flex items-center"><div className="min-w-0 flex-1"><TaskRow task={t} compact /></div>
                <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => patch('tasks', t.id, { goalId: undefined })}>Отвязать</button></div>
            ))}</div>
          )}
          {free.length > 0 && (
            <select className="input mt-2" value="" onChange={(e) => { if (e.target.value) { save(); patch('tasks', e.target.value, { goalId: g.id }); } }} aria-label="Привязать задачу">
              <option value="">Привязать существующую задачу…</option>
              {free.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          )}
        </div>
        {exists && <div className="flex items-center gap-3 text-xs text-ink-500"><Progress value={p} size="sm" /><span className="num shrink-0">Общий прогресс {p}%</span></div>}
      </div>
    </Modal>
  );
}
