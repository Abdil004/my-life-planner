import {
  Archive, BarChart3, Briefcase, CalendarDays, CheckSquare, FolderKanban, Home, NotebookPen, Repeat, Settings, Target, Wallet,
} from 'lucide-react';

/** Основные разделы — всегда в меню. */
export const NAV = [
  { to: '/', label: 'Главная', icon: Home },
  { to: '/tasks', label: 'Мои задачи', icon: CheckSquare },
  { to: '/calendar', label: 'Календарь', icon: CalendarDays },
  { to: '/goals', label: 'Мои цели', icon: Target },
  { to: '/habits', label: 'Привычки', icon: Repeat },
  { to: '/projects', label: 'Проекты', icon: FolderKanban },
  { to: '/finance', label: 'Финансы', icon: Wallet },
  { to: '/notes', label: 'Заметки', icon: NotebookPen },
  { to: '/analytics', label: 'Статистика', icon: BarChart3 },
  { to: '/settings', label: 'Настройки', icon: Settings },
] as const;

/** Дополнительные разделы — в группе «Ещё». */
export const MORE = [
  { to: '/business', label: 'Бизнес', icon: Briefcase },
  { to: '/archive', label: 'Архив', icon: Archive },
] as const;
