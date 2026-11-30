import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

/** Событие установки Chrome/Edge/Android (нет в стандартных типах). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallWay = 'prompt' | 'ios' | 'mac-safari' | 'none';

interface PWA {
  /** Как можно установить на этом устройстве. 'none' — кнопку не показываем. */
  way: InstallWay;
  installed: boolean;
  install: () => Promise<'accepted' | 'dismissed' | 'instructions'>;
  updateReady: boolean;
  applyUpdate: () => void;
  offline: boolean;
}

const Ctx = createContext<PWA>({ way: 'none', installed: false, install: async () => 'dismissed', updateReady: false, applyUpdate: () => {}, offline: false });
export const usePWA = () => useContext(Ctx);

let deferred: BeforeInstallPromptEvent | null = null;
// событие может прийти раньше, чем React смонтируется
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as BeforeInstallPromptEvent; window.dispatchEvent(new Event('mlpp:installable')); });
}

function detectStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

function detectWay(): InstallWay {
  if (deferred) return 'prompt';
  const ua = navigator.userAgent;
  const iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (iOS) return 'ios';
  const macSafari = /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua);
  if (macSafari) return 'mac-safari';
  return 'none';
}

export function PWAProvider({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(detectStandalone);
  const [way, setWay] = useState<InstallWay>(detectWay);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const onAvail = () => setWay(detectWay());
    const onInstalled = () => { deferred = null; setInstalled(true); setWay('none'); };
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('mlpp:installable', onAvail);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onMode = () => setInstalled(detectStandalone());
    mq?.addEventListener?.('change', onMode);
    return () => {
      window.removeEventListener('mlpp:installable', onAvail);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      mq?.removeEventListener?.('change', onMode);
    };
  }, []);

  // Сервис-воркер: офлайн-режим и обновления (только на http/https и в готовой сборке)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD || !location.protocol.startsWith('http')) return;
    let reg: ServiceWorkerRegistration | undefined;
    const track = (w: ServiceWorker | null) => {
      if (!w) return;
      const check = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) setWaiting(w); };
      check();
      w.addEventListener('statechange', check);
    };
    navigator.serviceWorker.register('./sw.js').then((r) => {
      reg = r;
      if (r.waiting && navigator.serviceWorker.controller) setWaiting(r.waiting);
      r.addEventListener('updatefound', () => track(r.installing));
    }).catch(() => { /* офлайн-режим недоступен */ });
    let reloading = false;
    const onCtrl = () => { if (!reloading) { reloading = true; location.reload(); } };
    navigator.serviceWorker.addEventListener('controllerchange', onCtrl);
    // проверка новой версии: при возвращении в приложение и раз в час
    const upd = () => { if (document.visibilityState === 'visible') reg?.update().catch(() => {}); };
    document.addEventListener('visibilitychange', upd);
    const id = setInterval(upd, 3600000);
    return () => { navigator.serviceWorker.removeEventListener('controllerchange', onCtrl); document.removeEventListener('visibilitychange', upd); clearInterval(id); };
  }, []);

  const install = useCallback(async () => {
    if (deferred) {
      const d = deferred;
      await d.prompt();
      const r = await d.userChoice;
      deferred = null;
      setWay(detectWay());
      return r.outcome;
    }
    return 'instructions' as const;
  }, []);

  const applyUpdate = useCallback(() => { waiting?.postMessage('SKIP_WAITING'); }, [waiting]);

  return (
    <Ctx.Provider value={{ way: installed ? 'none' : way, installed, install, updateReady: !!waiting, applyUpdate, offline }}>
      {children}
    </Ctx.Provider>
  );
}
