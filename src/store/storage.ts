import type { AppData, CollectionKey, Settings } from '@/lib/types';

export const STORAGE_KEY = 'mlpp:data';
export const BACKUPS_KEY = 'mlpp:backups';
export const DATA_VERSION = 1;
const MAX_BACKUPS = 7;

export const COLLECTIONS: CollectionKey[] = [
  'tasks', 'goals', 'habits', 'projects', 'transactions', 'savings',
  'notes', 'events', 'employees', 'purchases', 'orders',
];

export const defaultSettings = (): Settings => ({
  name: '',
  avatar: '',
  theme: 'system',
  currency: 'KGS',
  dateFormat: 'DD.MM.YYYY',
  weekStart: 1,
  monthlyBudget: 0,
  rates: { KGS: 1, USD: 87.5, RUB: 1.1, EUR: 100 },
  notifications: { enabled: false, tasks: true, deadlines: true, habits: true, overdue: true, leadMinutes: 15 },
  alarm: { sound: true, volume: 80, vibrate: true, defaultBefore: 0 },
  demoSeeded: false,
  onboarded: false,
  mode: 'simple',
  hints: [],
});

export const emptyData = (): AppData => ({
  app: 'my-life-planner-pro',
  version: DATA_VERSION,
  settings: defaultSettings(),
  tasks: [], goals: [], habits: [], projects: [], transactions: [], savings: [],
  notes: [], events: [], employees: [], purchases: [], orders: [],
  notifications: [],
});

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Приводит любые данные (из хранилища или из файла) к актуальной структуре.
 * Здесь же — миграции между версиями структуры.
 */
export function migrate(raw: unknown): AppData {
  const base = emptyData();
  if (!isObj(raw)) return base;
  const v = typeof raw.version === 'number' ? raw.version : 0;
  const out: AppData = { ...base };

  const s = isObj(raw.settings) ? raw.settings : {};
  out.settings = {
    ...base.settings,
    ...(s as Partial<Settings>),
    rates: { ...base.settings.rates, ...(isObj(s.rates) ? (s.rates as Settings['rates']) : {}) },
    notifications: { ...base.settings.notifications, ...(isObj(s.notifications) ? (s.notifications as Settings['notifications']) : {}) },
    alarm: { ...base.settings.alarm, ...(isObj(s.alarm) ? (s.alarm as Settings['alarm']) : {}) },
    // у тех, кто уже пользовался приложением, знакомство не показываем повторно
    onboarded: typeof s.onboarded === 'boolean' ? s.onboarded : Object.keys(s).length > 0,
    mode: s.mode === 'advanced' ? 'advanced' : 'simple',
    hints: Array.isArray(s.hints) ? (s.hints as string[]).filter((x) => typeof x === 'string') : [],
  };

  for (const k of COLLECTIONS) {
    const arr = raw[k];
    (out as unknown as Record<string, unknown>)[k] = Array.isArray(arr)
      ? arr.filter((x) => isObj(x) && typeof x.id === 'string')
      : [];
  }
  out.notifications = Array.isArray(raw.notifications) ? (raw.notifications as AppData['notifications']).slice(0, 100) : [];

  // v0 → v1: у задач могли отсутствовать массивы этапов и подзадач
  if (v < 1) {
    out.tasks = out.tasks.map((t) => ({ ...t, notes: t.notes ?? '' }));
  }
  // нормализация массивов, чтобы старые записи не ломали интерфейс
  out.tasks = out.tasks.map((t) => ({ ...t, subtasks: t.subtasks ?? [], stages: t.stages ?? [], repeat: t.repeat ?? 'none' }));
  out.goals = out.goals.map((g) => ({ ...g, stages: g.stages ?? [] }));
  out.projects = out.projects.map((p) => ({ ...p, stages: p.stages ?? [] }));
  out.habits = out.habits.map((h) => ({ ...h, log: isObj(h.log) ? h.log : {} }));

  out.version = DATA_VERSION;
  return out;
}

export type LoadResult = { data: AppData; firstRun: boolean; error?: string };

export function loadData(): LoadResult {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { data: emptyData(), firstRun: true };
    return { data: migrate(JSON.parse(raw)), firstRun: false };
  } catch (e) {
    // Повреждённые данные не удаляем: сохраняем копию, чтобы их можно было восстановить
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) localStorage.setItem(`${STORAGE_KEY}:corrupted:${Date.now()}`, raw);
    } catch { /* пусто */ }
    return { data: emptyData(), firstRun: false, error: 'Сохранённые данные повреждены. Копия сохранена, можно восстановить из резервной копии в настройках.' };
  }
}

export function saveData(data: AppData): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return null;
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) {
      return 'Память браузера заполнена. Удалите фото профиля или старые записи и сделайте резервную копию.';
    }
    return 'Не удалось сохранить данные в браузере.';
  }
}

// ---------- резервные копии внутри браузера ----------
export interface BackupEntry {
  id: string;
  createdAt: string;
  reason: string;
  data: AppData;
}

export function listBackups(): BackupEntry[] {
  try {
    const raw = localStorage.getItem(BACKUPS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function createBackup(data: AppData, reason: string): boolean {
  const entry: BackupEntry = { id: String(Date.now()), createdAt: new Date().toISOString(), reason, data };
  let list = [entry, ...listBackups()].slice(0, MAX_BACKUPS);
  // при нехватке места оставляем меньше копий
  while (list.length) {
    try {
      localStorage.setItem(BACKUPS_KEY, JSON.stringify(list));
      return true;
    } catch {
      list = list.slice(0, list.length - 1);
    }
  }
  return false;
}

export function deleteBackup(id: string) {
  try {
    localStorage.setItem(BACKUPS_KEY, JSON.stringify(listBackups().filter((b) => b.id !== id)));
  } catch { /* пусто */ }
}

/** Автоматическая резервная копия раз в сутки. */
export function dailyAutoBackup(data: AppData) {
  const list = listBackups();
  const last = list.find((b) => b.reason === 'Автоматическая ежедневная копия');
  const todayStr = new Date().toISOString().slice(0, 10);
  if (last && last.createdAt.slice(0, 10) === todayStr) return;
  const hasContent = COLLECTIONS.some((k) => data[k].some((x) => !x.demo));
  if (hasContent) createBackup(data, 'Автоматическая ежедневная копия');
}

// ---------- проверка файла импорта ----------
export interface ImportCheck {
  ok: boolean;
  error?: string;
  data?: AppData;
  counts?: Record<string, number>;
  warnings: string[];
}

export function validateImport(text: string): ImportCheck {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Файл не является корректным JSON.', warnings };
  }
  if (!isObj(parsed)) return { ok: false, error: 'Неверная структура файла.', warnings };
  if (parsed.app !== 'my-life-planner-pro') {
    return { ok: false, error: 'Этот файл создан не в MY LIFE PLANNER PRO.', warnings };
  }
  if (typeof parsed.version === 'number' && parsed.version > DATA_VERSION) {
    return { ok: false, error: 'Файл создан более новой версией приложения. Обновите приложение.', warnings };
  }
  for (const k of COLLECTIONS) {
    const arr = parsed[k];
    if (arr !== undefined && !Array.isArray(arr)) return { ok: false, error: `Раздел «${k}» повреждён.`, warnings };
    if (Array.isArray(arr)) {
      const bad = arr.filter((x) => !isObj(x) || typeof x.id !== 'string').length;
      if (bad) warnings.push(`Пропущено повреждённых записей в разделе «${k}»: ${bad}.`);
    }
  }
  const data = migrate(parsed);
  const counts: Record<string, number> = {};
  for (const k of COLLECTIONS) counts[k] = data[k].length;
  return { ok: true, data, counts, warnings };
}

/** Объединение: записи с одинаковым id берутся из файла, остальные сохраняются. */
export function mergeData(current: AppData, incoming: AppData): AppData {
  const out: AppData = { ...current };
  for (const k of COLLECTIONS) {
    const map = new Map<string, unknown>();
    for (const x of current[k]) map.set(x.id, x);
    for (const x of incoming[k]) map.set(x.id, x);
    (out as unknown as Record<string, unknown>)[k] = Array.from(map.values());
  }
  return out;
}
