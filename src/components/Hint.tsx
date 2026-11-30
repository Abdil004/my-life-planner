import { Lightbulb, X } from 'lucide-react';
import { useStore } from '@/store/AppStore';

/** Подсказка при первом посещении раздела. После закрытия больше не показывается. */
export function Hint({ id, title, text }: { id: string; title: string; text: string }) {
  const { data, updateSettings } = useStore();
  if (data.settings.hints.includes(id)) return null;
  const close = () => updateSettings({ hints: [...data.settings.hints, id] });
  return (
    <div className="no-print mb-5 flex animate-fadeIn items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10" role="note">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm dark:bg-ink-900 dark:text-brand-300"><Lightbulb size={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink-900 dark:text-white">{title}</p>
        <p className="mt-0.5 text-sm text-ink-600 dark:text-ink-300">{text}</p>
      </div>
      <button className="icon-btn h-8 w-8" onClick={close} aria-label="Закрыть подсказку" title="Понятно, больше не показывать"><X size={16} /></button>
    </div>
  );
}

export const HINTS = {
  home: { title: 'Это ваша главная страница', text: 'Здесь задачи на сегодня и ваш прогресс. Нажмите «Добавить задачу», чтобы начать. Отмечайте выполненное кружком слева.' },
  tasks: { title: 'Здесь ты можешь создавать задачи', text: 'Нажмите «Новая задача», напишите, что нужно сделать, и выберите день. Можно включить напоминание — сайт позвонит, как будильник.' },
  calendar: { title: 'Календарь — ваш план по дням', text: 'Переключайте «День», «Неделя», «Месяц», «Год». На компьютере задачи можно перетаскивать между днями.' },
  goals: { title: 'Здесь находятся твои долгосрочные цели', text: 'Поставьте цель, укажите срок и разбейте её на шаги. Прогресс посчитается сам.' },
  habits: { title: 'Отмечай привычки каждый день', text: 'Нажимайте на клетку дня, когда выполнили привычку. Чем длиннее серия дней — тем лучше.' },
  projects: { title: 'Проекты — для больших дел', text: 'Разбейте большое дело на задачи и следите, на каком оно этапе: «Запланировано», «В работе», «Готово».' },
  finance: { title: 'Записывайте доходы и расходы', text: 'Нажмите «Доход» или «Расход», введите сумму — приложение посчитает остаток за месяц.' },
  notes: { title: 'Заметки — для мыслей и идей', text: 'Всё сохраняется автоматически. Важные заметки можно закрепить сверху.' },
  stats: { title: 'Здесь можно посмотреть свои результаты', text: 'Сколько задач выполнено, как вы продвигаетесь к целям и привычкам. Выберите период сверху.' },
} as const;
