import { h, api, render, loading, pageHead, statTile, card, table, money, fmtDate, weekday, plural, badge, payBadge, fmtDateTime, can, SOURCE_LABEL, pct, icon, todayIso } from '../core.js';
import { barChart, hbars, monthLabel, dayLabel } from '../charts.js';

const bookingHref = (b) => `#/booking/${encodeURIComponent(b._id)}`;

export async function overviewPage() {
  render(loading('overview'));
  const st = await api('/stats');
  const k = st.kpis;
  const showMoney = k.totalRevenue !== undefined;

  const roomsTile = k.rooms.tracked
    ? statTile('Rooms today', `${k.rooms.available} free`, `${k.rooms.occupied} occupied · ${k.rooms.maintenance} maintenance · ${k.rooms.total} total`, { href: '#/calendar' })
    : statTile('Rooms today', 'Not set up', 'Add your physical rooms to track availability', { href: '#/rooms', tone: 'warn' });

  const tiles = h('div', { class: 'tiles' },
    statTile('Total bookings', k.totalBookings, `${k.pendingBookings} pending confirmation`, { href: '#/bookings' }),
    statTile("Today's bookings", k.todaysBookings, 'Received today', { href: `#/bookings?dateField=created&from=${todayIso()}&to=${todayIso()}` }),
    statTile('Upcoming stays', k.upcomingBookings, 'Pending or confirmed, arriving from today'),
    statTile('In house', plural(k.inHouse.guests, 'guest'), plural(k.inHouse.bookings, 'booking')),
    statTile('Completed stays', k.completedBookings, 'Checked out or past stays'),
    statTile('Cancelled', k.cancelledBookings, 'Cancelled or rejected'),
    showMoney ? statTile('Total revenue', money(k.totalRevenue), 'All recorded payments, net of refunds', { href: '#/payments' }) : null,
    showMoney ? statTile('Revenue this month', money(k.monthlyRevenue), 'Payments received this month', { href: '#/reports' }) : null,
    showMoney ? statTile('Pending payments', money(k.pendingPayments.amount), `${plural(k.pendingPayments.count, 'booking')} with a balance`, { href: '#/payments?tab=outstanding', tone: k.pendingPayments.count ? 'warn' : '' }) : null,
    roomsTile,
    can('customers.view') ? statTile('Customers', k.totalCustomers, 'Guests with a booking', { href: '#/customers' }) : statTile('Customers', k.totalCustomers, 'Guests with a booking'),
  );

  const charts = [];
  if (st.charts.revenue) {
    const c = barChart({
      data: st.charts.revenue,
      x: 'month',
      xLabel: monthLabel,
      series: [{ key: 'revenue', label: 'Received' }, { key: 'booked', label: 'Booked value' }],
      format: (n) => money(Math.round(n)),
      emptyText: 'No payments or bookings in the last 12 months yet.',
    });
    charts.push(card('Monthly revenue', 'Money received (recorded payments) and value of bookings made, last 12 months', c.el, c.toggle));
  }
  const bk = barChart({ data: st.charts.bookings, x: 'month', xLabel: monthLabel, series: [{ key: 'created', label: 'Bookings' }, { key: 'cancelled', label: 'Cancelled / rejected' }], format: (n) => String(Math.round(n)), emptyText: 'No bookings in the last 12 months yet.' });
  charts.push(card('Booking statistics', 'Bookings received per month, and how many were cancelled', bk.el, bk.toggle));

  const occ = st.charts.occupancy;
  if (occ.capacity) {
    const oc = barChart({ data: occ.series.map((d) => ({ ...d, rate: d.rate ?? 0 })), x: 'date', xLabel: dayLabel, series: [{ key: 'rate', label: 'Occupancy' }], format: (n) => pct(n), max: 1 });
    charts.push(card('Occupancy, next 30 days', `Share of ${plural(occ.capacity, 'room')} booked each night${occ.tracked < occ.totalTypes ? ' (room types without rooms set up are not included)' : ''}`, oc.el, oc.toggle));
  } else {
    charts.push(card('Occupancy', 'Needs your physical rooms', h('div', { class: 'empty' }, h('p', {}, 'Add the rooms you have (for example "Room 1", "Room 2") to each room type. Occupancy and double-booking protection start working straight away.'), h('a', { class: 'btn', href: '#/rooms' }, 'Set up rooms'))));
  }
  charts.push(card('Booking sources', 'Where bookings came from, excluding cancelled', hbars(st.charts.sources.map((x) => ({ label: SOURCE_LABEL[x.source] || x.source, value: x.count })), { format: (n) => plural(n, 'booking'), emptyText: 'No bookings yet.' })));
  charts.push(card('Where guests come from', "Lead guest's country, all bookings except cancelled", hbars(st.charts.countries.map((c) => ({ label: c.country, value: c.guests, sub: plural(c.bookings, 'booking') })), { format: (n) => plural(n, 'guest'), otherLabel: (n) => `Other (${plural(n, 'country', 'countries')})`, emptyText: 'No bookings yet.' })));

  const guestCell = (b) => [h('div', { class: 'cell-main' }, b.leadName || '-'), h('div', { class: 'cell-sub ref' }, b._id)];
  const roomsCell = (b) => (b.rooms || []).join(', ') || h('span', { class: 'muted' }, 'Not assigned');

  render(
    pageHead('Overview', `Today, ${fmtDate(new Date())}`,
      can('bookings.edit') ? h('a', { class: 'btn btn-primary', href: '#/booking/new' }, '+ New booking') : null),
    k.rooms.untrackedTypes.length && k.rooms.tracked
      ? h('div', { class: 'notice notice-warn', style: 'margin-bottom:16px' }, icon('warning'), h('span', {}, `Availability is not checked for ${k.rooms.untrackedTypes.join(', ')}: no rooms are set up for them yet. `, h('a', { href: '#/rooms' }, 'Set up rooms')))
      : null,
    tiles,
    h('div', { class: 'grid grid-2' }, charts),
    h('div', { class: 'grid', style: 'margin-top:16px' },
      card('Check-ins, next 7 days', 'Pending and confirmed arrivals', table([
        { label: 'Arrives', cell: (b) => [h('div', { class: 'cell-main' }, fmtDate(b.checkIn)), h('div', { class: 'cell-sub' }, weekday(b.checkIn))] },
        { label: 'Guest', cell: guestCell },
        { label: 'Stay', cell: (b) => `${plural(b.nights, 'night')} · ${plural(b.guests, 'guest')}` },
        { label: 'Rooms', cell: roomsCell },
        { label: 'Pick-up', cell: (b) => (b.transfer ? 'Yes' : h('span', { class: 'muted' }, 'No')) },
        { label: 'Status', cell: (b) => badge(b.status) },
        { label: 'Payment', cell: (b) => payBadge(b.paymentStatus) },
      ], st.checkIns, { href: bookingHref, empty: 'No arrivals in the next 7 days.' }), h('a', { class: 'link-btn', href: '#/calendar' }, 'Calendar')),
      card('Check-outs, next 7 days', 'Confirmed and in-house guests leaving', table([
        { label: 'Leaves', cell: (b) => [h('div', { class: 'cell-main' }, fmtDate(b.checkOut)), h('div', { class: 'cell-sub' }, weekday(b.checkOut))] },
        { label: 'Guest', cell: guestCell },
        { label: 'Rooms', cell: roomsCell },
        { label: 'Status', cell: (b) => badge(b.status) },
        { label: 'Payment', cell: (b) => payBadge(b.paymentStatus) },
        ...(showMoney ? [{ label: 'Balance', right: true, cell: (b) => money(b.balance) }] : []),
      ], st.checkOuts, { href: bookingHref, empty: 'No departures in the next 7 days.' })),
      card('Recent bookings', 'The latest bookings received', table([
        { label: 'Guest', cell: guestCell },
        { label: 'Stay', cell: (b) => `${fmtDate(b.checkIn)} â†’ ${fmtDate(b.checkOut)}` },
        { label: 'Source', cell: (b) => SOURCE_LABEL[b.source] || b.source },
        { label: 'Status', cell: (b) => badge(b.status) },
        { label: 'Payment', cell: (b) => payBadge(b.paymentStatus) },
        ...(showMoney ? [{ label: 'Total', right: true, cell: (b) => money(b.finalPrice) }] : []),
        { label: 'Received', cell: (b) => h('span', { class: 'cell-sub' }, fmtDateTime(b.createdAt)) },
      ], st.recent, { href: bookingHref, empty: 'No bookings yet.' }), h('a', { class: 'link-btn', href: '#/bookings' }, 'All bookings')),
    ),
  );
}
