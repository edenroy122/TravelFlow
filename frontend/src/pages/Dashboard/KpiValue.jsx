import { useLayoutEffect, useRef } from 'react';

// Keep the complete, precisely formatted value on one line as cards resize.
export default function KpiValue({ children }) {
 const container = useRef(null);
 const text = useRef(null);
 useLayoutEffect(() => {
  const element = container.current;
  const value = text.current;
  let active = true;
  const fit = () => {
   if (!active || !element.clientWidth) return;
   value.style.fontSize = 'inherit';
   const baseSize = parseFloat(getComputedStyle(element).fontSize);
   const width = value.getBoundingClientRect().width;
   if (width > element.clientWidth) {
    value.style.fontSize = (Math.floor(baseSize * element.clientWidth / width * 100) / 100) + 'px';
   }
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(element);
  document.fonts?.ready.then(fit);
  return () => { active = false; observer.disconnect(); };
 }, [children]);
 return <strong className="kpi-value" ref={container} title={children}><span ref={text}>{children}</span></strong>;
}
