import { useRef, useState } from 'react';
import {
  Bell, Camera, Database, Download, FileJson, FileSpreadsheet, HardDriveDownload, Monitor, Moon, Printer, RotateCcw, Sparkles, Sun, Trash2, Upload, User,
} from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { Field, Modal, PageHeader, Section, cx, useConfirm } from '@/components/ui';
import { CURRENCIES, CURRENCY_NAME } from '@/lib/labels';
import { formatDate, formatDateTime, today } from '@/lib/date';
import { exportFinanceCSV, exportJSON, exportTasksCSV, imageToDataURL, readFileText } from '@/lib/export';
import { COLLECTIONS, createBackup, deleteBackup, listBackups, mergeData, validateImport, type BackupEntry, type ImportCheck } from '@/store/storage';
import { notificationPermission, requestNotificationPermission } from '@/app/useReminders';
import { testAlarmSound } from '@/app/Alarm';
import { REMIND_OPTIONS, alarmTime, exportICS } from '@/lib/reminders';
import { AlarmClock, CalendarPlus, CheckCircle2, Lightbulb, Rocket, Smartphone, Smile, Volume2 } from 'lucide-react';
import { usePWA } from '@/app/pwa';
import { InstallButton, InstallHelp } from '@/components/InstallButton';
import type { Currency, DateFormat, Settings, Theme } from '@/lib/types';

const SECTION_NAMES: Record<string, string> = {
  tasks: 'Задачи', goals: 'Цели', habits: 'Привычки', projects: 'Проекты', transactions: 'Операции', savings: 'Финансовые цели',
  notes: 'Заметки', events: 'События', employees: 'Сотрудники', purchases: 'Закупки', orders: 'Заказы',
};

export function SettingsPage() {
  const { data, updateSettings, toast, clearDemo, loadDemo, replaceAll, resetAll } = useStore();
  const confirm = useConfirm();
  const s = data.settings;
  const [name, setName] = useState(s.name);
  const [perm, setPerm] = useState(notificationPermission());
  const [backups, setBackups] = useState<BackupEntry[]>(listBackups);
  const [check, setCheck] = useState<ImportCheck | null>(null);
  const [importName, setImportName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const pwa = usePWA();
  const [installHelp, setInstallHelp] = useState(false);
  const avatarRef = useRef<HTMLInputElement>(null);
  const demoCount = COLLECTIONS.reduce((n, k) => n + data[k].filter((x) => x.demo).length, 0);
  const notif = s.notifications;
  const setNotif = (p: Partial<Settings['notifications']>) => updateSettings({ notifications: { ...notif, ...p } });

  let usedKB = 0;
  try { usedKB = Math.round(((localStorage.getItem('mlpp:data')?.length ?? 0) + (localStorage.getItem('mlpp:backups')?.length ?? 0)) * 2 / 1024); } catch { /* пусто */ }

  const onAvatar = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast('Выберите файл изображения', 'error'); return; }
    try { updateSettings({ avatar: await imageToDataURL(f) }); toast('Фото профиля обновлено'); } catch { toast('Не удалось загрузить изображение', 'error'); }
  };

  const onImportFile = async (f?: File) => {
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { toast('Файл слишком большой (больше 20 МБ)', 'error'); return; }
    try {
      const text = await readFileText(f);
      setImportName(f.name);
      setCheck(validateImport(text));
    } catch { toast('Не удалось прочитать файл', 'error'); }
    if (fileRef.current) fileRef.current.value = '';
  };

  const doImport = (mode: 'merge' | 'replace') => {
    if (!check?.data) return;
    if (mode === 'replace') replaceAll(check.data, `Перед импортом файла «${importName}»`);
    else replaceAll({ ...mergeData(data, check.data), settings: data.settings }, `Перед объединением с файлом «${importName}»`);
    setBackups(listBackups());
    setCheck(null);
    toast(mode === 'replace' ? 'Данные восстановлены из файла. Предыдущая версия сохранена в резервных копиях' : 'Данные из файла добавлены');
  };

  const enableNotif = async () => {
    const p = await requestNotificationPermission();
    setPerm(p);
    if (p === 'granted') { setNotif({ enabled: true }); toast('Уведомления включены'); }
    else if (p === 'denied') toast('Уведомления запрещены в настройках браузера', 'error');
    else if (p === 'unsupported') toast('Этот браузер не поддерживает уведомления', 'error');
  };

  return (
    <div>
      <PageHeader title="Настройки" subtitle="Профиль, внешний вид, уведомления, резервное копирование и данные" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Режим интерфейса" className="xl:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            {([['simple', 'Простой', 'Только главное: задачи, цели, привычки, заметки. Минимум кнопок и простые формы. Подходит, чтобы начать.'],
              ['advanced', 'Расширенный', 'Все функции: этапы задач, подробная статистика, финансовая аналитика, курсы валют, бизнес, экспорт в CSV.']] as const).map(([v, l, d]) => (
              <button key={v} onClick={() => { updateSettings({ mode: v }); toast(v === 'simple' ? 'Включён простой режим' : 'Включён расширенный режим'); }} aria-pressed={s.mode === v}
                className={cx('rounded-2xl border-2 p-4 text-left transition', s.mode === v ? 'border-brand-600 bg-brand-50 dark:bg-brand-500/10' : 'border-ink-200 hover:border-ink-300 dark:border-ink-700')}>
                <p className="flex items-center gap-2 font-semibold">{v === 'simple' ? <Smile size={18} /> : <Rocket size={18} />}{l}{s.mode === v && <span className="chip bg-brand-600 text-white">Включён</span>}</p>
                <p className="mt-1 text-sm text-ink-500">{d}</p>
              </button>
            ))}
          </div>
        </Section>

        <Section title="Установка приложения">
          {pwa.installed ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-600"><CheckCircle2 size={18} />Приложение установлено на этом устройстве.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-ink-600 dark:text-ink-300">Установите MY LIFE PLANNER на телефон или компьютер — он будет открываться со значка, как обычная программа, и работать без интернета.</p>
              <div className="flex flex-wrap gap-2">
                <InstallButton className="!border-brand-600 !bg-brand-600 !text-white hover:!bg-brand-700" />
                <button className="btn-secondary" onClick={() => setInstallHelp(true)}><Smartphone size={16} />Как установить вручную</button>
              </div>
            </div>
          )}
          <InstallHelp open={installHelp} onClose={() => setInstallHelp(false)} all />
        </Section>

        <Section title="Подсказки и знакомство">
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" disabled={!s.hints.length} onClick={() => { updateSettings({ hints: [] }); toast('Подсказки снова будут показаны'); }}><Lightbulb size={16} />Показать подсказки снова</button>
            <button className="btn-secondary" onClick={() => updateSettings({ onboarded: false })}><Sparkles size={16} />Пройти знакомство заново</button>
          </div>
          <p className="mt-3 text-xs text-ink-500">Подсказки появляются при первом входе в каждый раздел. Закрытая подсказка больше не показывается.</p>
        </Section>

        <Section title="Профиль">
          <div className="flex flex-wrap items-center gap-5">
            <button className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-brand-100 dark:bg-brand-500/20" onClick={() => avatarRef.current?.click()} aria-label="Изменить фото профиля">
              {s.avatar ? <img src={s.avatar} alt="Фото профиля" className="h-full w-full object-cover" /> : <User size={32} className="mx-auto text-brand-600" />}
              <span className="absolute inset-0 flex items-center justify-center bg-ink-950/50 text-white opacity-0 transition group-hover:opacity-100"><Camera size={20} /></span>
            </button>
            <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={(e) => onAvatar(e.target.files?.[0])} />
            <div className="min-w-0 flex-1 space-y-2">
              <Field label="Ваше имя" htmlFor="st-name">
                <div className="flex gap-2">
                  <input id="st-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Как к вам обращаться" maxLength={60} />
                  <button className="btn-secondary" onClick={() => { updateSettings({ name: name.trim() }); toast('Имя сохранено'); }}>Сохранить</button>
                </div>
              </Field>
              {s.avatar && <button className="text-xs font-semibold text-rose-600" onClick={() => updateSettings({ avatar: '' })}>Удалить фото</button>}
            </div>
          </div>
          <p className="mt-4 text-xs text-ink-500">Регистрация не нужна. Все данные хранятся только в этом браузере на вашем устройстве.</p>
        </Section>

        <Section title="Внешний вид и форматы">
          <div className="space-y-4">
            <Field label="Тема">
              <div className="grid grid-cols-3 gap-2">
                {([['light', 'Светлая', Sun], ['dark', 'Тёмная', Moon], ['system', 'Как в системе', Monitor]] as [Theme, string, typeof Sun][]).map(([v, l, I]) => (
                  <button key={v} onClick={() => updateSettings({ theme: v })} className={cx('flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-xs font-semibold transition', s.theme === v ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200' : 'border-ink-200 hover:border-ink-300 dark:border-ink-700')}>
                    <I size={18} />{l}
                  </button>
                ))}
              </div>
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Основная валюта" htmlFor="st-cur">
                <select id="st-cur" className="input" value={s.currency} onChange={(e) => updateSettings({ currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c} value={c}>{c} — {CURRENCY_NAME[c]}</option>)}</select>
              </Field>
              <Field label="Формат даты" htmlFor="st-df">
                <select id="st-df" className="input" value={s.dateFormat} onChange={(e) => updateSettings({ dateFormat: e.target.value as DateFormat })}>
                  {(['DD.MM.YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'] as DateFormat[]).map((f) => <option key={f} value={f}>{formatDate(today(), f)}</option>)}
                </select>
              </Field>
              <Field label="Начало недели" htmlFor="st-ws">
                <select id="st-ws" className="input" value={s.weekStart} onChange={(e) => updateSettings({ weekStart: Number(e.target.value) as 0 | 1 })}><option value={1}>Понедельник</option><option value={0}>Воскресенье</option></select>
              </Field>
            </div>
          </div>
        </Section>

        <Section title="Уведомления">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink-50 p-3 dark:bg-ink-850">
              <div className="flex items-center gap-3"><Bell size={18} className="text-brand-600" /><div><p className="text-sm font-semibold">Системные уведомления браузера</p>
                <p className="text-xs text-ink-500">{perm === 'granted' ? (notif.enabled ? 'Включены' : 'Разрешены, но выключены') : perm === 'denied' ? 'Запрещены в браузере — разрешите их в настройках сайта' : perm === 'unsupported' ? 'Не поддерживаются этим браузером' : 'Нужно разрешение'}</p></div></div>
              {perm === 'granted'
                ? <button className="btn-secondary" onClick={() => setNotif({ enabled: !notif.enabled })}>{notif.enabled ? 'Выключить' : 'Включить'}</button>
                : perm !== 'unsupported' && perm !== 'denied' && <button className="btn-primary" onClick={enableNotif}>Разрешить уведомления</button>}
            </div>
            {([['deadlines', 'Предупреждения о дедлайнах'], ['habits', 'Напоминания о привычках'], ['overdue', 'Уведомления о просроченных задачах']] as [keyof Settings['notifications'], string][]).map(([k, l]) => (
              <label key={k} className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!notif[k]} onChange={(e) => setNotif({ [k]: e.target.checked })} />{l}</label>
            ))}
            <p className="text-xs text-ink-500">Напоминания приходят, пока приложение открыто во вкладке или запущено как установленное приложение. Когда браузер закрыт, уведомления не приходят — для этого нужен отдельный сервер. Все напоминания также собираются в колокольчике вверху.</p>
          </div>
        </Section>

        <Section title="Будильник и напоминания о задачах">
          <div className="space-y-3">
            <p className="text-sm text-ink-600 dark:text-ink-300">Укажите у задачи дату, время начала и включите «Напомнить». В нужное время откроется окно будильника со звуком{s.alarm.vibrate ? ' и вибрацией' : ''}. Его можно отложить на 5–30 минут.</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={s.alarm.sound} onChange={(e) => updateSettings({ alarm: { ...s.alarm, sound: e.target.checked } })} />Звук</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={s.alarm.vibrate} onChange={(e) => updateSettings({ alarm: { ...s.alarm, vibrate: e.target.checked } })} />Вибрация (телефон)</label>
              <button className="btn-secondary !py-1.5" onClick={() => testAlarmSound(s.alarm.volume)}><Volume2 size={15} />Проверить звук</button>
            </div>
            <Field label={`Громкость: ${s.alarm.volume}%`} htmlFor="st-vol">
              <input id="st-vol" type="range" min={5} max={100} step={5} className="w-full accent-brand-600" value={s.alarm.volume} onChange={(e) => updateSettings({ alarm: { ...s.alarm, volume: Number(e.target.value) } })} />
            </Field>
            <Field label="Когда напоминать по умолчанию (для новых задач)" htmlFor="st-before">
              <select id="st-before" className="input" value={s.alarm.defaultBefore} onChange={(e) => updateSettings({ alarm: { ...s.alarm, defaultBefore: Number(e.target.value) } })}>
                {REMIND_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>
            <div className="rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-850">
              <p className="flex items-center gap-2 font-semibold"><AlarmClock size={16} className="text-brand-600" />Предстоящих будильников: {data.tasks.filter((t) => { const a = alarmTime(t); return a && a.getTime() > Date.now(); }).length}</p>
              <p className="mt-1 text-xs text-ink-500">Будильник на сайте звонит, пока сайт открыт (можно в фоновой вкладке). Чтобы напоминание пришло при закрытом браузере, добавьте задачи в календарь телефона — он напомнит сам, бесплатно.</p>
              <button className="btn-secondary mt-3 !whitespace-normal !py-1.5 text-left" onClick={() => {
                const list = data.tasks.filter((t) => { const a = alarmTime(t); return a && a.getTime() > Date.now(); });
                const n = exportICS(list, `napominaniya-${today()}.ics`);
                toast(n ? `В файл добавлено напоминаний: ${n}. Откройте его на телефоне` : 'Нет предстоящих задач с датой и временем', n ? 'ok' : 'info');
              }}><CalendarPlus size={15} className="shrink-0" />Все напоминания в календарь телефона</button>
            </div>
            <p className="text-xs text-ink-500">СМС не используются: их отправка всегда платная. Бесплатная замена — календарь телефона и уведомления браузера.</p>
          </div>
        </Section>

        <Section title="Резервное копирование и экспорт">
          <div className="grid gap-2 sm:grid-cols-2">
            <button className="btn-primary" onClick={() => { exportJSON(data); toast('Резервная копия сохранена в файл'); }}><FileJson size={16} />Экспорт всех данных (JSON)</button>
            <button className="btn-secondary" onClick={() => fileRef.current?.click()}><Upload size={16} />Импорт из JSON</button>
            <button className="btn-secondary" onClick={() => { exportTasksCSV(data); toast('Задачи сохранены в CSV'); }}><FileSpreadsheet size={16} />Задачи в CSV</button>
            <button className="btn-secondary" onClick={() => { exportFinanceCSV(data); toast('Финансы сохранены в CSV'); }}><FileSpreadsheet size={16} />Финансы в CSV</button>
            <a href="#/analytics" className="btn-secondary sm:col-span-2"><Printer size={16} />Печать отчёта (на странице «Аналитика»)</a>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onImportFile(e.target.files?.[0])} />
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Копии в браузере</p>
              <button className="btn-ghost !py-1 text-xs" onClick={() => { if (createBackup(data, 'Создана вручную')) { setBackups(listBackups()); toast('Резервная копия создана'); } else toast('Недостаточно места для копии', 'error'); }}><HardDriveDownload size={14} />Создать копию</button>
            </div>
            <p className="mb-2 text-xs text-ink-500">Копия создаётся автоматически раз в день, а также перед импортом и очисткой данных. Хранятся последние 7 копий.</p>
            {backups.length === 0 ? <p className="text-sm text-ink-500">Копий пока нет.</p> : (
              <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 dark:divide-ink-800 dark:border-ink-800">
                {backups.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1"><p className="num text-sm font-semibold">{formatDateTime(b.createdAt, s.dateFormat)}</p><p className="truncate text-xs text-ink-500">{b.reason} · задач: {b.data.tasks?.length ?? 0}</p></div>
                    <button className="btn-ghost !px-2 !py-1 text-xs" onClick={async () => {
                      if (await confirm({ title: 'Восстановить эту копию?', text: 'Текущие данные будут заменены. Перед этим автоматически создастся ещё одна копия.', confirmLabel: 'Восстановить' })) {
                        replaceAll(b.data, 'Перед восстановлением из копии'); setBackups(listBackups()); toast('Данные восстановлены');
                      }
                    }}><RotateCcw size={14} />Восстановить</button>
                    <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => exportJSON(b.data)} aria-label="Скачать копию"><Download size={14} /></button>
                    <button className="icon-btn h-8 w-8 hover:text-rose-600" onClick={() => { deleteBackup(b.id); setBackups(listBackups()); }} aria-label="Удалить копию"><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Section>

        <Section title="Данные">
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-850"><Database size={18} className="mt-0.5 shrink-0 text-ink-500" /><div>
              <p>Хранилище браузера: используется около <b className="num">{usedKB} КБ</b>.</p>
              <p className="text-xs text-ink-500">{COLLECTIONS.map((k) => `${SECTION_NAMES[k]}: ${data[k].length}`).join(' · ')}</p>
            </div></div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-sm font-semibold">Демонстрационные данные</p><p className="text-xs text-ink-500">{demoCount ? `Примеров в приложении: ${demoCount}. Ваши записи не будут затронуты.` : 'Примеров нет.'}</p></div>
              {demoCount > 0
                ? <button className="btn-secondary" onClick={async () => { if (await confirm({ title: 'Очистить демо-данные?', text: 'Будут удалены только записи с пометкой «Пример». Ваши данные останутся.', confirmLabel: 'Очистить' })) { const n = clearDemo(); toast(`Удалено демо-записей: ${n}`); } }}><Trash2 size={16} />Очистить демо-данные</button>
                : <button className="btn-secondary" onClick={() => { loadDemo(); toast('Примеры добавлены'); }}><Sparkles size={16} />Добавить примеры</button>}
            </div>
            <div className="rounded-xl border border-rose-200 p-4 dark:border-rose-500/30">
              <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">Полная очистка данных</p>
              <p className="mt-1 text-xs text-ink-500">Удалит все задачи, цели, привычки, проекты, финансы, заметки и бизнес-данные. Перед удалением будет создана резервная копия в браузере. Рекомендуем также сохранить файл JSON.</p>
              <button className="btn-danger mt-3" onClick={async () => {
                if (await confirm({ title: 'Удалить все данные?', text: 'Это действие нельзя отменить обычным способом. Восстановить данные можно только из резервной копии.', danger: true, confirmLabel: 'Удалить всё', requireText: 'УДАЛИТЬ' })) {
                  resetAll(); setBackups(listBackups()); toast('Все данные удалены. Резервная копия сохранена');
                }
              }}><Trash2 size={16} />Удалить все данные</button>
            </div>
          </div>
        </Section>
      </div>

      <Modal open={!!check} onClose={() => setCheck(null)} title="Импорт данных" size="sm" footer={check?.ok ? <>
        <button className="btn-secondary" onClick={() => setCheck(null)}>Отмена</button>
        <button className="btn-secondary" onClick={() => doImport('merge')}>Объединить</button>
        <button className="btn-danger" onClick={async () => { if (await confirm({ title: 'Заменить все данные?', text: 'Текущие данные будут заменены данными из файла. Перед заменой создаётся резервная копия.', danger: true, confirmLabel: 'Заменить' })) doImport('replace'); }}>Заменить</button>
      </> : <button className="btn-secondary" onClick={() => setCheck(null)}>Закрыть</button>}>
        {check && (check.ok ? (
          <div className="space-y-3 text-sm">
            <p>Файл <b>{importName}</b> проверен и готов к импорту.</p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-ink-50 p-3 dark:bg-ink-850">
              {Object.entries(check.counts ?? {}).map(([k, v]) => <li key={k} className="flex justify-between"><span className="text-ink-500">{SECTION_NAMES[k]}</span><span className="num font-semibold">{v}</span></li>)}
            </ul>
            {check.warnings.map((w) => <p key={w} className="text-xs text-amber-700 dark:text-amber-300">{w}</p>)}
            <p className="text-xs text-ink-500"><b>Объединить</b> — добавить записи из файла к текущим (совпадающие записи обновятся). <b>Заменить</b> — полностью заменить текущие данные. В обоих случаях текущая версия сначала сохраняется в резервную копию.</p>
          </div>
        ) : <p className="text-sm font-medium text-rose-600">{check.error}</p>)}
      </Modal>
    </div>
  );
}
