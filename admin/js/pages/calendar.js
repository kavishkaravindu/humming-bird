import { h, api, render, loading, pageHead, todayIso, addDays, toast, handleError, busy, modal, confirmDialog, can, icon, badge, payBadge, plural, select, empty, STATUS, UNIT } from '../core.js';

let from = null;
let days = 21;

const dayDiff = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86_400_000);
const dayHead = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return { dow: d.toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2), day: d.getDate(), month: d.toLocaleDateString('en-GB', { month: 'short' }), weekend: [0, 6].includes(d.getDay()), first: d.getDate() === 1 };
};

/** Put overlapping bars on separate lanes so all stay visible. */
function lanes(items) {
  const ends = [];
  for (const it of items.sort((a, b) => a.start - b.start)) {
    let lane = ends.findIndex((e) => e <= it.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = it.end;
    it.lane = lane;
  }
  return Math.max(1, ends.length);
}

function blockDialog(unit, typeName, start, onDone) {
  const fromIn = h('input', { type: 'date', value: start, required: true });
  const toIn = h('input', { type: 'date', value: addDays(start, 1), required: true });
  const reason = h('input', { type: 'text', maxlength: 200, value: 'Maintenance' });
  const err = h('p', { class: 'form-error' });
  const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Block room');
  const cancel = h('button', { class: 'btn', type: 'button' }, 'Cancel');
  const m = modal({
    title: `Block ${unit.name} (${typeName})`,
    body: [h('p', { class: 'help' }, 'The room cannot be booked from the first day until the day before the end date (like a check-out day).'), h('div', { class: 'row' }, h('label', {}, 'From', fromIn), h('label', {}, 'Until (first free day)', toIn)), h('label', {}, 'Reason', reason), err],
    actions: [cancel, save],
  });
  cancel.addEventListener('click', m.close);
  save.addEventListener('click', () => {
    err.textContent = '';
    if (!fromIn.value || !toIn.value || toIn.value <= fromIn.value) {
      err.textContent = 'Choose an end date after the start date.';
      return;
    }
    busy(save, 'Saving…', async () => {
      await api('/blocks', { method: 'POST', body: { unitId: unit._id, from: fromIn.value, to: toIn.value, reason: reason.value } });
      toast(`${unit.name} blocked`);
      m.close();
      onDone();
    });
  });
}

export async function calendarPage(params) {
  if (params?.get('from')) from = params.get('from');
  from ||= addDays(todayIso(), -2);
  render(loading('calendar'));
  const data = await api(`/calendar?from=${from}&days=${days}`);
  const dates = Array.from({ length: data.days }, (_, i) => addDays(data.from, i));
  const today = todayIso();
  const cols = `minmax(150px, 190px) repeat(${data.days}, minmax(34px, 1fr))`;
  const editable = can('bookings.edit');
  const reload = () => calendarPage().catch(handleError);

  const col = (iso) => Math.max(0, Math.min(data.days, dayDiff(data.from, iso)));
  const bookingBar = (b, start, end, lane, label) => h('a', {
    class: `cal-bar st-${b.status}${b.conflict ? ' conflict' : ''}`,
    href: `#/booking/${encodeURIComponent(b._id)}`,
    style: `grid-column:${start + 2} / ${end + 2};grid-row:${lane + 1}`,
    title: `${b.leadName} · ${b.checkIn} → ${b.checkOut} · ${STATUS[b.status].label}${b.conflict ? ' · CLASH: this room is double-booked' : ''}`,
  }, b.conflict ? icon('warning') : null, h('span', {}, label || b.leadName), h('span', { class: 'sr-only' }, ` ${STATUS[b.status].label}`));

  const headRow = h('div', { class: 'cal-row cal-head', style: `grid-template-columns:${cols}` },
    h('div', { class: 'cal-label' }, 'Room'),
    dates.map((d) => {
      const x = dayHead(d);
      return h('div', { class: `cal-day${x.weekend ? ' weekend' : ''}${d === today ? ' today' : ''}` }, h('span', { class: 'dow' }, x.dow), h('span', { class: 'dnum' }, x.day), x.first || d === data.from ? h('span', { class: 'mon' }, x.month) : null);
    }));

  const rows = [];
  for (const rt of data.roomTypes) {
    rows.push(h('div', { class: 'cal-group' }, h('strong', {}, rt.name), rt.active ? null : h('span', { class: 'cell-sub' }, ' · inactive'), rt.units.length ? h('span', { class: 'cell-sub' }, ` · ${plural(rt.units.length, 'room')}`) : h('span', { class: 'cell-sub' }, ' · no rooms set up, availability not checked')));
    for (const u of rt.units) {
      const items = [];
      for (const b of data.bookings) {
        for (const a of b.assignments) if (String(a.unitId) === String(u._id)) items.push({ kind: 'b', b, start: col(b.checkIn), end: col(b.checkOut) });
      }
      for (const k of data.blocks) if (String(k.unitId) === String(u._id)) items.push({ kind: 'k', k, start: col(k.from), end: col(k.to) });
      const visible = items.filter((it) => it.end > it.start);
      const n = lanes(visible);
      const cells = dates.map((d, i) => h('button', {
        class: `cal-cell${dayHead(d).weekend ? ' weekend' : ''}${d === today ? ' today' : ''}`,
        type: 'button',
        style: `grid-column:${i + 2};grid-row:1 / span ${n}`,
        'aria-label': `${u.name}, ${d}`,
        disabled: !editable,
        onClick: () => cellMenu(u, rt, d),
      }));
      rows.push(h('div', { class: 'cal-row', style: `grid-template-columns:${cols};grid-template-rows:repeat(${n}, 30px)` },
        h('div', { class: 'cal-label', style: `grid-row:1 / span ${n}` }, h('span', { class: 'cell-main' }, u.name), u.status !== 'available' ? h('span', { class: `badge tone-${UNIT[u.status].tone} badge-xs` }, UNIT[u.status].label) : null),
        cells,
        visible.map((it) => (it.kind === 'b'
          ? bookingBar(it.b, it.start, it.end, it.lane)
          : h('button', {
              class: `cal-bar block${it.k.conflict ? ' conflict' : ''}`,
              type: 'button',
              style: `grid-column:${it.start + 2} / ${it.end + 2};grid-row:${it.lane + 1}`,
              title: `Blocked: ${it.k.reason} (${it.k.from} → ${it.k.to}) by ${it.k.createdBy || ''}`,
              disabled: !editable,
              onClick: async () => {
                if (!(await confirmDialog(`Remove the block on ${u.name} from ${it.k.from} to ${it.k.to} (${it.k.reason})? The room becomes bookable again.`, { title: 'Remove block', confirmText: 'Remove block' }))) return;
                try {
                  await api(`/blocks/${it.k._id}`, { method: 'DELETE' });
                  toast('Block removed');
                  reload();
                } catch (err) {
                  handleError(err);
                }
              },
            }, icon('wrench'), h('span', {}, it.k.reason)))),
      ));
    }
    // Bookings of this type without a physical room.
    const unassigned = data.unassigned.filter((x) => x.roomType === rt.name);
    if (unassigned.length) {
      const items = unassigned.map((x) => {
        const b = data.bookings.find((bk) => bk._id === x.bookingId);
        return { b, start: col(b.checkIn), end: col(b.checkOut) };
      }).filter((it) => it.end > it.start);
      const n = lanes(items);
      rows.push(h('div', { class: 'cal-row unassigned', style: `grid-template-columns:${cols};grid-template-rows:repeat(${n}, 30px)` },
        h('div', { class: 'cal-label', style: `grid-row:1 / span ${n}` }, h('span', { class: 'cell-sub' }, rt.units.length ? 'Needs a room' : 'Booked')),
        dates.map((d, i) => h('div', { class: `cal-cell static${dayHead(d).weekend ? ' weekend' : ''}${d === today ? ' today' : ''}`, style: `grid-column:${i + 2};grid-row:1 / span ${n}` })),
        items.map((it) => bookingBar(it.b, it.start, it.end, it.lane))));
    }
  }

  function cellMenu(u, rt, d) {
    const newLink = h('a', { class: 'btn btn-primary', href: `#/booking/new?checkIn=${d}&checkOut=${addDays(d, 1)}&room=${encodeURIComponent(rt.name)}` }, '+ New booking from this day');
    const blockBtn = h('button', { class: 'btn', type: 'button' }, icon('wrench'), 'Block this room');
    const m = modal({ title: `${u.name} · ${new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`, body: [h('p', { class: 'help' }, `${rt.name}. Take a reservation (phone, email, walk-in) or keep the room free for maintenance or owner use.`), h('div', { class: 'actions' }, newLink, blockBtn)] });
    newLink.addEventListener('click', m.close);
    blockBtn.addEventListener('click', () => { m.close(); blockDialog(u, rt.name, d, reload); });
  }

  const conflicts = data.bookings.filter((b) => b.conflict).length + data.blocks.filter((k) => k.conflict).length;
  const go = (n) => () => { from = addDays(from, n); reload(); };
  const datePick = h('input', { type: 'date', value: from, 'aria-label': 'Start date', onChange: (e) => { if (e.target.value) { from = e.target.value; reload(); } } });

  render(
    pageHead('Availability calendar', 'Every room, its bookings and blocked dates. Click an empty day to take a booking or block a room.',
      editable ? h('a', { class: 'btn btn-primary', href: '#/booking/new' }, '+ New booking') : null),
    conflicts ? h('div', { class: 'notice notice-bad', style: 'margin-bottom:12px' }, icon('warning'), h('span', {}, `${plural(conflicts, 'clash', 'clashes')} in this period: a room is booked twice or booked while blocked. Open the marked bookings and change their room.`)) : null,
    data.roomTypes.every((r) => !r.units.length) ? h('div', { class: 'notice notice-warn', style: 'margin-bottom:12px' }, icon('warning'), h('span', {}, 'No physical rooms are set up yet, so bookings are shown per room type and double bookings cannot be prevented. ', h('a', { href: '#/rooms' }, 'Add your rooms'))) : null,
    h('section', { class: 'card' },
      h('div', { class: 'filters' },
        h('div', { class: 'btn-group' }, h('button', { class: 'btn btn-sm', type: 'button', onClick: go(-7) }, '← Week'), h('button', { class: 'btn btn-sm', type: 'button', onClick: () => { from = addDays(todayIso(), -2); reload(); } }, 'Today'), h('button', { class: 'btn btn-sm', type: 'button', onClick: go(7) }, 'Week →')),
        h('label', {}, 'From', datePick),
        h('label', {}, 'Show', select([['14', '2 weeks'], ['21', '3 weeks'], ['31', 'A month'], ['62', '2 months']], String(days), (v) => { days = Number(v); reload(); }, 'Days shown')),
        h('ul', { class: 'legend cal-legend', role: 'list' },
          ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].map((s) => h('li', {}, h('span', { class: `swatch st-${s}`, 'aria-hidden': 'true' }), STATUS[s].label)),
          h('li', {}, h('span', { class: 'swatch block', 'aria-hidden': 'true' }), 'Blocked'),
          h('li', {}, h('span', { class: 'swatch conflict', 'aria-hidden': 'true' }), 'Clash'))),
      data.roomTypes.length ? h('div', { class: 'cal-scroll' }, h('div', { class: 'cal' }, headRow, rows)) : empty('No room types yet.', h('a', { class: 'btn', href: '#/rooms' }, 'Add a room type'))),
  );
}

export { badge, payBadge };
