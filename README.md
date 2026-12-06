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
| `DATABASE_URL` | backend | PostgreSQL connection string |
| `JWT_SECRET` | backend | Signing key for access tokens |
| `JWT_EXPIRES_IN` | backend | Token lifetime, default `8h` |
| `CLIENT_ORIGIN` | backend | Allowed frontend origin for CORS |
| `VITE_API_URL` | frontend | API base. `/api` uses the Vite dev proxy |

`.env` files are gitignored. Do not commit database passwords or the JWT secret.

## Database

See `database/README.md` for the table list. Financial writes (payments, purchases, invoices, and stock used by a completed job) run inside SQL transactions. Document numbers come from `document_sequences`, so invoice, order, quote, payment, and job numbers stay unique.
