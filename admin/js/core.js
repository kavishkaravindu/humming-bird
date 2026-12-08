// Shared by every page: DOM helpers, API, formatting, toasts, dialogs, forms.
//
// SAFETY: guest and staff data is untrusted. Every value goes into the page
// through h() as a text node or attribute, never as HTML.

export const state = { me: null, settings: null, emailEnabled: false, tz: 'Asia/Colombo' };
export const can = (perm) => Boolean(state.me?.permissions?.includes(perm));

/* ------------------------------------------------------------ DOM helpers */

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  setProps(el, props);
  append(el, kids);
  return el;
}
const SVG_NS = 'http://www.w3.org/2000/svg';
export function s(tag, props = {}, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  setProps(el, props);
  append(el, kids);
  return el;
}
function setProps(el, props) {
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.setAttribute('class', value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'value' && 'value' in el) el.value = value;
    else if (key === 'checked' && 'checked' in el) el.checked = Boolean(value);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
}
function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
}
export const $ = (id) => document.getElementById(id);

/* ----------------------------------------------------------------- icons */

const ICONS = {
  pending: ['M12 7v5', 'M12 16h.01', 'circle'],
  clock: ['M12 7v5l3 2', 'circle'],
  check: ['M7 12.5l3.2 3.2L17 9'],
  x: ['M8.5 8.5l7 7', 'M15.5 8.5l-7 7'],
  in: ['M10 17l5-5-5-5', 'M15 12H3', 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4'],
  out: ['M14 17l5-5-5-5', 'M19 12H7', 'M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4'],
  ban: ['circle', 'M6 6l12 12'],
  warning: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17h.01'],
  coin: ['circle', 'M12 7v10', 'M15 9.5c0-1.4-1.3-2-3-2s-3 .8-3 2 1.3 1.8 3 2.2 3 1 3 2.3-1.3 2-3 2-3-.7-3-2'],
  half: ['circle', 'M12 3v18'],
  undo: ['M9 14L4 9l5-5', 'M4 9h11a5 5 0 0 1 0 10h-3'],
  up: ['M12 19V5', 'M6 11l6-6 6 6'],
  down: ['M12 5v14', 'M6 13l6 6 6-6'],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 13h10l1-13', 'M9 7V4h6v3'],
  upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 20h16'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  print: ['M7 9V3h10v6', 'M7 18H4v-7h16v7h-3', 'M7 14h10v7H7z'],
  file: ['M14 3H6v18h12V7z', 'M14 3v4h4'],
  eye: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  wrench: ['M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z'],
  bed: ['M3 18V7', 'M3 14h18v4', 'M21 14v-3a3 3 0 0 0-3-3h-7v6', 'M7 11h.01'],
};
export function icon(name) {
  const svg = s('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'icon' });
  for (const d of ICONS[name] || []) svg.append(d === 'circle' ? s('circle', { cx: 12, cy: 12, r: 9 }) : s('path', { d }));
  return svg;
}

/* ----------------------------------------------------- statuses & badges */

export const STATUS = {
  PENDING: { label: 'Pending', icon: 'pending', tone: 'info' },
  CONFIRMED: { label: 'Confirmed', icon: 'check', tone: 'good' },
  CHECKED_IN: { label: 'Checked in', icon: 'in', tone: 'accent' },
  CHECKED_OUT: { label: 'Checked out', icon: 'out', tone: 'off' },
  CANCELLED: { label: 'Cancelled', icon: 'x', tone: 'off' },
  REJECTED: { label: 'Rejected', icon: 'ban', tone: 'bad' },
};
export const PAYMENT = {
  UNPAID: { label: 'Unpaid', icon: 'clock', tone: 'warn' },
  PARTIALLY_PAID: { label: 'Part paid', icon: 'half', tone: 'warn' },
  DEPOSIT_PAID: { label: 'Deposit paid', icon: 'half', tone: 'info' },
  PAID: { label: 'Paid', icon: 'coin', tone: 'good' },
  REFUNDED: { label: 'Refunded', icon: 'undo', tone: 'off' },
};
export const UNIT = {
  available: { label: 'Available', icon: 'check', tone: 'good' },
  occupied: { label: 'Occupied', icon: 'bed', tone: 'info' },
  maintenance: { label: 'Maintenance', icon: 'wrench', tone: 'warn' },
};
export const SOURCE_LABEL = { website: 'Website', phone: 'Phone', email: 'Email', walk_in: 'Walk-in', whatsapp: 'WhatsApp', agent: 'Agent', other: 'Other' };
export const METHOD_LABEL = { cash: 'Cash', bank_transfer: 'Bank transfer', card: 'Card', online: 'Online', other: 'Other' };
export const KIND_LABEL = { deposit: 'Deposit', balance: 'Balance', full: 'Full payment', refund: 'Refund', other: 'Other' };

/** Icon + label, never colour alone. */
export const pill = (def, fallback) => (def ? h('span', { class: `badge tone-${def.tone}` }, icon(def.icon), def.label) : h('span', { class: 'badge tone-off' }, fallback || '-'));
export const badge = (status) => pill(STATUS[status], status);
export const payBadge = (status) => pill(PAYMENT[status], status);
export const activeBadge = (on, yes = 'Active', no = 'Hidden') => pill(on ? { label: yes, icon: 'check', tone: 'good' } : { label: no, icon: 'eye', tone: 'off' });

/* -------------------------------------------------------------- formatting */

export const money = (n) => {
  const v = Number(n || 0);
  return `${v < 0 ? '−' : ''}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: state.tz }) : '-');
export const fmtShort = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: state.tz }) : '-');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: state.tz }) : '-');
export const weekday = (d) => new Date(d).toLocaleDateString('en-GB', { weekday: 'short', timeZone: state.tz });
export const plural = (n, word, many) => `${n} ${n === 1 ? word : many || `${word}s`}`;
export const guestName = (t) => `${t?.firstName || ''} ${t?.lastName || ''}`.trim() || '-';
/** YYYY-MM-DD of a stored date in the property's time zone. */
export const isoDay = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: state.tz });
export const todayIso = () => isoDay(new Date());
export const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const pct = (v) => (v == null ? '–' : `${Math.round(v * 1000) / 10}%`);

/* --------------------------------------------------------------------- API */

export class Unauthorised extends Error {}

export async function api(path, { method = 'GET', body, form } = {}) {
  const res = await fetch(`/api/admin${path}`, {
    method,
    credentials: 'same-origin',
    headers: { 'X-HB-Admin': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/login') throw new Unauthorised('Please sign in again.');
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

export const qs = (obj) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) if (v !== '' && v != null && v !== false) p.set(k, v);
  return p.toString();
};

/* -------------------------------------------------------------- feedback */

let toastTimer;
export function toast(message, isError = false) {
  const el = $('toast');
  el.replaceChildren(icon(isError ? 'warning' : 'check'), h('span', {}, message));
  el.className = `toast show${isError ? ' error' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = 'toast'), isError ? 5000 : 2800);
}

let onUnauthorised = () => {};
export const setUnauthorisedHandler = (fn) => (onUnauthorised = fn);
export function handleError(err) {
  if (err instanceof Unauthorised) return onUnauthorised();
  console.error(err);
  toast(err.message || 'Something went wrong', true);
}

/** Run an async action from a button: disables it, shows progress, reports errors. */
export async function busy(button, label, fn) {
  const old = button.textContent;
  button.disabled = true;
  if (label) button.textContent = label;
  try {
    return await fn();
  } catch (err) {
    handleError(err);
    return undefined;
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.textContent = old;
    }
  }
}

const tooltip = () => $('tooltip');
export function showTooltip(x, y, title, ...lines) {
  const t = tooltip();
  t.replaceChildren(h('strong', {}, title), ...lines.map((l) => h('div', {}, l)));
  t.hidden = false;
  const { width, height } = t.getBoundingClientRect();
  t.style.left = `${Math.min(window.innerWidth - width - 8, Math.max(8, x - width / 2))}px`;
  t.style.top = `${Math.max(8, y - height - 12)}px`;
}
export const hideTooltip = () => (tooltip().hidden = true);

/* ---------------------------------------------------------------- layout */

export function pageHead(title, subtitle, ...right) {
  return h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, title), subtitle ? h('p', {}, subtitle) : null), h('div', { class: 'actions' }, right));
}
export function render(...nodes) {
  hideTooltip();
  $('view').replaceChildren(...nodes.flat(Infinity).filter((n) => n != null && n !== false));
}
export const loading = (what = '') => h('div', { class: 'skeleton-block', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), `Loading${what ? ` ${what}` : ''}…`);
export const empty = (text, ...actions) => h('div', { class: 'empty' }, h('p', {}, text), actions.length ? h('div', { class: 'actions center' }, actions) : null);
export const card = (title, sub, body, ...right) =>
  h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, title), sub ? h('p', {}, sub) : null), right.length ? h('div', { class: 'actions' }, right) : null), body);
export const panel = (title, ...kids) => h('section', { class: 'card card-pad section' }, title ? h('h3', {}, title) : null, ...kids);
export const dl = (rows) => h('dl', { class: 'dl' }, rows.filter(([, v]) => v !== undefined && v !== null && v !== '').flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
export const statTile = (label, value, sub, opts = {}) =>
  h(opts.href ? 'a' : 'div', { class: `card tile${opts.tone ? ` tile-${opts.tone}` : ''}`, href: opts.href }, h('div', { class: 'label' }, label), h('div', { class: 'value' }, value), sub ? h('div', { class: 'sub' }, sub) : null);

/** A table; rows open `href(row)` on click or Enter when given. */
export function table(columns, rows, { href, empty: emptyText = 'Nothing to show.', cls = '' } = {}) {
  if (!rows.length) return empty(emptyText);
  return h('div', { class: 'table-wrap' }, h('table', { class: cls },
    h('thead', {}, h('tr', {}, columns.map((c) => h('th', { class: c.right ? 'right' : '' }, c.label)))),
    h('tbody', {}, rows.map((r) => {
      const go = href ? () => (location.hash = href(r)) : null;
      return h('tr', { class: go ? 'clickable' : '', tabindex: go ? 0 : null, onClick: go ? (e) => { if (!e.target.closest('a,button,input,select,label')) go(); } : null, onKeydown: go ? (e) => e.key === 'Enter' && e.target === e.currentTarget && go() : null },
        columns.map((c) => h('td', { class: [c.right ? 'right num' : '', c.cls || ''].join(' ').trim() }, c.cell(r))));
    }))));
}

export function pager(data, onPage, noun = 'item') {
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return h('div', { class: 'pager' },
    h('span', {}, `${plural(data.total, noun)}${pages > 1 ? ` · page ${data.page} of ${pages}` : ''}`),
    pages > 1 ? h('div', { class: 'btns' },
      h('button', { class: 'btn btn-sm', type: 'button', disabled: data.page <= 1, onClick: () => onPage(data.page - 1) }, 'Previous'),
      h('button', { class: 'btn btn-sm', type: 'button', disabled: data.page >= pages, onClick: () => onPage(data.page + 1) }, 'Next')) : null);
}

export const debounce = (fn, ms = 300) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

/* --------------------------------------------------------------- dialogs */

/** A modal dialog. Returns { dialog, close }. `onClose` runs once. */
export function modal({ title, body, actions = [], wide = false, onClose }) {
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close' }, icon('x'));
  const dialog = h('dialog', { class: `modal${wide ? ' modal-wide' : ''}`, 'aria-labelledby': 'modal-title' },
    h('div', { class: 'modal-head' }, h('h2', { id: 'modal-title' }, title), closeBtn),
    h('div', { class: 'modal-body' }, body),
    actions.length ? h('div', { class: 'modal-foot' }, actions) : null);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    dialog.close();
    dialog.remove();
    onClose?.();
  };
  closeBtn.addEventListener('click', close);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('input:not([type=hidden]),select,textarea')?.focus();
  return { dialog, close };
}

/**
 * Ask before something that matters. Resolves true/false, or the typed text
 * when `input` is set (null when cancelled).
 */
export function confirmDialog(message, { title = 'Are you sure?', confirmText = 'Confirm', danger = false, input = null, required = false } = {}) {
  return new Promise((resolve) => {
    const field = input ? h('textarea', { rows: 3, maxlength: 300, placeholder: input }) : null;
    const err = h('p', { class: 'form-error' });
    const ok = h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, type: 'button' }, confirmText);
    const cancel = h('button', { class: 'btn', type: 'button' }, 'Cancel');
    let result = input ? null : false;
    const m = modal({ title, body: [h('p', { class: 'confirm-text' }, message), field ? h('label', {}, input, field) : null, err], actions: [cancel, ok], onClose: () => resolve(result) });
    cancel.addEventListener('click', m.close);
    ok.addEventListener('click', () => {
      if (field && required && !field.value.trim()) {
        err.textContent = 'Please fill this in.';
        field.focus();
        return;
      }
      result = field ? field.value.trim() : true;
      m.close();
    });
    (field || ok).focus();
  });
}

/* ------------------------------------------------------------- form kit */

const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const setPath = (obj, path, value) => {
  const keys = path.split('.');
  let o = obj;
  keys.slice(0, -1).forEach((k) => (o = o[k] ??= {}));
  o[keys.at(-1)] = value;
};

/**
 * Build a form from field definitions.
 * field: { key, label, type: text|textarea|number|money|checkbox|select|date|time|email|url|lines|images|image|files|hours, help, options, required, span }
 * Returns { el, read(), focusFirst() }.
 */
export function buildForm(fields, values = {}, { onChange } = {}) {
  const readers = [];
  const changed = () => onChange?.();
  const el = h('div', { class: 'form-grid' }, fields.map((f) => {
    if (f.type === 'heading') return h('h3', { class: 'form-heading' }, f.label);
    const v = getPath(values, f.key);
    let input;
    let read;
    const id = `f-${f.key.replace(/\W/g, '-')}-${Math.random().toString(36).slice(2, 7)}`;
    switch (f.type) {
      case 'textarea':
        input = h('textarea', { id, rows: f.rows || 4, maxlength: f.max || 10000, placeholder: f.placeholder || '' });
        input.value = v ?? '';
        read = () => input.value;
        break;
      case 'lines':
        input = h('textarea', { id, rows: f.rows || 4, placeholder: f.placeholder || 'One per line' });
        input.value = (v || []).join('\n');
        read = () => input.value.split('\n').map((x) => x.trim()).filter(Boolean);
        break;
      case 'number':
      case 'money':
        input = h('input', { id, type: 'number', step: f.step || (f.type === 'money' ? '0.01' : '1'), min: f.min ?? 0, max: f.max, placeholder: f.placeholder || '' });
        input.value = v ?? '';
        read = () => (input.value === '' ? (f.nullable ? null : '') : Number(input.value));
        break;
      case 'checkbox': {
        input = h('input', { id, type: 'checkbox', checked: Boolean(v ?? f.default) });
        read = () => input.checked;
        const lab = h('label', { class: `check${f.span === 'full' ? ' span-full' : ''}`, for: id }, input, h('span', {}, f.label, f.help ? h('span', { class: 'cell-sub' }, ` — ${f.help}`) : null));
        input.addEventListener('change', changed);
        readers.push([f.key, read]);
        return lab;
      }
      case 'select': {
        const opts = typeof f.options === 'function' ? f.options() : f.options;
        const list = opts.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
        if (v && !list.some((o) => o.value === v)) list.unshift({ value: v, label: v });
        input = h('select', { id }, f.blank !== undefined ? h('option', { value: '' }, f.blank) : null, list.map((o) => h('option', { value: o.value }, o.label)));
        input.value = v ?? (f.blank !== undefined ? '' : list[0]?.value ?? '');
        read = () => input.value;
        break;
      }
      case 'date':
        input = h('input', { id, type: 'date' });
        input.value = v ? String(v).slice(0, 10) : '';
        read = () => input.value || null;
        break;
      case 'images':
      case 'image':
      case 'files': {
        const up = uploader({ kind: f.type, value: f.type === 'image' ? (v ? [v] : []) : v || [], max: f.type === 'image' ? 1 : f.maxItems, onChange: changed });
        input = up.el;
        read = () => (f.type === 'image' ? up.value()[0] || null : up.value());
        break;
      }
      case 'hours': {
        const list = h('div', { class: 'hours-list' });
        const addRow = (row = { label: '', hours: '' }) => {
          const label = h('input', { type: 'text', maxlength: 60, placeholder: 'e.g. Breakfast', value: row.label, 'aria-label': 'Day or meal' });
          const hours = h('input', { type: 'text', maxlength: 60, placeholder: '07:00 – 10:30', value: row.hours, 'aria-label': 'Hours' });
          const rm = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Remove row' }, icon('trash'));
          const r = h('div', { class: 'hours-row' }, label, hours, rm);
          rm.addEventListener('click', () => { r.remove(); changed(); });
          list.append(r);
        };
        (v || []).forEach(addRow);
        input = h('div', { class: 'stack' }, list, h('button', { class: 'btn btn-sm', type: 'button', onClick: () => addRow() }, '+ Add opening hours'));
        read = () => [...list.children].map((r) => ({ label: r.children[0].value.trim(), hours: r.children[1].value.trim() })).filter((r) => r.label || r.hours);
        break;
      }
      default:
        input = h('input', { id, type: ['email', 'url', 'time', 'password'].includes(f.type) ? f.type : 'text', maxlength: f.max || 200, placeholder: f.placeholder || '', autocomplete: f.type === 'password' ? 'new-password' : null });
        input.value = v ?? '';
        read = () => input.value.trim();
    }
    input.addEventListener?.('input', changed);
    input.addEventListener?.('change', changed);
    if (f.required && input.tagName !== 'DIV') input.required = true;
    readers.push([f.key, read]);
    return h('div', { class: `field${f.span === 'full' || ['textarea', 'lines', 'images', 'files', 'hours'].includes(f.type) ? ' span-full' : ''}` },
      h('label', { for: id }, f.label, f.required ? h('span', { class: 'req', 'aria-hidden': 'true' }, ' *') : null),
      input,
      f.help ? h('p', { class: 'help' }, f.help) : null);
  }));
  return {
    el,
    read() {
      const out = {};
      for (const [key, read] of readers) setPath(out, key, read());
      return out;
    },
    validate() {
      const bad = el.querySelector(':invalid');
      if (bad) {
        bad.focus();
        bad.reportValidity?.();
        return false;
      }
      return true;
    },
  };
}

/* --------------------------------------------------------------- uploads */

export async function uploadFiles(fileList) {
  const form = new FormData();
  for (const f of fileList) form.append('files', f);
  const data = await api('/uploads', { method: 'POST', form });
  return data.files;
}

/**
 * Images or files with upload, alt text, reorder, replace and remove.
 * kind: images | image | files. Returns { el, value() }.
 */
export function uploader({ kind = 'images', value = [], max = 30, onChange }) {
  const items = value.map((v) => ({ ...v }));
  const isFile = kind === 'files';
  const list = h('div', { class: isFile ? 'file-list' : 'thumbs' });
  const input = h('input', { type: 'file', accept: isFile ? 'application/pdf' : 'image/jpeg,image/png,image/webp,image/gif', multiple: max > 1, hidden: true });
  const button = h('button', { class: 'btn btn-sm', type: 'button' }, icon('upload'), isFile ? 'Upload PDF' : max === 1 ? 'Upload image' : 'Upload images');
  const status = h('span', { class: 'cell-sub' });
  let replaceIndex = -1;

  const draw = () => {
    list.replaceChildren(...items.map((it, i) => {
      const move = (d) => () => {
        const j = i + d;
        if (j < 0 || j >= items.length) return;
        [items[i], items[j]] = [items[j], items[i]];
        draw();
        onChange?.();
      };
      const remove = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Remove', title: 'Remove' }, icon('trash'));
      remove.addEventListener('click', () => { items.splice(i, 1); draw(); onChange?.(); });
      if (isFile) {
        const name = h('input', { type: 'text', value: it.name || '', maxlength: 150, 'aria-label': 'File name shown on the website' });
        name.addEventListener('input', () => { it.name = name.value; onChange?.(); });
        return h('div', { class: 'file-row' }, icon('file'), h('a', { href: it.url, target: '_blank', rel: 'noopener' }, 'Open'), name, remove);
      }
      const alt = h('input', { type: 'text', value: it.alt || '', maxlength: 200, placeholder: 'Describe the photo (alt text)', 'aria-label': 'Alt text' });
      alt.addEventListener('input', () => { it.alt = alt.value; onChange?.(); });
      const replace = h('button', { class: 'btn btn-sm btn-ghost', type: 'button' }, 'Replace');
      replace.addEventListener('click', () => { replaceIndex = i; input.multiple = false; input.click(); });
      return h('figure', { class: 'thumb' },
        h('img', { src: it.url, alt: it.alt || '', loading: 'lazy' }),
        i === 0 && max > 1 ? h('span', { class: 'thumb-tag' }, 'Main') : null,
        h('figcaption', {}, alt,
          h('div', { class: 'thumb-actions' },
            max > 1 ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move earlier', disabled: i === 0, onClick: move(-1) }, icon('up')) : null,
            max > 1 ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move later', disabled: i === items.length - 1, onClick: move(1) }, icon('down')) : null,
            replace, remove)));
    }));
    button.hidden = items.length >= max;
  };

  button.addEventListener('click', () => { replaceIndex = -1; input.multiple = max > 1; input.click(); });
  input.addEventListener('change', async () => {
    const files = [...input.files];
    input.value = '';
    if (!files.length) return;
    const room = replaceIndex >= 0 ? 1 : max - items.length;
    if (files.length > room) return toast(`You can add ${room} more.`, true);
    button.disabled = true;
    status.textContent = `Uploading ${plural(files.length, 'file')}…`;
    try {
      const saved = await uploadFiles(files);
      const mapped = saved.map((f) => (isFile ? { url: f.url, name: f.name.replace(/\.pdf$/i, '') } : { url: f.url, alt: '' }));
      if (replaceIndex >= 0) items[replaceIndex] = { ...mapped[0], alt: items[replaceIndex].alt };
      else items.push(...mapped);
      draw();
      onChange?.();
      toast(replaceIndex >= 0 ? 'Image replaced' : `Uploaded ${plural(saved.length, 'file')}`);
    } catch (err) {
      handleError(err);
    } finally {
      button.disabled = false;
      status.textContent = '';
    }
  });
  draw();
  return {
    el: h('div', { class: 'uploader' }, list, h('div', { class: 'row' }, button, status, input), h('p', { class: 'help' }, isFile ? 'PDF, up to 10 MB.' : 'JPG, PNG, WebP or GIF, up to 10 MB each. The first image is the main one.')),
    value: () => items.map((it) => (isFile ? { url: it.url, name: it.name || 'Download' } : { url: it.url, alt: it.alt || '' })),
  };
}

/** Filter <select> helper. */
export const select = (options, value, onChange, label) => {
  const el = h('select', { 'aria-label': label }, options.map(([v, l]) => h('option', { value: v }, l)));
  el.value = value ?? '';
  el.addEventListener('change', () => onChange(el.value));
  return el;
};
