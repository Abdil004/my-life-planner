import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData, AppNotification, CollectionItem, CollectionKey, Settings, Task } from '@/lib/types';
import { nowISO, uid } from '@/lib/calc';
import { nextOccurrence } from '@/lib/date';
import { COLLECTIONS, createBackup, dailyAutoBackup, emptyData, loadData, saveData, STORAGE_KEY, migrate } from './storage';
import { withDemo } from './demo';

type Updater = (d: AppData) => AppData;

export interface Toast {
  id: string;
  text: string;
  tone: 'ok' | 'error' | 'info';
  action?: { label: string; run: () => void };
}

interface Store {
  data: AppData;
  saveError: string | null;
  loadError: string | null;
  set: (fn: Updater) => void;
  upsert: <K extends CollectionKey>(key: K, item: CollectionItem<K>) => void;
  patch: <K extends CollectionKey>(key: K, id: string, p: Partial<CollectionItem<K>>) => void;
  remove: <K extends CollectionKey>(key: K, id: string) => void;
  archive: <K extends CollectionKey>(key: K, id: string, value?: boolean) => void;
  setTaskStatus: (id: string, status: Task['status']) => void;
  updateSettings: (p: Partial<Settings>) => void;
  addNotification: (n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => boolean;
  clearDemo: () => number;
  loadDemo: () => void;
  replaceAll: (d: AppData, reason: string) => void;
  resetAll: () => void;
  toasts: Toast[];
  toast: (text: string, tone?: Toast['tone'], action?: Toast['action']) => void;
  dismissToast: (id: string) => void;
}

const Ctx = createContext<Store | null>(null);

function initial(): { data: AppData; error: string | null } {
  const { data, firstRun, error } = loadData();
  if (firstRun && !data.settings.demoSeeded) return { data: withDemo(data), error: null };
  return { data, error: error ?? null };
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [{ data: init, error: loadErr }] = useState(initial);
  const [data, setData] = useState<AppData>(init);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const first = useRef(true);

  // Автосохранение: каждое изменение записывается с небольшой задержкой
  useEffect(() => {
    if (first.current) {
      first.current = false;
      setSaveError(saveData(data));
      dailyAutoBackup(data);
      return;
    }
    const t = setTimeout(() => setSaveError(saveData(data)), 250);
    return () => clearTimeout(t);
  }, [data]);

  // Сохранение перед закрытием вкладки
  useEffect(() => {
    const h = () => saveData(dataRef.current);
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);
  const dataRef = useRef(data);
  dataRef.current = data;

  // Синхронизация между вкладками
  useEffect(() => {
    const h = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try { setData(migrate(JSON.parse(e.newValue))); } catch { /* пусто */ }
      }
    };
    window.addEventListener('storage', h);
    return () => window.removeEventListener('storage', h);
  }, []);

  // Тема
  useEffect(() => {
    const apply = () => {
      const t = data.settings.theme;
      const dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#161825' : '#5243e4');
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [data.settings.theme]);

  const set = useCallback((fn: Updater) => setData((d) => fn(d)), []);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'ok', action?: Toast['action']) => {
    const id = uid();
    setToasts((t) => [...t.slice(-3), { id, text, tone, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 7000 : 3500);
  }, []);
  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const upsert = useCallback(<K extends CollectionKey>(key: K, item: CollectionItem<K>) => {
    setData((d) => {
      const list = d[key] as CollectionItem<K>[];
      const stamped = { ...item, updatedAt: nowISO() } as CollectionItem<K>;
      const exists = list.some((x) => x.id === item.id);
      return { ...d, [key]: exists ? list.map((x) => (x.id === item.id ? stamped : x)) : [stamped, ...list] };
    });
  }, []);

  const patch = useCallback(<K extends CollectionKey>(key: K, id: string, p: Partial<CollectionItem<K>>) => {
    setData((d) => ({
      ...d,
      [key]: (d[key] as CollectionItem<K>[]).map((x) => (x.id === id ? { ...x, ...p, updatedAt: nowISO() } : x)),
    }));
  }, []);

  const remove = useCallback(<K extends CollectionKey>(key: K, id: string) => {
    setData((d) => unlinkRefs({ ...d, [key]: (d[key] as CollectionItem<K>[]).filter((x) => x.id !== id) }));
  }, []);

  const archive = useCallback(<K extends CollectionKey>(key: K, id: string, value = true) => {
    setData((d) => ({
      ...d,
      [key]: (d[key] as CollectionItem<K>[]).map((x) =>
        x.id === id ? { ...x, archived: value, archivedAt: value ? nowISO() : undefined, updatedAt: nowISO() } : x),
    }));
  }, []);

  /** Смена статуса задачи. Для повторяющихся задач при завершении создаётся следующая. */
  const setTaskStatus = useCallback((id: string, status: Task['status']) => {
    setData((d) => {
      const t = d.tasks.find((x) => x.id === id);
      if (!t) return d;
      const now = nowISO();
      const updated: Task = { ...t, status, updatedAt: now, completedAt: status === 'done' ? now : undefined };
      let tasks = d.tasks.map((x) => (x.id === id ? updated : x));
      if (status === 'done' && t.status !== 'done' && t.repeat !== 'none' && t.date) {
        const next = nextOccurrence(t.date, t.repeat);
        const exists = next && d.tasks.some((x) => x.title === t.title && x.date === next && x.repeat === t.repeat);
        if (next && !exists) {
          tasks = [{
            ...t, id: uid(), date: next, status: 'todo', completedAt: undefined, createdAt: now, updatedAt: now,
            subtasks: t.subtasks.map((s) => ({ ...s, id: uid(), done: false })),
            stages: t.stages.map((s) => ({ ...s, id: uid(), status: 'todo' })),
          }, ...tasks];
        }
      }
      return { ...d, tasks };
    });
  }, []);

  const updateSettings = useCallback((p: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...p } }));
  }, []);

  const addNotification = useCallback((n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => {
    if (dataRef.current.notifications.some((x) => x.key === n.key)) return false;
    setData((d) => d.notifications.some((x) => x.key === n.key) ? d : ({
      ...d,
      notifications: [{ ...n, id: uid(), createdAt: nowISO(), read: false }, ...d.notifications].slice(0, 100),
    }));
    return true;
  }, []);

  const clearDemo = useCallback(() => {
    const cur = dataRef.current;
    const count = COLLECTIONS.reduce((s, k) => s + cur[k].filter((x) => x.demo).length, 0);
    setData((d) => {
      const out = { ...d } as AppData;
      for (const k of COLLECTIONS) (out as unknown as Record<string, unknown>)[k] = (d[k] as { demo?: boolean }[]).filter((x) => !x.demo);
      return unlinkRefs(out);
    });
    return count;
  }, []);

  const loadDemo = useCallback(() => setData((d) => withDemo(d)), []);

  const replaceAll = useCallback((next: AppData, reason: string) => {
    createBackup(dataRef.current, reason);
    setData(migrate(next));
  }, []);

  const resetAll = useCallback(() => {
    createBackup(dataRef.current, 'Перед полной очисткой данных');
    const fresh = emptyData();
    fresh.settings.demoSeeded = true;
    // знакомство повторно не показываем, выбранный режим и тему сохраняем
    fresh.settings.onboarded = true;
    fresh.settings.mode = dataRef.current.settings.mode;
    fresh.settings.theme = dataRef.current.settings.theme;
    fresh.settings.hints = dataRef.current.settings.hints;
    setData(fresh);
  }, []);

  const value = useMemo<Store>(() => ({
    data, saveError, loadError: loadErr, set, upsert, patch, remove, archive, setTaskStatus, updateSettings,
    addNotification, clearDemo, loadDemo, replaceAll, resetAll, toasts, toast, dismissToast,
  }), [data, saveError, loadErr, set, upsert, patch, remove, archive, setTaskStatus, updateSettings,
    addNotification, clearDemo, loadDemo, replaceAll, resetAll, toasts, toast, dismissToast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Убирает ссылки на удалённые записи, чтобы не оставалось «висящих» связей. */
function unlinkRefs(d: AppData): AppData {
  const goals = new Set(d.goals.map((x) => x.id));
  const projects = new Set(d.projects.map((x) => x.id));
  const employees = new Set(d.employees.map((x) => x.id));
  const tasks = new Set(d.tasks.map((x) => x.id));
  return {
    ...d,
    tasks: d.tasks.map((t) => {
      if ((t.goalId && !goals.has(t.goalId)) || (t.projectId && !projects.has(t.projectId)) || (t.assigneeId && !employees.has(t.assigneeId))) {
        return {
          ...t,
          goalId: t.goalId && goals.has(t.goalId) ? t.goalId : undefined,
          projectId: t.projectId && projects.has(t.projectId) ? t.projectId : undefined,
          assigneeId: t.assigneeId && employees.has(t.assigneeId) ? t.assigneeId : undefined,
        };
      }
      return t;
    }),
    notes: d.notes.map((n) => {
      if ((n.taskId && !tasks.has(n.taskId)) || (n.projectId && !projects.has(n.projectId))) {
        return {
          ...n,
          taskId: n.taskId && tasks.has(n.taskId) ? n.taskId : undefined,
          projectId: n.projectId && projects.has(n.projectId) ? n.projectId : undefined,
        };
      }
      return n;
    }),
  };
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore вне AppStoreProvider');
  return s;
}

export function useSettings() {
  return useStore().data.settings;
}
