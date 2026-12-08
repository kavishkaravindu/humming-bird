// Website content, and settings: profile, password, users, roles, activity log, system.
import {
  h, api, qs, render, loading, pageHead, panel, table, pager, toast, handleError, busy, confirmDialog, modal, buildForm,
  can, state, icon, activeBadge, fmtDateTime, debounce, select, empty,
} from '../core.js';

/* ---------------------------------------------------------- website content */

const SECTIONS = [
  ['hero', 'Hero', 'The first screen of the home page.', [
    { key: 'eyebrow', label: 'Small line above the heading' },
    { key: 'heading', label: 'Heading', help: 'Wrap a word in *stars* to show it in the accent italic.' },
    { key: 'subheading', label: 'Subheading', type: 'textarea', rows: 2 },
    { key: 'images', label: 'Hero images (slideshow)', type: 'images' },
  ]],
  ['about', 'About', 'The welcome / about section.', [
    { key: 'eyebrow', label: 'Small line above the heading' },
    { key: 'heading', label: 'Heading' },
    { key: 'body', label: 'Text', type: 'textarea', rows: 6, help: 'Leave a blank line between paragraphs.' },
    { key: 'image', label: 'Image', type: 'image' },
  ]],
  ['rooms', 'Rooms section', 'Heading above the room list. Room details are edited under Rooms.', [{ key: 'heading', label: 'Heading' }, { key: 'intro', label: 'Introduction', type: 'textarea', rows: 3 }]],
  ['facilities', 'Facilities section', 'Heading above the facilities. Each facility is edited under Facilities & services.', [{ key: 'heading', label: 'Heading' }, { key: 'intro', label: 'Introduction', type: 'textarea', rows: 3 }]],
  ['gallery', 'Gallery section', 'Heading above the gallery.', [{ key: 'heading', label: 'Heading' }, { key: 'intro', label: 'Introduction', type: 'textarea', rows: 3 }]],
  ['promo', 'Promotion banner', 'A slim banner across the top of the website.', [
    { key: 'active', label: 'Show the banner', type: 'checkbox' },
    { key: 'text', label: 'Text', placeholder: '10% off stays in May' },
    { key: 'linkText', label: 'Button text', placeholder: 'Book now' },
    { key: 'linkUrl', label: 'Button link', placeholder: 'https://… or /surf-packages or #booking' },
  ]],
  ['contact', 'Contact information', 'Shown in the header and footer.', [
    { key: 'phone', label: 'Phone' },
    { key: 'email', label: 'Email', type: 'email' },
    { key: 'whatsapp', label: 'WhatsApp' },
    { key: 'mapUrl', label: 'Map link', type: 'url', placeholder: 'https://maps.google.com/…' },
    { key: 'address', label: 'Address', type: 'textarea', rows: 2 },
  ]],
  ['footer', 'Footer', '', [{ key: 'about', label: 'About text', type: 'textarea', rows: 3 }, { key: 'copyright', label: 'Copyright line', placeholder: 'Hummingbird Surf House. All rights reserved.' }]],
  ['social', 'Social media', 'Only filled-in links are shown.', ['facebook', 'instagram', 'tiktok', 'youtube', 'tripadvisor'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1), type: 'url', placeholder: 'https://…' }))],
];

export async function contentPage() {
  render(loading('website content'));
  const { content } = await api('/content');
  const editable = can('content.manage');
  const blocks = SECTIONS.map(([key, title, help, fields]) => {
    const form = buildForm(fields, content[key] || {}, { onChange: () => (save.disabled = false) });
    const save = h('button', { class: 'btn btn-primary', type: 'button', disabled: true }, 'Save');
    save.addEventListener('click', () => {
      if (!form.validate()) return;
      busy(save, 'Saving…', async () => {
        await api('/content', { method: 'PUT', body: { [key]: form.read() } });
        toast(`${title} saved. The website updates within a minute.`);
        save.disabled = true;
      });
    });
    if (!editable) form.el.querySelectorAll('input,select,textarea,button').forEach((x) => (x.disabled = true));
    return h('details', { class: 'card card-pad content-block', id: `content-${key}`, open: key === 'hero' },
      h('summary', {}, h('div', {}, h('h2', {}, title), help ? h('p', { class: 'muted' }, help) : null)),
      form.el, editable ? h('div', { class: 'actions form-foot' }, save) : null);
  });
  render(
    pageHead('Website content', 'Texts, images and contact details on the public website. Empty fields keep the website’s built-in text.'),
    h('div', { class: 'notice notice-info', style: 'margin-bottom:16px' }, icon('pending'), h('span', {}, 'Rooms, packages, facilities, the restaurant and the gallery have their own pages in the menu.')),
    h('div', { class: 'grid' }, blocks),
  );
}

/* --------------------------------------------------------------- settings */

const TABS = [
  ['profile', 'My profile', () => true],
  ['users', 'Users', () => can('users.manage')],
  ['roles', 'Roles & permissions', () => true],
  ['activity', 'Activity log', () => can('activity.view')],
  ['system', 'System settings', () => can('settings.manage')],
];

export async function settingsPage(params) {
  const tab = TABS.find(([k, , ok]) => k === params?.get('tab') && ok())?.[0] || 'profile';
  render(loading());
  const body = await ({ profile: profileTab, users: usersTab, roles: rolesTab, activity: activityTab, system: systemTab })[tab]();
  render(
    pageHead('Settings', 'Your account, staff access and how the system works'),
    h('div', { class: 'tabs', role: 'tablist' }, TABS.filter(([, , ok]) => ok()).map(([k, label]) => h('a', { class: `tab${k === tab ? ' active' : ''}`, href: `#/settings?tab=${k}`, role: 'tab', 'aria-selected': String(k === tab) }, label))),
    body,
  );
}

async function profileTab() {
  const me = await api('/me');
  const profile = buildForm([{ key: 'name', label: 'Name' }, { key: 'email', label: 'Email', type: 'email' }], me);
  const saveProfile = h('button', { class: 'btn btn-primary', type: 'button' }, 'Save profile');
  saveProfile.addEventListener('click', () => busy(saveProfile, 'Saving…', async () => {
    const r = await api('/me', { method: 'PATCH', body: profile.read() });
    state.me = r;
    toast('Profile saved');
  }));
  const pw = buildForm([
    { key: 'currentPassword', label: 'Current password', type: 'password' },
    { key: 'newPassword', label: 'New password', type: 'password', help: 'At least 8 characters, not containing your username. A longer phrase is best.' },
    { key: 'repeat', label: 'Repeat new password', type: 'password' },
  ], {});
  pw.el.querySelectorAll('input').forEach((i, n) => { i.type = 'password'; i.autocomplete = n === 0 ? 'current-password' : 'new-password'; });
  const savePw = h('button', { class: 'btn btn-primary', type: 'button' }, 'Change password');
  savePw.addEventListener('click', () => {
    const v = pw.read();
    if (!v.currentPassword || !v.newPassword) return toast('Fill in your current and new password.', true);
    if (v.newPassword !== v.repeat) return toast('The new passwords do not match.', true);
    busy(savePw, 'Saving…', async () => {
      await api('/me/password', { method: 'POST', body: { currentPassword: v.currentPassword, newPassword: v.newPassword } });
      pw.el.querySelectorAll('input').forEach((i) => (i.value = ''));
      toast('Password changed. Other devices are signed out.');
    });
  });
  return h('div', { class: 'grid grid-2' },
    panel('Profile', h('p', { class: 'help' }, `Username: ${me.username} · role: ${me.roleLabel} · last sign-in ${fmtDateTime(me.lastLoginAt)}`), profile.el, h('div', { class: 'actions' }, saveProfile)),
    panel('Change password', pw.el, h('div', { class: 'actions' }, savePw)));
}

async function usersTab() {
  const [{ items }, roles] = await Promise.all([api('/users'), api('/roles')]);
  const roleOpts = roles.roles.map((r) => ({ value: r.role, label: r.label }));
  const reload = () => settingsPage(new URLSearchParams('tab=users')).catch(handleError);
  const dialog = (u) => {
    const form = buildForm([
      ...(u ? [] : [{ key: 'username', label: 'Username', required: true, help: 'Letters, numbers, dots or dashes. Used to sign in.' }]),
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'role', label: 'Role', type: 'select', options: roleOpts },
      { key: 'password', label: u ? 'New password (leave empty to keep)' : 'Password', required: !u, help: 'At least 8 characters. Share it with the person privately; they can change it under My profile.' },
      ...(u ? [{ key: 'active', label: 'Can sign in', type: 'checkbox' }] : []),
    ], u || { role: 'reception' });
    form.el.querySelectorAll('input').forEach((i) => { if (i.closest('.field')?.textContent.includes('assword')) { i.type = 'password'; i.autocomplete = 'new-password'; } });
    const save = h('button', { class: 'btn btn-primary', type: 'button' }, u ? 'Save' : 'Create user');
    const cancel = h('button', { class: 'btn', type: 'button' }, 'Cancel');
    const m = modal({ title: u ? `Edit ${u.username}` : 'New admin user', body: form.el, actions: [cancel, save] });
    cancel.addEventListener('click', m.close);
    save.addEventListener('click', () => {
      if (!form.validate()) return;
      const v = form.read();
      if (u && !v.password) delete v.password;
      busy(save, 'Saving…', async () => {
        await api(u ? `/users/${u._id}` : '/users', { method: u ? 'PATCH' : 'POST', body: v });
        toast(u ? 'User saved' : 'User created');
        m.close();
        reload();
      });
    });
  };
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, 'Admin users'), h('p', {}, 'Everyone who can sign in to this dashboard. Give each person their own account.')), h('button', { class: 'btn btn-primary', type: 'button', onClick: () => dialog(null) }, '+ New user')),
    h('div', { style: 'margin-top:12px' }, table([
      { label: 'User', cell: (u) => [h('div', { class: 'cell-main' }, u.name || u.username), h('div', { class: 'cell-sub' }, `${u.username}${u.email ? ` · ${u.email}` : ''}`)] },
      { label: 'Role', cell: (u) => u.roleLabel },
      { label: 'Status', cell: (u) => activeBadge(u.active, 'Active', 'Disabled') },
      { label: 'Last sign-in', cell: (u) => h('span', { class: 'cell-sub' }, fmtDateTime(u.lastLoginAt)) },
      { label: '', cls: 'row-actions', cell: (u) => h('div', { class: 'actions nowrap' },
        h('button', { class: 'btn btn-sm', type: 'button', onClick: () => dialog(u) }, 'Edit'),
        u._id === state.me._id ? null : h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': `Delete ${u.username}`, onClick: async () => {
          if (!(await confirmDialog(`Delete ${u.username}? Their entries in the activity log are kept. To stop access for now, edit the user and untick "Can sign in".`, { title: 'Delete user', confirmText: 'Delete', danger: true }))) return;
          try {
            await api(`/users/${u._id}`, { method: 'DELETE' });
            toast('User deleted');
            reload();
          } catch (err) {
            handleError(err);
          }
        } }, icon('trash'))) },
    ], items)));
}

async function rolesTab() {
  const { permissions, roles } = await api('/roles');
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('h2', {}, 'Roles & permissions'), h('p', {}, 'What each role can do. Every action is checked on the server, not only hidden in the menu.'))),
    h('div', { class: 'table-wrap', style: 'margin-top:12px' }, h('table', { class: 'matrix' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Permission'), roles.map((r) => h('th', { class: 'center' }, r.label)))),
      h('tbody', {}, permissions.map((p) => h('tr', {}, h('td', {}, p.label),
        roles.map((r) => h('td', { class: 'center' }, r.permissions.includes(p.key) ? h('span', { class: 'yes', 'aria-label': 'Allowed' }, icon('check')) : h('span', { class: 'no', 'aria-label': 'Not allowed' }, '–')))))))));
}

const actQuery = { user: '', entity: '', q: '', from: '', to: '', page: 1 };
async function activityTab() {
  const holder = h('div', {}, loading());
  const pagerHolder = h('div');
  const userSel = h('select', { 'aria-label': 'User' }, h('option', { value: '' }, 'Everyone'));
  const entitySel = h('select', { 'aria-label': 'Area' }, h('option', { value: '' }, 'Everything'));
  const load = async () => {
    holder.replaceChildren(loading());
    const data = await api(`/activity?${qs(actQuery)}`);
    if (userSel.options.length === 1) userSel.append(...data.users.map((u) => h('option', { value: u }, u)));
    if (entitySel.options.length === 1) entitySel.append(...data.entities.map((e) => h('option', { value: e }, e)));
    userSel.value = actQuery.user;
    entitySel.value = actQuery.entity;
    holder.replaceChildren(table([
      { label: 'When', cell: (a) => h('span', { class: 'cell-sub nowrap' }, fmtDateTime(a.at)) },
      { label: 'Who', cell: (a) => a.username },
      { label: 'What', cell: (a) => [h('div', {}, a.summary || a.action), h('div', { class: 'cell-sub' }, a.action)] },
      { label: 'Item', cell: (a) => (a.entity === 'booking' && a.entityId ? h('a', { class: 'ref', href: `#/booking/${encodeURIComponent(a.entityId)}` }, a.entityId) : h('span', { class: 'cell-sub' }, a.entity || '')) },
      { label: 'IP', cell: (a) => h('span', { class: 'cell-sub' }, a.ip || '') },
    ], data.items, { empty: 'No activity matches.' }));
    pagerHolder.replaceChildren(pager(data, (p) => { actQuery.page = p; load().catch(handleError); }, 'entry'));
  };
  const set = (k) => (v) => { actQuery[k] = v; actQuery.page = 1; load().catch(handleError); };
  userSel.addEventListener('change', () => set('user')(userSel.value));
  entitySel.addEventListener('change', () => set('entity')(entitySel.value));
  const search = h('input', { type: 'search', placeholder: 'Search descriptions', value: actQuery.q, 'aria-label': 'Search activity' });
  search.addEventListener('input', debounce(() => set('q')(search.value)));
  await load();
  return h('section', { class: 'card' },
    h('div', { class: 'filters' },
      h('label', { class: 'grow' }, 'Search', search),
      h('label', {}, 'User', userSel),
      h('label', {}, 'Area', entitySel),
      h('label', {}, 'From', h('input', { type: 'date', value: actQuery.from, onChange: (e) => set('from')(e.target.value) })),
      h('label', {}, 'To', h('input', { type: 'date', value: actQuery.to, onChange: (e) => set('to')(e.target.value) }))),
    holder, pagerHolder);
}

async function systemTab() {
  const { settings, emailEnabled } = await api('/settings');
  const form = buildForm([
    { type: 'heading', label: 'Property' },
    { key: 'propertyName', label: 'Property name', required: true },
    { key: 'location', label: 'Location' },
    { key: 'checkInTime', label: 'Check-in from', type: 'time' },
    { key: 'checkOutTime', label: 'Check-out by', type: 'time' },
    { key: 'timezone', label: 'Time zone', help: 'For example Asia/Colombo.' },
    { key: 'staffEmail', label: 'Staff email', type: 'email', help: 'Receives new-booking notices; guest replies go here.' },
    { key: 'bookingEngineUrl', label: 'Booking engine address', type: 'url', help: 'Used in links in emails to guests.' },
    { type: 'heading', label: 'Prices' },
    { key: 'depositRatePct', label: 'Deposit (%)', type: 'number', min: 0, max: 100, help: 'Share of the total asked as a deposit.' },
    { key: 'transferPrices.pickup', label: 'Airport pick-up (USD)', type: 'money' },
    { key: 'transferPrices.dropoff', label: 'Airport drop-off (USD)', type: 'money' },
    { type: 'heading', label: 'Categories' },
    { key: 'roomCategories', label: 'Room categories', type: 'lines', rows: 3 },
    { key: 'packageCategories', label: 'Package categories', type: 'lines', rows: 3 },
    { key: 'serviceCategories', label: 'Service categories', type: 'lines', rows: 3 },
    { key: 'menuCategories', label: 'Menus', type: 'lines', rows: 3 },
    { key: 'galleryCategories', label: 'Gallery categories', type: 'lines', rows: 3 },
    { type: 'heading', label: 'Invoices' },
    { key: 'invoice.address', label: 'Address on invoices', type: 'textarea', rows: 2 },
    { key: 'invoice.taxId', label: 'Tax ID' },
    { key: 'invoice.bankDetails', label: 'Bank details', type: 'textarea', rows: 3 },
    { key: 'invoice.footer', label: 'Footer', type: 'textarea', rows: 2 },
  ], { ...settings, depositRatePct: Math.round(settings.depositRate * 1000) / 10 });
  const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Save settings');
  save.addEventListener('click', () => {
    if (!form.validate()) return;
    const { depositRatePct, ...v } = form.read();
    v.depositRate = Math.round(Number(depositRatePct) * 10) / 1000;
    busy(save, 'Saving…', async () => {
      const r = await api('/settings', { method: 'PUT', body: v });
      state.settings = r.settings;
      toast('Settings saved');
    });
  });
  return h('div', { class: 'grid' },
    emailEnabled ? null : h('div', { class: 'notice notice-warn' }, icon('warning'), h('span', {}, 'Email is not set up: the server cannot send emails until SMTP settings are added to backend/.env (SMTP_HOST, SMTP_USER, SMTP_PASS).')),
    h('section', { class: 'card card-pad' }, form.el, h('div', { class: 'actions form-foot' }, save)));
}

export { empty, select };
