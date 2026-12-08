// Customers, payments and reports.
import {
  h, api, qs, render, loading, pageHead, panel, card, table, pager, dl, money, fmtDate, fmtDateTime, plural, toast, handleError, busy,
  buildForm, can, badge, payBadge, icon, debounce, select, statTile, METHOD_LABEL, KIND_LABEL, SOURCE_LABEL, pct, todayIso, addDays,
} from '../core.js';
import { voidPayment } from './bookings.js';
import { barChart, monthLabel, dayLabel } from '../charts.js';

/* -------------------------------------------------------------- customers */

const custQuery = { q: '', country: '', sort: 'recent', page: 1 };

export async function customersPage() {
  render(loading('customers'));
  const holder = h('div', {}, loading());
  const pagerHolder = h('div');
  const countrySel = h('select', { 'aria-label': 'Country' }, h('option', { value: '' }, 'All countries'));
  const exports = ['csv', 'xlsx', 'pdf'].map((f) => h('a', { class: 'btn btn-sm', download: '', href: '#' }, f === 'xlsx' ? 'Excel' : f.toUpperCase()));
  const load = async () => {
    exports.forEach((a, i) => (a.href = `/api/admin/customers/export/${['csv', 'xlsx', 'pdf'][i]}?${qs({ ...custQuery, page: '' })}`));
    holder.replaceChildren(loading());
    const data = await api(`/customers?${qs(custQuery)}`);
    if (countrySel.options.length === 1) countrySel.append(...data.countries.map((c) => h('option', { value: c }, c)));
    countrySel.value = custQuery.country;
    holder.replaceChildren(table([
      { label: 'Customer', cell: (c) => [h('div', { class: 'cell-main' }, `${c.firstName} ${c.lastName}`.trim() || c.email), h('div', { class: 'cell-sub' }, c.email)] },
      { label: 'Phone', cell: (c) => `${c.countryCode || ''} ${c.phone || ''}`.trim() || '-' },
      { label: 'Country', cell: (c) => c.country || '-' },
      { label: 'Bookings', right: true, cell: (c) => c.stats.bookings },
      { label: 'Booking value', right: true, cell: (c) => money(c.stats.spent) },
      { label: 'Last stay', cell: (c) => fmtDate(c.stats.lastStay) },
      { label: 'Tags', cell: (c) => (c.tags || []).map((t) => h('span', { class: 'tag' }, t)) },
    ], data.items, { href: (c) => `#/customer/${c._id}`, empty: custQuery.q || custQuery.country ? 'No customers match.' : 'No customers yet. Customers are created from bookings.' }));
    pagerHolder.replaceChildren(pager(data, (p) => { custQuery.page = p; load().catch(handleError); }, 'customer'));
  };
  const set = (k) => (v) => { custQuery[k] = v; custQuery.page = 1; load().catch(handleError); };
  countrySel.addEventListener('change', () => set('country')(countrySel.value));
  const search = h('input', { type: 'search', placeholder: 'Name, email or phone', value: custQuery.q, 'aria-label': 'Search customers' });
  search.addEventListener('input', debounce(() => set('q')(search.value)));
  render(
    pageHead('Customers', 'Everyone who has booked, with their booking history',
      h('div', { class: 'btn-group' }, h('span', { class: 'cell-sub' }, 'Export'), exports)),
    h('section', { class: 'card' },
      h('div', { class: 'filters' },
        h('label', { class: 'grow' }, 'Search', search),
        h('label', {}, 'Country', countrySel),
        h('label', {}, 'Sort', select([['recent', 'Recently updated'], ['name', 'Name'], ['spent', 'Highest value'], ['bookings', 'Most bookings'], ['lastStay', 'Latest stay']], custQuery.sort, set('sort'), 'Sort'))),
      holder, pagerHolder),
  );
  await load();
}

export async function customerPage(id) {
  render(loading('customer'));
  const c = await api(`/customers/${id}`);
  const editable = can('customers.edit');
  const form = buildForm([
    { key: 'firstName', label: 'First name' },
    { key: 'lastName', label: 'Last name' },
    { key: 'countryCode', label: 'Country code' },
    { key: 'phone', label: 'Phone' },
    { key: 'country', label: 'Country' },
    { key: 'tags', label: 'Tags', type: 'lines', rows: 2, placeholder: 'One per line, e.g. VIP, returning' },
    { key: 'notes', label: 'Notes', type: 'textarea', rows: 4, placeholder: 'Preferences, allergies, anything staff should know' },
  ], c, { onChange: () => (save.disabled = false) });
  const save = h('button', { class: 'btn btn-primary', type: 'button', disabled: true }, 'Save');
  save.addEventListener('click', () => busy(save, 'Saving…', async () => {
    await api(`/customers/${id}`, { method: 'PATCH', body: form.read() });
    toast('Customer saved');
    save.disabled = true;
  }));
  if (!editable) form.el.querySelectorAll('input,textarea').forEach((x) => (x.disabled = true));

  render(
    h('a', { href: '#/customers', class: 'back' }, '← Customers'),
    pageHead(`${c.firstName} ${c.lastName}`.trim() || c.email, h('span', {}, h('a', { href: `mailto:${c.email}` }, c.email), c.phone ? ` · ${c.countryCode || ''} ${c.phone}` : '', c.country ? ` · ${c.country}` : '')),
    h('div', { class: 'tiles' },
      statTile('Bookings', c.stats.bookings, `${plural(c.stats.stays, 'stay')}, not counting cancelled`),
      statTile('Nights', c.stats.nights),
      statTile('Booking value', money(c.stats.spent)),
      can('payments.view') ? statTile('Paid', money(c.stats.paid)) : null),
    h('div', { class: 'detail-layout' },
      card('Booking history', 'Newest first', table([
        { label: 'Booking', cell: (b) => h('span', { class: 'ref' }, b._id) },
        { label: 'Stay', cell: (b) => [h('div', { class: 'cell-main' }, `${fmtDate(b.checkIn)} → ${fmtDate(b.checkOut)}`), h('div', { class: 'cell-sub' }, `${plural(b.nights, 'night')} · ${plural(b.guests, 'guest')}`)] },
        { label: 'Package', cell: (b) => (b.selectedPackages || []).join(', ') },
        { label: 'Source', cell: (b) => SOURCE_LABEL[b.source] || b.source },
        { label: 'Status', cell: (b) => badge(b.status) },
        { label: 'Payment', cell: (b) => payBadge(b.paymentStatus) },
        { label: 'Total', right: true, cell: (b) => money(b.finalPrice) },
      ], c.bookings, { href: (b) => `#/booking/${encodeURIComponent(b._id)}`, empty: 'No bookings.' })),
      panel('Profile and notes', form.el, editable ? h('div', { class: 'actions' }, save) : null, h('p', { class: 'help' }, `Customer since ${fmtDate(c.createdAt)}. Contact details also update from the guest's latest booking.`))),
  );
}

/* -------------------------------------------------------------- payments */

const payQuery = { tab: 'received', q: '', method: '', kind: '', from: '', to: '', includeVoided: '', page: 1 };

export async function paymentsPage(params) {
  if (params?.get('tab')) payQuery.tab = params.get('tab');
  render(loading('payments'));
  const holder = h('div', {}, loading());
  const pagerHolder = h('div');
  const totals = h('div', { class: 'tiles' });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });

  const load = async () => {
    tabs.replaceChildren(...[['received', 'Payments received'], ['outstanding', 'Balances due']].map(([k, label]) =>
      h('button', { class: `tab${payQuery.tab === k ? ' active' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(payQuery.tab === k), onClick: () => { payQuery.tab = k; payQuery.page = 1; paymentsPage().catch(handleError); } }, label)));
    holder.replaceChildren(loading());
    if (payQuery.tab === 'outstanding') {
      const data = await api(`/payments/outstanding?page=${payQuery.page}`);
      totals.replaceChildren(statTile('Total due', money(data.totals.due), `${plural(data.total, 'booking')} not fully paid`));
      holder.replaceChildren(table([
        { label: 'Booking', cell: (b) => [h('div', { class: 'cell-main' }, b.leadName), h('div', { class: 'cell-sub ref' }, b._id)] },
        { label: 'Stay', cell: (b) => `${fmtDate(b.checkIn)} → ${fmtDate(b.checkOut)}` },
        { label: 'Status', cell: (b) => badge(b.status) },
        { label: 'Payment', cell: (b) => payBadge(b.paymentStatus) },
        { label: 'Total', right: true, cell: (b) => money(b.finalPrice) },
        { label: 'Paid', right: true, cell: (b) => money(b.amountPaid) },
        { label: 'Balance', right: true, cell: (b) => h('strong', {}, money(b.balance)) },
      ], data.items, { href: (b) => `#/booking/${encodeURIComponent(b._id)}`, empty: 'Every booking is paid. 🎉' }));
      pagerHolder.replaceChildren(pager(data, (p) => { payQuery.page = p; load().catch(handleError); }, 'booking'));
      return;
    }
    const data = await api(`/payments?${qs({ ...payQuery, tab: '' })}`);
    totals.replaceChildren(
      statTile('Received', money(data.totals.received), 'In the filtered period'),
      statTile('Refunded', money(data.totals.refunded)),
      statTile('Net', money(data.totals.net)));
    holder.replaceChildren(table([
      { label: 'Date', cell: (p) => fmtDate(p.receivedAt) },
      { label: 'Booking', cell: (p) => [h('div', { class: 'cell-main' }, p.leadName || '-'), h('a', { class: 'cell-sub ref', href: `#/booking/${encodeURIComponent(p.bookingId)}` }, p.bookingId)] },
      { label: 'Type', cell: (p) => KIND_LABEL[p.kind] || p.kind },
      { label: 'Method', cell: (p) => METHOD_LABEL[p.method] || p.method },
      { label: 'Reference', cell: (p) => p.reference || '-' },
      { label: 'Amount', right: true, cell: (p) => (p.voided ? h('s', { class: 'muted' }, money(p.amount)) : h('strong', {}, money(p.amount))) },
      { label: 'Recorded', cell: (p) => [h('div', { class: 'cell-sub' }, `${p.verification === 'gateway' ? 'Verified by gateway' : `By ${p.recordedBy}`}`), p.voided ? h('div', { class: 'flag' }, icon('x'), `Void: ${p.voidReason}`) : null] },
      ...(can('payments.record') ? [{ label: '', cell: (p) => (p.voided ? null : h('button', { class: 'link-btn danger', type: 'button', onClick: () => voidPayment(p, () => load().catch(handleError)) }, 'Void')) }] : []),
    ], data.items, { empty: 'No payments match these filters. Payments are recorded from a booking’s page.' }));
    pagerHolder.replaceChildren(pager(data, (p) => { payQuery.page = p; load().catch(handleError); }, 'payment'));
  };
  const set = (k) => (v) => { payQuery[k] = v; payQuery.page = 1; load().catch(handleError); };
  const search = h('input', { type: 'search', placeholder: 'Booking ID or reference', value: payQuery.q, 'aria-label': 'Search payments' });
  search.addEventListener('input', debounce(() => set('q')(search.value)));
  const voidedBox = h('input', { type: 'checkbox', checked: payQuery.includeVoided === 'true', onChange: (e) => set('includeVoided')(e.target.checked ? 'true' : '') });

  render(
    pageHead('Payments', 'Money received and refunded, and balances still due. Payments are recorded on each booking.',
      can('reports.view') ? h('a', { class: 'btn', href: '#/reports?type=payments' }, 'Payment report') : null),
    tabs,
    totals,
    h('section', { class: 'card' },
      payQuery.tab === 'received' ? h('div', { class: 'filters' },
        h('label', { class: 'grow' }, 'Search', search),
        h('label', {}, 'Method', select([['', 'Any'], ...Object.entries(METHOD_LABEL)], payQuery.method, set('method'), 'Method')),
        h('label', {}, 'Type', select([['', 'Any'], ...Object.entries(KIND_LABEL)], payQuery.kind, set('kind'), 'Type')),
        h('label', {}, 'From', h('input', { type: 'date', value: payQuery.from, onChange: (e) => set('from')(e.target.value) })),
        h('label', {}, 'To', h('input', { type: 'date', value: payQuery.to, onChange: (e) => set('to')(e.target.value) })),
        h('label', { class: 'check' }, voidedBox, h('span', {}, 'Show void'))) : null,
      holder, pagerHolder),
  );
  await load();
}

/* --------------------------------------------------------------- reports */

const REPORTS = [
  ['revenue', 'Revenue'], ['bookings', 'Bookings'], ['occupancy', 'Occupancy'], ['packages', 'Package performance'], ['customers', 'Customers'], ['payments', 'Payments'],
];
const PRESETS = {
  today: () => [todayIso(), todayIso(), 'day'],
  week: () => [addDays(todayIso(), -6), todayIso(), 'day'],
  month: () => { const t = todayIso(); return [`${t.slice(0, 8)}01`, t, 'day']; },
  last30: () => [addDays(todayIso(), -29), todayIso(), 'day'],
  year: () => { const t = todayIso(); return [`${t.slice(0, 4)}-01-01`, `${t.slice(0, 4)}-12-31`, 'month']; },
  last12: () => [addDays(todayIso(), -364), todayIso(), 'month'],
  next30: () => [todayIso(), addDays(todayIso(), 29), 'day'],
};
const repQuery = { type: 'revenue', from: PRESETS.month()[0], to: PRESETS.month()[1], group: 'day' };

const formatCell = (col, v) => {
  if (v == null || v === '') return '';
  if (col.type === 'money') return money(v);
  if (col.type === 'percent') return pct(v);
  if (col.type === 'date') return fmtDate(v);
  return String(v);
};
const periodLabel = (group) => (v, long) => (group === 'month' ? monthLabel(v, long) : group === 'year' ? v : group === 'week' ? `${long ? 'Week of ' : ''}${dayLabel(v, false)}` : dayLabel(v, long));

export async function reportsPage(params) {
  if (params?.get('type')) repQuery.type = params.get('type');
  render(loading('report'));
  const holder = h('div', {}, loading());
  const exports = ['csv', 'xlsx', 'pdf'].map((f) => h('a', { class: 'btn', download: '', href: '#' }, f === 'xlsx' ? 'Excel' : f.toUpperCase()));
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const fromIn = h('input', { type: 'date', value: repQuery.from });
  const toIn = h('input', { type: 'date', value: repQuery.to });
  const groupSel = select([['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']], repQuery.group, (v) => { repQuery.group = v; load().catch(handleError); }, 'Group by');

  const load = async () => {
    tabs.replaceChildren(...REPORTS.map(([k, label]) => h('button', { class: `tab${repQuery.type === k ? ' active' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(repQuery.type === k), onClick: () => { repQuery.type = k; load().catch(handleError); } }, label)));
    exports.forEach((a, i) => (a.href = `/api/admin/reports/${repQuery.type}?${qs({ from: repQuery.from, to: repQuery.to, group: repQuery.group, format: ['csv', 'xlsx', 'pdf'][i] })}`));
    holder.replaceChildren(loading('report'));
    const r = await api(`/reports/${repQuery.type}?${qs({ from: repQuery.from, to: repQuery.to, group: repQuery.group })}`);
    if (r.group !== repQuery.group) groupSel.value = repQuery.group = r.group;
    let chart = null;
    if (r.chart && r.rows.length) {
      const col = r.columns.find((c) => c.key === r.chart.series[0]);
      const c = barChart({
        data: r.rows.slice(0, 120),
        x: r.chart.x,
        xLabel: r.chart.x === 'period' ? periodLabel(r.group) : (v) => v,
        series: r.chart.series.map((k) => ({ key: k, label: r.columns.find((cc) => cc.key === k).label })),
        format: (n) => (col.type === 'money' ? money(Math.round(n)) : col.type === 'percent' ? pct(n) : String(Math.round(n * 10) / 10)),
        max: col.type === 'percent' ? 1 : undefined,
      });
      chart = h('div', { class: 'report-chart' }, h('div', { class: 'chart-head' }, c.toggle), c.el);
    }
    holder.replaceChildren(
      h('section', { class: 'card' },
        h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, r.title), h('p', {}, r.subtitle))),
        chart,
        r.rows.length
          ? h('div', { class: 'table-wrap' }, h('table', { class: 'report-table' },
              h('thead', {}, h('tr', {}, r.columns.map((c) => h('th', { class: ['money', 'number', 'percent'].includes(c.type) ? 'right' : '' }, c.label)))),
              h('tbody', {}, r.rows.map((row) => h('tr', {}, r.columns.map((c) => h('td', { class: ['money', 'number', 'percent'].includes(c.type) ? 'right num' : '' }, c.key === 'period' ? periodLabel(r.group)(row[c.key], true) : formatCell(c, row[c.key])))))),
              r.totals ? h('tfoot', {}, h('tr', {}, r.columns.map((c) => h('td', { class: ['money', 'number', 'percent'].includes(c.type) ? 'right num' : '' }, formatCell(c, r.totals[c.key]))))) : null))
          : h('div', { class: 'empty' }, 'No data for this period.')),
    );
  };
  const apply = () => {
    if (!fromIn.value || !toIn.value) return toast('Choose both dates.', true);
    if (toIn.value < fromIn.value) return toast('The end date must be after the start date.', true);
    repQuery.from = fromIn.value;
    repQuery.to = toIn.value;
    load().catch(handleError);
  };
  fromIn.addEventListener('change', apply);
  toIn.addEventListener('change', apply);
  const preset = select([['', 'Quick period…'], ['today', 'Today'], ['week', 'Last 7 days'], ['month', 'This month'], ['last30', 'Last 30 days'], ['next30', 'Next 30 days'], ['year', 'This year'], ['last12', 'Last 12 months']], '', (v) => {
    if (!PRESETS[v]) return;
    const [f, t, g] = PRESETS[v]();
    fromIn.value = f;
    toIn.value = t;
    groupSel.value = repQuery.group = g;
    apply();
    preset.value = '';
  }, 'Quick period');

  render(
    pageHead('Reports', 'Daily, weekly, monthly and yearly figures, ready to export', h('div', { class: 'btn-group' }, h('span', { class: 'cell-sub' }, 'Export'), exports)),
    tabs,
    h('section', { class: 'card', style: 'margin-bottom:16px' }, h('div', { class: 'filters' }, h('label', {}, 'Period', preset), h('label', {}, 'From', fromIn), h('label', {}, 'To', toIn), h('label', {}, 'Group by', groupSel))),
    holder,
  );
  await load();
}

export { dl, fmtDateTime };
