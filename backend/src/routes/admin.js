// /api/admin — the staff dashboard's API. Everything except sign-in needs a
// session, and each route checks the permission it needs (lib/auth.js).
import { Router } from 'express';
import { requireAdmin } from '../lib/auth.js';
import { authPublic, usersAdmin } from './admin/users.js';
import { dashboardAdmin } from './admin/dashboard.js';
import { bookingsAdmin } from './admin/bookings.js';
import { paymentsAdmin } from './admin/payments.js';
import { customersAdmin } from './admin/customers.js';
import { calendarAdmin } from './admin/calendar.js';
import { catalogAdmin } from './admin/catalog.js';
import { reportsAdmin } from './admin/reports.js';

export const admin = Router();

admin.use(authPublic);
admin.use(requireAdmin);
admin.use(usersAdmin);
admin.use(dashboardAdmin);
admin.use(paymentsAdmin); // before bookings: /bookings/:id/payments
admin.use(bookingsAdmin);
admin.use(customersAdmin);
admin.use(calendarAdmin);
admin.use(reportsAdmin);
admin.use(catalogAdmin);
