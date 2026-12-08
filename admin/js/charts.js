// Small SVG charts. One y-axis per chart, thin bars with rounded data ends,
// a legend whenever there is more than one series, hover/focus tooltips, and
// a "show as table" view for every chart.
import { h, s, showTooltip, hideTooltip, plural } from './core.js';

const SERIES_CLASS = ['series-1', 'series-2'];

function niceStep(max, ticks = 4) {
  if (max <= 0) return 1;
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

function barPath(x, base, w, barH) {
  if (barH <= 0) return '';
  const r = Math.min(4, barH, w / 2);
  const top = base - barH;
  return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z`;
}

/**
 * Grouped vertical bars.
 * opts: { data, x: key, xLabel(v, long), series: [{ key, label }], format(n), ariaLabel }
 */
export function barChart({ data, x, xLabel = (v) => v, series, format = (n) => String(n), max: fixedMax, emptyText = 'No data yet.' }) {
  const W = 640, H = 230, L = 46, R = 8, T = 14, B = 30;
  const plotW = W - L - R, plotH = H - T - B;
  const values = data.flatMap((d) => series.map((sr) => Number(d[sr.key]) || 0));
  const max = fixedMax ?? Math.max(0, ...values);
  const step = niceStep(max);
  const top = fixedMax ?? Math.max(step, Math.ceil(max / step) * step);
  const y = (v) => T + plotH - (Math.max(0, v) / top) * plotH;
  const band = plotW / Math.max(1, data.length);
  const gap = 2;
  const groupW = Math.min(18 * series.length + gap * (series.length - 1), band * 0.7);
  const barW = (groupW - gap * (series.length - 1)) / series.length;
  const labelEvery = Math.ceil(data.length / 12);

  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${series.map((sr) => sr.label).join(' and ')} by ${x}` });
  for (let v = 0; v <= top + 1e-9; v += step) {
    svg.append(s('line', { class: 'gridline', x1: L, x2: W - R, y1: y(v), y2: y(v) }), s('text', { class: 'axis-label', x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, format(v)));
  }
  data.forEach((d, i) => {
    const cx = L + band * i + band / 2;
    const col = s('g', { class: 'col' });
    const hit = s('rect', { class: 'hit', x: L + band * i, y: T, width: band, height: plotH, tabindex: 0, 'aria-label': `${xLabel(d[x], true)}: ${series.map((sr) => `${sr.label} ${format(d[sr.key] || 0)}`).join(', ')}` });
    const show = () => {
      col.classList.add('hover');
      const box = hit.getBoundingClientRect();
      const highest = Math.max(...series.map((sr) => Number(d[sr.key]) || 0));
      const rect = svg.getBoundingClientRect();
      showTooltip(box.left + box.width / 2, rect.top + (y(highest) / H) * rect.height, xLabel(d[x], true), ...series.map((sr) => `${sr.label}: ${format(d[sr.key] || 0)}`));
    };
    const hide = () => {
      col.classList.remove('hover');
      hideTooltip();
    };
    hit.addEventListener('mouseenter', show);
    hit.addEventListener('mouseleave', hide);
    hit.addEventListener('focus', show);
    hit.addEventListener('blur', hide);
    col.append(hit);
    series.forEach((sr, k) => {
      const bx = cx - groupW / 2 + k * (barW + gap);
      const v = Number(d[sr.key]) || 0;
      const p = barPath(bx, y(0), barW, y(0) - y(v));
      if (p) col.append(s('path', { class: `bar ${SERIES_CLASS[k] || ''}`, d: p, 'pointer-events': 'none' }));
    });
    if (i % labelEvery === 0) col.append(s('text', { class: 'axis-label', x: cx, y: H - 9, 'text-anchor': 'middle' }, xLabel(d[x], false)));
    svg.append(col);
  });

  const legend = series.length > 1
    ? h('ul', { class: 'legend', role: 'list' }, series.map((sr, k) => h('li', {}, h('span', { class: `swatch ${SERIES_CLASS[k]}`, 'aria-hidden': 'true' }), sr.label)))
    : null;
  const tbl = h('table', { hidden: true },
    h('thead', {}, h('tr', {}, h('th', {}, ''), series.map((sr) => h('th', { class: 'right' }, sr.label)))),
    h('tbody', {}, data.map((d) => h('tr', {}, h('td', {}, xLabel(d[x], true)), series.map((sr) => h('td', { class: 'right num' }, format(d[sr.key] || 0)))))));
  const chart = h('div', { class: 'chart' }, svg);
  const toggle = h('button', { class: 'link-btn', type: 'button' }, 'Show as table');
  toggle.addEventListener('click', () => {
    const showTable = tbl.hidden;
    tbl.hidden = !showTable;
    chart.hidden = showTable;
    legend && (legend.hidden = showTable);
    toggle.textContent = showTable ? 'Show as chart' : 'Show as table';
  });
  const isEmpty = !data.length || values.every((v) => !v);
  return {
    toggle,
    el: h('div', { class: 'chart-wrap' }, isEmpty ? h('div', { class: 'chart-empty' }, emptyText) : null, legend, chart, h('div', { class: 'table-wrap' }, tbl)),
  };
}

/**
 * Ranked horizontal bars, one series: each bar carries its own label and value.
 * rows: [{ label, value, sub? }]. The top `limit` are shown, the rest fold into "Other".
 */
export function hbars(rows, { format = (n) => String(n), limit = 7, emptyText = 'No data yet.', otherLabel = (n) => `Other (${n})` } = {}) {
  const list = rows.slice(0, limit);
  const rest = rows.slice(limit);
  if (rest.length) list.push({ label: otherLabel(rest.length), value: rest.reduce((n, r) => n + r.value, 0), other: true });
  const max = Math.max(1, ...list.map((r) => r.value));
  const total = rows.reduce((n, r) => n + r.value, 0);
  if (!list.length || !total) return h('div', { class: 'empty' }, emptyText);
  return h('ul', { class: 'hbars', role: 'list' }, list.map((r) => {
    const share = total ? Math.round((r.value / total) * 100) : 0;
    return h('li', { class: 'hbar-row' },
      h('span', { class: 'hbar-label', title: r.label }, r.label),
      h('span', { class: 'hbar-track', 'aria-hidden': 'true' }, h('span', { class: `hbar${r.other ? ' hbar-other' : ''}`, style: `width:${Math.max(2, (r.value / max) * 100)}%` })),
      h('span', { class: 'hbar-value num' }, `${format(r.value)} · ${share}%`, r.sub ? h('span', { class: 'cell-sub' }, ` (${r.sub})`) : null));
  }));
}

export const monthLabel = (m, long) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: long ? 'long' : 'short', year: long ? 'numeric' : '2-digit', timeZone: 'UTC' });
export const dayLabel = (d, long) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' });
export { plural };
