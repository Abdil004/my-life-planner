import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// убираем экран запуска после первой отрисовки (два способа — на случай фоновой вкладки)
let hidden = false;
const hideSplash = () => {
  if (hidden) return;
  hidden = true;
  const s = document.getElementById('splash');
  if (!s) return;
  s.style.pointerEvents = 'none';
  s.style.opacity = '0';
  setTimeout(() => s.remove(), 300);
};
requestAnimationFrame(hideSplash);
setTimeout(hideSplash, 600);
