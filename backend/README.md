# Hummingbird Surf House: API

Express and MongoDB API for the website (`frontend`), the booking engine (`frontend/booking-engine`) and the admin dashboard (`admin`).

## Run

```powershell
cd backend
npm install
copy .env.example .env   # then fill in MONGODB_URI (already done locally)
npm run dev              # http://localhost:5000/api, restarts when files in src/ change
```

Health check: `GET http://localhost:5000/api/health` returns `{ ok, db, email }`.

To use the whole site locally, run three terminals:

| App            | Folder                    | Command       | Address                     |
|----------------|---------------------------|---------------|-----------------------------|
| API and admin  | `backend`                 | `npm run dev` | http://localhost:5000/admin |
| Website        | `frontend`                | `npm run dev` | http://localhost:3000       |
| Booking engine | `frontend/booking-engine` | `npm run dev` | http://localhost:3100       |

### First start

On first start the API prepares the database. Each step only runs when it is needed, so it is safe on every start:

1. Creates the first admin user (the owner) from `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH`.
2. Moves old bookings to the new statuses (`REQUESTED` and `DEPOSIT_PENDING` become `PENDING`) and creates customer records from them.
3. If the catalog is empty, fills it with the rooms, packages, facilities, restaurant and gallery the website showed until now, and copies those photos into `uploads/seed`.

## Data the website and booking engine read

Everything shown to guests is managed in the dashboard and stored in MongoDB.

| Method | Path | What it returns |
|--------|------|-----------------|
| GET | `/api/public/site` | Website content, rooms, packages, facilities, restaurant, gallery and settings. Open to any address (read-only). |
| GET | `/api/public/catalog` | What the booking engine sells: rooms, packages, transfer prices, deposit, check-in times. |
| GET | `/api/public/availability?checkIn&checkOut` | Free rooms of each type for those dates. |
| GET | `/uploads/...` | Uploaded photos. |

If the API cannot be reached, or a list is empty, the website keeps its built-in content.

## Booking routes (all under `/api`)

| Method | Path | What it does |
|--------|------|--------------|
| POST | `/bookings` | Checks, prices and saves a booking request, then emails the guest and the property. Refused (409) when no room of a type is free. |
| GET | `/bookings/:id` | Returns one booking (without staff notes or history), or 404. |
| POST | `/bookings/send-confirmation` | `{ id }`: retries the confirmation email if it failed. Sends at most once. |
| POST | `/bookings/generate-payment-session` | `{ orderId }`: records the checkout and works out the deposit. **No card is charged.** |
| POST | `/bookings/update-payment-status` | `{ bookingId, paymentId }`: records that the guest finished checkout. **Never marks the booking paid.** |
| POST | `/bookings/send-paid-email` | `{ id }`: checkout email. Sends at most once. |
| POST | `/forms/submit` | Online check-in form. |

## How it protects the data

- **Prices are worked out on the server**, from the catalog in the database. The total sent by the browser is ignored; if it differs, the booking is flagged `priceMismatch`.
- **No double bookings.** Bookings are given physical rooms when they are saved, one at a time, so two guests cannot get the same room for the same nights. This works for room types that have physical rooms set up in the dashboard (Rooms > a room type > Physical rooms). Blocked dates are also respected.
- **Payments are never marked paid without a record.** Payment status comes only from payments staff record (and confirm were received) in the dashboard. There is no online payment gateway yet.
- Every booking is checked: valid dates (not in the past, at most 90 nights), known rooms and packages, room capacity, and the lead guest's email and phone.
- Booking references are random (`HB` plus 12 characters), so links to a booking cannot be guessed.
- Only the website and booking engine may call the booking API (CORS, `CORS_ORIGINS`). Requests are rate-limited, request size is capped, and unknown or `$`-prefixed fields are dropped.
- Uploads are checked by their content, not their name; SVG and scripts are refused.

## Admin dashboard

Open **http://localhost:5000/admin** while the API is running. The files are in the top-level [`admin/`](../admin) folder; see its README for the pages.

### Signing in

The first owner account comes from `.env`:

```powershell
npm run set-admin-password                              # user "admin", random password (printed once)
npm run set-admin-password -- maria "a long password"   # choose your own (12+ characters)
```

After that, staff accounts are managed in the dashboard (Settings > Users). If the owner's password is lost, run the command again with their username: it also resets that password in the database (or creates a new owner account). Restart the API afterwards.

### Roles

| Role | Can |
|------|-----|
| Owner | Everything, including staff users and system settings |
| Manager | Everything except staff users and system settings |
| Reception | Overview, bookings (view and edit), record payments, customers |
| Accountant | Overview, view bookings, payments (view and record), customers, reports |
| Content editor | Overview, rooms, packages, facilities, restaurant, gallery, website content |

Every role can change its own profile and password. The server checks the role on every request, so hidden menu items are not the only protection.

### Security

- Only scrypt hashes of passwords are stored. Passwords set in the dashboard need 8+ characters and must not contain the username.
- Sign-ins are rate-limited; failed and successful sign-ins are written to the activity log.
- The session is an HttpOnly, SameSite=Strict cookie that lasts 12 hours. Changing a password, or disabling a user, signs out their sessions.
- Changes need the dashboard's own request header, so other sites cannot submit them.
- Every change (bookings, payments, catalog, content, users, settings) is in the activity log with who made it. The log keeps two years.
- In production, serve the API over HTTPS (the cookie is then marked Secure).

### Admin routes (all under `/api/admin`)

| Area | Routes |
|------|--------|
| Sign-in and account | `POST /login`, `POST /logout`, `GET/PATCH /me`, `POST /me/password` |
| Users and log | `GET /roles`, `GET/POST /users`, `PATCH/DELETE /users/:id`, `GET /activity` |
| Overview | `GET /stats` |
| Bookings | `GET /bookings`, `GET /bookings/export/:format`, `GET /catalog`, `GET/PATCH /bookings/:id`, `POST /bookings`, `PUT /bookings/:id`, `POST /bookings/quote`, `POST /bookings/:id/quote`, `POST /bookings/:id/assignments`, `POST /bookings/:id/messages`, `GET /bookings/:id/invoice.pdf`, `GET /forms` |
| Payments | `GET /payments`, `GET /payments/outstanding`, `POST /bookings/:id/payments`, `POST /payments/:id/void` |
| Customers | `GET /customers`, `GET /customers/export/:format`, `GET/PATCH /customers/:id` |
| Calendar | `GET /calendar`, `GET /availability`, `POST /blocks`, `DELETE /blocks/:id` |
| Reports | `GET /reports/:type?from&to&group&format` (`revenue`, `bookings`, `occupancy`, `packages`, `customers`, `payments`; `json`, `csv`, `xlsx`, `pdf`) |
| Catalog | `rooms`, `packages`, `services`, `venues`, `menu`, `gallery`: `GET/POST /<name>`, `GET/PATCH/DELETE /<name>/:id`, `POST /<name>/reorder`; physical rooms: `POST /rooms/:id/units`, `PATCH/DELETE /rooms/:id/units/:unitId` |
| Website and settings | `GET/PUT /content`, `GET/PUT /settings`, `POST /uploads` |

## Booking status

`PENDING` → `CONFIRMED` → `CHECKED_IN` → `CHECKED_OUT`, or `CANCELLED` / `REJECTED`. Staff change the status in the dashboard. Payment status (`UNPAID`, `PARTIALLY_PAID`, `DEPOSIT_PAID`, `PAID`, `REFUNDED`) is separate and comes from recorded payments.

## Not built yet

- **Payment gateway.** Checkout records the request but takes no money. To add one, verify payments on the server with the gateway's webhook and save them as payments with `verification: "gateway"`, never from the browser.
- **Email.** Set the `SMTP_*` values in `.env` to send emails. Until then nothing is emailed, and the dashboard's "Open in my email app" button starts each message in your own email program.

## Deploying

- Set `NODE_ENV=production`, set `CORS_ORIGINS` to the live website and booking engine addresses, and set `TRUST_PROXY=1` if the API runs behind a proxy.
- Set `PUBLIC_API_ORIGIN` to the API's public address so image links work.
- Keep `uploads/` (or `UPLOAD_DIR`) on a persistent disk and back it up: uploaded photos are not in the database.
- In the dashboard, set the booking engine address under Settings > System settings.
- Set the API address in the booking engine (`NEXT_PUBLIC_API_URL`) and the website (`VITE_API_URL`).
- In MongoDB Atlas, under **Network Access**, allow the server's IP address.
