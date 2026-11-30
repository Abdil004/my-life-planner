import { useEffect, useState } from 'react';

/** Цвета графиков, согласованные со светлой и тёмной темой. */
export function useChartTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const o = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => o.disconnect();
  }, []);
  return {
    dark,
    axis: dark ? '#959cb4' : '#6b7290',
    grid: dark ? '#272b3d' : '#eceef4',
    brand: dark ? '#8282f8' : '#5243e4',
    ok: dark ? '#34d399' : '#10b981',
    danger: dark ? '#fb7185' : '#e11d48',
    warn: dark ? '#fbbf24' : '#f59e0b',
    tooltip: {
      contentStyle: {
        background: dark ? '#1e2131' : '#ffffff',
        border: `1px solid ${dark ? '#3f4560' : '#dcdfe9'}`,
        borderRadius: 12,
        fontSize: 12,
        color: dark ? '#eceef4' : '#161825',
      },
      labelStyle: { fontWeight: 700, color: dark ? '#eceef4' : '#161825' },
      itemStyle: { color: dark ? '#dcdfe9' : '#3f4560' },
    },
  };
}
