import type { Task } from './types';
import { downloadFile } from './export';

export const REMIND_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: 'В момент начала' },
  { value: 5, label: 'За 5 минут' },
  { value: 10, label: 'За 10 минут' },
  { value: 15, label: 'За 15 минут' },
  { value: 30, label: 'За 30 минут' },
  { value: 60, label: 'За 1 час' },
  { value: 120, label: 'За 2 часа' },
  { value: 1440, label: 'За 1 день' },
];

export const remindLabel = (m: number) => REMIND_OPTIONS.find((o) => o.value === m)?.label.toLowerCase() ?? `за ${m} мин`;

/** Время начала задачи как Date (локальное время). */
export function taskStart(t: Task): Date | null {
  if (!t.date || !t.startTime) return null;
  const [y, m, d] = t.date.split('-').map(Number);
  const [hh, mm] = t.startTime.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/** Ключ конкретного срабатывания: при смене даты, времени или смещения будильник снова «взводится». */
export const occurrenceKey = (t: Task) => `${t.date}T${t.startTime}|${t.remindBefore ?? 0}`;

/** Когда должен прозвенеть будильник задачи (с учётом «Отложить»). null — не нужен. */
export function alarmTime(t: Task): Date | null {
  if (t.archived || t.status === 'done' || t.remind === false) return null;
  const start = taskStart(t);
  if (!start) return null;
  if (t.alarmDoneFor === occurrenceKey(t)) return null;
  const at = new Date(start.getTime() - (t.remindBefore ?? 0) * 60000);
  if (t.snoozeUntil) {
    const s = new Date(t.snoozeUntil);
    if (s > at) return s;
  }
  return at;
}

// ---------- календарь телефона ----------
const pad = (n: number) => String(n).padStart(2, '0');
const icsDate = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => `\\${c}`);

function taskEnd(t: Task, start: Date): Date {
  if (t.endTime && t.endTime > t.startTime) {
    const [hh, mm] = t.endTime.split(':').map(Number);
    return new Date(start.getFullYear(), start.getMonth(), start.getDate(), hh, mm);
  }
  return new Date(start.getTime() + 30 * 60000);
}

function vevent(t: Task): string | null {
  const start = taskStart(t);
  if (!start) return null;
  const before = t.remindBefore ?? 0;
  return [
    'BEGIN:VEVENT',
    `UID:${t.id}@my-life-planner-pro`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(taskEnd(t, start))}`,
    `SUMMARY:${icsText(t.title)}`,
    t.description ? `DESCRIPTION:${icsText(t.description)}` : '',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(t.title)}`,
    `TRIGGER:-PT${before}M`,
    'END:VALARM',
    'END:VEVENT',
  ].filter(Boolean).join('\r\n');
}

/** Файл .ics: открывается календарём телефона или компьютера, напоминание срабатывает даже при закрытом браузере. */
export function exportICS(tasks: Task[], filename: string) {
  const events = tasks.map(vevent).filter(Boolean);
  if (!events.length) return 0;
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MY LIFE PLANNER PRO//RU', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].join('\r\n');
  downloadFile(filename, body, 'text/calendar;charset=utf-8');
  return events.length;
}

/** Ссылка «Добавить в Google Календарь» — бесплатно, напоминание придёт на телефон с Google Календарём. */
export function googleCalendarUrl(t: Task): string | null {
  const start = taskStart(t);
  if (!start) return null;
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: t.title,
    dates: `${icsDate(start)}/${icsDate(taskEnd(t, start))}`,
    details: [t.description, 'Создано в MY LIFE PLANNER PRO'].filter(Boolean).join('\n'),
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}
