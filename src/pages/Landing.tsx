import { useState } from 'react';
import {
  ArrowRight, BarChart3, Briefcase, CalendarCheck, Check, CheckCircle2, CloudOff, Flame, Gift, Lock, Repeat, Smartphone, Sparkles, Target, Wallet,
} from 'lucide-react';
import { useStore } from '@/store/AppStore';
import { InstallButton } from '@/components/InstallButton';
import { Logo } from '@/components/Logo';
import { Chips, cx } from '@/components/ui';
import { newTask } from '@/components/TaskForm';
import { addDays, today } from '@/lib/date';
import type { Priority } from '@/lib/types';

/** Приветственная страница для нового пользователя. */
export function Landing() {
  const [tour, setTour] = useState(false);
  const scrollTo = () => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="min-h-screen bg-white text-ink-900 dark:bg-ink-950 dark:text-ink-100">
      <header className="sticky top-0 z-20 border-b border-ink-100 bg-white/85 backdrop-blur dark:border-ink-800 dark:bg-ink-950/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Logo />
          <div className="ml-auto flex items-center gap-2">
            <InstallButton className="hidden sm:inline-flex" />
            <button className="btn-primary" onClick={() => setTour(true)}>Начать</button>
          </div>
        </div>
      </header>

      {/* Первый экран: что это и зачем */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand-200/50 blur-3xl dark:bg-brand-600/20" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div className="relative">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"><Gift size={14} />Бесплатно навсегда · без регистрации</p>
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">MY LIFE <span className="text-brand-600 dark:text-brand-300">PLANNER</span></h1>
            <p className="mt-5 text-xl font-semibold leading-snug text-ink-800 dark:text-ink-100 sm:text-2xl">Планируй свой день, достигай целей и управляй своей жизнью в одном месте</p>
            <p className="mt-4 max-w-xl text-base text-ink-500 sm:text-lg">Создавай задачи, планируй время, следи за привычками, управляй проектами и контролируй свои финансы.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button className="btn-primary !px-6 !py-3.5 !text-base" onClick={() => setTour(true)}>Начать бесплатно<ArrowRight size={18} /></button>
              <button className="btn-secondary !px-6 !py-3.5 !text-base" onClick={scrollTo}>Посмотреть возможности</button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-500">
              <li className="flex items-center gap-1.5"><Lock size={14} />Данные только у вас</li>
              <li className="flex items-center gap-1.5"><CloudOff size={14} />Работает без интернета</li>
              <li className="flex items-center gap-1.5"><Smartphone size={14} />Телефон и компьютер</li>
            </ul>
          </div>
          <HeroMockup />
        </div>
      </section>

      {/* 4 преимущества */}
      <section id="features" className="scroll-mt-16 bg-ink-50 py-16 dark:bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center font-display text-2xl font-semibold sm:text-3xl">Что можно делать</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-ink-500">Всё самое нужное для жизни и работы — в одном простом приложении.</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Feature icon={CalendarCheck} color="bg-brand-600" title="Планируй каждый день" text="Список дел на сегодня, неделю и месяц. Будильник напомнит о важном." mock={<MiniTasks />} />
            <Feature icon={Target} color="bg-emerald-500" title="Достигай своих целей" text="Разбивай большую цель на шаги и смотри, сколько уже пройдено." mock={<MiniGoal />} />
            <Feature icon={Repeat} color="bg-amber-500" title="Развивай полезные привычки" text="Отмечай привычки каждый день и не прерывай серию." mock={<MiniHabits />} />
            <Feature icon={Wallet} color="bg-sky-500" title="Контролируй работу и финансы" text="Проекты, доходы, расходы, бюджет и даже небольшой бизнес." mock={<MiniFinance />} />
          </div>
        </div>
      </section>

      {/* Как начать */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center font-display text-2xl font-semibold sm:text-3xl">Начать — проще простого</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              ['Нажмите «Начать бесплатно»', 'Без регистрации, телефона и почты. Сразу откроется ваш планер.'],
              ['Добавьте первую задачу', 'Напишите, что нужно сделать, и выберите день. Это займёт 10 секунд.'],
              ['Отмечайте выполненное', 'Прогресс и статистика посчитаются автоматически.'],
            ].map(([t, d], i) => (
              <li key={t} className="card p-6">
                <span className="num flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 font-display font-bold text-white">{i + 1}</span>
                <p className="mt-4 font-semibold">{t}</p>
                <p className="mt-1 text-sm text-ink-500">{d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12 grid gap-4 rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 p-8 text-white sm:grid-cols-[1fr_auto] sm:items-center sm:p-10">
            <div>
              <p className="font-display text-2xl font-semibold">Установите на телефон или компьютер</p>
              <p className="mt-2 text-white/80">Приложение откроется со значка на главном экране — как обычная программа, даже без интернета.</p>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              <button className="btn !bg-white !px-6 !py-3 !text-base !text-brand-700 hover:!bg-brand-50" onClick={() => setTour(true)}>Начать бесплатно<ArrowRight size={18} /></button>
              <InstallButton className="!border-white/30 !bg-white/10 !text-white hover:!bg-white/20" />
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink-100 py-8 text-center text-sm text-ink-500 dark:border-ink-800">
        MY LIFE PLANNER PRO · бесплатно, без рекламы и подписок · данные хранятся только на вашем устройстве
      </footer>

      {tour && <Onboarding onClose={() => setTour(false)} />}
    </div>
  );
}

function Feature({ icon: Icon, color, title, text, mock }: { icon: typeof Target; color: string; title: string; text: string; mock: React.ReactNode }) {
  return (
    <div className="card flex flex-col overflow-hidden">
      <div className="border-b border-ink-100 bg-ink-50/70 p-4 dark:border-ink-800 dark:bg-ink-850" aria-hidden="true">{mock}</div>
      <div className="p-5">
        <span className={cx('flex h-10 w-10 items-center justify-center rounded-xl text-white', color)}><Icon size={20} /></span>
        <p className="mt-3 font-semibold">{title}</p>
        <p className="mt-1 text-sm text-ink-500">{text}</p>
      </div>
    </div>
  );
}

// ---------- иллюстрации интерфейса (рисуются кодом, без картинок) ----------
const MockCheck = ({ done }: { done?: boolean }) => (
  <span className={cx('flex h-4 w-4 shrink-0 items-center justify-center rounded border-2', done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-ink-300 dark:border-ink-600')}>{done && <Check size={10} strokeWidth={4} />}</span>
);

function HeroMockup() {
  const rows: [string, string, boolean, string][] = [
    ['07:00', 'Утренняя пробежка', true, 'bg-emerald-500'],
    ['09:30', 'Встреча с командой', true, 'bg-sky-500'],
    ['12:00', 'Подготовить отчёт', false, 'bg-amber-500'],
    ['18:00', 'Курс английского', false, 'bg-brand-600'],
  ];
  return (
    <div className="relative mx-auto w-full max-w-md pb-20 pt-12 lg:max-w-none" aria-hidden="true">
      <div className="card rotate-[-1deg] p-5 pb-6 shadow-pop">
        <div className="flex items-center gap-4">
          <div className="relative h-14 w-14 shrink-0">
            <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90"><circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="stroke-ink-100 dark:stroke-ink-800" /><circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" strokeLinecap="round" strokeDasharray="94.2" strokeDashoffset="47" className="stroke-brand-600" /></svg>
            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">50%</span>
          </div>
          <div><p className="text-xs font-semibold text-ink-500">Сегодня</p><p className="font-display text-lg font-semibold">Добрый день!</p></div>
        </div>
        <ul className="mt-4 space-y-2">
          {rows.map(([t, title, done, c]) => (
            <li key={title} className="flex items-center gap-3 rounded-xl bg-ink-50 px-3 py-2.5 dark:bg-ink-850">
              <MockCheck done={done} />
              <span className={cx('flex-1 text-sm font-semibold', done && 'text-ink-400 line-through')}>{title}</span>
              <span className={cx('h-2 w-2 rounded-full', c)} />
              <span className="num text-xs text-ink-500">{t}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="card absolute -left-2 bottom-0 w-44 rotate-[2deg] p-3 shadow-pop sm:-left-8">
        <p className="flex items-center gap-1.5 text-xs font-semibold"><Flame size={14} className="text-amber-500" />Серия: 12 дней</p>
        <div className="mt-2 grid grid-cols-7 gap-1">{Array.from({ length: 14 }, (_, i) => <span key={i} className={cx('aspect-square rounded', i % 5 === 3 ? 'bg-ink-100 dark:bg-ink-800' : 'bg-amber-400')} />)}</div>
      </div>
      <div className="card absolute -right-2 top-0 w-40 rotate-[3deg] p-3 shadow-pop sm:-right-6">
        <p className="flex items-center gap-1.5 text-xs font-semibold"><Target size={14} className="text-emerald-500" />Цель: ноутбук</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full w-[65%] rounded-full bg-emerald-500" /></div>
        <p className="mt-1 text-[11px] text-ink-500">65% накоплено</p>
      </div>
    </div>
  );
}

function MiniTasks() {
  return <ul className="space-y-1.5">{[['Купить продукты', true], ['Позвонить врачу', false], ['Сдать проект', false]].map(([t, d]) => <li key={String(t)} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5 text-xs font-semibold dark:bg-ink-900"><MockCheck done={!!d} /><span className={cx(d && 'text-ink-400 line-through')}>{t}</span></li>)}</ul>;
}
function MiniGoal() {
  return (
    <div className="rounded-lg bg-white p-2.5 dark:bg-ink-900">
      <p className="text-xs font-semibold">Выучить английский</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full w-1/2 rounded-full bg-emerald-500" /></div>
      <ul className="mt-2 space-y-1 text-[11px]">{['Уровень A2', 'Уровень B1', 'Уровень B2'].map((s, i) => <li key={s} className="flex items-center gap-1.5"><CheckCircle2 size={12} className={i === 0 ? 'text-emerald-500' : 'text-ink-300'} /><span className={cx(i === 0 && 'text-ink-400 line-through')}>{s}</span></li>)}</ul>
    </div>
  );
}
function MiniHabits() {
  return (
    <div className="space-y-1.5">{['Вода', 'Спорт', 'Чтение'].map((h, r) => (
      <div key={h} className="flex items-center gap-2 text-[11px] font-semibold"><span className="w-12">{h}</span>
        <div className="flex gap-1">{Array.from({ length: 7 }, (_, i) => <span key={i} className={cx('h-3.5 w-3.5 rounded', (i + r) % 4 !== 0 ? 'bg-amber-400' : 'bg-ink-200 dark:bg-ink-700')} />)}</div>
      </div>
    ))}</div>
  );
}
function MiniFinance() {
  return (
    <div className="flex h-[86px] items-end gap-1.5 rounded-lg bg-white p-2.5 dark:bg-ink-900">
      {[50, 70, 45, 85, 60, 95].map((h, i) => <div key={i} className="flex h-full flex-1 items-end gap-0.5"><span className="flex-1 rounded-t bg-emerald-400" style={{ height: `${h}%` }} /><span className="flex-1 rounded-t bg-rose-300" style={{ height: `${h * 0.6}%` }} /></div>)}
    </div>
  );
}

// ---------- знакомство из трёх шагов ----------
export function Onboarding({ onClose }: { onClose: () => void }) {
  const { updateSettings, upsert, toast } = useStore();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState<'today' | 'tomorrow' | 'none'>('today');
  const [prio, setPrio] = useState<Priority>('medium');
  const [created, setCreated] = useState(false);

  const finish = () => updateSettings({ onboarded: true });
  const addTask = () => {
    if (!title.trim()) return;
    upsert('tasks', newTask({ title: title.trim(), date: when === 'today' ? today() : when === 'tomorrow' ? addDays(today(), 1) : '', priority: prio, category: 'Личное', remind: false }));
    setCreated(true);
    toast('Первая задача добавлена!');
    setStep(2);
  };

  const steps = [
    {
      icon: Sparkles, title: 'Добро пожаловать!',
      body: (
        <div className="space-y-3 text-ink-600 dark:text-ink-300">
          <p>MY LIFE PLANNER поможет организовать жизнь и работу: задачи, цели, привычки и деньги — всё в одном месте.</p>
          <ul className="space-y-2 text-sm">
            {['Бесплатно навсегда, без регистрации', 'Ваши данные хранятся только на этом устройстве', 'Работает без интернета и на любом устройстве'].map((x) => <li key={x} className="flex items-center gap-2"><CheckCircle2 size={16} className="shrink-0 text-emerald-500" />{x}</li>)}
          </ul>
        </div>
      ),
    },
    {
      icon: CalendarCheck, title: 'Создай первую задачу',
      body: (
        <div className="space-y-4">
          <div>
            <label className="label !text-sm" htmlFor="ob-title">Что нужно сделать?</label>
            <input id="ob-title" className="input !py-3 !text-base" placeholder="Например: купить продукты" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTask()} autoFocus />
          </div>
          <div>
            <p className="label !text-sm">Когда выполнить?</p>
            <Chips value={when} onChange={setWhen} items={[['today', 'Сегодня'], ['tomorrow', 'Завтра'], ['none', 'Без срока']]} />
          </div>
          <div>
            <p className="label !text-sm">Насколько это важно?</p>
            <Chips value={prio} onChange={setPrio} items={[['low', 'Не срочно'], ['medium', 'Обычно'], ['high', 'Важно'], ['urgent', 'Срочно']]} />
          </div>
        </div>
      ),
    },
    {
      icon: BarChart3, title: 'Следи за результатами',
      body: (
        <div className="space-y-3 text-ink-600 dark:text-ink-300">
          {created && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">Готово! Задача «{title}» уже в вашем списке.</p>}
          <p>Отмечайте выполненные задачи кружком — шкала прогресса за день заполнится сама.</p>
          <ul className="space-y-2 text-sm">
            <li className="flex gap-2"><BarChart3 size={16} className="mt-0.5 shrink-0 text-brand-600" />В разделе «Статистика» видно, сколько сделано за неделю и месяц.</li>
            <li className="flex gap-2"><Target size={16} className="mt-0.5 shrink-0 text-emerald-500" />У целей прогресс считается по выполненным шагам.</li>
            <li className="flex gap-2"><Briefcase size={16} className="mt-0.5 shrink-0 text-amber-500" />Больше функций — в настройках, режим «Расширенный».</li>
          </ul>
        </div>
      ),
    },
  ];
  const s = steps[step];
  const Icon = s.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Знакомство с приложением">
      <div className="card w-full max-w-lg animate-scaleIn rounded-b-none p-6 sm:rounded-2xl sm:p-8" style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5" aria-label={`Шаг ${step + 1} из 3`}>{steps.map((_, i) => <span key={i} className={cx('h-1.5 rounded-full transition-all', i === step ? 'w-8 bg-brand-600' : i < step ? 'w-4 bg-brand-300' : 'w-4 bg-ink-200 dark:bg-ink-700')} />)}</div>
          <button className="text-sm font-semibold text-ink-500 hover:text-ink-800 dark:hover:text-ink-200" onClick={finish}>Пропустить знакомство</button>
        </div>
        <span className="mt-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Icon size={24} /></span>
        <p className="mt-1 text-xs font-bold text-ink-400">Шаг {step + 1} из 3</p>
        <h2 className="mt-1 font-display text-2xl font-semibold">{s.title}</h2>
        <div className="mt-4">{s.body}</div>
        <div className="mt-8 flex gap-2">
          {step > 0 && <button className="btn-secondary !py-3" onClick={() => setStep(step - 1)}>Назад</button>}
          {step === 0 && <button className="btn-primary flex-1 !py-3" onClick={() => setStep(1)}>Далее<ArrowRight size={18} /></button>}
          {step === 1 && <>
            <button className="btn-ghost !py-3" onClick={() => setStep(2)}>Позже</button>
            <button className="btn-primary flex-1 !py-3" disabled={!title.trim()} onClick={addTask}>Добавить задачу</button>
          </>}
          {step === 2 && <button className="btn-primary flex-1 !py-3" onClick={finish}>Перейти к моему планеру<ArrowRight size={18} /></button>}
        </div>
        <button className="sr-only" onClick={onClose}>Закрыть</button>
      </div>
    </div>
  );
}

