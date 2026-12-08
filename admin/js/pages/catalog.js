// Rooms, packages, facilities & services, restaurant and gallery: list pages,
// detail/edit pages and the room inventory. Changes reach the website and the
// booking engine within about 30 seconds.
import {
  h, api, qs, render, loading, pageHead, panel, table, money, plural, toast, handleError, busy, confirmDialog, modal, buildForm,
  can, state, icon, activeBadge, pill, UNIT, empty, debounce, select, fmtDateTime, dl, uploadFiles,
} from '../core.js';

const cats = (key) => () => state.settings?.[key] || [];
const thumb = (item) => {
  const url = item.images?.[0]?.url || item.url;
  return url ? h('img', { class: 'list-thumb', src: url, alt: '', loading: 'lazy' }) : h('span', { class: 'list-thumb placeholder', 'aria-hidden': 'true' }, icon('eye'));
};

/* ------------------------------------------------------------ definitions */

export const COLLECTIONS = {
  rooms: {
    path: 'rooms', single: 'room', title: 'Rooms', newTitle: 'New room type', perm: 'rooms.manage',
    subtitle: 'Room types, their prices and photos, and the physical rooms of each type',
    name: (r) => r.name,
    defaults: { maxGuests: 2, pricePerNight: 0, category: '', active: true },
    fields: [
      { key: 'name', label: 'Room name', required: true, help: 'Shown on the website and the booking engine. Renaming updates existing bookings.' },
      { key: 'category', label: 'Category', type: 'select', options: cats('roomCategories'), blank: 'None' },
      { key: 'pricePerNight', label: 'Price per night (USD)', type: 'money', required: true, help: 'Shared by the guests in the room.' },
      { key: 'maxGuests', label: 'Capacity (guests)', type: 'number', required: true, min: 1, max: 40 },
      { key: 'bedding', label: 'Bedding', placeholder: '1 Double Bed' },
      { key: 'sizeSqm', label: 'Size (m²)', type: 'number' },
      { key: 'view', label: 'View', placeholder: 'Garden View' },
      { key: 'sortOrder', label: 'Order', type: 'number', help: 'Lower numbers show first.' },
      { key: 'shortDescription', label: 'Short description', type: 'textarea', rows: 2, max: 500 },
      { key: 'fullDescription', label: 'Description', type: 'textarea', rows: 5, max: 5000 },
      { key: 'amenities', label: 'Facilities', type: 'lines', placeholder: 'One per line, e.g. Air Conditioning' },
      { key: 'images', label: 'Photos', type: 'images' },
      { key: 'active', label: 'Bookable and shown on the website', type: 'checkbox' },
    ],
    columns: [
      { label: 'Price', right: true, cell: (r) => `${money(r.pricePerNight)}/night` },
      { label: 'Sleeps', right: true, cell: (r) => r.maxGuests },
      { label: 'Rooms', cell: (r) => (r.units?.length ? unitSummary(r.units) : h('span', { class: 'flag' }, icon('warning'), 'None set up')) },
    ],
  },
  packages: {
    path: 'packages', single: 'package', title: 'Packages', newTitle: 'New package', perm: 'packages.manage',
    subtitle: 'Surf packages and the room-only option, as sold on the website and booking engine',
    name: (p) => p.name,
    defaults: { short: 'Package', nights: 3, pricePerGuest: 0, active: true, capacity: 0 },
    fields: [
      { type: 'heading', label: 'Basics' },
      { key: 'title', label: 'Package name', required: true, help: 'Shown with the suffix, e.g. "Learn to Surf Package". Renaming updates existing bookings.' },
      { key: 'short', label: 'Name suffix', placeholder: 'Package' },
      { key: 'category', label: 'Category / level', type: 'select', options: cats('packageCategories'), blank: 'None' },
      { key: 'nights', label: 'Duration (nights)', type: 'number', min: 0, max: 90, help: 'Extra nights are charged at the guest’s share of the room rate.' },
      { key: 'recommendedRoom', label: 'Recommended room', type: 'select', options: () => (state.roomNames || []), blank: 'None' },
      { key: 'sortOrder', label: 'Order', type: 'number' },
      { type: 'heading', label: 'Price and availability' },
      { key: 'pricePerGuest', label: 'Price per guest (USD)', type: 'money', required: true },
      { key: 'specialPrice', label: 'Special price (USD)', type: 'money', nullable: true, help: 'Leave empty for none. Must be lower than the price; the website shows the regular price crossed out.' },
      { key: 'capacity', label: 'Capacity per booking', type: 'number', help: '0 = no limit.' },
      { key: 'includesAirportTransfer', label: 'Includes airport transfers', type: 'checkbox', help: 'transfers are free for the whole booking' },
      { key: 'availableFrom', label: 'Available from', type: 'date', help: 'Check-in dates from this day. Empty = always.' },
      { key: 'availableTo', label: 'Available until', type: 'date' },
      { type: 'heading', label: 'Description' },
      { key: 'summary', label: 'Summary', type: 'textarea', rows: 2, max: 600 },
      { key: 'description', label: 'Full description', type: 'textarea', rows: 5, max: 8000 },
      { key: 'inclusions', label: 'Inclusions', type: 'lines' },
      { key: 'exclusions', label: 'Exclusions', type: 'lines' },
      { key: 'terms', label: 'Terms and conditions', type: 'textarea', rows: 4, max: 5000 },
      { type: 'heading', label: 'Media' },
      { key: 'images', label: 'Photos', type: 'images' },
      { key: 'files', label: 'Files (brochure, PDF)', type: 'files' },
      { key: 'active', label: 'Bookable and shown on the website', type: 'checkbox' },
    ],
    columns: [
      { label: 'Category', cell: (p) => p.category || (p.isRoomOnly ? 'Room only' : '-') },
      { label: 'Nights', right: true, cell: (p) => p.nights },
      { label: 'Price', right: true, cell: (p) => (p.isRoomOnly ? 'Room rate' : p.specialPrice != null ? [h('s', { class: 'muted' }, money(p.pricePerGuest)), ' ', money(p.specialPrice)] : money(p.pricePerGuest)) },
    ],
  },
  services: {
    path: 'services', single: 'service', title: 'Facilities & services', newTitle: 'New facility or service', perm: 'services.manage',
    subtitle: 'Shown in the Facilities section of the website',
    name: (s) => s.title,
    defaults: { active: true, available: true, price: null },
    fields: [
      { key: 'title', label: 'Name', required: true },
      { key: 'subtitle', label: 'Subtitle' },
      { key: 'category', label: 'Category', type: 'select', options: cats('serviceCategories'), blank: 'None' },
      { key: 'hours', label: 'Hours', placeholder: 'Open daily' },
      { key: 'price', label: 'Price (USD)', type: 'money', nullable: true, help: 'Leave empty when free or included.' },
      { key: 'priceUnit', label: 'Price unit', placeholder: 'per person' },
      { key: 'sortOrder', label: 'Order', type: 'number' },
      { key: 'description', label: 'Description', type: 'textarea', rows: 4 },
      { key: 'highlights', label: 'Highlights', type: 'lines' },
      { key: 'available', label: 'Available now', type: 'checkbox', help: 'untick to show it as temporarily unavailable' },
      { key: 'availabilityNote', label: 'Availability note', placeholder: 'Closed for renovation until March' },
      { key: 'images', label: 'Photos', type: 'images' },
      { key: 'active', label: 'Shown on the website', type: 'checkbox' },
    ],
    columns: [
      { label: 'Category', cell: (s) => s.category || '-' },
      { label: 'Price', right: true, cell: (s) => (s.price != null ? `${money(s.price)}${s.priceUnit ? ` ${s.priceUnit}` : ''}` : 'Included') },
      { label: 'Availability', cell: (s) => (s.available ? 'Available' : h('span', { class: 'flag' }, icon('warning'), s.availabilityNote || 'Unavailable')) },
    ],
  },
  venues: {
    path: 'venues', single: 'venue', title: 'Restaurant venues', newTitle: 'New venue', perm: 'restaurant.manage',
    name: (v) => v.name,
    defaults: { active: true },
    fields: [
      { key: 'name', label: 'Name', required: true },
      { key: 'category', label: 'Type', placeholder: 'On-Site Restaurant' },
      { key: 'hours', label: 'Opening hours', placeholder: '07:00 – 22:00 Daily' },
      { key: 'setting', label: 'Setting', placeholder: 'Garden · Outdoor Seating' },
      { key: 'signatureDish', label: 'Signature dish' },
      { key: 'sortOrder', label: 'Order', type: 'number' },
      { key: 'description', label: 'Description', type: 'textarea', rows: 4 },
      { key: 'images', label: 'Photos', type: 'images' },
      { key: 'active', label: 'Shown on the website', type: 'checkbox' },
    ],
    columns: [{ label: 'Type', cell: (v) => v.category || '-' }, { label: 'Hours', cell: (v) => v.hours || '-' }],
  },
  menu: {
    path: 'menu', single: 'menu item', title: 'Menu', newTitle: 'New menu item', perm: 'restaurant.manage', modal: true, noThumb: true,
    name: (m) => m.name,
    defaults: { active: true, price: 0 },
    fields: [
      { key: 'name', label: 'Item', required: true },
      { key: 'category', label: 'Menu', type: 'select', options: cats('menuCategories'), required: true },
      { key: 'price', label: 'Price (USD)', type: 'money', required: true },
      { key: 'origin', label: 'Label', placeholder: 'House Special' },
      { key: 'description', label: 'Description', type: 'textarea', rows: 2, max: 1000 },
      { key: 'active', label: 'On the menu', type: 'checkbox' },
    ],
    columns: [{ label: 'Menu', cell: (m) => m.category }, { label: 'Price', right: true, cell: (m) => money(m.price) }],
  },
};

const unitSummary = (units) => {
  const by = {};
  units.forEach((u) => (by[u.status] = (by[u.status] || 0) + 1));
  return h('span', {}, `${units.length}: `, Object.entries(by).map(([s, n]) => `${n} ${UNIT[s].label.toLowerCase()}`).join(', '));
};

/* ------------------------------------------------------------ list page */

const listState = {};

export async function collectionPage(key, { embedded = false } = {}) {
  const c = COLLECTIONS[key];
  const st = (listState[key] ||= { q: '', active: '', category: '' });
  const editable = can(c.perm);
  const holder = h('div', {}, loading());
  const reload = () => draw().catch(handleError);

  async function draw() {
    const { items } = await api(`/${c.path}?${qs(st)}`);
    if (key === 'rooms') state.roomNames = items.map((r) => r.name);
    const move = (i, d) => async () => {
      const ids = items.map((x) => x._id);
      [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
      try {
        await api(`/${c.path}/reorder`, { method: 'POST', body: { ids } });
        reload();
      } catch (err) {
        handleError(err);
      }
    };
    const filtered = Boolean(st.q || st.active || st.category);
    holder.replaceChildren(table([
      ...(c.noThumb ? [] : [{ label: '', cls: 'thumb-cell', cell: thumb }]),
      { label: 'Name', cell: (x) => [h('div', { class: 'cell-main' }, c.name(x)), x.isRoomOnly ? h('div', { class: 'cell-sub' }, 'Always offered; cannot be deleted') : x.summary || x.shortDescription || x.description ? h('div', { class: 'cell-sub clamp' }, x.summary || x.shortDescription || x.description) : null] },
      ...c.columns,
      { label: 'Status', cell: (x) => activeBadge(x.active) },
      ...(editable ? [{
        label: '', cls: 'row-actions', cell: (x) => {
          const i = items.indexOf(x);
          const toggle = h('button', { class: 'btn btn-sm', type: 'button' }, x.active ? 'Hide' : 'Show');
          toggle.addEventListener('click', () => busy(toggle, '…', async () => {
            await api(`/${c.path}/${x._id}`, { method: 'PATCH', body: { active: !x.active } });
            toast(`${c.name(x)} ${x.active ? 'hidden from' : 'shown on'} the website`);
            reload();
          }));
          return h('div', { class: 'actions nowrap' },
            filtered ? null : h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move up', disabled: i === 0, onClick: move(i, -1) }, icon('up')),
            filtered ? null : h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move down', disabled: i === items.length - 1, onClick: move(i, 1) }, icon('down')),
            toggle,
            c.modal ? h('button', { class: 'btn btn-sm', type: 'button', onClick: () => editModal(key, x, reload) }, 'Edit') : h('a', { class: 'btn btn-sm', href: `#/${key}/${x._id}` }, 'Open'),
            h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': `Delete ${c.name(x)}`, disabled: x.isRoomOnly, onClick: () => removeItem(key, x, reload) }, icon('trash')));
        },
      }] : []),
    ], items, {
      href: c.modal ? null : (x) => `#/${key}/${x._id}`,
      empty: filtered ? 'Nothing matches these filters.' : `No ${c.title.toLowerCase()} yet.`,
    }));
  }

  const search = h('input', { type: 'search', placeholder: 'Search', value: st.q, 'aria-label': `Search ${c.title}` });
  search.addEventListener('input', debounce(() => { st.q = search.value; reload(); }, 300));
  const catField = c.fields.find((f) => f.key === 'category' && f.type === 'select');
  const addBtn = editable ? (c.modal ? h('button', { class: 'btn btn-primary', type: 'button', onClick: () => editModal(key, null, reload) }, `+ ${c.newTitle}`) : h('a', { class: 'btn btn-primary', href: `#/${key}/new` }, `+ ${c.newTitle}`)) : null;

  const body = h('section', { class: 'card' },
    h('div', { class: 'filters' },
      h('label', { class: 'grow' }, 'Search', search),
      catField ? h('label', {}, 'Category', select([['', 'All'], ...catField.options().map((x) => [x, x])], st.category, (v) => { st.category = v; reload(); }, 'Category')) : null,
      h('label', {}, 'Status', select([['', 'All'], ['true', 'Shown'], ['false', 'Hidden']], st.active, (v) => { st.active = v; reload(); }, 'Status')),
      embedded ? addBtn : null),
    holder);
  if (embedded) {
    await draw();
    return body;
  }
  render(pageHead(c.title, c.subtitle, addBtn), body);
  await draw();
  return body;
}

async function removeItem(key, x, onDone) {
  const c = COLLECTIONS[key];
  if (!(await confirmDialog(`Delete "${c.name(x)}"? This cannot be undone. To take it off the website for now, use Hide instead.`, { title: `Delete ${c.single}`, confirmText: 'Delete', danger: true }))) return;
  try {
    await api(`/${c.path}/${x._id}`, { method: 'DELETE' });
    toast(`${c.name(x)} deleted`);
    onDone();
  } catch (err) {
    handleError(err);
  }
}

function editModal(key, item, onDone) {
  const c = COLLECTIONS[key];
  const form = buildForm(c.fields, item || c.defaults);
  const save = h('button', { class: 'btn btn-primary', type: 'button' }, item ? 'Save' : 'Add');
  const cancel = h('button', { class: 'btn', type: 'button' }, 'Cancel');
  const m = modal({ title: item ? `Edit ${c.name(item)}` : c.newTitle, body: form.el, actions: [cancel, save] });
  cancel.addEventListener('click', m.close);
  save.addEventListener('click', () => {
    if (!form.validate()) return;
    busy(save, 'Saving…', async () => {
      await api(item ? `/${c.path}/${item._id}` : `/${c.path}`, { method: item ? 'PATCH' : 'POST', body: form.read() });
      toast(item ? 'Saved' : 'Added');
      m.close();
      onDone();
    });
  });
}

/* ------------------------------------------------------- detail / edit */

export async function itemPage(key, id) {
  const c = COLLECTIONS[key];
  render(loading());
  const isNew = id === 'new';
  if (key === 'packages' && !state.roomNames) state.roomNames = (await api('/rooms')).items.map((r) => r.name);
  const item = isNew ? null : await api(`/${c.path}/${id}`);
  const editable = can(c.perm);
  let dirty = false;
  const fields = item?.isRoomOnly ? c.fields.filter((f) => !['pricePerGuest', 'specialPrice', 'nights', 'includesAirportTransfer', 'recommendedRoom'].includes(f.key)) : c.fields;
  const form = buildForm(fields, item || c.defaults, { onChange: () => { dirty = true; save.disabled = false; } });
  const save = h('button', { class: 'btn btn-primary', type: 'button', disabled: !isNew }, isNew ? `Create ${c.single}` : 'Save changes');
  save.addEventListener('click', () => {
    if (!form.validate()) return;
    busy(save, 'Saving…', async () => {
      const saved = await api(isNew ? `/${c.path}` : `/${c.path}/${id}`, { method: isNew ? 'POST' : 'PATCH', body: form.read() });
      dirty = false;
      toast(isNew ? `${c.name(saved)} created` : 'Saved. The website updates within a minute.');
      if (isNew) location.hash = `#/${key}/${saved._id}`;
      else itemPage(key, id).catch(handleError);
    });
  });
  if (!editable) form.el.querySelectorAll('input,select,textarea,button').forEach((x) => (x.disabled = true));
  const leave = (e) => {
    if (dirty && !confirm('You have unsaved changes. Leave this page?')) e.preventDefault();
  };
  const back = h('a', { href: `#/${key}`, class: 'back', onClick: leave }, `← ${c.title}`);

  const side = [];
  if (item) {
    side.push(panel('Summary',
      dl([
        ['Status', activeBadge(item.active)],
        ['Price', key === 'rooms' ? `${money(item.pricePerNight)} per night` : key === 'packages' && !item.isRoomOnly ? (item.specialPrice != null ? `${money(item.specialPrice)} (was ${money(item.pricePerGuest)}) per guest` : `${money(item.pricePerGuest)} per guest`) : ''],
        ['Booking name', key === 'packages' ? item.name : ''],
        ['Link name', item.slug],
        ['Created', fmtDateTime(item.createdAt)],
        ['Last changed', fmtDateTime(item.updatedAt)],
      ]),
      h('div', { class: 'actions' },
        editable && !item.isRoomOnly ? h('button', { class: 'btn btn-danger-ghost', type: 'button', onClick: () => removeItem(key, item, () => (location.hash = `#/${key}`)) }, icon('trash'), 'Delete') : null,
        ['rooms', 'packages'].includes(key) && can('bookings.view') ? h('a', { class: 'btn btn-ghost', href: `#/bookings?${qs(key === 'packages' ? { package: item.name } : {})}` }, 'See bookings') : null)));
    if (key === 'rooms') side.unshift(unitsPanel(item, editable));
  }

  render(
    back,
    pageHead(isNew ? c.newTitle : c.name(item), isNew ? c.subtitle : 'Changes reach the website and booking engine within a minute.', editable ? save : null),
    h('div', { class: `detail-layout${side.length ? '' : ' single'}` },
      h('section', { class: 'card card-pad' }, form.el,
        editable ? h('div', { class: 'actions form-foot' }, h('button', { class: 'btn btn-primary', type: 'button', onClick: () => save.click() }, isNew ? `Create ${c.single}` : 'Save changes'), h('a', { class: 'btn btn-ghost', href: `#/${key}`, onClick: leave }, 'Cancel')) : null),
      side.length ? h('div', { class: 'grid', style: 'align-content:start' }, side) : null),
  );
}

/* ----------------------------------------------------- physical rooms */

function unitsPanel(room, editable) {
  const reload = () => itemPage('rooms', room._id).catch(handleError);
  const list = room.units.length
    ? h('ul', { class: 'units' }, room.units.map((u) => {
        const status = select(Object.entries(UNIT).map(([k, v]) => [k, v.label]), u.status, async (v) => {
          try {
            await api(`/rooms/${room._id}/units/${u._id}`, { method: 'PATCH', body: { status: v } });
            toast(`${u.name}: ${UNIT[v].label.toLowerCase()}`);
            reload();
          } catch (err) {
            handleError(err);
            status.value = u.status;
          }
        }, `Status of ${u.name}`);
        status.disabled = !editable;
        const rename = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !editable }, 'Edit');
        rename.addEventListener('click', () => unitDialog(room, u, reload));
        const del = h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': `Remove ${u.name}`, disabled: !editable }, icon('trash'));
        del.addEventListener('click', async () => {
          if (!(await confirmDialog(`Remove ${u.name}? Rooms with current or upcoming bookings cannot be removed.`, { title: 'Remove room', confirmText: 'Remove', danger: true }))) return;
          try {
            await api(`/rooms/${room._id}/units/${u._id}`, { method: 'DELETE' });
            toast(`${u.name} removed`);
            reload();
          } catch (err) {
            handleError(err);
          }
        });
        return h('li', {}, h('div', {}, h('span', { class: 'cell-main' }, u.name), ' ', pill(UNIT[u.status]), u.notes ? h('div', { class: 'cell-sub' }, u.notes) : null), h('div', { class: 'actions nowrap' }, status, rename, del));
      }))
    : h('div', { class: 'notice notice-warn' }, icon('warning'), h('span', {}, 'No rooms of this type are set up, so availability is not checked and double bookings are possible. Add one entry per real room.'));
  return panel(`Rooms of this type (${room.units.length})`,
    h('p', { class: 'help' }, 'Each physical room you have of this type. Bookings take a free room automatically; rooms under maintenance are never booked.'),
    list,
    editable ? h('div', { class: 'actions' }, h('button', { class: 'btn btn-sm', type: 'button', onClick: () => unitDialog(room, null, reload) }, '+ Add room'), h('a', { class: 'btn btn-sm btn-ghost', href: '#/calendar' }, 'Calendar')) : null);
}

function unitDialog(room, unit, onDone) {
  const form = buildForm([
    { key: 'name', label: 'Room name or number', required: true, placeholder: `${room.name.split(' ')[0]} ${room.units.length + 1}` },
    { key: 'status', label: 'Status', type: 'select', options: Object.entries(UNIT).map(([value, v]) => ({ value, label: v.label })) },
    { key: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
  ], unit || { status: 'available' });
  const save = h('button', { class: 'btn btn-primary', type: 'button' }, unit ? 'Save' : 'Add room');
  const cancel = h('button', { class: 'btn', type: 'button' }, 'Cancel');
  const m = modal({ title: unit ? `Edit ${unit.name}` : `Add a ${room.name}`, body: form.el, actions: [cancel, save] });
  cancel.addEventListener('click', m.close);
  save.addEventListener('click', () => {
    if (!form.validate()) return;
    busy(save, 'Saving…', async () => {
      await api(unit ? `/rooms/${room._id}/units/${unit._id}` : `/rooms/${room._id}/units`, { method: unit ? 'PATCH' : 'POST', body: form.read() });
      toast(unit ? 'Saved' : 'Room added');
      m.close();
      onDone();
    });
  });
}

/* ------------------------------------------------------------ restaurant */

export async function restaurantPage() {
  render(loading('restaurant'));
  const { content } = await api('/content');
  const editable = can('restaurant.manage') && can('content.manage');
  const info = buildForm([
    { key: 'heading', label: 'Section heading', placeholder: 'Leave empty to keep the website’s own' },
    { key: 'description', label: 'Restaurant information', type: 'textarea', rows: 3 },
    { key: 'openingHours', label: 'Opening hours', type: 'hours' },
    { key: 'images', label: 'Restaurant photos', type: 'images' },
  ], content.restaurant);
  const saveInfo = h('button', { class: 'btn btn-primary', type: 'button', disabled: !editable }, 'Save restaurant information');
  saveInfo.addEventListener('click', () => busy(saveInfo, 'Saving…', async () => {
    await api('/content', { method: 'PUT', body: { restaurant: info.read() } });
    toast('Restaurant information saved');
  }));
  if (!editable) info.el.querySelectorAll('input,select,textarea,button').forEach((x) => (x.disabled = true));

  const [venues, menu] = await Promise.all([collectionPage('venues', { embedded: true }), collectionPage('menu', { embedded: true })]);
  render(
    pageHead('Restaurant', 'Information, opening hours, venues and menus shown on the website'),
    h('div', { class: 'grid' },
      h('section', { class: 'card card-pad section' }, h('h2', {}, 'Information & opening hours'), !can('content.manage') ? h('p', { class: 'help' }, 'Editing this needs the website content permission.') : null, info.el, h('div', { class: 'actions' }, saveInfo)),
      h('div', {}, h('div', { class: 'section-head' }, h('h2', {}, 'Menu'), h('p', { class: 'muted' }, 'Hide an item to take it off the menu without deleting it.')), menu),
      h('div', {}, h('div', { class: 'section-head' }, h('h2', {}, 'Venues'), h('p', { class: 'muted' }, 'Restaurant, garden breakfast, room service…')), venues)),
  );
}

/* --------------------------------------------------------------- gallery */

const galleryState = { category: '', active: '' };

export async function galleryPage() {
  render(loading('gallery'));
  const editable = can('gallery.manage');
  const categories = state.settings?.galleryCategories || [];
  const grid = h('div', { class: 'gallery-grid' });
  const reload = () => draw().catch(handleError);

  async function draw() {
    const { items } = await api(`/gallery?${qs(galleryState)}`);
    const filtered = Boolean(galleryState.category || galleryState.active);
    if (!items.length) return grid.replaceChildren(empty(filtered ? 'No photos match these filters.' : 'No photos yet. Upload some to start the gallery.'));
    grid.replaceChildren(...items.map((g, i) => {
      const move = (d) => async () => {
        const ids = items.map((x) => x._id);
        [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
        try {
          await api('/gallery/reorder', { method: 'POST', body: { ids } });
          reload();
        } catch (err) {
          handleError(err);
        }
      };
      return h('figure', { class: `gallery-item${g.active ? '' : ' hidden-item'}` },
        h('img', { src: g.url, alt: g.alt || g.title || '', loading: 'lazy' }),
        h('figcaption', {},
          h('div', { class: 'cell-main' }, g.title || h('span', { class: 'muted' }, 'Untitled')),
          h('div', { class: 'cell-sub' }, g.category, g.active ? '' : ' · hidden'),
          editable ? h('div', { class: 'actions nowrap' },
            filtered ? null : h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move earlier', disabled: i === 0, onClick: move(-1) }, icon('up')),
            filtered ? null : h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move later', disabled: i === items.length - 1, onClick: move(1) }, icon('down')),
            h('button', { class: 'btn btn-sm', type: 'button', onClick: () => galleryDialog(g, reload) }, 'Edit'),
            h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'Delete photo', onClick: async () => {
              if (!(await confirmDialog(`Delete "${g.title || 'this photo'}" from the gallery?`, { title: 'Delete photo', confirmText: 'Delete', danger: true }))) return;
              try {
                await api(`/gallery/${g._id}`, { method: 'DELETE' });
                toast('Photo deleted');
                reload();
              } catch (err) {
                handleError(err);
              }
            } }, icon('trash'))) : null));
    }));
  }

  // Upload several photos into a category at once.
  const fileIn = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', multiple: true, hidden: true });
  const catSel = select(categories.map((c) => [c, c]), categories[0], () => {}, 'Category for new photos');
  const uploadBtn = h('button', { class: 'btn btn-primary', type: 'button', disabled: !editable || !categories.length }, icon('upload'), 'Upload photos');
  uploadBtn.addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', () => {
    const files = [...fileIn.files];
    fileIn.value = '';
    if (!files.length) return;
    busy(uploadBtn, `Uploading ${files.length}…`, async () => {
      const saved = await uploadFiles(files);
      for (const f of saved) await api('/gallery', { method: 'POST', body: { url: f.url, category: catSel.value, title: f.name.replace(/\.[a-z]+$/i, '').replace(/[-_]+/g, ' ').slice(0, 150), alt: '' } });
      toast(`${plural(saved.length, 'photo')} added to ${catSel.value}. Add titles and descriptions with Edit.`);
      reload();
    });
  });

  render(
    pageHead('Gallery', 'Photos shown in the website gallery, in this order'),
    h('section', { class: 'card' },
      h('div', { class: 'filters' },
        h('label', {}, 'Category', select([['', 'All'], ...categories.map((c) => [c, c])], galleryState.category, (v) => { galleryState.category = v; reload(); }, 'Filter by category')),
        h('label', {}, 'Status', select([['', 'All'], ['true', 'Shown'], ['false', 'Hidden']], galleryState.active, (v) => { galleryState.active = v; reload(); }, 'Filter by status')),
        h('span', { class: 'grow' }),
        editable ? h('label', {}, 'Upload into', catSel) : null,
        editable ? uploadBtn : null, fileIn),
      !categories.length ? h('div', { class: 'notice notice-warn' }, 'Add gallery categories in Settings first.') : null,
      grid),
  );
  await draw();
}

function galleryDialog(g, onDone) {
  const form = buildForm([
    { key: 'image', label: 'Photo', type: 'image' },
    { key: 'title', label: 'Title' },
    { key: 'category', label: 'Category', type: 'select', options: cats('galleryCategories') },
    { key: 'caption', label: 'Description', type: 'textarea', rows: 2 },
    { key: 'alt', label: 'Alt text', help: 'Describes the photo for screen readers and search engines.' },
    { key: 'active', label: 'Shown on the website', type: 'checkbox' },
  ], { ...g, image: { url: g.url, alt: g.alt } });
  const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Save');
  const cancel = h('button', { class: 'btn', type: 'button' }, 'Cancel');
  const m = modal({ title: 'Edit photo', body: form.el, actions: [cancel, save] });
  cancel.addEventListener('click', m.close);
  save.addEventListener('click', () => busy(save, 'Saving…', async () => {
    const { image, ...rest } = form.read();
    if (!image?.url) throw new Error('Choose a photo, or delete this gallery item instead.');
    await api(`/gallery/${g._id}`, { method: 'PATCH', body: { ...rest, url: image.url } });
    toast('Photo saved');
    m.close();
    onDone();
  }));
}
