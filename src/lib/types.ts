// Единая модель данных приложения. Версия структуры хранится в AppData.version.

export type ID = string;
export type ISODate = string; // YYYY-MM-DD
export type Currency = 'KGS' | 'USD' | 'RUB' | 'EUR';

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type StageStatus = 'todo' | 'in_progress' | 'done';
export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly';

export interface Stage {
  id: ID;
  title: string;
  description: string;
  date: ISODate | '';
  status: StageStatus;
}

export interface Subtask {
  id: ID;
  title: string;
  done: boolean;
}

interface Base {
  id: ID;
  createdAt: string; // ISO datetime
  updatedAt: string;
  demo?: boolean;
  archived?: boolean;
  archivedAt?: string;
}

export interface Task extends Base {
  title: string;
  description: string;
  date: ISODate | '';
  startTime: string; // HH:MM
  endTime: string;
  category: string;
  priority: Priority;
  status: TaskStatus;
  subtasks: Subtask[];
  stages: Stage[];
  notes: string;
  repeat: Repeat;
  completedAt?: string;
  goalId?: ID;
  projectId?: ID;
  assigneeId?: ID;
  business?: boolean;
  remind?: boolean;
  /** За сколько минут до начала напомнить (0 — ровно во время начала). */
  remindBefore?: number;
  /** Отложенный будильник: напомнить снова в это время (ISO). */
  snoozeUntil?: string;
  /** Для какого срабатывания будильник уже закрыт (дата, время и смещение). */
  alarmDoneFor?: string;
}

export type GoalCategory = 'personal' | 'work' | 'business' | 'education' | 'health' | 'finance' | 'family' | 'other';
export type GoalHorizon = 'short' | 'medium' | 'long';

export interface Goal extends Base {
  title: string;
  description: string;
  category: GoalCategory;
  horizon: GoalHorizon;
  startDate: ISODate | '';
  deadline: ISODate | '';
  targetResult: string;
  currentResult: string;
  stages: Stage[];
  completedAt?: string;
  business?: boolean;
}

export interface Habit extends Base {
  title: string;
  color: string;
  weeklyTarget: number; // раз в неделю
  log: Record<ISODate, boolean>;
  remindTime: string; // HH:MM или ''
}

export type ProjectStatus = 'planned' | 'in_progress' | 'review' | 'done';

export interface Project extends Base {
  title: string;
  description: string;
  deadline: ISODate | '';
  category: string;
  status: ProjectStatus;
  stages: Stage[];
  business?: boolean;
  completedAt?: string;
}

export interface Transaction extends Base {
  type: 'income' | 'expense';
  title: string;
  amount: number;
  currency: Currency;
  date: ISODate;
  category: string;
  business?: boolean;
}

export interface SavingsGoal extends Base {
  title: string;
  target: number;
  saved: number;
  currency: Currency;
  deadline: ISODate | '';
}

export interface Note extends Base {
  title: string;
  content: string;
  category: string;
  pinned: boolean;
  taskId?: ID;
  projectId?: ID;
}

export interface CalendarEvent extends Base {
  title: string;
  date: ISODate;
  time: string;
  description: string;
}

export type EmployeeStatus = 'active' | 'vacation' | 'sick' | 'inactive';
export interface Employee extends Base {
  name: string;
  position: string;
  status: EmployeeStatus;
  phone: string;
}

export type PurchaseStatus = 'planned' | 'ordered' | 'received' | 'cancelled';
export interface Purchase extends Base {
  title: string;
  supplier: string;
  quantity: number;
  amount: number;
  currency: Currency;
  date: ISODate | '';
  status: PurchaseStatus;
}

export type OrderStatus = 'new' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';
export interface Order extends Base {
  client: string;
  title: string;
  amount: number;
  currency: Currency;
  date: ISODate;
  deadline: ISODate | '';
  status: OrderStatus;
}

export interface AppNotification {
  id: ID;
  key: string; // ключ дедупликации
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  link?: string;
}

export type DateFormat = 'DD.MM.YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
export type Theme = 'light' | 'dark' | 'system';

export interface Settings {
  name: string;
  avatar: string; // data URL
  theme: Theme;
  currency: Currency;
  dateFormat: DateFormat;
  weekStart: 1 | 0; // 1 — понедельник, 0 — воскресенье
  monthlyBudget: number;
  rates: Record<Currency, number>; // стоимость 1 единицы в KGS
  notifications: {
    enabled: boolean;
    tasks: boolean;
    deadlines: boolean;
    habits: boolean;
    overdue: boolean;
    leadMinutes: number;
  };
  alarm: {
    sound: boolean;
    volume: number; // 0–100
    vibrate: boolean;
    defaultBefore: number; // минут до начала по умолчанию
  };
  demoSeeded: boolean;
  /** Пройдено ли знакомство (до этого показывается приветственная страница). */
  onboarded: boolean;
  /** Простой режим — только основное; расширенный — все функции. */
  mode: 'simple' | 'advanced';
  /** Закрытые пользователем подсказки. */
  hints: string[];
}

export interface AppData {
  app: 'my-life-planner-pro';
  version: number;
  settings: Settings;
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  projects: Project[];
  transactions: Transaction[];
  savings: SavingsGoal[];
  notes: Note[];
  events: CalendarEvent[];
  employees: Employee[];
  purchases: Purchase[];
  orders: Order[];
  notifications: AppNotification[];
}

export type CollectionKey =
  | 'tasks' | 'goals' | 'habits' | 'projects' | 'transactions' | 'savings'
  | 'notes' | 'events' | 'employees' | 'purchases' | 'orders';

export type CollectionItem<K extends CollectionKey> = AppData[K][number];
