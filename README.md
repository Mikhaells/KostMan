# KosMan — Boarding House & Rental Management System

Complete MVP v1.0 implementation per [PRD.md](./PRD.md). The entire application (UI + API + database) lives at the root of this repo and can be deployed for free to **Vercel Hobby + Neon** without a credit card.

## Architecture

```
.
├── app/
│   ├── [[...slug]]/          SPA shell (all UI routes)
│   ├── api/v1/[...path]/     dispatcher for ~72 API endpoints
│   ├── api/cron/[job]/       scheduled jobs (Vercel Cron)
│   ├── app-entry.tsx         dynamic import of SPA (ssr: false)
│   └── spa.tsx               QueryClient + BrowserRouter + App
├── db/schema.sql             idempotent Postgres schema (source)
├── lib/server/               config, db, JWT, crypto, HTTP, PDF, notifications, embedded schema
├── lib/services/             business logic (ported from Go)
├── src/                      React UI (reused from the Vite version)
├── public/                   static assets
├── .env.example              environment example
├── vercel.json               daily & monthly cron schedules
└── PRD.md                    product document
```

The UI and API share **one origin**: `/api/v1/...`. The response envelope remains compatible:

```json
{ "success": true, "message": "OK", "data": {...}, "meta": {...} }
{ "success": false, "message": "Error message", "error": "Error message", "code": "BAD_REQUEST" }
```

## Prerequisites

- Node.js 20+ and npm
- PostgreSQL 15+ (local) **or** a free Neon account for production

No Go, Docker, or credit card required to run this application.

## Running locally

```bash
cp .env.example .env.local      # adjust DATABASE_URL if needed
npm install
npm run dev                     # http://localhost:3000
```

Default local `DATABASE_URL`: `postgres://postgres:password@127.0.0.1:5432/kosman?sslmode=disable`.

The schema and sample data are created **automatically on the first request** (migration with advisory lock, idempotent seed). Seeding is skipped if the `users` table already contains data, so it won't overwrite an existing database. The schema is also embedded in `lib/server/schema.ts` so it keeps working on Vercel's read-only serverless filesystem.

Seed logins (all passwords `Admin123`):

| Role | Email |
| :--- | :--- |
| Owner | `owner@kosman.id` |
| Manager | `manager@kosman.id` |
| Tenant | `penyewa1@kosman.id`, `penyewa2@kosman.id`, `penyewa3@kosman.id` |

> **Change the seed passwords immediately** before using with real data.

Other commands:

```bash
npm run typecheck               # tsc --noEmit
npm run build                   # next build
npm start                       # run the production build on :3000
```

> Scripts in `package.json` invoke binaries explicitly via `node ./node_modules/...`. This avoids npm `.cmd` shim issues on Windows when the folder path contains an `&` character (such as `Sistem Manajemen Kos & Kontrakan`).

## Free deployment: Vercel Hobby + Neon

> The full step-by-step guide is in [DEPLOY.md](./DEPLOY.md).

### 1. Neon (free database, no credit card)

1. Sign up at <https://neon.com>, create a project and database.
2. Copy the pooled connection string with `sslmode=require`, for example:
   `postgres://<user>:<pass>@<host-pooler>/<db>?sslmode=require`
3. No manual migrations needed — the app creates the schema + seed automatically on the first request.

### 2. Vercel

1. Push the repo to GitHub (`Mikhaells/KostMan`).
2. <https://vercel.com/new> → **Import Project** → select the repo.
3. **Root Directory = `.` (leave empty)** because the app is already at the root. Framework is auto-detected as Next.js; build command `npm run build`, output `.next`.
4. Fill in **Environment Variables** (Production + Preview):

| Variable | Value |
| :--- | :--- |
| `DATABASE_URL` | Neon connection string above |
| `APP_URL` | `https://<project-name>.vercel.app` (or a custom domain) |
| `JWT_SECRET` | random string ≥ 32 characters |
| `JWT_REFRESH_SECRET` | a different random string ≥ 32 characters |
| `ENCRYPTION_KEY` | a third random string ≥ 32 characters |
| `CRON_SECRET` | random string to secure the cron endpoints |
| `SMTP_FROM` | `KosMan <noreply@your-domain.com>` (optional) |
| `RESEND_API_KEY` | Resend API key (optional) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name (optional) |
| `CLOUDINARY_UPLOAD_PRESET` | unsigned upload preset (optional) |

   Generate a random secret in PowerShell:

   ```powershell
   -join ((1..64) | ForEach-Object { '{0:x2}' -f (Get-Random -Max 256) })
   ```

5. Deploy. Open the Vercel URL, log in with `owner@kosman.id` / `Admin123`, then **change the password**.

### 3. Email & uploads (optional, still free)

- **Resend** (<https://resend.com>): uses an HTTPS API, serverless-friendly. Without `RESEND_API_KEY`, emails are not sent but every other app flow keeps working.
- **Cloudinary** (<https://cloudinary.com>): create an *unsigned upload preset*. Without it, uploads are stored as **data URLs** in the database so everything still works on a read-only serverless filesystem (mind data URL size limits).
- Upload size is limited by `MAX_UPLOAD_MB` (default 5 MB).

### 4. Cron / auto-billing

`vercel.json` registers two scheduled jobs via **Vercel Schedules** (formerly Cron Jobs, available on all plans including Hobby):

| Schedule (UTC) | Endpoint | Task |
| :--- | :--- | :--- |
| `0 0 * * *` | `/api/cron/daily` | mark overdue invoices + late fees, finalize expired contracts, H-3 reminders, H-7 contract notifications |
| `0 0 1 * *` | `/api/cron/monthly` | generate monthly invoices for active contracts |

Vercel sends `Authorization: Bearer <CRON_SECRET>`; the endpoint rejects requests without authorization. For a manual test:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<project-name>.vercel.app/api/cron/daily
```

The **Generate invoices** button on the Invoices page also calls the same monthly function manually.

### Free tier limitations

- Vercel Hobby and Neon Free don't require a credit card for personal use.
- Vercel Functions can cold start for a few seconds after being idle; Neon compute also suspends after idle (wakes in < 1 second).
- Resend free typically limits the number of emails per day; Cloudinary free has storage/bandwidth quotas.
- Neon Free: 1 GB storage and 100 CU-hours per month.

## Available modules

| Module | Key features |
| :--- | :--- |
| Auth & RBAC | register, login, refresh token rotation, password reset, lockout after 5 failed attempts, user management |
| Properties | CRUD, soft delete + restore, photos, facilities, status |
| Rooms | CRUD, pricing (snapshot in contracts), status, unique room number per property |
| Tenants | CRUD, AES-256-GCM encrypted NIK, required KTP photo, portal account, rental history |
| Contracts | auto-generated numbers, renewal, termination, PDF |
| Invoices | automatic & manual invoices, additional items, late fees, void, PDF, overdue cron |
| Payments | transfer proof, verify/reject, partial payment, manual cash |
| Tickets | tenant complaints, priority, status, resolution, notifications |
| Dashboard & reports | KPIs, 6-month charts, occupancy, 5 reports, XLSX/PDF export |
| Notifications | in-app + badge, email via Resend |
| Settings | bank accounts, late fee rules, templates, reminders, branding |

## API

All endpoints live under the `/api/v1` prefix (same-origin). The endpoint list can be found in the dispatcher at [`app/api/v1/[...path]/route.ts`](./app/api/v1/[...path]/route.ts).

Access summary:

- **Public**: register, login, refresh, forgot/reset password.
- **Authenticated**: profile, notifications, tenant personal data, own invoices & contracts, tickets, upload.
- **Owner/Manager/Super Admin**: rooms, tenants, contracts, invoices, payments, tickets.
- **Owner/Super Admin**: properties, users, dashboard, reports, settings.

Tenants can only see their own invoices/contracts/tickets (scoped in the service layer, not just the UI).

## Security

- Passwords hashed with bcrypt cost 12; JWT access (default 24 hours) + refresh (7 days) with rotation.
- Account is locked for 15 minutes after 5 failed login attempts.
- RBAC for `super_admin` / `owner` / `manager` / `tenant` is enforced in the dispatcher **and** the services.
- NIK is encrypted at rest with AES-256-GCM; the NIK hash is not sent to the client.
- Parameterized queries, CORS, upload size limit, cron endpoints protected by a secret.

## Notes

- Port `3000` is used by Next.js; port `8081` was previously used by the Go/httpd backend (the legacy folder has been removed).
- The UI remains in Indonesian and responsive; all legacy pages are reused without a rewrite.
- Uploaded data URLs are stored in text columns; for production with many images, enabling Cloudinary is recommended.
- Idempotent migrations: `db/schema.sql` is safe to run repeatedly.
