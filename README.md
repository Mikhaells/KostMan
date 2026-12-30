# KosMan — Boarding House & Rental Management System

Complete MVP v1.0 implementation according to [PRD.md](./PRD.md). The entire application (UI + API + database) lives at the root of this repo and can be deployed for free to **Vercel Hobby + Neon** without a credit card.

## Architecture

```
.
├── app/
│   ├── [[...slug]]/          SPA shell (all UI routes)
│   ├── api/v1/[...path]/     dispatcher for ~72 API endpoints
│   ├── api/cron/[job]/       scheduled jobs (Vercel Cron)
│   ├── app-entry.tsx         dynamic import of the SPA (ssr: false)
│   └── spa.tsx               QueryClient + BrowserRouter + App
├── db/schema.sql             idempotent Postgres schema (source)
├── lib/server/               config, db, JWT, crypto, HTTP, PDF, notifications, embedded schema
├── lib/services/             business logic (ported from Go)
├── src/                      React UI (reused from the Vite version)
├── public/                   static assets
├── .env.example              example environment
├── vercel.json               daily & monthly cron schedules
└── PRD.md                    product document
```

The UI and API are on the **same origin**: `/api/v1/...`. The response envelope remains compatible:

```json
{ "success": true, "message": "OK", "data": {...}, "meta": {...} }
{ "success": false, "message": "Error message", "error": "Error message", "code": "BAD_REQUEST" }
```

## Prerequisites

- Node.js 20+ and npm
- PostgreSQL 15+ (local) **or** a free Neon account for production

No Go, Docker, or credit card is required to run this application.

## Running locally

```bash
cp .env.example .env.local      # adjust DATABASE_URL if needed
npm install
npm run dev                     # http://localhost:3000
```

Default local `DATABASE_URL`: `postgres://postgres:password@127.0.0.1:5432/kosman?sslmode=disable`.

The schema and sample data are created **automatically on the first request** (migration with advisory lock, idempotent seed). Seeding is skipped when the `users` table already contains data, so it does not overwrite a database already in use. The schema is also embedded in `lib/server/schema.ts` so it keeps working on Vercel's read-only serverless filesystem.

Seed logins (all passwords are `Admin123`):

| Role | Email |
| :--- | :--- |
| Owner | `owner@kosman.id` |
| Manager | `manager@kosman.id` |
| Tenant | `penyewa1@kosman.id`, `penyewa2@kosman.id`, `penyewa3@kosman.id` |

> **Change the seed passwords immediately** before using the app with real data.

Other commands:

```bash
npm run typecheck               # tsc --noEmit
npm run build                   # next build
npm start                       # run the production build on :3000
```

> The scripts in `package.json` invoke binaries explicitly through `node ./node_modules/...`. This avoids npm's `.cmd` shim issue on Windows when the folder path contains an `&` character (such as `Sistem Manajemen Kos & Kontrakan`).

## Free deploy: Vercel Hobby + Neon

> A full step-by-step guide is available in [DEPLOY.md](./DEPLOY.md).

### 1. Neon (database, free with no card)

1. Sign up at <https://neon.com>, create a project and database.
2. Copy the pooled connection string with `sslmode=require`, for example:
   `postgres://<user>:<pass>@<host-pooler>/<db>?sslmode=require`
3. No manual migration is needed — the app creates the schema + seed automatically on the first request.

### 2. Vercel

1. Push the repo to GitHub (`Mikhaells/KostMan`).
2. <https://vercel.com/new> → **Import Project** → select the repo.
3. **Root Directory = `.` (leave empty)** because the app is already at the root. The framework is detected as Next.js; build command `npm run build`, output `.next`.
4. Fill in **Environment Variables** (Production + Preview):

| Variable | Value |
| :--- | :--- |
| `DATABASE_URL` | Neon connection string above |
| `APP_URL` | `https://<project-name>.vercel.app` (or custom domain) |
| `JWT_SECRET` | random string ≥ 32 characters |
| `JWT_REFRESH_SECRET` | different random string ≥ 32 characters |
| `ENCRYPTION_KEY` | third random string ≥ 32 characters |
| `CRON_SECRET` | random string to secure the cron endpoint |
| `SMTP_FROM` | `KosMan <noreply@your-domain.com>` (optional) |
| `RESEND_API_KEY` | Resend API key (optional) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name (optional) |
| `CLOUDINARY_UPLOAD_PRESET` | unsigned upload preset (optional) |

   Generate a random secret in PowerShell:

   ```powershell
   -join ((1..64) | ForEach-Object { '{0:x2}' -f (Get-Random -Max 256) })
   ```

5. Deploy. Open the Vercel URL, log in with `owner@kosman.id` / `Admin123`, then **change the password**.

### 3. Email & upload (optional, still free)

- **Resend** (<https://resend.com>): uses the HTTPS API, suitable for serverless. Without `RESEND_API_KEY`, emails are not sent, but the entire app flow still works.
- **Cloudinary** (<https://cloudinary.com>): create an *unsigned upload preset*. Without this, uploads are stored as **data URLs** in the database so they still work on a read-only serverless filesystem (mind the data URL size limit).
- Upload size is limited by `MAX_UPLOAD_MB` (default 5 MB).

### 4. Cron / auto-billing

`vercel.json` registers two scheduled jobs via **Vercel Schedules** (formerly Cron Jobs, available on all plans including Hobby):

| Schedule (UTC) | Endpoint | Task |
| :--- | :--- | :--- |
| `0 0 * * *` | `/api/cron/daily` | mark overdue invoices + late fees, finalize expired contracts, H-3 reminders, H-7 contract notifications |
| `0 0 1 * *` | `/api/cron/monthly` | generate monthly invoices for active contracts |

Vercel sends `Authorization: Bearer <CRON_SECRET>`; the endpoint rejects unauthorized requests. For manual testing:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<project-name>.vercel.app/api/cron/daily
```

The **Generate tagihan** button on the Tagihan page also calls the same monthly function manually.

### Keterbatasan tier gratis

- Vercel Hobby and Neon Free do not require a credit card for personal use.
- Vercel Functions can cold-start for a few seconds after being idle; Neon compute also suspends after being idle (wakes in < 1 second).
- Resend free typically limits the number of emails per day; Cloudinary free has storage/bandwidth quotas.
- Neon Free: 1 GB storage and 100 CU-hours per month.

## Available modules

| Module | Key features |
| :--- | :--- |
| Auth & RBAC | registration, login, refresh token rotation, password reset, lockout after 5 failed attempts, user management |
| Properties | CRUD, soft delete + restore, photos, facilities, status |
| Rooms | CRUD, pricing (snapshot in contract), status, unique room number per property |
| Tenants | CRUD, AES-256-GCM encrypted NIK, mandatory KTP, portal account, rental history |
| Contracts | auto-generated numbers, renewal, termination, PDF |
| Invoices | automatic & manual invoices, additional items, late fees, void, PDF, overdue cron |
| Payments | transfer proof, verify/reject, partial payment, manual cash |
| Tickets | tenant complaints, priority, status, resolution, notifications |
| Dashboard & reports | KPIs, 6-month chart, occupancy, 5 reports, XLSX/PDF export |
| Notifications | in-app + badge, email via Resend |
| Settings | bank accounts, late fee rules, templates, reminders, branding |

## API

All endpoints are under the `/api/v1` prefix (same-origin). The list of endpoints can be seen in the dispatcher at [`app/api/v1/[...path]/route.ts`](./app/api/v1/[...path]/route.ts).

Access rights summary:

- **Public**: register, login, refresh, forgot/reset password.
- **Authenticated**: profile, notifications, tenant personal data, own invoices & contracts, tickets, upload.
- **Owner/Manager/Super Admin**: rooms, tenants, contracts, invoices, payments, tickets.
- **Owner/Super Admin**: properties, users, dashboard, reports, settings.

Tenants only see their own invoices/contracts/tickets (scoped in the service layer, not only in the UI).

## Security

- Passwords use bcrypt cost 12; JWT access (default 24 hours) + refresh (7 days) with rotation.
- Accounts are locked for 15 minutes after 5 failed login attempts.
- RBAC `super_admin` / `owner` / `manager` / `tenant` is checked in both the dispatcher **and** the service layer.
- NIK is encrypted at rest with AES-256-GCM; the NIK hash is not sent to the client.
- Parameterized queries, CORS, upload size limits, cron endpoints protected by a secret.

## Notes

- Port `3000` is used by Next.js; port `8081` was previously used by the Go/httpd backend (the legacy folder has been removed).
- The UI remains in Indonesian and responsive; all old pages are reused without a rewrite.
- Uploaded data URLs are stored in text columns; for production with many images, it is better to enable Cloudinary.
- Idempotent migrations: `db/schema.sql` is safe to run repeatedly.
