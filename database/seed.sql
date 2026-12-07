-- One Dot Graphics ERP seed data.
-- Users are created by backend/src/database/setup.js so passwords are bcrypt hashes.

INSERT INTO roles (name, label, description) VALUES
  ('admin', 'Administrator', 'Full access to every module'),
  ('staff', 'Staff', 'Restricted access to assigned daily work');

INSERT INTO permissions (code, module, action, description) VALUES
  ('dashboard.view', 'dashboard', 'view', 'View the business dashboard'),
  ('customers.view', 'customers', 'view', 'View customers'),
  ('customers.create', 'customers', 'create', 'Add customers'),
  ('customers.update', 'customers', 'update', 'Edit customers'),
  ('customers.delete', 'customers', 'delete', 'Delete customers'),
  ('orders.view', 'orders', 'view', 'View orders'),
  ('orders.create', 'orders', 'create', 'Create orders'),
  ('orders.update', 'orders', 'update', 'Update orders'),
  ('orders.delete', 'orders', 'delete', 'Delete orders'),
  ('jobs.view', 'jobs', 'view', 'View printing jobs'),
  ('jobs.create', 'jobs', 'create', 'Create printing jobs'),
  ('jobs.update', 'jobs', 'update', 'Update printing jobs'),
  ('jobs.delete', 'jobs', 'delete', 'Delete printing jobs'),
  ('inventory.view', 'inventory', 'view', 'View inventory'),
  ('inventory.create', 'inventory', 'create', 'Add stock items'),
  ('inventory.update', 'inventory', 'update', 'Update stock'),
  ('inventory.delete', 'inventory', 'delete', 'Delete stock items'),
  ('purchases.view', 'purchases', 'view', 'View purchases'),
  ('purchases.create', 'purchases', 'create', 'Record purchases'),
  ('quotations.view', 'quotations', 'view', 'View quotations'),
  ('quotations.create', 'quotations', 'create', 'Create quotations'),
  ('quotations.update', 'quotations', 'update', 'Update quotations'),
  ('quotations.delete', 'quotations', 'delete', 'Delete quotations'),
  ('invoices.view', 'invoices', 'view', 'View invoices'),
  ('invoices.create', 'invoices', 'create', 'Create invoices'),
  ('invoices.update', 'invoices', 'update', 'Update invoices'),
  ('invoices.delete', 'invoices', 'delete', 'Delete invoices'),
  ('payments.view', 'payments', 'view', 'View payments'),
  ('payments.create', 'payments', 'create', 'Record payments'),
  ('payments.delete', 'payments', 'delete', 'Delete payments'),
  ('expenses.view', 'expenses', 'view', 'View expenses'),
  ('expenses.create', 'expenses', 'create', 'Record expenses'),
  ('expenses.update', 'expenses', 'update', 'Update expenses'),
  ('expenses.delete', 'expenses', 'delete', 'Delete expenses'),
  ('employees.view', 'employees', 'view', 'View employees'),
  ('employees.create', 'employees', 'create', 'Add employees'),
  ('employees.update', 'employees', 'update', 'Update employees'),
  ('employees.delete', 'employees', 'delete', 'Delete employees'),
  ('users.view', 'users', 'view', 'View users'),
  ('users.create', 'users', 'create', 'Add users'),
  ('users.update', 'users', 'update', 'Update users'),
  ('users.delete', 'users', 'delete', 'Delete users'),
  ('reports.view', 'reports', 'view', 'View reports'),
  ('reports.export', 'reports', 'export', 'Export reports'),
  ('settings.view', 'settings', 'view', 'View settings'),
  ('settings.update', 'settings', 'update', 'Update settings'),
  ('notifications.view', 'notifications', 'view', 'View notifications'),
  ('logs.view', 'logs', 'view', 'View system logs'),
  ('products.manage', 'products', 'manage', 'Manage the product catalog');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.name = 'admin';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
  'dashboard.view',
  'customers.view', 'customers.create', 'customers.update',
  'orders.view', 'orders.update',
  'jobs.view', 'jobs.update',
  'inventory.view',
  'invoices.view', 'invoices.create',
  'payments.create',
  'reports.view',
  'notifications.view'
)
WHERE r.name = 'staff';

INSERT INTO categories (name, type, description) VALUES
  ('Visiting Cards', 'product', 'Business cards and identity print'),
  ('Flex & Banner', 'product', 'Large format flex and banners'),
  ('Number Plates', 'product', 'Reflective number plates'),
  ('Stationery', 'product', 'Letterheads, envelopes and office print'),
  ('Stickers', 'product', 'Labels and sticker sheets'),
  ('Brochures', 'product', 'Flyers, brochures and leaflets'),
  ('Packaging', 'product', 'Boxes and packaging print'),
  ('Paper', 'inventory', 'Paper and board stock'),
  ('Stickers', 'inventory', 'Sticker media'),
  ('Ink', 'inventory', 'Inks and coatings'),
  ('Number Plates', 'inventory', 'Plate sheets'),
  ('Material', 'inventory', 'Vinyl, flex and specialty media'),
  ('Packaging', 'inventory', 'Packing supplies'),
  ('Finishing', 'inventory', 'Lamination and binding supplies');

INSERT INTO settings (key, value) VALUES
  ('company_name', 'One Dot Graphics'),
  ('tagline', 'Design • Print • Grow'),
  ('phone', '+92 300 1234567'),
  ('email', 'hello@onedotgraphics.com'),
  ('address', '24 Press Lane, Gulberg III, Lahore'),
  ('tax_rate', '0'),
  ('currency', 'Rs.'),
  ('invoice_footer', 'Thank you for printing with One Dot Graphics.');

INSERT INTO suppliers (name, contact_person, email, phone, address) VALUES
  ('ABC Paper Co.', 'Imran Sheikh', 'sales@abcpaper.example', '042-111-2201', 'Bund Road, Lahore'),
  ('Sticker Pro', 'Nida Aslam', 'hello@stickerpro.example', '042-111-3344', 'Township, Lahore'),
  ('Ink Supplies', 'Kamran Ali', 'orders@inksupplies.example', '021-111-9090', 'S.I.T.E, Karachi'),
  ('Plate Maker', 'Tariq Mehmood', 'info@platemaker.example', '051-111-4545', 'I-9 Industrial, Islamabad'),
  ('Print Material Co.', 'Sana Javed', 'desk@printmaterial.example', '042-111-7878', 'Kot Lakhpat, Lahore'),
  ('Flex Media House', 'Waqas Butt', 'sales@flexmedia.example', '042-111-6060', 'Raiwind Road, Lahore'),
  ('PackRight', 'Hammad Ali', 'cs@packright.example', '041-111-3030', 'Samundri Road, Faisalabad');

INSERT INTO products (name, sku, category_id, unit, sale_price, description) VALUES
  ('Visiting Cards', 'VC-001', (SELECT id FROM categories WHERE name = 'Visiting Cards' AND type = 'product'), 'Pack', 2500, '350gsm art card, one side or both sides'),
  ('Flex Banner', 'FB-001', (SELECT id FROM categories WHERE name = 'Flex & Banner' AND type = 'product'), 'Sq Ft', 180, 'Front-lit flex banner with hemming'),
  ('Number Plate', 'NP-001', (SELECT id FROM categories WHERE name = 'Number Plates' AND type = 'product'), 'Pcs', 1200, 'Reflective number plate pair'),
  ('Stationery Set', 'ST-001', (SELECT id FROM categories WHERE name = 'Stationery' AND type = 'product'), 'Set', 4750, 'Letterhead, envelopes and compliment slips'),
  ('Sticker Labels', 'SK-001', (SELECT id FROM categories WHERE name = 'Stickers' AND type = 'product'), 'Sheet', 350, 'Die-cut sticker sheet'),
  ('Brochure', 'BR-001', (SELECT id FROM categories WHERE name = 'Brochures' AND type = 'product'), 'Pcs', 45, 'Tri-fold brochure on 170gsm art paper'),
  ('Letterhead', 'LH-001', (SELECT id FROM categories WHERE name = 'Stationery' AND type = 'product'), 'Pack', 3200, 'A4 letterhead, 100 sheets'),
  ('Packaging Box', 'PB-001', (SELECT id FROM categories WHERE name = 'Packaging' AND type = 'product'), 'Pcs', 85, 'Custom printed carton');

INSERT INTO inventory (name, sku, category_id, unit, quantity, min_quantity, purchase_price, supplier_id) VALUES
  ('Printing Paper', 'PP-001', (SELECT id FROM categories WHERE name = 'Paper' AND type = 'inventory'), 'Sheets', 500, 100, 12, (SELECT id FROM suppliers WHERE name = 'ABC Paper Co.')),
  ('Sticker Sheets', 'SS-001', (SELECT id FROM categories WHERE name = 'Stickers' AND type = 'inventory'), 'Sheets', 50, 80, 8, (SELECT id FROM suppliers WHERE name = 'Sticker Pro')),
  ('Black Ink', 'BI-001', (SELECT id FROM categories WHERE name = 'Ink' AND type = 'inventory'), 'Bottle', 200, 40, 450, (SELECT id FROM suppliers WHERE name = 'Ink Supplies')),
  ('Number Plate Sheets', 'NPS-001', (SELECT id FROM categories WHERE name = 'Number Plates' AND type = 'inventory'), 'Sheet', 0, 20, 25, (SELECT id FROM suppliers WHERE name = 'Plate Maker')),
  ('Vinyl Rolls', 'VR-001', (SELECT id FROM categories WHERE name = 'Material' AND type = 'inventory'), 'Roll', 75, 20, 600, (SELECT id FROM suppliers WHERE name = 'Print Material Co.')),
  ('CMYK Ink Set', 'INK-004', (SELECT id FROM categories WHERE name = 'Ink' AND type = 'inventory'), 'Set', 36, 8, 3200, (SELECT id FROM suppliers WHERE name = 'Ink Supplies')),
  ('Banner Flex Roll', 'FX-018', (SELECT id FROM categories WHERE name = 'Material' AND type = 'inventory'), 'Roll', 18, 6, 2800, (SELECT id FROM suppliers WHERE name = 'Flex Media House')),
  ('Lamination Film', 'LM-030', (SELECT id FROM categories WHERE name = 'Finishing' AND type = 'inventory'), 'Roll', 18, 30, 250, (SELECT id FROM suppliers WHERE name = 'Print Material Co.')),
  ('Foam Board', 'FB-025', (SELECT id FROM categories WHERE name = 'Material' AND type = 'inventory'), 'Sheet', 40, 50, 520, (SELECT id FROM suppliers WHERE name = 'ABC Paper Co.')),
  ('Photo Paper', 'PH-040', (SELECT id FROM categories WHERE name = 'Paper' AND type = 'inventory'), 'Sheets', 180, 40, 40, (SELECT id FROM suppliers WHERE name = 'ABC Paper Co.')),
  ('Kraft Paper', 'KP-050', (SELECT id FROM categories WHERE name = 'Paper' AND type = 'inventory'), 'Sheets', 260, 50, 18, (SELECT id FROM suppliers WHERE name = 'ABC Paper Co.')),
  ('Packaging Boxes', 'BX-040', (SELECT id FROM categories WHERE name = 'Packaging' AND type = 'inventory'), 'Pcs', 150, 40, 35, (SELECT id FROM suppliers WHERE name = 'PackRight')),
  ('PVC Sheets', 'PVC-030', (SELECT id FROM categories WHERE name = 'Number Plates' AND type = 'inventory'), 'Sheet', 16, 30, 300, (SELECT id FROM suppliers WHERE name = 'Plate Maker')),
  ('Binding Glue', 'GL-010', (SELECT id FROM categories WHERE name = 'Finishing' AND type = 'inventory'), 'Bottle', 0, 10, 200, (SELECT id FROM suppliers WHERE name = 'PackRight')),
  ('Reflective Vinyl', 'RV-012', (SELECT id FROM categories WHERE name = 'Material' AND type = 'inventory'), 'Roll', 10, 12, 1800, (SELECT id FROM suppliers WHERE name = 'Print Material Co.')),
  ('Envelope Pack', 'EN-020', (SELECT id FROM categories WHERE name = 'Packaging' AND type = 'inventory'), 'Pack', 400, 40, 5, (SELECT id FROM suppliers WHERE name = 'ABC Paper Co.')),
  ('Art Card 300gsm', 'AC-040', (SELECT id FROM categories WHERE name = 'Paper' AND type = 'inventory'), 'Sheets', 220, 40, 22, (SELECT id FROM suppliers WHERE name = 'ABC Paper Co.')),
  ('Spot UV Coating', 'UV-008', (SELECT id FROM categories WHERE name = 'Ink' AND type = 'inventory'), 'Litre', 25, 6, 900, (SELECT id FROM suppliers WHERE name = 'Ink Supplies')),
  ('Cutting Dies', 'CD-006', (SELECT id FROM categories WHERE name = 'Finishing' AND type = 'inventory'), 'Pcs', 15, 4, 1500, (SELECT id FROM suppliers WHERE name = 'Plate Maker')),
  ('Thermal Film', 'TF-010', (SELECT id FROM categories WHERE name = 'Finishing' AND type = 'inventory'), 'Roll', 80, 12, 150, (SELECT id FROM suppliers WHERE name = 'Print Material Co.'));

-- Rebuild quantities from receipts so stock, purchases, and the movement chart agree.
DO $$
DECLARE
  r record;
  slice numeric;
BEGIN
  FOR r IN SELECT id, quantity AS target, purchase_price FROM inventory LOOP
    IF r.target = 0 THEN
      INSERT INTO inventory_transactions (inventory_id, type, quantity, unit_price, reference, notes, created_at) VALUES
        (r.id, 'in', 24, r.purchase_price, 'OPENING', 'Opening receipt', NOW() - interval '24 days'),
        (r.id, 'out', 24, r.purchase_price, 'JOB-USE', 'Used in production', NOW() - interval '6 days');
    ELSE
      slice := round(r.target / 4.0, 2);
      INSERT INTO inventory_transactions (inventory_id, type, quantity, unit_price, reference, notes, created_at) VALUES
        (r.id, 'in', slice, r.purchase_price, 'PURCHASE', 'Supplier delivery', NOW() - interval '26 days'),
        (r.id, 'in', slice, r.purchase_price, 'PURCHASE', 'Supplier delivery', NOW() - interval '18 days'),
        (r.id, 'in', slice, r.purchase_price, 'PURCHASE', 'Supplier delivery', NOW() - interval '11 days'),
        (r.id, 'in', GREATEST(r.target - (slice * 3), 0.01), r.purchase_price, 'PURCHASE', 'Supplier delivery', NOW() - interval '4 days');
    END IF;
  END LOOP;

  UPDATE inventory i
  SET quantity = (
    SELECT COALESCE(SUM(CASE WHEN t.type = 'out' THEN -t.quantity ELSE t.quantity END), 0)
    FROM inventory_transactions t
    WHERE t.inventory_id = i.id
  );
END $$;

INSERT INTO purchases (purchase_no, supplier_id, inventory_id, quantity, unit_price, total, purchase_date, notes, created_at)
SELECT
  'PUR-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(t.id::text, 4, '0'),
  i.supplier_id,
  i.id,
  t.quantity,
  t.unit_price,
  round(t.quantity * t.unit_price, 2),
  t.created_at::date,
  'Stock received',
  t.created_at
FROM inventory_transactions t
JOIN inventory i ON i.id = t.inventory_id
WHERE t.type = 'in';

INSERT INTO customers (customer_code, name, company, email, phone, address, city, notes) VALUES
  ('CUST-0001', 'Ali Raza', 'Ali Traders', 'ali.raza@example.com', '0300-1112233', '12 Mall Road', 'Lahore', 'Prefers matte lamination on cards.'),
  ('CUST-0002', 'Fatima Khan', 'Khan Boutique', 'fatima.khan@example.com', '0321-5550199', '45 Tariq Road', 'Karachi', 'Banner jobs usually need next-day delivery.'),
  ('CUST-0003', 'Usman Tariq', 'Tariq Motors', 'usman.tariq@example.com', '0333-7771212', '8 IJP Road', 'Islamabad', 'Number plates for the showroom fleet.'),
  ('CUST-0004', 'Sara Ahmed', 'Sara Studio', 'sara.ahmed@example.com', '0301-4449088', '19-C Gulberg', 'Lahore', 'Brand colors must be matched from the last sample.'),
  ('CUST-0005', 'Ahmed Khan', 'Khan Packaging', 'ahmed.khan@example.com', '0345-2227788', 'Samundri Road', 'Faisalabad', 'Repeat packaging customer.'),
  ('CUST-0006', 'Hassan Raza', 'HR Prints Reseller', 'hassan.raza@example.com', '0302-6663344', 'Cantt Bazaar', 'Multan', 'Reseller. Confirm artwork before print.'),
  ('CUST-0007', 'Ayesha Malik', 'Malik Events', 'ayesha.malik@example.com', '0311-9090456', 'MM Alam Road', 'Lahore', 'Event backdrops and invitation cards.'),
  ('CUST-0008', 'Bilal Hussain', 'Hussain Foods', 'bilal.hussain@example.com', '0308-1212567', 'Committee Chowk', 'Rawalpindi', 'Menu cards and stickers.'),
  ('CUST-0009', 'Zainab Qureshi', 'ZQ Design', 'zainab.q@example.com', '0331-8080765', 'Clifton Block 5', 'Karachi', 'Often supplies print-ready PDF files.'),
  ('CUST-0010', 'Omar Farooq', 'Farooq School', 'omar.farooq@example.com', '0304-3030456', 'Paris Road', 'Sialkot', 'Prospectus and certificates each term.'),
  ('CUST-0011', 'Hira Siddiqui', 'Siddiqui Clinic', 'hira.s@example.com', '0322-4545890', 'Faisal Town', 'Lahore', 'Prescription pads and folders.'),
  ('CUST-0012', 'Danish Ali', 'DA Retail', 'danish.ali@example.com', '0340-6161789', 'GT Road', 'Gujranwala', 'Price tags and shelf talkers.');

INSERT INTO employees (employee_code, name, email, phone, department, designation, salary, hire_date, status, address) VALUES
  ('EMP-0001', 'Muhammad Hasnain', 'admin@onedotgraphics.com', '0300-1002001', 'Administration', 'Administrator', 0, DATE '2022-03-01', 'active', 'Gulberg III, Lahore'),
  ('EMP-0002', 'Ayesha Noor', 'staff@onedotgraphics.com', '0301-2003002', 'Design', 'Graphic Designer', 85000, DATE '2023-06-12', 'active', 'Johar Town, Lahore'),
  ('EMP-0003', 'Bilal Ahmed', 'bilal.ahmed@onedotgraphics.com', '0321-3004003', 'Printing', 'Machine Operator', 70000, DATE '2023-01-09', 'active', 'Township, Lahore'),
  ('EMP-0004', 'Hina Shah', 'hina.shah@onedotgraphics.com', '0333-4005004', 'Accounts', 'Accountant', 90000, DATE '2022-11-20', 'active', 'Model Town, Lahore'),
  ('EMP-0005', 'Usman Ali', 'usman.ali@onedotgraphics.com', '0345-5006005', 'Finishing', 'Finishing Supervisor', 75000, DATE '2024-02-14', 'active', 'Iqbal Town, Lahore');

-- Historical orders, invoices, and payments for the last 45 days.
DO $$
DECLARE
  d date;
  slot int;
  i int := 0;
  cust_ids int[];
  prod_ids int[];
  prod_names text[];
  prod_prices numeric[];
  cust_count int;
  prod_count int;
  oid int;
  inv_id int;
  pid int;
  qty numeric;
  price numeric;
  line_total numeric;
  cust int;
  h int;
  st text;
  pay_amount numeric;
BEGIN
  SELECT array_agg(id ORDER BY id) INTO cust_ids FROM customers;
  SELECT array_agg(id ORDER BY id), array_agg(name ORDER BY id), array_agg(sale_price ORDER BY id)
    INTO prod_ids, prod_names, prod_prices
  FROM products;

  cust_count := array_length(cust_ids, 1);
  prod_count := array_length(prod_ids, 1);

  FOR d IN
    SELECT gs::date FROM generate_series(CURRENT_DATE - 45, CURRENT_DATE - 1, interval '1 day') gs
  LOOP
    FOR slot IN 1..((abs(hashtext(d::text)) % 2) + 1) LOOP
      i := i + 1;
      h := abs(hashtext(d::text || ':' || slot::text));
      cust := cust_ids[1 + (h % cust_count)];
      pid := 1 + (h % prod_count);
      qty := 1 + (h % 6);
      price := prod_prices[pid];
      line_total := round(qty * price, 2);
      st := 'delivered';
      IF d > CURRENT_DATE - 8 THEN
        st := (ARRAY['pending','confirmed','designing','printing','finishing','ready','delivered'])[1 + (h % 7)];
      END IF;

      INSERT INTO orders (
        order_no, customer_id, status, priority, deadline, design_instructions,
        subtotal, discount, tax_rate, tax, total, created_at
      ) VALUES (
        'ORD-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(i::text, 4, '0'),
        cust,
        st,
        (ARRAY['low','normal','normal','high','urgent'])[1 + (h % 5)],
        d + 5,
        'Keep crop marks and a 3mm bleed. Match the approved sample.',
        line_total, 0, 0, 0, line_total,
        (d + time '09:30') + make_interval(mins => (h % 400))
      ) RETURNING id INTO oid;

      INSERT INTO order_items (order_id, product_id, description, quantity, unit_price, total)
      VALUES (oid, prod_ids[pid], prod_names[pid], qty, price, line_total);

      IF st IN ('delivered', 'ready') THEN
        pay_amount := CASE WHEN h % 7 = 0 THEN round(line_total * 0.45, 2) ELSE line_total END;
        INSERT INTO invoices (
          invoice_no, customer_id, order_id, status, issue_date, due_date,
          subtotal, discount, tax_rate, tax, total, created_at
        ) VALUES (
          'INV-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(i::text, 4, '0'),
          cust, oid,
          CASE WHEN pay_amount >= line_total THEN 'paid' ELSE 'partial' END,
          d, d + 7,
          line_total, 0, 0, 0, line_total,
          (d + time '15:00')
        ) RETURNING id INTO inv_id;

        INSERT INTO payments (
          payment_no, customer_id, invoice_id, amount, method, reference, payment_date, notes, created_at
        ) VALUES (
          'PAY-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(i::text, 4, '0'),
          cust, inv_id, pay_amount,
          CASE WHEN h % 2 = 0 THEN 'bank' ELSE 'cash' END,
          'RCPT-' || lpad(i::text, 4, '0'),
          d,
          'Payment received against invoice',
          (d + time '16:10')
        );
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- Featured jobs so the recent-order list matches the press workflow.
DO $$
DECLARE
  n int;
  year text := to_char(CURRENT_DATE, 'YYYY');
  oid int;
  inv_id int;
  rec record;
BEGIN
  SELECT COALESCE(MAX(split_part(order_no, '-', 3)::int), 0) INTO n FROM orders;

  FOR rec IN
    SELECT * FROM (VALUES
      ('Ali Raza'::text, 'Visiting Cards'::text, 1::numeric, 8500::numeric, 'designing'::text, 'high'::text, interval '30 minutes', 'Use the new logo lockup. Matte lamination on both sides.'::text),
      ('Fatima Khan', 'Flex Banner', 100, 250, 'delivered', 'urgent', interval '90 minutes', 'Front-lit flex, hem and eyelet every 2 feet.'),
      ('Usman Tariq', 'Number Plate', 10, 1200, 'printing', 'urgent', interval '3 hours', 'Reflective white plates for the showroom fleet.'),
      ('Sara Ahmed', 'Stationery Set', 1, 4750, 'pending', 'normal', interval '5 hours', 'Letterhead and envelopes in brand blue.'),
      ('Ahmed Khan', 'Packaging Box', 150, 100, 'pending', 'normal', interval '2 days', 'Kraft boxes with one-color logo.')
    ) AS t(customer_name, product_name, qty, price, status, priority, ago, instructions)
  LOOP
    n := n + 1;
    INSERT INTO orders (
      order_no, customer_id, status, priority, deadline, design_instructions,
      subtotal, discount, tax_rate, tax, total, created_at
    ) VALUES (
      'ORD-' || year || '-' || lpad(n::text, 4, '0'),
      (SELECT id FROM customers WHERE name = rec.customer_name),
      rec.status,
      rec.priority,
      CURRENT_DATE + 3,
      rec.instructions,
      round(rec.qty * rec.price, 2), 0, 0, 0, round(rec.qty * rec.price, 2),
      NOW() - rec.ago
    ) RETURNING id INTO oid;

    INSERT INTO order_items (order_id, product_id, description, quantity, unit_price, total)
    VALUES (
      oid,
      (SELECT id FROM products WHERE name = rec.product_name),
      rec.product_name,
      rec.qty,
      rec.price,
      round(rec.qty * rec.price, 2)
    );

    IF rec.status = 'delivered' THEN
      INSERT INTO invoices (
        invoice_no, customer_id, order_id, status, issue_date, due_date,
        subtotal, discount, tax_rate, tax, total, created_at
      ) VALUES (
        'INV-' || year || '-' || lpad(n::text, 4, '0'),
        (SELECT id FROM customers WHERE name = rec.customer_name),
        oid, 'paid', CURRENT_DATE, CURRENT_DATE + 7,
        round(rec.qty * rec.price, 2), 0, 0, 0, round(rec.qty * rec.price, 2),
        NOW() - rec.ago
      ) RETURNING id INTO inv_id;

      INSERT INTO payments (
        payment_no, customer_id, invoice_id, amount, method, reference, payment_date, notes, created_at
      ) VALUES (
        'PAY-' || year || '-' || lpad(n::text, 4, '0'),
        (SELECT id FROM customers WHERE name = rec.customer_name),
        inv_id,
        round(rec.qty * rec.price, 2),
        'bank',
        'ONLINE-' || n,
        CURRENT_DATE,
        'Paid in full',
        NOW() - rec.ago
      );
    END IF;
  END LOOP;
END $$;

INSERT INTO printing_jobs (
  job_no, order_id, title, description, paper_type, paper_size, colors, quantity,
  machine, employee_id, status, start_date, due_date, specifications, completed_at
)
SELECT
  'JOB-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(row_number() OVER (ORDER BY o.id)::text, 4, '0'),
  o.id,
  oi.description || ' · ' || o.order_no,
  'Production job for ' || c.name,
  CASE WHEN oi.description ILIKE '%flex%' OR oi.description ILIKE '%banner%' THEN 'Front-lit Flex'
       WHEN oi.description ILIKE '%plate%' THEN 'Reflective PVC'
       WHEN oi.description ILIKE '%sticker%' THEN 'Gloss Vinyl'
       ELSE 'Art Paper' END,
  CASE WHEN oi.description ILIKE '%flex%' OR oi.description ILIKE '%banner%' THEN 'Custom'
       WHEN oi.description ILIKE '%plate%' THEN 'Standard Plate'
       ELSE 'A3' END,
  CASE WHEN oi.description ILIKE '%plate%' THEN 'Single Color' ELSE 'Full Color (CMYK)' END,
  oi.quantity,
  (ARRAY['Roland TrueVIS VG3', 'HP Latex 570', 'Konica Minolta AccurioPress', 'Mimaki CJV150'])[1 + (o.id % 4)],
  (SELECT id FROM employees ORDER BY id OFFSET (o.id % 5) LIMIT 1),
  CASE o.status
    WHEN 'printing' THEN 'in_production'
    WHEN 'finishing' THEN 'finishing'
    WHEN 'designing' THEN 'approved'
    WHEN 'delivered' THEN 'completed'
    WHEN 'ready' THEN 'ready'
    WHEN 'cancelled' THEN 'cancelled'
    WHEN 'confirmed' THEN 'pending'
    ELSE 'new'
  END,
  o.created_at::date,
  COALESCE(o.deadline, CURRENT_DATE + 3),
  o.design_instructions,
  CASE WHEN o.status IN ('delivered', 'ready') THEN o.created_at + interval '1 day' ELSE NULL END
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN LATERAL (
  SELECT description, quantity FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1
) oi ON true
WHERE o.status IN ('designing', 'printing', 'finishing', 'ready', 'delivered', 'confirmed')
  AND o.id % 2 = 0;

INSERT INTO quotations (
  quote_no, customer_id, status, valid_until, subtotal, discount, tax_rate, tax, total, notes, created_at
) VALUES
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0001', (SELECT id FROM customers WHERE name = 'Zainab Qureshi'), 'sent', CURRENT_DATE + 10, 18000, 0, 0, 0, 18000, 'Event backdrop and invitation set.', NOW() - interval '3 days'),
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0002', (SELECT id FROM customers WHERE name = 'Omar Farooq'), 'draft', CURRENT_DATE + 15, 32000, 2000, 0, 0, 30000, 'School prospectus, 500 copies.', NOW() - interval '1 day'),
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0003', (SELECT id FROM customers WHERE name = 'Hira Siddiqui'), 'accepted', CURRENT_DATE + 7, 9600, 0, 0, 0, 9600, 'Prescription pads and folders.', NOW() - interval '6 days'),
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0004', (SELECT id FROM customers WHERE name = 'Danish Ali'), 'rejected', CURRENT_DATE - 2, 5400, 0, 0, 0, 5400, 'Shelf talkers. Customer paused the campaign.', NOW() - interval '12 days');

INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, total)
SELECT q.id, p.id, v.description, v.qty, v.price, round(v.qty * v.price, 2)
FROM (VALUES
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0001', 'Flex Banner', 'Backdrop flex 10x8 ft', 80::numeric, 180::numeric),
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0001', 'Visiting Cards', 'Invitation cards', 2, 1800),
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0002', 'Brochure', 'School prospectus', 500, 64),
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0003', 'Letterhead', 'Clinic folders and pads', 3, 3200),
  ('QT-' || to_char(CURRENT_DATE, 'YYYY') || '-0004', 'Sticker Labels', 'Shelf talkers', 12, 450)
) AS v(quote_no, product_name, description, qty, price)
JOIN quotations q ON q.quote_no = v.quote_no
JOIN products p ON p.name = v.product_name;

INSERT INTO expenses (expense_no, category, description, amount, method, expense_date, vendor, created_at)
SELECT
  'EXP-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(gs::text, 4, '0'),
  (ARRAY['Utilities', 'Transport', 'Maintenance', 'Supplies'])[1 + (gs % 4)],
  (ARRAY['Electricity and press utilities', 'Delivery van fuel', 'Machine service', 'Shop supplies'])[1 + (gs % 4)],
  900 + ((gs * 173) % 1800),
  CASE WHEN gs % 2 = 0 THEN 'cash' ELSE 'bank' END,
  (CURRENT_DATE - gs),
  (ARRAY['LESCO', 'City Fuel', 'Press Care', 'Local Mart'])[1 + (gs % 4)],
  (CURRENT_DATE - gs) + time '11:00'
FROM generate_series(1, 36) gs;

INSERT INTO expenses (expense_no, category, description, amount, method, expense_date, vendor) VALUES
  ('EXP-' || to_char(CURRENT_DATE, 'YYYY') || '-0101', 'Rent', 'Press floor rent', 85000, 'bank', (CURRENT_DATE - 50), 'Gulberg Properties'),
  ('EXP-' || to_char(CURRENT_DATE, 'YYYY') || '-0102', 'Rent', 'Press floor rent', 85000, 'bank', (CURRENT_DATE - 80), 'Gulberg Properties'),
  ('EXP-' || to_char(CURRENT_DATE, 'YYYY') || '-0103', 'Salaries', 'Monthly staff salaries', 320000, 'bank', (CURRENT_DATE - 50), 'One Dot Graphics Payroll'),
  ('EXP-' || to_char(CURRENT_DATE, 'YYYY') || '-0104', 'Salaries', 'Monthly staff salaries', 320000, 'bank', (CURRENT_DATE - 80), 'One Dot Graphics Payroll');

INSERT INTO notifications (title, message, type, is_read, created_at) VALUES
  ('Low Stock Alert', 'Sticker Sheets are running low. Minimum stock is 80 sheets.', 'warning', false, NOW() - interval '2 minutes'),
  ('Order Completed', 'Order for Fatima Khan has been delivered.', 'success', false, NOW() - interval '15 minutes'),
  ('Stock Update', 'Printing Paper stock was updated after the latest receipt.', 'info', false, NOW() - interval '10 minutes'),
  ('New Order Received', 'A new visiting card order was booked for Ali Raza.', 'info', false, NOW() - interval '35 minutes'),
  ('Production Due', 'Number plate job for Usman Tariq is on the printer.', 'alert', false, NOW() - interval '2 hours'),
  ('Purchase Added', 'A new stock purchase was recorded.', 'success', true, NOW() - interval '1 hour'),
  ('Low Stock Alert', 'PVC Sheets are below the minimum level.', 'warning', true, NOW() - interval '5 hours'),
  ('Payment Received', 'Flex banner invoice for Fatima Khan was paid in full.', 'success', true, NOW() - interval '80 minutes');

INSERT INTO activity_logs (action, module, entity_id, details, created_at)
SELECT
  'seed',
  'system',
  NULL,
  'Opening books loaded for One Dot Graphics',
  NOW() - interval '2 days';

INSERT INTO activity_logs (user_id, action, module, entity_id, details, created_at)
SELECT NULL, 'create', 'orders', o.id::text, 'Order ' || o.order_no || ' booked', o.created_at
FROM orders o
ORDER BY o.created_at DESC
LIMIT 8;
