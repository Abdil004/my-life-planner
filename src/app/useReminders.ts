import { useEffect, useRef } from 'react';
import { useStore } from '@/store/AppStore';
import { addDays, diffDays, nowTime, today } from '@/lib/date';

export function notificationPermission(): NotificationPermission | 'unsupported' {
  return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function minutes(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function systemNotify(title: string, body: string) {
  if (notificationPermission() !== 'granted') return;
  try {
    // Через сервис-воркер уведомления работают и в установленном приложении (PWA)
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready.then((r) => r.showNotification(title, { body, icon: './icon-192.png', tag: title + body })).catch(() => new Notification(title, { body }));
    } else {
      new Notification(title, { body, icon: './icon-192.png' });
    }
  } catch { /* пусто */ }
}

/**
 * Напоминания работают, пока приложение открыто во вкладке браузера или установлено как PWA и запущено.
 * В закрытом браузере уведомления не приходят — для этого нужен сервер push-уведомлений.
 */
export function useReminders() {
  const { data, addNotification } = useStore();
  const ref = useRef(data);
  ref.current = data;

  useEffect(() => {
    const check = () => {
      const d = ref.current;
      const s = d.settings.notifications;
      const t = today();
      const now = minutes(nowTime());
      const push = (key: string, title: string, body: string, link: string) => {
        if (addNotification({ key, title, body, link }) && s.enabled) systemNotify(title, body);
      };
      const tasks = d.tasks.filter((x) => !x.archived && x.status !== 'done');

      if (s.overdue) {
        const overdue = tasks.filter((x) => x.date && x.date < t);
        if (overdue.length) push(`overdue:${t}`, 'Просроченные задачи', `Просрочено задач: ${overdue.length}. Перенесите их или выполните.`, '/tasks?filter=overdue');
      }
      if (s.deadlines) {
        const tomorrow = addDays(t, 1);
        for (const task of tasks) {
          if (task.date === tomorrow && (task.priority === 'high' || task.priority === 'urgent')) {
            push(`deadline:task:${task.id}:${task.date}`, 'Дедлайн завтра', task.title, '/tasks');
          }
        }
        for (const g of d.goals) {
          if (g.archived || g.completedAt || !g.deadline) continue;
          const n = diffDays(g.deadline, t);
          if (n >= 0 && n <= 3) push(`deadline:goal:${g.id}:${g.deadline}`, 'Приближается дедлайн цели', `${g.title} — осталось дней: ${n}`, '/goals');
        }
        for (const p of d.projects) {
          if (p.archived || p.status === 'done' || !p.deadline) continue;
          const n = diffDays(p.deadline, t);
          if (n >= 0 && n <= 3) push(`deadline:project:${p.id}:${p.deadline}`, 'Приближается дедлайн проекта', `${p.title} — осталось дней: ${n}`, '/projects');
        }
      }
      if (s.habits) {
        for (const h of d.habits) {
          if (h.archived || !h.remindTime || h.log[t]) continue;
          if (now >= minutes(h.remindTime)) push(`habit:${h.id}:${t}`, 'Напоминание о привычке', `Не забудьте: ${h.title}`, '/habits');
        }
      }
    };
    const first = setTimeout(check, 1500);
    const id = setInterval(check, 30000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [addNotification]);
}
