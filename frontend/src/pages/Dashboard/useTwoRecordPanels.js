import { useLayoutEffect, useRef } from 'react';

// Measure natural row heights so two complete records fit, including on narrow screens.
// Panels in the same row share the largest record height to remain aligned.
export default function useTwoRecordPanels(data) {
 const root = useRef(null);
 useLayoutEffect(() => {
  if (!root.current || !data) return;
  let frame;
  const measure = () => {
   for (const group of root.current.querySelectorAll('[data-dashboard-group]')) {
    let rowHeight = 0;
    for (const list of group.querySelectorAll('[data-dashboard-list]')) {
     const probe = list.cloneNode(true);
     probe.removeAttribute('data-dashboard-list');
     probe.setAttribute('aria-hidden', 'true');
     probe.inert = true;
     Object.assign(probe.style, { position:'fixed', visibility:'hidden', pointerEvents:'none',
      top:'0', left:'0', width:list.getBoundingClientRect().width+'px', height:'auto', maxHeight:'none' });
     probe.style.setProperty('--dash-row-height', 'auto');
     list.parentElement.appendChild(probe);
     try {
      for (const row of probe.querySelectorAll('[data-dashboard-row]')) {
       rowHeight = Math.max(rowHeight, Math.ceil(row.getBoundingClientRect().height));
      }
     } finally { probe.remove(); }
    }
    if (rowHeight) {
     const value = rowHeight+'px';
     if (group.style.getPropertyValue('--dash-row-height') !== value) {
      group.style.setProperty('--dash-row-height', value);
      group.style.setProperty('--dash-body-height', (rowHeight*2)+'px');
     }
    }
   }
  };
  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
  const observer = new ResizeObserver(schedule);
  observer.observe(root.current);
  measure();
  // Recheck once web fonts have finished loading as their metrics can affect wrapping.
  let active = true;
  document.fonts?.ready.then(() => { if (active) schedule(); });
  return () => { active = false; observer.disconnect(); cancelAnimationFrame(frame); };
 }, [data]);
 return root;
}
