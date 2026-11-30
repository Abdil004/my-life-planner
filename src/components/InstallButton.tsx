import { useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share } from 'lucide-react';
import { usePWA } from '@/app/pwa';
import { useStore } from '@/store/AppStore';
import { Modal, cx } from './ui';

/** Кнопка «Установить приложение». Не показывается, если установка на этом устройстве недоступна или уже выполнена. */
export function InstallButton({ className, compact }: { className?: string; compact?: boolean }) {
  const { way, install } = usePWA();
  const { toast } = useStore();
  const [help, setHelp] = useState(false);
  if (way === 'none') return null;
  const click = async () => {
    const r = await install();
    if (r === 'instructions') setHelp(true);
    else if (r === 'accepted') toast('Приложение устанавливается');
  };
  return (
    <>
      <button className={cx(compact ? 'icon-btn' : 'btn-secondary', className)} onClick={click} aria-label="Установить приложение" title="Установить приложение">
        <Download size={compact ? 19 : 16} />{!compact && 'Установить приложение'}
      </button>
      <InstallHelp open={help} onClose={() => setHelp(false)} />
    </>
  );
}

export function InstallHelp({ open, onClose, all }: { open: boolean; onClose: () => void; all?: boolean }) {
  const { way } = usePWA();
  const step = (n: number, body: React.ReactNode) => (
    <li className="flex gap-3"><span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{n}</span><div className="pt-0.5">{body}</div></li>
  );
  const ios = (
    <div>
      <p className="mb-3 font-semibold">iPhone и iPad (Safari)</p>
      <ol className="space-y-3 text-sm">
        {step(1, <>Нажмите кнопку <b>«Поделиться»</b> <Share size={15} className="inline align-text-bottom text-brand-600" /> внизу или вверху экрана.</>)}
        {step(2, <>Выберите <b>«На экран Домой»</b> <PlusSquare size={15} className="inline align-text-bottom text-brand-600" />.</>)}
        {step(3, <>Нажмите <b>«Добавить»</b>. Значок MY LIFE PLANNER появится на главном экране.</>)}
      </ol>
    </div>
  );
  const mac = (
    <div>
      <p className="mb-3 font-semibold">Mac (Safari)</p>
      <ol className="space-y-3 text-sm">
        {step(1, <>В верхнем меню выберите <b>«Файл»</b> → <b>«Добавить в Dock»</b>.</>)}
        {step(2, <>Нажмите <b>«Добавить»</b>. Приложение появится в Dock и в папке «Программы».</>)}
      </ol>
    </div>
  );
  const chrome = (
    <div>
      <p className="mb-3 font-semibold">Android, Windows, Linux, Mac (Chrome, Edge, Яндекс Браузер)</p>
      <ol className="space-y-3 text-sm">
        {step(1, <>Откройте меню браузера <MoreVertical size={15} className="inline align-text-bottom text-brand-600" /> (три точки).</>)}
        {step(2, <>Выберите <b>«Установить приложение»</b> или <b>«Добавить на главный экран»</b>.</>)}
        {step(3, <>Подтвердите установку. Приложение откроется в отдельном окне, как обычная программа.</>)}
      </ol>
    </div>
  );
  return (
    <Modal open={open} onClose={onClose} title="Как установить приложение" size="sm" footer={<button className="btn-primary" onClick={onClose}>Понятно</button>}>
      <div className="space-y-6">
        {(all || way === 'ios') && ios}
        {(all || way === 'mac-safari') && mac}
        {all && chrome}
        <p className="text-xs text-ink-500">Установка бесплатна. После неё приложение открывается без браузера и работает без интернета. Данные остаются на этом устройстве.</p>
      </div>
    </Modal>
  );
}
