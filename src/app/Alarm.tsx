import { useCallback, useEffect, useRef, useState } from 'react';
import { AlarmClock, BellRing, Check, Clock, X } from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { useTaskEditor } from '@/components/TaskForm';
import { alarmTime, occurrenceKey, remindLabel, taskStart } from '@/lib/reminders';
import { notificationPermission } from './useReminders';
import type { Task } from '@/lib/types';

// ---------- звук будильника (генерируется браузером, без файлов и сервисов) ----------
let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** Браузеры разрешают звук только после действия пользователя — «разблокируем» его при первом клике. */
export function unlockAudioOnce() {
  const h = () => { audio(); window.removeEventListener('pointerdown', h); window.removeEventListener('keydown', h); };
  window.addEventListener('pointerdown', h);
  window.addEventListener('keydown', h);
}

function beepPattern(volume: number) {
  const ac = audio();
  if (!ac) return;
  const gainMax = Math.max(0.02, Math.min(1, volume / 100)) * 0.5;
  const t0 = ac.currentTime + 0.02;
  [0, 0.22, 0.44].forEach((off, i) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'square';
    o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0.0001, t0 + off);
    g.gain.exponentialRampToValueAtTime(gainMax, t0 + off + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.18);
    o.connect(g).connect(ac.destination);
    o.start(t0 + off);
    o.stop(t0 + off + 0.2);
  });
}

export function testAlarmSound(volume: number) {
  beepPattern(volume);
  setTimeout(() => beepPattern(volume), 1100);
}

function systemNotify(title: string, body: string, tag: string) {
  if (notificationPermission() !== 'granted') return;
  const opts = { body, tag, icon: './icon-192.png', requireInteraction: true, vibrate: [400, 200, 400, 200, 400] } as NotificationOptions;
  try {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready.then((r) => r.showNotification(title, opts)).catch(() => new Notification(title, opts));
    } else new Notification(title, opts);
  } catch { /* пусто */ }
}

const fmtTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Будильник: проверяет задачи каждые 10 секунд и показывает окно со звуком. Работает, пока сайт открыт. */
export function AlarmCenter() {
  const { data, patch, setTaskStatus, addNotification, toast } = useStore();
  const openTask = useTaskEditor();
  const [active, setActive] = useState<Task[]>([]);
  const ref = useRef(data);
  ref.current = data;

  const check = useCallback(() => {
    const now = Date.now();
    const due = ref.current.tasks.filter((t) => {
      const at = alarmTime(t);
      // срабатывает в своё время; пропущенные (сайт был закрыт) показываются в течение 12 часов
      return at && at.getTime() <= now && now - at.getTime() < 12 * 3600000;
    }).sort((a, b) => alarmTime(a)!.getTime() - alarmTime(b)!.getTime());
    setActive(due);
    for (const t of due) {
      const at = alarmTime(t)!;
      const start = taskStart(t)!;
      const body = `${fmtTime(start)} — ${t.title}`;
      if (addNotification({ key: `alarm:${t.id}:${occurrenceKey(t)}:${at.toISOString()}`, title: 'Будильник', body, link: '/tasks' })) {
        systemNotify('⏰ Напоминание', body, `alarm-${t.id}`);
      }
    }
  }, [addNotification]);

  useEffect(() => {
    unlockAudioOnce();
    check();
    const id = setInterval(check, 10000);
    const vis = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('focus', check);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); window.removeEventListener('focus', check); };
  }, [check]);

  // перепроверка сразу после изменения задач (например, «Отложить»)
  useEffect(() => { check(); }, [data.tasks, check]);

  const cur = active[0];
  const alarm = data.settings.alarm;

  // звук, вибрация и мигающий заголовок, пока будильник не закрыт
  useEffect(() => {
    if (!cur) return;
    const title = document.title;
    let flip = false;
    const tick = () => {
      if (alarm.sound) beepPattern(alarm.volume);
      if (alarm.vibrate && 'vibrate' in navigator) navigator.vibrate?.([400, 200, 400]);
      flip = !flip;
      document.title = flip ? `⏰ ${cur.title}` : title;
    };
    tick();
    const id = setInterval(tick, 1600);
    return () => { clearInterval(id); document.title = title; navigator.vibrate?.(0); };
  }, [cur?.id, alarm.sound, alarm.volume, alarm.vibrate]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cur) return null;
  const start = taskStart(cur)!;
  const late = Date.now() - alarmTime(cur)!.getTime() > 5 * 60000;

  const dismiss = () => patch('tasks', cur.id, { alarmDoneFor: occurrenceKey(cur), snoozeUntil: undefined });
  const snooze = (min: number) => {
    patch('tasks', cur.id, { snoozeUntil: new Date(Date.now() + min * 60000).toISOString() });
    toast(`Напомню через ${min} мин`);
  };
  const done = () => {
    patch('tasks', cur.id, { alarmDoneFor: occurrenceKey(cur), snoozeUntil: undefined });
    setTaskStatus(cur.id, 'done');
    toast('Задача выполнена');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink-950/70 p-4 backdrop-blur-md" role="alertdialog" aria-modal="true" aria-label="Будильник">
      <div className="card w-full max-w-md animate-scaleIn overflow-hidden text-center">
        <div className="bg-gradient-to-br from-brand-500 to-brand-700 px-6 pb-6 pt-8 text-white">
          <div className="mx-auto flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-white/15"><BellRing size={32} /></div>
          <p className="num mt-4 font-display text-5xl font-semibold">{fmtTime(start)}</p>
          <p className="mt-1 text-sm text-white/80">{late ? 'Пропущенное напоминание' : (cur.remindBefore ?? 0) > 0 ? `Напоминание ${remindLabel(cur.remindBefore ?? 0)} до начала` : 'Время начинать'}</p>
        </div>
        <div className="space-y-4 p-6">
          <div>
            <p className="break-words font-display text-lg font-semibold">{cur.title}</p>
            {cur.description && <p className="mt-1 line-clamp-3 text-sm text-ink-500">{cur.description}</p>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-primary !py-3" onClick={done}><Check size={18} />Выполнено</button>
            <button className="btn-secondary !py-3" onClick={dismiss}><X size={18} />Закрыть</button>
          </div>
          <div>
            <p className="mb-2 flex items-center justify-center gap-1 text-xs font-semibold text-ink-500"><Clock size={13} />Отложить</p>
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 15, 30].map((m) => <button key={m} className="btn-secondary !px-2 !py-2" onClick={() => snooze(m)}>{m} мин</button>)}
            </div>
          </div>
          <button className="text-xs font-semibold text-brand-600 dark:text-brand-300" onClick={() => { dismiss(); openTask({ id: cur.id }); }}>
            <AlarmClock size={12} className="mr-1 inline" />Открыть задачу
          </button>
          {active.length > 1 && <p className="text-xs text-ink-500">Ещё напоминаний: {active.length - 1}</p>}
        </div>
      </div>
    </div>
  );
}
