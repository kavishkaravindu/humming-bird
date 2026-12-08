# Hummingbird Surf House: admin dashboard

The staff dashboard: plain HTML, CSS and JavaScript modules, with no build step.

## Open it

The API (`backend/`) serves this folder, so start the API:

```powershell
cd backend
npm run dev
```

Then open **http://localhost:5000/admin**. Edit the files here and refresh the page to see changes.

The dashboard calls `/api/admin/...` on the same address it is served from. That keeps the sign-in cookie on one site, so no cross-site setup is needed. To serve the folder from somewhere else, set `ADMIN_DIR` in `backend/.env` to its path.

## Files

| File | What it is |
|------|------------|
| `index.html` | Sign-in screen and page layout |
| `admin.css` | Styles (light and dark mode, mobile, print) |
| `js/app.js` | Sign-in, the menu (only pages the user's role allows) and the page router |
| `js/core.js` | Shared helpers: DOM builder, API calls, toasts, dialogs, forms, uploads, tables, paging |
| `js/charts.js` | Bar charts (with legend, tooltip and table view) and ranked bars |
| `js/pages/overview.js` | Overview: figures, charts, arrivals, departures, latest bookings |
| `js/pages/bookings.js` | Bookings list, booking detail, payments panel, room assignment, guest emails, new and edit booking, check-in forms |
| `js/pages/calendar.js` | Availability calendar and room blocks |
| `js/pages/catalog.js` | Rooms (with physical rooms), packages, facilities and services, restaurant (venues and menu), gallery |
| `js/pages/ops.js` | Customers, payments, reports |
| `js/pages/settings.js` | Website content, and settings: profile, users, roles, activity log, system settings |

Guest-entered text is always inserted as text, never as HTML. The page's security policy blocks inline scripts, so event handlers are attached in the modules.

## Pages

| Page | What staff can do |
|------|-------------------|
| Overview | Total, today's, upcoming, in-house, completed and cancelled bookings; total, this month's and outstanding revenue; rooms free today; monthly revenue and booking charts; occupancy for the next 30 days; booking sources; guest countries; check-ins and check-outs for the next 7 days. |
| Bookings | Search, filter (status, payment, package, room, source, dates) and sort. Export CSV, Excel or PDF, or print. |
| Booking detail | Change status (Pending, Confirmed, Checked in, Checked out, Cancelled, Rejected) with a reason; assign physical rooms; record and void payments; download the invoice; email the guest from templates; notes; full history. |
| New / edit booking | For phone, email, WhatsApp and walk-in bookings. The server prices it and checks availability before you save. |
| Calendar | Every room by day, with bookings, clashes and blocked dates. Click an empty day to take a booking or block the room. |
| Customers | Everyone who has booked, with their bookings, nights, value and payments. Export. |
| Payments | Payments received and refunded, and balances still due. |
| Reports | Revenue, bookings, occupancy, packages, customers and payments, by day, week, month or year. Export CSV, Excel or PDF. |
| Rooms, Packages, Facilities, Restaurant, Gallery | Add, edit, reorder, hide and delete what the website and booking engine show. Changes reach them within a minute. |
| Website content | Texts, images and contact details on the website. Empty fields keep the website's built-in text. |
| Settings | My profile and password; staff users and roles (owner); activity log; system settings (property, prices, deposit, time zone, emails). |

## Rules the dashboard follows

- **Payments**: a booking's payment status comes only from recorded payments. Staff must tick "I confirm this money has actually been received" to record one; overpayments are refused; payments are voided with a reason, never deleted.
- **Double bookings**: once a room type has physical rooms ("Room 1", "Room 2"...), the server refuses a booking or edit when no room is free. Room types without physical rooms are not checked, and the dashboard says so.
- **Deleting**: every delete asks for confirmation. Things still in use cannot be deleted: a package used by bookings, the Room Only package, a physical room with upcoming bookings, the last active owner. Hide them instead.

Sign-in, roles and the API routes are described in [backend/README.md](../backend/README.md#admin-dashboard).
