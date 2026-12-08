// Hummingbird admin: sign-in, navigation (filtered by role) and the router.
import { h, $, api, state, can, render, pageHead, handleError, setUnauthorisedHandler, Unauthorised, icon } from './core.js';
import { overviewPage } from './pages/overview.js';
import { bookingsPage, bookingPage, editPage, formsPage } from './pages/bookings.js';
import { calendarPage } from './pages/calendar.js';
import { collectionPage, itemPage, restaurantPage, galleryPage } from './pages/catalog.js';
import { customersPage, customerPage, paymentsPage, reportsPage } from './pages/ops.js';
import { contentPage, settingsPage } from './pages/settings.js';

const NAV = [
  { group: 'Front desk' },
  { key: 'overview', label: 'Overview', perm: 'dashboard.view' },
  { key: 'bookings', label: 'Bookings', perm: 'bookings.view', also: ['booking'] },
  { key: 'calendar', label: 'Calendar', perm: 'bookings.view' },
  { key: 'customers', label: 'Customers', perm: 'customers.view', also: ['customer'] },
  { key: 'payments', label: 'Payments', perm: 'payments.view' },
  { key: 'reports', label: 'Reports', perm: 'reports.view' },
  { key: 'forms', label: 'Check-in forms', perm: 'bookings.view' },
  { group: 'Property & website' },
  { key: 'rooms', label: 'Rooms', perm: 'rooms.manage' },
  { key: 'packages', label: 'Packages', perm: 'packages.manage' },
  { key: 'services', label: 'Facilities & services', perm: 'services.manage' },
  { key: 'restaurant', label: 'Restaurant', perm: 'restaurant.manage', also: ['venues'] },
  { key: 'gallery', label: 'Gallery', perm: 'gallery.manage' },
  { key: 'content', label: 'Website content', perm: 'content.manage' },
  { group: 'Admin' },
  { key: 'settings', label: 'Settings', perm: null },
];

function buildNav() {
  const nav = $('nav');
  const items = NAV.filter((n) => n.group || !n.perm || can(n.perm));
  // Drop group headings with nothing under them.
  const visible = items.filter((n, i) => !n.group || (items[i + 1] && !items[i + 1].group));
  nav.replaceChildren(...visible.map((n) => (n.group ? h('div', { class: 'nav-group' }, n.group) : h('a', { href: `#/${n.key}`, 'data-nav': n.key }, n.label))));
}

/* ------------------------------------------------------------------- auth */

function showLogin() {
  $('app').hidden = true;
  $('login').hidden = false;
  $('login-form').elements.username.focus();
}
setUnauthorisedHandler(showLogin);

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const button = form.querySelector('button');
  $('login-error').textContent = '';
  button.disabled = true;
  try {
    await api('/login', { method: 'POST', body: { username: form.elements.username.value, password: form.elements.password.value } });
    form.reset();
    await start();
  } catch (err) {
    $('login-error').textContent = err.message;
  } finally {
    button.disabled = false;
  }
});

$('logout').addEventListener('click', async () => {
  await api('/logout', { method: 'POST' }).catch(() => {});
  state.me = null;
  showLogin();
});

$('menu-toggle').addEventListener('click', () => {
  const open = document.body.classList.toggle('nav-open');
  $('menu-toggle').setAttribute('aria-expanded', String(open));
});

/* ----------------------------------------------------------------- router */

function denied() {
  render(pageHead('No access', 'Your role does not include this page. Ask the owner if you need it.'), h('a', { class: 'btn', href: '#/' }, 'Go to the start page'));
}

const firstAllowed = () => NAV.find((n) => n.key && (!n.perm || can(n.perm)))?.key || 'settings';

async function route() {
  const raw = location.hash.slice(1) || '/';
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  const [, page = '', id, action] = path.split('/').map(decodeURIComponent);
  const current = page || firstAllowed();
  document.body.classList.remove('nav-open');
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const item = NAV.find((n) => n.key === a.dataset.nav);
    const active = item.key === current || Boolean(item.also?.includes(current));
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const need = (perm, fn) => (can(perm) ? fn() : denied());
  try {
    switch (current) {
      case 'overview': await need('dashboard.view', overviewPage); break;
      case 'bookings': await need('bookings.view', () => bookingsPage(params)); break;
      case 'booking':
        if (id === 'new') await need('bookings.edit', () => editPage(null, params));
        else if (action === 'edit') await need('bookings.edit', () => editPage(id, params));
        else await need('bookings.view', () => bookingPage(id));
        break;
      case 'calendar': await need('bookings.view', () => calendarPage(params)); break;
      case 'customers': await need('customers.view', customersPage); break;
      case 'customer': await need('customers.view', () => (id ? customerPage(id) : customersPage())); break;
      case 'payments': await need('payments.view', () => paymentsPage(params)); break;
      case 'reports': await need('reports.view', () => reportsPage(params)); break;
      case 'forms': await need('bookings.view', formsPage); break;
      case 'rooms': await need('rooms.manage', () => (id ? itemPage('rooms', id) : collectionPage('rooms'))); break;
      case 'packages': await need('packages.manage', () => (id ? itemPage('packages', id) : collectionPage('packages'))); break;
      case 'services': await need('services.manage', () => (id ? itemPage('services', id) : collectionPage('services'))); break;
      case 'venues': await need('restaurant.manage', () => (id ? itemPage('venues', id) : collectionPage('venues'))); break;
      case 'restaurant': await need('restaurant.manage', restaurantPage); break;
      case 'gallery': await need('gallery.manage', galleryPage); break;
      case 'content': await need('content.manage', contentPage); break;
      case 'settings': await settingsPage(params); break;
      default: render(pageHead('Page not found', 'This address does not exist.'), h('a', { class: 'btn', href: '#/' }, 'Go to the start page'));
    }
    $('view').focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  } catch (err) {
    if (err instanceof Unauthorised) return showLogin();
    console.error(err);
    render(pageHead('Could not load this page', err.message), h('button', { class: 'btn', type: 'button', onClick: route }, 'Try again'));
  }
}

async function start() {
  try {
    state.me = await api('/me');
    const s = await api('/settings').catch(() => null);
    if (s) {
      state.settings = s.settings;
      state.emailEnabled = s.emailEnabled;
      state.tz = s.settings.timezone || state.tz;
    }
    $('who').replaceChildren(h('span', { class: 'who-name' }, state.me.name || state.me.username), h('span', { class: 'cell-sub' }, state.me.roleLabel));
    buildNav();
    $('login').hidden = true;
    $('app').hidden = false;
    await route();
  } catch (err) {
    if (err instanceof Unauthorised) showLogin();
    else document.body.replaceChildren(h('p', { style: 'padding:24px' }, `Cannot reach the API: ${err.message}`));
  }
}

window.addEventListener('hashchange', () => {
  if (!$('app').hidden) route();
});
start();

export { icon, handleError };
