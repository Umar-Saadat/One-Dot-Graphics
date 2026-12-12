# One Dot Graphics ERP

Printing press management system for customers, orders, production jobs, inventory, quotations, invoices, payments, expenses, employees, and reports.

The interface is a light-first enterprise workspace with a navy sidebar, blue actions, and a dark theme on the sun/moon control. Administrators see business analytics. Staff see only their assigned jobs and the modules their role allows. Company revenue, profit, expenses, and salaries are enforced in the API, not only hidden in the browser.

## Stack

- Frontend: React, Vite, Tailwind CSS, React Router, Axios, React Hook Form, Zod, Recharts, Framer Motion, Lucide
- Backend: Node.js, Express, JWT, bcrypt, Zod, Helmet, rate-limited login
- Database: PostgreSQL with parameterized SQL through `pg`

## Setup on Windows

PostgreSQL must already be running. Copy the environment examples and set your own database password:

```powershell
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

`backend/.env` needs `DATABASE_URL`, `JWT_SECRET`, and `CLIENT_ORIGIN`.

Install dependencies and create the database:

```powershell
npm install --prefix backend
npm install --prefix frontend
npm run setup-db --prefix backend
```

`setup-db` drops and recreates the `one_dot_graphics` database, applies `database/schema.sql`, loads `database/seed.sql`, and creates the first accounts with bcrypt hashes.

Start the API and the web app in two terminals:

```powershell
npm run dev --prefix backend
npm run dev --prefix frontend
```

Open http://localhost:5173

The API applies `database` migration `002_upgrade` on startup. That migration keeps existing rows, maps older production statuses, and flags the current sample rows as demo data. Do not run `setup-db` once real books have been entered. It drops the database.

Demo accounts are for local demonstration only. They are not shown on the login screen. Change them before anyone else uses the system, and set the `demo_mode` setting to `false` when real records begin.

- Super Admin: `superadmin@onedotgraphics.com` / `Super@123`
- Administrator: `admin@onedotgraphics.com` / `Admin@123`
- Staff: `staff@onedotgraphics.com` / `Staff@123`

Staff can see their own dashboard, customers, orders, assigned jobs, inventory quantities, and operational reports. They cannot open expenses, profit, user administration, salaries, or financial exports. Administrators can manage users, permissions, finance, and settings.

Replace only the sample rows with:

```powershell
npm run reset-demo --prefix backend -- --confirm
```

That command refuses to run unless `demo_mode` is `true`. It deletes rows flagged `is_demo` and reloads the sample seed. Rows created later, with `is_demo = false`, are kept. If one of those live rows still points at a demo customer or product, the reset rolls back and changes nothing.

## Exports

Reports support CSV, Excel, and PDF for an account that can export:

`GET /api/reports/sales?from=2026-12-01&to=2026-12-31&format=pdf`

`format` may be `csv`, `xlsx`, or `pdf`. The same buttons are on Reports & Analytics. An invoice PDF is `GET /api/invoices/:id/pdf`. Print uses the browser print dialog. Staff cannot download financial reports by calling these URLs directly.

## Environment

| Variable | Where | Purpose |
| --- | --- | --- |
| `PORT` | backend | API port, default 5000 |
| `DATABASE_URL` | backend | Supabase Session pooler URI, or a local PostgreSQL URI |
| `JWT_SECRET` | backend | Signing key for access tokens. Use a new long random value for the client |
| `JWT_EXPIRES_IN` | backend | Token lifetime, default `8h` |
| `CLIENT_ORIGIN` | backend | Site address allowed by the API, for example `https://your-app.vercel.app` |
| `ADMIN_NAME` | bootstrap only | Name of the first real administrator |
| `ADMIN_EMAIL` | bootstrap only | Email the client uses to log in |
| `ADMIN_PASSWORD` | bootstrap only | First password, at least 8 characters. Not stored in the project |
| `VITE_API_URL` | frontend | Keep this as `/api` so the live site calls its own API |

`.env` files are gitignored. Do not commit database passwords or the JWT secret.

## Database

See `database/README.md` for the table list. Financial writes (payments, purchases, invoices, and stock used by a completed job) run inside SQL transactions. Document numbers come from `document_sequences`, so invoice, order, quote, payment, and job numbers stay unique.

## Deploy for a client on Vercel

The live site uses Supabase as the PostgreSQL database. The browser never connects to Supabase. It talks to this project's API, and the API uses `DATABASE_URL`.

Do not run `setup-db` against Supabase. That command deletes a database and loads the local sample shop. The client command is `bootstrap`. It creates empty tables, roles, and one administrator. It does not create customers, products, stock, orders, invoices, or the demo accounts.

1. Create a free Supabase project in the Singapore region. In Project Settings, Database, copy the **Session pooler** URI. It uses port `5432` and a host ending in `pooler.supabase.com`. If the database password contains `@`, `#`, or `%`, encode those characters in the URI.
2. Create a free Vercel account.
3. In PowerShell, from this project folder, prepare the empty cloud database. Replace the three values. Do not commit them.

```powershell
$env:DATABASE_URL="postgresql://postgres.PROJECT:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres"
$env:ADMIN_NAME="Owner Name"
$env:ADMIN_EMAIL="owner@the-client-domain.com"
$env:ADMIN_PASSWORD="a-private-password"
npm run bootstrap --prefix backend
```

The command should print `demo_mode` as `false` and zero customers, orders, and invoices.
4. Install the Vercel command and deploy from this same folder:

```powershell
npm install -g vercel
vercel login
vercel
```

Accept the defaults, then set the production environment in the Vercel project settings, or with:

```powershell
vercel env add DATABASE_URL production
vercel env add JWT_SECRET production
vercel env add CLIENT_ORIGIN production
```

`CLIENT_ORIGIN` is the `https://` address Vercel gives the project. `JWT_SECRET` must be a long random string, different from the local one. Do not add `ADMIN_PASSWORD` to Vercel. The administrator is created only by bootstrap.
5. Deploy again so the site is built with those variables:

```powershell
vercel --prod
```

Open the Vercel address. The login page appears with no sample records. Sign in with the administrator email and password from step 3, then change that password in the profile screen and enter the real company phone and email in Settings.

Later updates are `vercel --prod` from this folder. Run bootstrap again only if you are pointing at a new empty Supabase project. A second run will not delete business records and will not replace an existing login.
