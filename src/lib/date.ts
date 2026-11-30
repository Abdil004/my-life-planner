import type { DateFormat, ISODate, Repeat } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const WEEKDAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
export const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export const today = (): ISODate => toISO(new Date());

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function addMonths(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toISO(d);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 86400000);
}

export function startOfWeek(s: ISODate, weekStart: 0 | 1 = 1): ISODate {
  const d = fromISO(s);
  const shift = (d.getDay() - weekStart + 7) % 7;
  d.setDate(d.getDate() - shift);
  return toISO(d);
}

export function weekDays(s: ISODate, weekStart: 0 | 1 = 1): ISODate[] {
  const start = startOfWeek(s, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function monthGrid(year: number, month: number, weekStart: 0 | 1 = 1): ISODate[] {
  const first = toISO(new Date(year, month, 1));
  const start = startOfWeek(first, weekStart);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function weekdayHeaders(weekStart: 0 | 1 = 1): string[] {
  return Array.from({ length: 7 }, (_, i) => WEEKDAYS_SHORT[(i + weekStart) % 7]);
}

export function formatDate(s: ISODate | '' | undefined, fmt: DateFormat = 'DD.MM.YYYY'): string {
  if (!s) return '—';
  const [y, m, d] = s.slice(0, 10).split('-');
  if (!y || !m || !d) return '—';
  if (fmt === 'YYYY-MM-DD') return `${y}-${m}-${d}`;
  if (fmt === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  return `${d}.${m}.${y}`;
}

export function formatDateTime(iso: string, fmt: DateFormat = 'DD.MM.YYYY'): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return `${formatDate(toISO(d), fmt)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function longDate(s: ISODate): string {
  const d = fromISO(s);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`;
}

export function shortDay(s: ISODate): string {
  const d = fromISO(s);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function relativeDay(s: ISODate): string {
  const n = diffDays(s, today());
  if (n === 0) return 'Сегодня';
  if (n === 1) return 'Завтра';
  if (n === -1) return 'Вчера';
  if (n > 1 && n < 7) return `Через ${n} ${plural(n, 'день', 'дня', 'дней')}`;
  if (n < -1) return `${-n} ${plural(-n, 'день', 'дня', 'дней')} назад`;
  return shortDay(s);
}

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

export function nextOccurrence(date: ISODate, repeat: Repeat): ISODate | null {
  switch (repeat) {
    case 'daily': return addDays(date, 1);
    case 'weekdays': {
      let n = addDays(date, 1);
      while ([0, 6].includes(fromISO(n).getDay())) n = addDays(n, 1);
      return n;
    }
    case 'weekly': return addDays(date, 7);
    case 'monthly': return addMonths(date, 1);
    case 'yearly': return addMonths(date, 12);
    default: return null;
  }
}

export function inRange(s: ISODate | '', from: ISODate, to: ISODate): boolean {
  return !!s && s >= from && s <= to;
}

export function nowTime(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}
