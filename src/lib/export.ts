import type { AppData } from './types';
import { CURRENCY_NAME, PRIORITY, TASK_STATUS, REPEAT } from './labels';
import { formatDate, today } from './date';

type SaveHost = { use?: (name: string) => Promise<{ save: (r: { filename: string; data: string }) => Promise<unknown> } | null> };

/**
 * Сохраняет файл. Обычно — стандартное скачивание браузера.
 * Если приложение открыто внутри предпросмотра claude.ai, где прямое скачивание запрещено,
 * используется встроенный механизм сохранения этой среды.
 */
export async function downloadFile(filename: string, content: string, mime: string) {
  const host = (window as unknown as { claude?: SaveHost }).claude;
  if (host?.use) {
    try {
      const d = await host.use('downloads');
      if (d) { await d.save({ filename, data: content }); return; }
    } catch {
      return; // пользователь отказался или сохранение недоступно
    }
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV с разделителем «;» и BOM — корректно открывается в Excel с русскими буквами. */
export function toCSV(rows: unknown[][]): string {
  return '﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n');
}

export function exportJSON(data: AppData) {
  downloadFile(`life-planner-backup-${today()}.json`, JSON.stringify(data, null, 2), 'application/json');
}

export function exportTasksCSV(data: AppData) {
  const fmt = data.settings.dateFormat;
  const goals = new Map(data.goals.map((g) => [g.id, g.title]));
  const projects = new Map(data.projects.map((p) => [p.id, p.title]));
  const rows: unknown[][] = [[
    'Название', 'Описание', 'Дата', 'Начало', 'Окончание', 'Категория', 'Приоритет', 'Статус',
    'Подзадачи выполнено', 'Подзадач всего', 'Этапов выполнено', 'Этапов всего', 'Повторение', 'Цель', 'Проект', 'Создано', 'В архиве',
  ]];
  for (const t of data.tasks) {
    rows.push([
      t.title, t.description, formatDate(t.date, fmt), t.startTime, t.endTime, t.category, PRIORITY[t.priority], TASK_STATUS[t.status],
      t.subtasks.filter((s) => s.done).length, t.subtasks.length, t.stages.filter((s) => s.status === 'done').length, t.stages.length,
      REPEAT[t.repeat], t.goalId ? goals.get(t.goalId) ?? '' : '', t.projectId ? projects.get(t.projectId) ?? '' : '',
      formatDate(t.createdAt.slice(0, 10), fmt), t.archived ? 'Да' : 'Нет',
    ]);
  }
  downloadFile(`zadachi-${today()}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
}

export function exportFinanceCSV(data: AppData) {
  const fmt = data.settings.dateFormat;
  const rows: unknown[][] = [['Тип', 'Название', 'Сумма', 'Валюта', 'Дата', 'Категория', 'Бизнес']];
  for (const t of [...data.transactions].sort((a, b) => a.date.localeCompare(b.date))) {
    rows.push([t.type === 'income' ? 'Доход' : 'Расход', t.title, String(t.amount).replace('.', ','), CURRENCY_NAME[t.currency], formatDate(t.date, fmt), t.category, t.business ? 'Да' : 'Нет']);
  }
  downloadFile(`finansy-${today()}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
}

export function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(new Error('Не удалось прочитать файл'));
    r.readAsText(file);
  });
}

/** Сжимает изображение для аватара, чтобы не переполнить память браузера. */
export function imageToDataURL(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      if (!ctx) return reject(new Error('Нет поддержки canvas'));
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не удалось открыть изображение')); };
    img.src = url;
  });
}
