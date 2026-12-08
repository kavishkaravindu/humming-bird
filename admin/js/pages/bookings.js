import {
  h, api, qs, render, loading, pageHead, card, panel, table, pager, dl, money, fmtDate, fmtDateTime, weekday, plural, guestName,
  badge, payBadge, pill, icon, STATUS, PAYMENT, SOURCE_LABEL, METHOD_LABEL, KIND_LABEL, can, toast, handleError, busy, confirmDialog,
  modal, buildForm, isoDay, todayIso, addDays, debounce, select, Unauthorised, empty, state,
} from '../core.js';

/* Rooms, packages and prices from the server (the same figures it prices with). */
let catalogCache = null;
let catalogAt = 0;
export const loadCatalog = async (fresh = false) => {
  if (fresh || !catalogCache || Date.now() - catalogAt > 60_000) {
    catalogCache = await api('/catalog');
    catalogAt = Date.now();
  }
  return catalogCache;
};

/* ------------------------------------------------------------------ list */

const DEFAULT_QUERY = { q: '', status: '', paymentStatus: '', package: '', source: '', dateField: 'checkin', from: '', to: '', sort: 'newest', page: 1 };
const query = { ...DEFAULT_QUERY };

export async function bookingsPage(params) {
  // Links from other pages may set filters (e.g. #/bookings?status=PENDING).
  if (params && [...params.keys()].length) {
    Object.assign(query, DEFAULT_QUERY);
    for (const [k, v] of params) if (k in query) query[k] = v;
  }
  render(loading('bookings'));
  const catalog = await loadCatalog();
  const holder = h('div', {}, loading('bookings'));
  const pagerHolder = h('div');
  const summary = h('span', { class: 'cell-sub' });
  const exportHref = (format) => `/api/admin/bookings/export/${format}?${qs({ ...query, page: '' })}`;
  const exports = ['csv', 'xlsx', 'pdf'].map((f) => h('a', { class: 'btn btn-sm', href: '#', download: '' }, f === 'xlsx' ? 'Excel' : f.toUpperCase()));

  const load = async () => {
    exports.forEach((a, i) => (a.href = exportHref(['csv', 'xlsx', 'pdf'][i])));
    history.replaceState(null, '', `#/bookings?${qs({ ...query, page: query.page > 1 ? query.page : '' })}`);
    holder.replaceChildren(loading());
    const data = await api(`/bookings?${qs(query)}`);
    summary.textContent = data.total && can('payments.view') ? `Total ${money(data.totals.value)} · paid ${money(data.totals.paid)}` : '';
    holder.replaceChildren(table([
      { label: 'Booking', cell: (b) => [h('div', { class: 'ref' }, b._id), h('div', { class: 'cell-sub' }, SOURCE_LABEL[b.source] || b.source)] },
      { label: 'Customer', cell: (b) => [h('div', { class: 'cell-main' }, b.leadName || '-'), h('div', { class: 'cell-sub' }, b.leadEmail || ''), h('div', { class: 'cell-sub' }, b.phone || '')] },
      { label: 'Package / room', cell: (b) => [h('div', {}, (b.packages || []).join(', ') || '-'), h('div', { class: 'cell-sub' }, [(b.rooms || []).join(', '), b.units?.length ? ` · ${b.units.join(', ')}` : ''].join(''))] },
      { label: 'Dates', cell: (b) => [h('div', { class: 'cell-main' }, `${fmtDate(b.checkIn)}`), h('div', { class: 'cell-sub' }, `to ${fmtDate(b.checkOut)} · ${plural(b.nights, 'night')}`)] },
      { label: 'Guests', right: true, cell: (b) => b.guests },
      { label: 'Total', right: true, cell: (b) => [money(b.finalPrice), b.priceMismatch ? h('div', { class: 'flag', title: 'The browser showed a different total' }, icon('warning'), 'Price check') : null] },
      { label: 'Payment', cell: (b) => [payBadge(b.paymentStatus), b.amountPaid ? h('div', { class: 'cell-sub' }, `${money(b.amountPaid)} paid`) : null] },
      { label: 'Status', cell: (b) => badge(b.status) },
      { label: 'Booked', cell: (b) => h('span', { class: 'cell-sub' }, fmtDateTime(b.createdAt)) },
    ], data.items, { href: (b) => `#/booking/${encodeURIComponent(b._id)}`, empty: 'No bookings match these filters.' }));
    pagerHolder.replaceChildren(pager(data, (p) => { query.page = p; load().catch(handleError); }, 'booking'));
  };
  const set = (key) => (value) => {
    query[key] = value;
    query.page = 1;
    load().catch(handleError);
  };

  const search = h('input', { type: 'search', placeholder: 'Name, email, phone or booking ID', value: query.q, 'aria-label': 'Search bookings' });
  search.addEventListener('input', debounce(() => set('q')(search.value), 300));
  const statusOpts = [['', 'All statuses'], ['ACTIVE', 'Active (pending, confirmed, in house)'], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])];
  const payOpts = [['', 'Any payment'], ['OUTSTANDING', 'Balance outstanding'], ...Object.entries(PAYMENT).map(([k, v]) => [k, v.label])];
  const pkgOpts = [['', 'Any package'], ...catalog.packages.map((p) => [p.name, p.name])];
  const srcOpts = [['', 'Any source'], ...catalog.sources.map((s) => [s, SOURCE_LABEL[s] || s])];
  const dateOpts = [['checkin', 'Check-in'], ['checkout', 'Check-out'], ['stay', 'Staying'], ['created', 'Booking date']];
  const sortOpts = [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['checkin', 'Check-in, soonest'], ['checkin_desc', 'Check-in, latest'], ['value', 'Highest total'], ['name', 'Customer name']];
  const from = h('input', { type: 'date', value: query.from, onChange: (e) => set('from')(e.target.value) });
  const to = h('input', { type: 'date', value: query.to, onChange: (e) => set('to')(e.target.value) });
  const reset = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onClick: () => { Object.assign(query, DEFAULT_QUERY); bookingsPage().catch(handleError); } }, 'Clear filters');

  render(
    pageHead('Bookings', 'Every booking, from the website and taken by staff',
      h('div', { class: 'btn-group', role: 'group', 'aria-label': 'Export' }, h('span', { class: 'cell-sub' }, 'Export'), exports),
      h('button', { class: 'btn', type: 'button', onClick: () => window.print() }, icon('print'), 'Print'),
      can('bookings.edit') ? h('a', { class: 'btn btn-primary', href: '#/booking/new' }, '+ New booking') : null),
    h('section', { class: 'card' },
      h('div', { class: 'filters' },
        h('label', { class: 'grow' }, 'Search', search),
        h('label', {}, 'Status', select(statusOpts, query.status, set('status'), 'Status')),
        h('label', {}, 'Payment', select(payOpts, query.paymentStatus, set('paymentStatus'), 'Payment')),
        h('label', {}, 'Package', select(pkgOpts, query.package, set('package'), 'Package')),
        h('label', {}, 'Source', select(srcOpts, query.source, set('source'), 'Source')),
        h('label', {}, 'Date', select(dateOpts, query.dateField, set('dateField'), 'Date field')),
        h('label', {}, 'From', from),
        h('label', {}, 'To', to),
        h('label', {}, 'Sort', select(sortOpts, query.sort, set('sort'), 'Sort')),
        reset),
      h('div', { class: 'list-summary' }, summary),
      holder,
      pagerHolder),
  );
  await load();
}

/* ------------------------------------------------------- email templates */

function bookingSummaryText(b) {
  const guests = (b.travellerInfo || []).map((t) => `  - ${guestName(t)}: ${t.package} (${t.room})`).join('\n');
  const transfers = (b.addons || []).map((a) => a.title).join(', ') || 'None';
  return [
    `Booking reference: ${b._id}`,
    `Dates: ${fmtDate(b.checkIn)} to ${fmtDate(b.checkOut)} (${plural(b.nights, 'night')})`,
    `Rooms: ${(b.selectedRooms || []).join(', ')}`,
    `Guests:\n${guests}`,
    `Airport transfers: ${transfers}`,
    `Total: ${money(b.finalPrice)} (deposit ${money(b.depositAmount)}${b.amountPaid ? `, paid ${money(b.amountPaid)}` : ''}, balance ${money(b.balance)})`,
  ].join('\n');
}

const signOff = () => `\n\nWarm regards,\n${state.settings?.propertyName || 'Hummingbird Surf House'}\n${state.settings?.location || ''}`.trimEnd();
const times = () => `Check-in is from ${state.settings?.checkInTime || '14:00'} and check-out is by ${state.settings?.checkOutTime || '11:00'}.`;

/** Each template is a starting point; staff edit it before sending. */
const TEMPLATES = {
  confirm: {
    label: 'Confirm the booking',
    setStatus: 'CONFIRMED',
    make: (b, c) => ({
      subject: `Your stay is confirmed - ${b._id}`,
      body: `Dear ${b.travellerInfo?.[0]?.firstName || 'guest'},\n\nThank you for choosing ${state.settings?.propertyName || 'us'}. We are happy to confirm your booking:\n\n${bookingSummaryText(b)}\n\n${times()} You can see your booking and pay the deposit here:\n${c.bookingEngineUrl}/payment-request?bookingId=${b._id}\n\nIf anything changes, just reply to this email.${signOff()}`,
    }),
  },
  deposit: {
    label: 'Ask for the deposit',
    make: (b, c) => ({
      subject: `Deposit for your booking ${b._id}`,
      body: `Dear ${b.travellerInfo?.[0]?.firstName || 'guest'},\n\nThank you for your booking request. To secure your room, please pay the ${money(b.depositAmount)} deposit here:\n${c.bookingEngineUrl}/payment-request?bookingId=${b._id}\n\n${bookingSummaryText(b)}\n\nThe balance is paid at the house.${signOff()}`,
    }),
  },
  receipt: {
    label: 'Thank for a payment',
    make: (b) => ({
      subject: `Payment received - ${b._id}`,
      body: `Dear ${b.travellerInfo?.[0]?.firstName || 'guest'},\n\nThank you, we have received your payment. You have paid ${money(b.amountPaid)} of ${money(b.finalPrice)}${b.balance > 0 ? `; the balance of ${money(b.balance)} is due at the house` : ', so your booking is fully paid'}.\n\n${bookingSummaryText(b)}${signOff()}`,
    }),
  },
  info: {
    label: 'Ask for more information',
    make: (b) => ({
      subject: `A question about your booking ${b._id}`,
      body: `Dear ${b.travellerInfo?.[0]?.firstName || 'guest'},\n\nThank you for your booking request for ${fmtDate(b.checkIn)} to ${fmtDate(b.checkOut)}. Before we confirm, could you please let us know:\n\n- \n\nJust reply to this email.${signOff()}`,
    }),
  },
  changed: {
    label: 'Tell the guest about changes',
    make: (b) => ({
      subject: `Your booking ${b._id} has been updated`,
      body: `Dear ${b.travellerInfo?.[0]?.firstName || 'guest'},\n\nAs discussed, we have updated your booking. Here are the new details:\n\n${bookingSummaryText(b)}${b.adjustment?.amount ? `\n${b.adjustment.amount < 0 ? 'Discount' : 'Surcharge'} included: ${money(Math.abs(b.adjustment.amount))}${b.adjustment.reason ? ` (${b.adjustment.reason})` : ''}` : ''}\n\nIf anything does not look right, please reply to this email.${signOff()}`,
    }),
  },
  decline: {
    label: 'Decline (no availability)',
    setStatus: 'REJECTED',
    make: (b) => ({
      subject: `Your booking request ${b._id}`,
      body: `Dear ${b.travellerInfo?.[0]?.firstName || 'guest'},\n\nThank you for your interest in ${state.settings?.propertyName || 'our property'}. Unfortunately we are fully booked for ${fmtDate(b.checkIn)} to ${fmtDate(b.checkOut)}, so we cannot confirm this request. No payment has been taken.\n\nIf other dates would work for you, reply to this email and we will gladly help.${signOff()}`,
    }),
  },
  cancel: {
    label: 'Cancel the booking',
    setStatus: 'CANCELLED',
    make: (b) => ({
      subject: `Your booking ${b._id} has been cancelled`,
      body: `Dear ${b.travellerInfo?.[0]?.firstName || 'guest'},\n\nAs requested, your booking for ${fmtDate(b.checkIn)} to ${fmtDate(b.checkOut)} has been cancelled.${b.amountPaid ? ` We will be in touch about the ${money(b.amountPaid)} you have paid.` : ''}\n\nWe hope to welcome you another time.${signOff()}`,
    }),
  },
  blank: {
    label: 'Blank message',
    make: (b) => ({ subject: `Your booking ${b._id}`, body: `Dear ${b.travellerInfo?.[0]?.firstName || 'guest'},\n\n${signOff().trimStart()}` }),
  },
};

/** Set by the editor after a save, so the detail page opens the composer with that template. */
let pendingTemplate = null;

function emailComposer(b, catalog) {
  const allowed = Object.entries(TEMPLATES).filter(([, t]) => !t.setStatus || t.setStatus === b.status || b.transitions.includes(t.setStatus));
  const templateSelect = h('select', { 'aria-label': 'Template' }, allowed.map(([key, t]) => h('option', { value: key }, t.label)));
  const subject = h('input', { type: 'text', maxlength: 200, 'aria-label': 'Subject' });
  const body = h('textarea', { rows: 14, maxlength: 10000, 'aria-label': 'Message', class: 'compose-body' });
  const statusBox = h('input', { type: 'checkbox' });
  const statusLabel = h('label', { class: 'check' }, statusBox, h('span', {}));
  const send = h('button', { class: 'btn btn-primary', type: 'button', disabled: !catalog.emailEnabled || !can('bookings.edit') }, 'Send email');
  const mailto = h('a', { class: 'btn', target: '_blank', rel: 'noopener' }, 'Open in my email app');

  const updateMailto = () => {
    mailto.href = `mailto:${encodeURIComponent(b.leadEmail || '')}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(body.value)}`;
  };
  const applyTemplate = () => {
    const t = TEMPLATES[templateSelect.value];
    const filled = t.make(b, catalog);
    subject.value = filled.subject;
    body.value = filled.body;
    statusLabel.hidden = !t.setStatus || t.setStatus === b.status;
    statusBox.checked = Boolean(t.setStatus);
    statusLabel.lastChild.textContent = t.setStatus ? `Also mark the booking as ${STATUS[t.setStatus].label.toLowerCase()}` : '';
    updateMailto();
  };
  templateSelect.addEventListener('change', applyTemplate);
  subject.addEventListener('input', updateMailto);
  body.addEventListener('input', updateMailto);

  send.addEventListener('click', async () => {
    const t = TEMPLATES[templateSelect.value];
    if (!subject.value.trim() || !body.value.trim()) return toast('Please write a subject and a message.', true);
    if (!(await confirmDialog(`Send this email to ${b.leadEmail}?`, { title: 'Send email', confirmText: 'Send' }))) return;
    await busy(send, 'Sending…', async () => {
      await api(`/bookings/${encodeURIComponent(b._id)}/messages`, {
        method: 'POST',
        body: { subject: subject.value, body: body.value, setStatus: !statusLabel.hidden && statusBox.checked ? t.setStatus : undefined },
      });
      toast('Email sent');
      await bookingPage(b._id);
    });
  });

  if (pendingTemplate && allowed.some(([k]) => k === pendingTemplate)) templateSelect.value = pendingTemplate;
  applyTemplate();

  return h('div', { class: 'section', id: 'composer' },
    catalog.emailEnabled
      ? null
      : h('div', { class: 'notice notice-warn' }, icon('warning'),
          h('span', {}, 'Sending from the dashboard is off until email is set up (SMTP settings in backend/.env). Meanwhile, "Open in my email app" starts the same message in your own email program.')),
    h('label', {}, 'Template', templateSelect),
    h('label', {}, `To: ${b.leadEmail || 'no email address'}`, h('span', { class: 'cell-sub' }, 'Replies come to the property inbox.')),
    h('label', {}, 'Subject', subject),
    h('label', {}, 'Message', body),
    statusLabel,
    h('div', { class: 'actions' }, send, mailto),
  );
}

function historyList(entries) {
  if (!entries.length) return h('p', { class: 'muted', style: 'margin:8px 0 0' }, 'Nothing yet.');
  return h('ul', { class: 'history' }, [...entries].reverse().map((e) => {
    const when = h('span', { class: 'muted' }, fmtDateTime(e.at));
    const by = h('span', { class: 'muted' }, `by ${e.by}`);
    if (e.type === 'edit' || e.type === 'payment') {
      return h('li', { class: 'history-block' }, h('div', {}, when, ' ', h('strong', {}, e.type === 'payment' ? 'Payment' : 'Booking changed'), ' ', by),
        h('ul', { class: 'change-list' }, String(e.summary || '').split('\n').map((line) => h('li', {}, line))));
    }
    if (e.type === 'email') return h('li', {}, when, h('span', {}, e.summary), by);
    return h('li', {}, when, STATUS[e.from] ? badge(e.from) : h('span', {}, e.from || ''), '→', STATUS[e.to] ? badge(e.to) : h('span', {}, e.to || ''), by, e.summary ? h('span', { class: 'cell-sub' }, `“${e.summary}”`) : null);
  }));
}

/* --------------------------------------------------- status actions */

const ACTION = {
  CONFIRMED: { label: 'Confirm', cls: 'btn-primary', icon: 'check' },
  CHECKED_IN: { label: 'Check in', cls: 'btn-primary', icon: 'in' },
  CHECKED_OUT: { label: 'Check out', cls: 'btn-primary', icon: 'out' },
  REJECTED: { label: 'Reject', cls: 'btn-danger-ghost', icon: 'ban', reason: 'Why is it rejected? (kept for staff)' },
  CANCELLED: { label: 'Cancel booking', cls: 'btn-danger-ghost', icon: 'x', reason: 'Why is it cancelled? (kept for staff)' },
  PENDING: { label: 'Back to pending', cls: '', icon: 'undo' },
};
const actionLabel = (from, to) => (to === 'PENDING' && ['CANCELLED', 'REJECTED'].includes(from) ? 'Reopen' : to === 'CONFIRMED' && from === 'CHECKED_IN' ? 'Undo check-in' : to === 'CHECKED_IN' && from === 'CHECKED_OUT' ? 'Undo check-out' : to === 'CONFIRMED' && from === 'CANCELLED' ? 'Reinstate as confirmed' : ACTION[to].label);

async function changeStatus(b, to, button) {
  const a = ACTION[to];
  let reason = '';
  if (a.reason) {
    reason = await confirmDialog(`${actionLabel(b.status, to)} booking ${b._id} for ${b.leadName}? The guest is not emailed automatically; use "Write to the guest" for that. Its rooms become free for other guests.`, {
      title: actionLabel(b.status, to), confirmText: actionLabel(b.status, to), danger: true, input: a.reason, required: true,
    });
    if (reason === null) return;
  } else if (to === 'CHECKED_IN' && b.paymentStatus !== 'PAID') {
    if (!(await confirmDialog(`This booking is not fully paid (balance ${money(b.balance)}). Check the guest in anyway?`, { title: 'Check in', confirmText: 'Check in' }))) return;
  } else if (to === 'CHECKED_OUT' && b.balance > 0) {
    if (!(await confirmDialog(`There is still a balance of ${money(b.balance)}. Check the guest out anyway?`, { title: 'Check out', confirmText: 'Check out' }))) return;
  }
  await busy(button, 'Saving…', async () => {
    await api(`/bookings/${encodeURIComponent(b._id)}`, { method: 'PATCH', body: { status: to, reason } });
    toast(`Booking ${STATUS[to].label.toLowerCase()}`);
    await bookingPage(b._id);
  });
}

/* ----------------------------------------------------------- payments */

export function recordPaymentDialog(b, onDone) {
  const isRefund = { value: false };
  const form = buildForm([
    { key: 'kind', label: 'Type', type: 'select', options: Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label })) },
    { key: 'amount', label: 'Amount (USD)', type: 'money', required: true, min: 0.01 },
    { key: 'method', label: 'Method', type: 'select', options: Object.entries(METHOD_LABEL).map(([value, label]) => ({ value, label })) },
    { key: 'receivedAt', label: 'Date received', type: 'date', required: true },
    { key: 'reference', label: 'Reference', placeholder: 'Receipt no., bank reference…' },
    { key: 'note', label: 'Note', type: 'textarea', rows: 2 },
  ], { kind: b.amountPaid > 0 ? 'balance' : 'deposit', amount: b.amountPaid > 0 ? b.balance : Math.min(b.depositAmount, b.balance), method: 'cash', receivedAt: todayIso() });
  const confirmBox = h('input', { type: 'checkbox' });
  const confirmText = h('span', {}, 'I confirm this money has actually been received.');
  const err = h('p', { class: 'form-error' });
  const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Record payment');
  const cancel = h('button', { class: 'btn', type: 'button' }, 'Cancel');
  const kindSelect = form.el.querySelector('select');
  kindSelect.addEventListener('change', () => {
    isRefund.value = kindSelect.value === 'refund';
    confirmText.textContent = isRefund.value ? 'I confirm this refund has actually been paid back to the guest.' : 'I confirm this money has actually been received.';
    save.textContent = isRefund.value ? 'Record refund' : 'Record payment';
  });
  const m = modal({
    title: `Record a payment · ${b._id}`,
    body: [
      dl([['Total', money(b.finalPrice)], ['Paid so far', money(b.amountPaid || 0)], ['Balance due', h('strong', {}, money(b.balance))]]),
      form.el,
      h('label', { class: 'check confirm-box' }, confirmBox, confirmText),
      h('p', { class: 'help' }, 'Only record money that has arrived (cash in hand, a cleared transfer, a card payment). The payment status is worked out from these records.'),
      err,
    ],
    actions: [cancel, save],
  });
  cancel.addEventListener('click', m.close);
  save.addEventListener('click', async () => {
    err.textContent = '';
    if (!form.validate()) return;
    if (!confirmBox.checked) {
      err.textContent = 'Please tick the confirmation first.';
      return;
    }
    await busy(save, 'Saving…', async () => {
      const r = await api(`/bookings/${encodeURIComponent(b._id)}/payments`, { method: 'POST', body: { ...form.read(), confirmed: true } });
      toast(`${isRefund.value ? 'Refund' : 'Payment'} recorded · now ${PAYMENT[r.paymentStatus]?.label.toLowerCase()}`);
      m.close();
      onDone?.();
    });
  });
}

export async function voidPayment(p, onDone) {
  const reason = await confirmDialog(`Void the ${money(p.amount)} ${METHOD_LABEL[p.method]?.toLowerCase()} payment of ${fmtDate(p.receivedAt)}? It stays on record, marked void, and the booking's payment status is worked out again.`, {
    title: 'Void payment', confirmText: 'Void payment', danger: true, input: 'Reason (for example: entered twice)', required: true,
  });
  if (reason === null) return;
  try {
    await api(`/payments/${p._id}/void`, { method: 'POST', body: { reason } });
    toast('Payment voided');
    onDone?.();
  } catch (err) {
    handleError(err);
  }
}

function paymentsPanel(b) {
  const rows = (b.payments || []);
  return panel('Payments',
    dl([
      ['Total', h('strong', { class: 'num' }, money(b.finalPrice))],
      ['Paid', money(b.amountPaid || 0)],
      ['Balance due', h('strong', { class: 'num' }, money(b.balance))],
      [`Deposit (${Math.round(b.depositRate * 100)}%)`, money(b.depositAmount)],
      ['Status', payBadge(b.paymentStatus)],
      ['Online checkout', b.checkoutAt ? `Guest finished checkout ${fmtDateTime(b.checkoutAt)} (no money taken online)` : 'Not done'],
    ]),
    rows.length
      ? h('ul', { class: 'pay-list' }, rows.map((p) => h('li', { class: p.voided ? 'voided' : '' },
          h('div', {}, h('strong', { class: 'num' }, money(p.amount)), ' ', h('span', {}, `${KIND_LABEL[p.kind]} · ${METHOD_LABEL[p.method]}`), p.reference ? h('span', { class: 'cell-sub' }, ` · ${p.reference}`) : null),
          h('div', { class: 'cell-sub' }, `${fmtDate(p.receivedAt)} · recorded by ${p.recordedBy}${p.voided ? ` · VOID: ${p.voidReason}` : ''}`),
          !p.voided && can('payments.record') ? h('button', { class: 'link-btn danger', type: 'button', onClick: () => voidPayment(p, () => bookingPage(b._id)) }, 'Void') : null)))
      : h('p', { class: 'muted', style: 'margin:0' }, 'No payments recorded yet.'),
    h('div', { class: 'actions' },
      can('payments.record') ? h('button', { class: 'btn btn-primary', type: 'button', onClick: () => recordPaymentDialog(b, () => bookingPage(b._id)) }, icon('coin'), 'Record payment') : null,
      can('payments.view') ? h('a', { class: 'btn', href: `/api/admin/bookings/${encodeURIComponent(b._id)}/invoice.pdf`, target: '_blank', rel: 'noopener' }, icon('file'), 'Invoice') : null,
      can('payments.view') ? h('a', { class: 'btn btn-ghost', href: `/api/admin/bookings/${encodeURIComponent(b._id)}/invoice.pdf?download=1`, download: '' }, 'Download') : null));
}

/* ---------------------------------------------------------- room assignment */

function assignDialog(b, catalog) {
  const selects = (b.assignments || []).map((a) => {
    const type = catalog.rooms.find((r) => r.title === a.roomType);
    const sel = h('select', { 'aria-label': `Room for ${a.roomType}` },
      h('option', { value: '' }, 'Not assigned'),
      (type?.units || []).map((u) => h('option', { value: u._id, disabled: u.status === 'maintenance' }, `${u.name}${u.status === 'maintenance' ? ' (maintenance)' : ''}`)));
    sel.value = a.unitId || '';
    return h('label', {}, `${a.roomType} · ${plural(a.guests || 1, 'guest')}`, sel);
  });
  const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Save rooms');
  const cancel = h('button', { class: 'btn', type: 'button' }, 'Cancel');
  const m = modal({
    title: 'Assign rooms',
    body: selects.length ? [h('p', { class: 'help' }, 'Choose which room each part of the booking stays in. Rooms already booked or blocked for these dates are refused.'), ...selects] : empty('This booking has no rooms to assign.'),
    actions: [cancel, save],
  });
  cancel.addEventListener('click', m.close);
  save.addEventListener('click', () => busy(save, 'Saving…', async () => {
    await api(`/bookings/${encodeURIComponent(b._id)}/assignments`, { method: 'POST', body: { assignments: selects.map((l, index) => ({ index, unitId: l.querySelector('select').value || null })) } });
    toast('Rooms updated');
    m.close();
    await bookingPage(b._id);
  }));
}

/* ---------------------------------------------------------------- detail */

export async function bookingPage(id) {
  render(loading('booking'));
  const [b, catalog] = await Promise.all([api(`/bookings/${encodeURIComponent(id)}`), loadCatalog()]);
  const lead = b.travellerInfo?.[0] || {};
  const editable = can('bookings.edit');

  const notes = h('textarea', { placeholder: 'Internal notes (never shown to the guest)', 'aria-label': 'Internal notes', maxlength: 5000, disabled: !editable });
  notes.value = b.notes || '';
  const saveNotes = h('button', { class: 'btn', type: 'button', disabled: true }, 'Save notes');
  notes.addEventListener('input', () => (saveNotes.disabled = notes.value === (b.notes || '')));
  saveNotes.addEventListener('click', () => busy(saveNotes, 'Saving…', async () => {
    await api(`/bookings/${encodeURIComponent(b._id)}`, { method: 'PATCH', body: { notes: notes.value } });
    b.notes = notes.value;
    toast('Notes saved');
  }));
  const sourceSel = select(catalog.sources.map((s) => [s, SOURCE_LABEL[s] || s]), b.source, async (v) => {
    try {
      await api(`/bookings/${encodeURIComponent(b._id)}`, { method: 'PATCH', body: { source: v } });
      toast('Source updated');
    } catch (err) {
      handleError(err);
    }
  }, 'Booking source');
  sourceSel.disabled = !editable;

  const flights = [
    ['Arrival flight', [lead.arrivalFlightNumber, lead.arrivalFlightDate, lead.arrivalFlightTime].filter(Boolean).join(' · ')],
    ['Departure flight', [lead.departureFlightNumber, lead.departureFlightDate, lead.departureFlightTime].filter(Boolean).join(' · ')],
    ['Surfboard', lead.hasSurfboard === true ? 'Bringing a surfboard' : ''],
  ];
  const guestsTable = table([
    { label: '#', cell: (t) => t._i + 1 },
    { label: 'Name', cls: 'cell-main', cell: (t) => guestName(t) },
    { label: 'Package', cell: (t) => t.package || '-' },
    { label: 'Room', cell: (t) => `${t.room || '-'}${Number.isFinite(t.roomNo) ? ` (room ${t.roomNo + 1})` : ''}` },
  ], (b.travellerInfo || []).map((t, _i) => ({ ...t, _i })));

  const forms = (b.checkinForms || []).length
    ? b.checkinForms.map((f) => h('div', { style: 'margin-top:10px' }, h('div', { class: 'cell-sub' }, `Received ${fmtDateTime(f.createdAt)}`), dl(Object.entries(f.fields || {}).filter(([k]) => k !== 'bookingId'))))
    : h('p', { class: 'muted', style: 'margin:8px 0 0' }, 'No check-in form yet.');
  const messages = (b.messages || []).length
    ? h('ul', { class: 'thread' }, [...b.messages].reverse().map((m) =>
        h('li', {}, h('details', {},
          h('summary', {}, h('span', { class: 'cell-main' }, m.subject), h('span', { class: 'cell-sub' }, ` · ${fmtDateTime(m.at)} · by ${m.by}`)),
          h('pre', { class: 'mail-body' }, m.body)))))
    : h('p', { class: 'muted', style: 'margin:0' }, 'No emails sent from the dashboard yet.');

  const adj = b.adjustment?.amount || 0;
  const composerOpen = Boolean(pendingTemplate);
  const composer = emailComposer(b, catalog);
  pendingTemplate = null;
  const composeCard = h('details', { class: 'card card-pad compose-card no-print', open: composerOpen }, h('summary', {}, h('h3', { style: 'display:inline' }, 'Write to the guest')), composer);

  const statusButtons = editable ? b.transitions.map((to) => {
    const a = ACTION[to];
    const btn = h('button', { class: `btn ${a.cls}`, type: 'button' }, icon(a.icon), actionLabel(b.status, to));
    btn.addEventListener('click', () => changeStatus(b, to, btn));
    return btn;
  }) : [];
  const assignable = (b.assignments || []).some((a) => catalog.rooms.find((r) => r.title === a.roomType)?.units.length);

  render(
    h('a', { href: '#/bookings', class: 'back no-print' }, '← Bookings'),
    pageHead(
      h('span', { class: 'detail-head' }, b.leadName || 'Booking', badge(b.status), payBadge(b.paymentStatus)),
      h('span', {}, h('span', { class: 'ref' }, b._id), ` · ${SOURCE_LABEL[b.source] || b.source} · booked ${fmtDateTime(b.createdAt)}`),
    ),
    h('div', { class: 'toolbar no-print' },
      statusButtons,
      h('span', { class: 'toolbar-gap' }),
      editable ? h('a', { class: 'btn', href: `#/booking/${encodeURIComponent(b._id)}/edit` }, 'Edit booking') : null,
      editable ? h('a', { class: 'btn', href: `#/booking/${encodeURIComponent(b._id)}/edit?focus=dates` }, 'Change dates') : null,
      editable ? h('button', { class: 'btn', type: 'button', onClick: () => { composeCard.open = true; composeCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 'Email the guest') : null,
      h('button', { class: 'btn', type: 'button', onClick: () => window.print() }, icon('print'), 'Print')),
    b.statusReason && ['CANCELLED', 'REJECTED'].includes(b.status) ? h('div', { class: 'notice notice-info', style: 'margin-bottom:16px' }, icon('pending'), h('span', {}, `Reason: ${b.statusReason}`)) : null,
    h('div', { class: 'grid grid-2' },
      h('div', { class: 'grid', style: 'align-content:start' },
        panel('Stay',
          dl([
            ['Check-in', `${fmtDate(b.checkIn)} (${weekday(b.checkIn)}) from ${state.settings?.checkInTime || '14:00'}`],
            ['Check-out', `${fmtDate(b.checkOut)} (${weekday(b.checkOut)}) by ${state.settings?.checkOutTime || '11:00'}`],
            ['Nights', b.nights],
            ['Rooms', (b.selectedRooms || []).join(', ')],
            ['Packages', (b.selectedPackages || []).join(', ')],
            ['Transfers', (b.addons || []).map((a) => `${a.title} (${a.price ? money(a.price) : 'included'})`).join(', ') || 'None'],
            ['Checked in', b.checkedInAt ? fmtDateTime(b.checkedInAt) : ''],
            ['Checked out', b.checkedOutAt ? fmtDateTime(b.checkedOutAt) : ''],
          ])),
        panel('Assigned rooms',
          (b.assignments || []).length
            ? h('ul', { class: 'unit-list' }, b.assignments.map((a) => h('li', {}, h('span', { class: 'cell-main' }, a.unitName || 'Not assigned'), h('span', { class: 'cell-sub' }, ` · ${a.roomType} · ${plural(a.guests || 1, 'guest')}`))))
            : h('p', { class: 'muted', style: 'margin:0' }, 'No rooms assigned.'),
          assignable && editable && ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(b.status) ? h('div', { class: 'actions no-print' }, h('button', { class: 'btn btn-sm', type: 'button', onClick: () => assignDialog(b, catalog) }, 'Change rooms')) : null),
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', {}, `Guests (${(b.travellerInfo || []).length})`)), h('div', { style: 'margin-top:8px' }, guestsTable)),
        panel('Lead guest contact',
          dl([
            ['Name', guestName(lead)],
            ['Email', lead.email ? h('a', { href: `mailto:${lead.email}` }, lead.email) : ''],
            ['Phone', `${lead.countryCode || ''} ${lead.phone || ''}`.trim()],
            ['Country', lead.country],
            ...flights,
            ['Customer', b.customerId && can('customers.view') ? h('a', { href: `#/customer/${b.customerId}` }, 'Open customer profile') : ''],
          ])),
        composeCard,
        h('section', { class: 'card card-pad section no-print' }, h('h3', {}, `Emails to the guest (${(b.messages || []).length})`), messages),
      ),
      h('div', { class: 'grid', style: 'align-content:start' },
        panel('Price',
          b.priceMismatch ? h('div', { class: 'notice notice-warn' }, icon('warning'), h('span', {}, `The guest's browser showed ${money(b.clientTotal)}. The total below was calculated by the server from current prices.`)) : null,
          dl([
            ['Priced total', adj ? money(b.finalPrice - adj) : ''],
            [adj < 0 ? 'Discount' : 'Surcharge', adj ? `${adj < 0 ? '−' : '+'}${money(Math.abs(adj))}${b.adjustment.reason ? ` (${b.adjustment.reason})` : ''}` : ''],
            ['Total', h('strong', { class: 'num' }, money(b.finalPrice))],
          ])),
        can('payments.view') ? paymentsPanel(b) : null,
        panel('Internal notes', notes, editable ? h('div', { class: 'actions no-print' }, saveNotes) : null),
        panel('Booking source', h('label', {}, 'Where this booking came from', sourceSel)),
        panel('Automatic emails',
          dl([
            ['Confirmation', b.emails?.confirmationSentAt ? `Sent ${fmtDateTime(b.emails.confirmationSentAt)}` : 'Not sent'],
            ['Checkout email', b.emails?.paidEmailSentAt ? `Sent ${fmtDateTime(b.emails.paidEmailSentAt)}` : 'Not sent'],
          ])),
        panel('History', historyList(b.history || [])),
        panel('Check-in form', forms),
      ),
    ),
  );
  if (composerOpen) composeCard.scrollIntoView({ block: 'start' });
}

/* ------------------------------------------------- new / edit booking */

export async function editPage(id, params) {
  render(loading('booking'));
  const isNew = !id;
  const [b, catalog] = await Promise.all([isNew ? null : api(`/bookings/${encodeURIComponent(id)}`), loadCatalog(true)]);
  const lead = b?.travellerInfo?.[0] || {};
  const titles = (b?.addons || []).map((a) => a.title);
  const activePackages = catalog.packages.filter((p) => p.active);
  const activeRooms = catalog.rooms.filter((r) => r.active);
  const firstPkg = activePackages.find((p) => !p.isRoomOnly) || activePackages[0] || catalog.packages[0];
  const firstRoom = activeRooms[0] || catalog.rooms[0];

  const state_ = {
    checkIn: b ? isoDay(b.checkIn) : params?.get('checkIn') || todayIso(),
    checkOut: b ? isoDay(b.checkOut) : params?.get('checkOut') || addDays(params?.get('checkIn') || todayIso(), firstPkg?.nights || 1),
    travellers: b
      ? b.travellerInfo.map((t, i) => ({ firstName: t.firstName || '', lastName: t.lastName || '', package: t.package || '', room: t.room || '', roomNo: Number.isFinite(t.roomNo) ? t.roomNo : i }))
      : [{ firstName: '', lastName: '', package: firstPkg?.name || '', room: params?.get('room') || firstRoom?.title || '', roomNo: 0 }],
    contact: { email: lead.email || '', countryCode: lead.countryCode || '', phone: lead.phone || '', country: lead.country || '' },
    transfers: { pickup: titles.includes('Airport Pick-up'), dropoff: titles.includes('Airport Drop-off') },
    adjustment: { amount: b?.adjustment?.amount || 0, reason: b?.adjustment?.reason || '' },
    source: 'phone',
    status: 'PENDING',
    notes: '',
  };

  const quoteBox = h('div', { class: 'section' }, h('p', { class: 'muted' }, 'Working out the price…'));
  const saveBtn = h('button', { class: 'btn btn-primary', type: 'button', disabled: true }, isNew ? 'Create booking' : 'Save changes');
  let lastQuote = null;
  let quoteSeq = 0;
  const requestQuote = debounce(async () => {
    const seq = ++quoteSeq;
    saveBtn.disabled = true;
    // Say what is missing here instead of asking the server for a price it cannot give.
    const missing = state_.travellers.findIndex((t) => !t.firstName.trim() || !t.lastName.trim() || !t.package || !t.room);
    if (missing >= 0) {
      lastQuote = null;
      quoteBox.replaceChildren(h('p', { class: 'muted', style: 'margin:0' }, `Enter guest ${missing + 1}'s first and last name, package and room type to see the price.`));
      return;
    }
    try {
      const q = await api(isNew ? '/bookings/quote' : `/bookings/${encodeURIComponent(b._id)}/quote`, { method: 'POST', body: state_ });
      if (seq !== quoteSeq) return;
      lastQuote = q;
      const diff = isNew ? 0 : q.finalPrice - q.previousTotal;
      quoteBox.replaceChildren(...[
        q.availability.ok ? null : h('div', { class: 'notice notice-bad' }, icon('warning'), h('span', {}, q.availability.message)),
        dl([
          ['Dates', `${q.dateRange} (${plural(q.nights, 'night')})`],
          ['Rooms', q.selectedRooms.join(', ')],
          ['Packages', q.selectedPackages.join(', ')],
          ['Priced total', money(q.subtotal)],
          [q.adjustment < 0 ? 'Discount' : 'Surcharge', q.adjustment ? `${q.adjustment < 0 ? '−' : '+'}${money(Math.abs(q.adjustment))}` : ''],
          [isNew ? 'Total' : 'New total', h('strong', { class: 'num' }, money(q.finalPrice))],
          ['Was', isNew ? '' : `${money(q.previousTotal)}${diff ? ` (${diff > 0 ? '+' : '−'}${money(Math.abs(diff))})` : ''}`],
          [`Deposit (${Math.round(catalog.depositRate * 100)}%)`, money(q.deposit)],
        ]),
        q.transfersIncluded ? h('p', { class: 'cell-sub', style: 'margin:0' }, 'Transfers are free: a package in this booking includes them.') : null,
        isNew ? null : h('h3', { style: 'margin-top:6px' }, 'What will change'),
        isNew ? null : q.changes.length ? h('ul', { class: 'change-list' }, q.changes.map((c) => h('li', {}, c))) : h('p', { class: 'muted', style: 'margin:0' }, 'Nothing yet.'),
      ].filter(Boolean));
      saveBtn.disabled = !q.availability.ok || (!isNew && q.changes.length === 0);
    } catch (err) {
      if (seq !== quoteSeq) return;
      if (err instanceof Unauthorised) return handleError(err);
      lastQuote = null;
      quoteBox.replaceChildren(h('div', { class: 'notice notice-warn' }, icon('warning'), h('span', {}, err.message)));
    }
  }, 350);

  const bind = (obj, key, input, cast = (v) => v) => {
    input.value = obj[key];
    input.addEventListener('input', () => { obj[key] = cast(input.value); requestQuote(); });
    input.addEventListener('change', () => { obj[key] = cast(input.value); requestQuote(); });
    return input;
  };
  const check = (obj, key, label) => {
    const box = h('input', { type: 'checkbox', checked: obj[key] });
    box.addEventListener('change', () => { obj[key] = box.checked; requestQuote(); });
    return h('label', { class: 'check' }, box, h('span', {}, label));
  };
  const options = (list, current) => {
    const all = list.some((o) => o.value === current) || !current ? list : [{ value: current, label: current }, ...list];
    return all.map((o) => h('option', { value: o.value }, o.label));
  };
  const pkgOptions = catalog.packages.map((p) => ({ value: p.name, label: `${p.name}${p.active ? '' : ' (inactive)'}` }));
  const roomOptions = catalog.rooms.map((r) => ({ value: r.title, label: `${r.title}${r.active ? '' : ' (inactive)'}` }));

  const tbody = h('tbody');
  const renderRows = () => {
    tbody.replaceChildren(...state_.travellers.map((t, i) => {
      const roomNo = h('input', { type: 'number', min: 1, max: 40, class: 'num-input', 'aria-label': `Guest ${i + 1} room number`, value: t.roomNo + 1 });
      roomNo.addEventListener('input', () => {
        const n = parseInt(roomNo.value, 10);
        if (n >= 1) { t.roomNo = n - 1; requestQuote(); }
      });
      const remove = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: state_.travellers.length === 1, 'aria-label': `Remove guest ${i + 1}` }, 'Remove');
      remove.addEventListener('click', () => { state_.travellers.splice(i, 1); renderRows(); requestQuote(); });
      return h('tr', {},
        h('td', { class: 'num' }, i + 1, i === 0 ? h('div', { class: 'cell-sub' }, 'Lead') : null),
        h('td', {}, bind(t, 'firstName', h('input', { type: 'text', maxlength: 80, placeholder: 'First name', 'aria-label': `Guest ${i + 1} first name` }))),
        h('td', {}, bind(t, 'lastName', h('input', { type: 'text', maxlength: 80, placeholder: 'Last name', 'aria-label': `Guest ${i + 1} last name` }))),
        h('td', {}, bind(t, 'package', h('select', { 'aria-label': `Guest ${i + 1} package` }, options(pkgOptions, t.package)))),
        h('td', {}, bind(t, 'room', h('select', { 'aria-label': `Guest ${i + 1} room type` }, options(roomOptions, t.room)))),
        h('td', {}, roomNo),
        h('td', {}, remove));
    }));
  };
  renderRows();
  const addGuest = h('button', { class: 'btn btn-sm', type: 'button' }, '+ Add guest');
  addGuest.addEventListener('click', () => {
    const last = state_.travellers.at(-1);
    state_.travellers.push({ firstName: '', lastName: '', package: last.package, room: last.room, roomNo: last.roomNo });
    renderRows();
    requestQuote();
  });

  saveBtn.addEventListener('click', async () => {
    if (!lastQuote) return;
    await busy(saveBtn, 'Saving…', async () => {
      if (isNew) {
        const created = await api('/bookings', { method: 'POST', body: state_ });
        toast('Booking created');
        pendingTemplate = state_.status === 'CONFIRMED' ? 'confirm' : null;
        location.hash = `#/booking/${encodeURIComponent(created._id)}`;
      } else {
        await api(`/bookings/${encodeURIComponent(b._id)}`, { method: 'PUT', body: state_ });
        toast('Booking updated. Review the email to the guest below.');
        pendingTemplate = 'changed';
        location.hash = `#/booking/${encodeURIComponent(b._id)}`;
      }
    });
  });

  const roomHelp = catalog.rooms.filter((r) => r.active).map((r) => `${r.title}: sleeps ${r.people}, ${money(r.pricePerNight)}/night${r.units.length ? `, ${plural(r.units.length, 'room')}` : ''}`).join(' · ');
  const packageHelp = catalog.packages.filter((p) => p.active && p.pricePerGuest).map((p) => `${p.name}: ${money(p.pricePerGuest)}/guest, ${p.nights} nights`).join(' · ');
  const checkIn = bind(state_, 'checkIn', h('input', { type: 'date' }));
  const back = isNew ? '#/bookings' : `#/booking/${encodeURIComponent(b._id)}`;

  render(
    h('a', { href: back, class: 'back' }, isNew ? '← Bookings' : '← Back to booking'),
    pageHead(isNew ? 'New booking' : 'Edit booking', isNew ? 'For bookings taken by phone, email, WhatsApp or at the desk. Rooms are checked for availability.' : h('span', {}, h('span', { class: 'ref' }, b._id), ` · ${b.leadName}`)),
    h('div', { class: 'edit-layout' },
      h('div', { class: 'grid', style: 'align-content:start' },
        panel('Dates', h('div', { class: 'row' }, h('label', {}, 'Check-in', checkIn), h('label', {}, 'Check-out', bind(state_, 'checkOut', h('input', { type: 'date' }))))),
        h('section', { class: 'card' },
          h('div', { class: 'card-head' }, h('div', {}, h('h3', {}, 'Guests, packages and rooms'), h('p', {}, 'Guests with the same room type and room number share one room.')), addGuest),
          h('div', { class: 'table-wrap', style: 'margin-top:10px' }, h('table', { class: 'edit-table' },
            h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'First name'), h('th', {}, 'Last name'), h('th', {}, 'Package'), h('th', {}, 'Room type'), h('th', {}, 'Room no.'), h('th', {}))),
            tbody)),
          h('p', { class: 'cell-sub', style: 'padding:0 20px 14px;margin:0' }, roomHelp, h('br'), packageHelp)),
        panel('Lead guest contact',
          h('div', { class: 'row' },
            h('label', { class: 'grow' }, 'Email', bind(state_.contact, 'email', h('input', { type: 'email', maxlength: 200 }))),
            h('label', {}, 'Country code', bind(state_.contact, 'countryCode', h('input', { type: 'text', maxlength: 10, class: 'short', placeholder: '+94' }))),
            h('label', {}, 'Phone', bind(state_.contact, 'phone', h('input', { type: 'tel', maxlength: 40 }))),
            h('label', {}, 'Country', bind(state_.contact, 'country', h('input', { type: 'text', maxlength: 80 }))))),
        panel('Airport transfers',
          h('div', { class: 'row' },
            check(state_.transfers, 'pickup', `Airport pick-up (${money(catalog.transfers['Airport Pick-up'])})`),
            check(state_.transfers, 'dropoff', `Airport drop-off (${money(catalog.transfers['Airport Drop-off'])})`))),
        panel('Discount or surcharge',
          h('p', { class: 'cell-sub', style: 'margin:0' }, 'Use a minus amount for a discount (for example -50). The guest sees a discount on their payment page.'),
          h('div', { class: 'row' },
            h('label', {}, 'Amount (USD)', bind(state_.adjustment, 'amount', h('input', { type: 'number', step: '0.01', class: 'short' }), (v) => Number(v) || 0)),
            h('label', { class: 'grow' }, 'Reason', bind(state_.adjustment, 'reason', h('input', { type: 'text', maxlength: 200, placeholder: 'e.g. returning guest' }))))),
        isNew ? panel('Booking details',
          h('div', { class: 'row' },
            h('label', {}, 'Source', bind(state_, 'source', h('select', {}, catalog.sources.filter((s) => s !== 'website').map((s) => h('option', { value: s }, SOURCE_LABEL[s]))))),
            h('label', {}, 'Status', bind(state_, 'status', h('select', {}, h('option', { value: 'PENDING' }, 'Pending'), h('option', { value: 'CONFIRMED' }, 'Confirmed'))))),
          h('label', {}, 'Internal notes', bind(state_, 'notes', h('textarea', { rows: 3, maxlength: 5000 })))) : null,
      ),
      h('aside', { class: 'card card-pad section sticky' }, h('h3', {}, isNew ? 'Price' : 'New price'), quoteBox,
        h('div', { class: 'actions' }, saveBtn, h('a', { class: 'btn btn-ghost', href: back }, 'Cancel')),
        h('p', { class: 'cell-sub', style: 'margin:0' }, 'Saving does not email the guest. You can review a ready-made email next.')),
    ),
  );
  if (params?.get('focus') === 'dates') checkIn.focus();
  requestQuote();
}

/* ------------------------------------------------------- check-in forms */

let formsPageNo = 1;
export async function formsPage() {
  render(loading('check-in forms'));
  const data = await api(`/forms?page=${formsPageNo}`);
  render(
    pageHead('Check-in forms', 'Forms guests submitted before arrival'),
    h('section', { class: 'card' },
      table([
        { label: 'Received', cell: (f) => h('span', { class: 'cell-sub' }, fmtDateTime(f.createdAt)) },
        { label: 'Booking', cell: (f) => (f.bookingId ? h('a', { class: 'ref', href: `#/booking/${encodeURIComponent(f.bookingId)}` }, f.bookingId) : h('span', { class: 'muted' }, 'None')) },
        { label: 'Details', cell: (f) => dl(Object.entries(f.fields || {}).filter(([k]) => k !== 'bookingId').slice(0, 12)) },
      ], data.items, { empty: 'No check-in forms yet.' }),
      pager(data, (p) => { formsPageNo = p; formsPage().catch(handleError); }, 'form')),
  );
}

export { pill };
