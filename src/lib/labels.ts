import type {
  Currency, EmployeeStatus, GoalCategory, GoalHorizon, OrderStatus, Priority,
  ProjectStatus, PurchaseStatus, Repeat, StageStatus, TaskStatus,
} from './types';

export const TASK_STATUS: Record<TaskStatus, string> = {
  todo: 'Не начато',
  in_progress: 'В работе',
  review: 'На проверке',
  done: 'Завершено',
};

export const PROJECT_STATUS: Record<ProjectStatus, string> = {
  planned: 'Запланировано',
  in_progress: 'В работе',
  review: 'На проверке',
  done: 'Завершено',
};

export const STAGE_STATUS: Record<StageStatus, string> = {
  todo: 'Не начат',
  in_progress: 'В процессе',
  done: 'Выполнен',
};

export const PRIORITY: Record<Priority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
  urgent: 'Срочный',
};
export const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export const PRIORITY_STYLE: Record<Priority, string> = {
  low: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300',
  medium: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  high: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  urgent: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};

export const STATUS_STYLE: Record<TaskStatus | ProjectStatus, string> = {
  todo: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300',
  planned: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300',
  in_progress: 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200',
  review: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  done: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
};

export const REPEAT: Record<Repeat, string> = {
  none: 'Не повторять',
  daily: 'Каждый день',
  weekdays: 'По будням',
  weekly: 'Каждую неделю',
  monthly: 'Каждый месяц',
  yearly: 'Каждый год',
};

export const TASK_CATEGORIES = ['Работа', 'Личное', 'Учёба', 'Здоровье', 'Дом', 'Финансы', 'Бизнес', 'Семья', 'Другое'];
export const PROJECT_CATEGORIES = ['Работа', 'Бизнес', 'Личное', 'Учёба', 'Дом', 'Другое'];
export const NOTE_CATEGORIES = ['Общее', 'Идеи', 'Работа', 'Личное', 'Учёба', 'Бизнес'];

export const GOAL_CATEGORY: Record<GoalCategory, string> = {
  personal: 'Личное развитие',
  work: 'Работа',
  business: 'Бизнес',
  education: 'Образование',
  health: 'Здоровье и спорт',
  finance: 'Финансы',
  family: 'Семья',
  other: 'Другое',
};

export const GOAL_HORIZON: Record<GoalHorizon, string> = {
  short: 'Краткосрочная',
  medium: 'Среднесрочная',
  long: 'Долгосрочная',
};
export const GOAL_HORIZON_HINT: Record<GoalHorizon, string> = {
  short: 'до 3 месяцев',
  medium: '3–12 месяцев',
  long: 'больше года',
};

export const INCOME_CATEGORIES = ['Зарплата', 'Бизнес', 'Фриланс', 'Подарки', 'Инвестиции', 'Другое'];
export const EXPENSE_CATEGORIES = ['Продукты', 'Транспорт', 'Жильё', 'Связь', 'Здоровье', 'Одежда', 'Образование', 'Развлечения', 'Кафе', 'Бизнес', 'Другое'];

export const CURRENCIES: Currency[] = ['KGS', 'USD', 'RUB', 'EUR'];
export const CURRENCY_NAME: Record<Currency, string> = {
  KGS: 'Кыргызский сом',
  USD: 'Доллар США',
  RUB: 'Российский рубль',
  EUR: 'Евро',
};
export const CURRENCY_SYMBOL: Record<Currency, string> = { KGS: 'сом', USD: '$', RUB: '₽', EUR: '€' };

export const EMPLOYEE_STATUS: Record<EmployeeStatus, string> = {
  active: 'Работает',
  vacation: 'В отпуске',
  sick: 'На больничном',
  inactive: 'Не работает',
};
export const PURCHASE_STATUS: Record<PurchaseStatus, string> = {
  planned: 'Запланировано',
  ordered: 'Заказано',
  received: 'Получено',
  cancelled: 'Отменено',
};
export const ORDER_STATUS: Record<OrderStatus, string> = {
  new: 'Новый',
  in_progress: 'В работе',
  ready: 'Готов',
  delivered: 'Выдан',
  cancelled: 'Отменён',
};

export const HABIT_COLORS = ['#5243e4', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#14b8a6'];

export const CHART_COLORS = ['#5243e4', '#10b981', '#f59e0b', '#0ea5e9', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6', '#64748b'];
