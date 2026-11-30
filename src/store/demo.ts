import { addDays, today } from '@/lib/date';
import { nowISO, uid } from '@/lib/calc';
import type { AppData, Stage } from '@/lib/types';

const stage = (title: string, status: Stage['status'], date = '', description = ''): Stage => ({
  id: uid(), title, description, date, status,
});

/** Демонстрационные данные. Все записи помечены флагом demo и удаляются отдельно. */
export function demoData(): Partial<AppData> {
  const t = today();
  const now = nowISO();
  const base = { createdAt: now, updatedAt: now, demo: true };
  const goalId = uid();
  const projectId = uid();
  const employeeId = uid();

  const log: Record<string, boolean> = {};
  for (let i = 1; i <= 20; i++) if (i % 4 !== 0) log[addDays(t, -i)] = true;

  return {
    tasks: [
      {
        ...base, id: uid(), title: 'Подготовить отчёт для руководителя', description: 'Итоги месяца: продажи, расходы, планы на следующий месяц.',
        date: t, startTime: '10:00', endTime: '12:00', category: 'Работа', priority: 'high', status: 'in_progress',
        subtasks: [
          { id: uid(), title: 'Собрать цифры продаж', done: true },
          { id: uid(), title: 'Сделать графики', done: false },
          { id: uid(), title: 'Отправить на проверку', done: false },
        ],
        stages: [], notes: '', repeat: 'none', remind: false,
      },
      {
        ...base, id: uid(), title: 'Пробежка 5 км', description: '', date: t, startTime: '07:00', endTime: '07:40',
        category: 'Здоровье', priority: 'medium', status: 'done', completedAt: now, subtasks: [], stages: [], notes: '',
        repeat: 'none', goalId, remind: false,
      },
      {
        ...base, id: uid(), title: 'Согласовать поставку с поставщиком', description: '', date: addDays(t, 1), startTime: '15:00', endTime: '',
        category: 'Бизнес', priority: 'urgent', status: 'todo', subtasks: [], stages: [], notes: '', repeat: 'none',
        projectId, business: true, assigneeId: employeeId, remind: true, remindBefore: 30,
      },
    ],
    goals: [
      {
        ...base, id: goalId, title: 'Пробежать полумарафон', description: 'Подготовиться и пробежать 21 км без остановок.',
        category: 'health', horizon: 'medium', startDate: addDays(t, -30), deadline: addDays(t, 120),
        targetResult: '21 км', currentResult: '8 км',
        stages: [
          stage('Бегать 3 раза в неделю', 'done', addDays(t, -20)),
          stage('Пробежать 10 км', 'in_progress', addDays(t, 20)),
          stage('Пробежать 15 км', 'todo', addDays(t, 60)),
          stage('Полумарафон', 'todo', addDays(t, 120)),
        ],
      },
    ],
    habits: [
      { ...base, id: uid(), title: 'Читать 20 минут', color: '#5243e4', weeklyTarget: 7, log, remindTime: '21:00', createdAt: new Date(Date.now() - 25 * 86400000).toISOString() },
    ],
    projects: [
      {
        ...base, id: projectId, title: 'Открытие онлайн-магазина', description: 'Запуск продаж через сайт и Instagram.',
        deadline: addDays(t, 45), category: 'Бизнес', status: 'in_progress', business: true,
        stages: [
          stage('Подготовка', 'done'), stage('Планирование', 'done'), stage('Начало работы', 'in_progress'),
          stage('Выполнение', 'todo'), stage('Проверка', 'todo'), stage('Завершение', 'todo'),
        ],
      },
    ],
    savings: [
      { ...base, id: uid(), title: 'Новый ноутбук', target: 80000, saved: 32000, currency: 'KGS', deadline: addDays(t, 90) },
    ],
    transactions: [
      { ...base, id: uid(), type: 'income', title: 'Зарплата', amount: 65000, currency: 'KGS', date: addDays(t, -3), category: 'Зарплата' },
      { ...base, id: uid(), type: 'expense', title: 'Продукты на неделю', amount: 4200, currency: 'KGS', date: addDays(t, -1), category: 'Продукты' },
    ],
    employees: [
      { ...base, id: employeeId, name: 'Айгерим Садыкова', position: 'Менеджер по закупкам', status: 'active', phone: '' },
    ],
    notes: [
      { ...base, id: uid(), title: 'Идеи для магазина', content: 'Добавить доставку по Бишкеку, сделать скидку на первый заказ.', category: 'Бизнес', pinned: true, projectId },
    ],
  };
}

export function withDemo(data: AppData): AppData {
  const demo = demoData();
  const out = { ...data, settings: { ...data.settings, demoSeeded: true } } as AppData;
  for (const [k, v] of Object.entries(demo)) {
    const key = k as keyof AppData;
    (out as unknown as Record<string, unknown>)[key] = [...((data[key] as unknown[]) ?? []), ...(v as unknown[])];
  }
  return out;
}
