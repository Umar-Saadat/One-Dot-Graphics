# One Dot Graphics database

PostgreSQL schema for the printing press ERP. The backend talks to it with parameterized SQL through `pg`. There is no ORM.

## Tables

Users and access: `roles`, `permissions`, `role_permissions`, `users`, `employees`.

Customers and sales: `customers`, `products`, `categories`, `orders`, `order_items`, `quotations`, `quotation_items`, `invoices`, `invoice_items`, `payments`.

Production and stock: `printing_jobs`, `printing_job_materials`, `inventory`, `inventory_transactions`, `suppliers`, `purchases`.

Finance and system: `expenses`, `notifications`, `activity_logs`, `settings`, `document_sequences`.

`database/schema.sql` is version `001_initial_schema`. `database/seed.sql` loads a working print-shop dataset. Passwords are not stored in the seed file. `npm run setup-db` in `backend` hashes them with bcrypt.

## Reset

From the `backend` folder, with `backend/.env` pointing at your PostgreSQL server:

```powershell
npm run setup-db
```

This drops and recreates the `one_dot_graphics` database, applies the schema, loads seed data, and creates:

- Administrator: `admin@onedotgraphics.com` / `Admin@123`
- Staff: `staff@onedotgraphics.com` / `Staff@123`

Change both passwords before anyone else uses the system.
