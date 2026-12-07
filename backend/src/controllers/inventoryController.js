const { query, pool } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { paging, likeTerm, meta, wantsCsv, sendCsv, round2 } = require('../utils/helpers');
const { nextCode } = require('../services/sequences');
const { logActivity, flagLowStock, notify } = require('../services/activity');
const { seesFinance, canExport } = require('../utils/access');

const sorts = {
  name: 'i.name',
  quantity: 'i.quantity',
  purchase_price: 'i.purchase_price',
  created_at: 'i.created_at',
  sku: 'i.sku',
};

const stockStatus = `
  CASE
    WHEN i.quantity <= 0 THEN 'out'
    WHEN i.quantity <= i.min_quantity THEN 'low'
    ELSE 'in'
  END
`;

function hideCost(row) {
  return { ...row, purchase_price: null, stock_value: null, unit_price: row.unit_price == null ? row.unit_price : null };
}

async function listInventory(req, res) {
  if (wantsCsv(req) && !canExport(req.user)) throw httpError(403, 'You do not have permission to export inventory.');
  const page = paging(req.query, sorts, 'i.name');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(i.name ILIKE $${params.length} ESCAPE '\\' OR i.sku ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.categoryId) {
    params.push(req.query.categoryId);
    where.push(`i.category_id = $${params.length}`);
  }
  if (req.query.status === 'out') where.push('i.quantity <= 0');
  if (req.query.status === 'low') where.push('i.quantity > 0 AND i.quantity <= i.min_quantity');
  if (req.query.status === 'in') where.push('i.quantity > i.min_quantity');
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM inventory i ${clause}`, params);
  const limitSql = wantsCsv(req) ? '' : `LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  if (!wantsCsv(req)) params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT i.*, c.name AS category_name, s.name AS supplier_name, ${stockStatus} AS stock_status,
            round(i.quantity * i.purchase_price, 2) AS stock_value
     FROM inventory i
     LEFT JOIN categories c ON c.id = i.category_id
     LEFT JOIN suppliers s ON s.id = i.supplier_id
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     ${limitSql}`,
    params
  );
  const visible = seesFinance(req.user) ? rows : rows.map(hideCost);
  if (wantsCsv(req)) {
    return sendCsv(res, 'inventory.csv', visible.map((row) => ({
      sku: row.sku, name: row.name, category: row.category_name, quantity: row.quantity,
      unit: row.unit, purchase_price: row.purchase_price, supplier: row.supplier_name, status: row.stock_status,
    })));
  }
  res.json({ success: true, data: visible, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function inventoryStats(req, res) {
  const summary = await query(
    `SELECT COUNT(*) AS total_products,
            COALESCE(SUM(quantity * purchase_price), 0) AS stock_value,
            COUNT(*) FILTER (WHERE quantity > 0 AND quantity <= min_quantity) AS low_stock,
            COUNT(*) FILTER (WHERE quantity <= 0) AS out_of_stock,
            COUNT(*) FILTER (WHERE quantity > min_quantity) AS in_stock
     FROM inventory`
  );
  const movement = await query(
    `WITH days AS (
       SELECT gs::date AS day FROM generate_series(CURRENT_DATE - 29, CURRENT_DATE, interval '1 day') gs
     )
     SELECT to_char(d.day, 'Mon DD') AS label, d.day,
            COALESCE(SUM(t.quantity) FILTER (WHERE t.type = 'in'), 0) AS inbound
     FROM days d
     LEFT JOIN inventory_transactions t ON t.created_at::date = d.day
     GROUP BY d.day
     ORDER BY d.day`
  );
  const alerts = await query(
    `SELECT i.id, i.name, i.sku, i.quantity, i.min_quantity, i.unit, ${stockStatus} AS stock_status
     FROM inventory i
     WHERE i.quantity <= i.min_quantity
     ORDER BY i.quantity ASC
     LIMIT 6`
  );
  const sparklines = await query(
    `SELECT d::date AS day, COALESCE(SUM(t.quantity * t.unit_price), 0) AS value
     FROM generate_series(CURRENT_DATE - 6, CURRENT_DATE, interval '1 day') d
     LEFT JOIN inventory_transactions t ON t.created_at::date = d::date AND t.type = 'in'
     GROUP BY d
     ORDER BY d`
  );
  const summaryRow = { ...summary.rows[0] };
  const finance = seesFinance(req.user);
  if (!finance) summaryRow.stock_value = null;
  res.json({
    success: true,
    data: {
      summary: summaryRow,
      movement: movement.rows,
      alerts: alerts.rows,
      sparkline: finance ? sparklines.rows.map((row) => Number(row.value)) : [],
    },
  });
}

async function createItem(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO inventory (name, sku, category_id, unit, quantity, min_quantity, purchase_price, supplier_id, notes)
       VALUES ($1,$2,$3,$4,0,$5,$6,$7,$8) RETURNING *`,
      [req.body.name, req.body.sku.toUpperCase(), req.body.categoryId, req.body.unit, req.body.minQuantity, req.body.purchasePrice, req.body.supplierId, req.body.notes]
    );
    if (Number(req.body.quantity) > 0) {
      await client.query(
        `INSERT INTO inventory_transactions (inventory_id, type, quantity, unit_price, reference, notes, created_by)
         VALUES ($1,'in',$2,$3,'OPENING',$4,$5)`,
        [rows[0].id, req.body.quantity, req.body.purchasePrice, 'Opening stock', req.user.id]
      );
      await client.query('UPDATE inventory SET quantity = $1 WHERE id = $2', [req.body.quantity, rows[0].id]);
      rows[0].quantity = req.body.quantity;
    }
    await flagLowStock(client, rows[0]);
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'inventory', entityId: rows[0].id, details: `${rows[0].name} added to stock` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Stock item added.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateItem(req, res) {
  const { rows } = await query(
    `UPDATE inventory
     SET name=$1, sku=$2, category_id=$3, unit=$4, min_quantity=$5, purchase_price=$6, supplier_id=$7, notes=$8
     WHERE id=$9 RETURNING *`,
    [req.body.name, req.body.sku.toUpperCase(), req.body.categoryId, req.body.unit, req.body.minQuantity, req.body.purchasePrice, req.body.supplierId, req.body.notes, req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Stock item not found.');
  await flagLowStock(pool, rows[0]);
  await logActivity(pool, { userId: req.user.id, action: 'update', module: 'inventory', entityId: rows[0].id, details: `${rows[0].name} updated` });
  res.json({ success: true, message: 'Stock item updated.', data: rows[0] });
}

async function adjustItem(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT * FROM inventory WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!current.rows[0]) throw httpError(404, 'Stock item not found.');
    const item = current.rows[0];
    let next = Number(item.quantity);
    let moved = Number(req.body.quantity);
    if (req.body.type === 'in') next = round2(next + moved);
    if (req.body.type === 'out') {
      if (moved > next) throw httpError(400, 'Cannot remove more than the quantity on hand.');
      next = round2(next - moved);
    }
    if (req.body.type === 'adjustment') {
      moved = round2(Math.abs(Number(req.body.quantity) - next));
      if (moved === 0) throw httpError(400, 'Quantity is already at that level.');
      next = round2(Number(req.body.quantity));
    }
    const { rows } = await client.query('UPDATE inventory SET quantity = $1 WHERE id = $2 RETURNING *', [next, req.params.id]);
    await client.query(
      `INSERT INTO inventory_transactions (inventory_id, type, quantity, unit_price, reference, notes, created_by)
       VALUES ($1,$2,$3,$4,'ADJUST',$5,$6)`,
      [req.params.id, req.body.type === 'adjustment' ? 'adjustment' : req.body.type, moved, item.purchase_price, req.body.notes || 'Stock adjustment', req.user.id]
    );
    await flagLowStock(client, rows[0]);
    await logActivity(client, { userId: req.user.id, action: 'adjust', module: 'inventory', entityId: rows[0].id, details: `${rows[0].name} stock adjusted` });
    await client.query('COMMIT');
    res.json({ success: true, message: 'Stock updated.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function removeItem(req, res) {
  const existing = await query('SELECT id, name FROM inventory WHERE id = $1', [req.params.id]);
  if (!existing.rows[0]) throw httpError(404, 'Stock item not found.');
  await query('DELETE FROM inventory WHERE id = $1', [req.params.id]);
  await logActivity(pool, { userId: req.user.id, action: 'delete', module: 'inventory', entityId: req.params.id, details: `${existing.rows[0].name} removed` });
  res.json({ success: true, message: 'Stock item deleted.' });
}

async function listMovements(req, res) {
  const page = paging(req.query, { created_at: 't.created_at', quantity: 't.quantity' }, 't.created_at');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(i.name ILIKE $${params.length} ESCAPE '\\' OR i.sku ILIKE $${params.length} ESCAPE '\\' OR t.reference ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.type) {
    params.push(req.query.type);
    where.push(`t.type = $${params.length}`);
  }
  if (req.query.inventoryId) {
    params.push(req.query.inventoryId);
    where.push(`t.inventory_id = $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM inventory_transactions t JOIN inventory i ON i.id = t.inventory_id ${clause}`, params);
  params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT t.*, i.name, i.sku, i.unit, u.name AS user_name
     FROM inventory_transactions t
     JOIN inventory i ON i.id = t.inventory_id
     LEFT JOIN users u ON u.id = t.created_by
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function listPurchases(req, res) {
  const page = paging(req.query, { purchase_date: 'p.purchase_date', total: 'p.total', created_at: 'p.created_at' }, 'p.purchase_date');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(p.purchase_no ILIKE $${params.length} ESCAPE '\\' OR i.name ILIKE $${params.length} ESCAPE '\\' OR s.name ILIKE $${params.length} ESCAPE '\\')`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(
    `SELECT COUNT(*) FROM purchases p JOIN inventory i ON i.id = p.inventory_id LEFT JOIN suppliers s ON s.id = p.supplier_id ${clause}`,
    params
  );
  const limitSql = wantsCsv(req) ? '' : `LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  if (!wantsCsv(req)) params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT p.*, i.name AS item_name, i.sku, i.unit, s.name AS supplier_name
     FROM purchases p
     JOIN inventory i ON i.id = p.inventory_id
     LEFT JOIN suppliers s ON s.id = p.supplier_id
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     ${limitSql}`,
    params
  );
  if (wantsCsv(req)) {
    return sendCsv(res, 'purchases.csv', rows.map((row) => ({
      purchase: row.purchase_no, item: row.item_name, supplier: row.supplier_name,
      quantity: row.quantity, unit_price: row.unit_price, total: row.total, date: row.purchase_date,
    })));
  }
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function createPurchase(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const item = await client.query('SELECT * FROM inventory WHERE id = $1 FOR UPDATE', [req.body.inventoryId]);
    if (!item.rows[0]) throw httpError(404, 'Stock item not found.');
    const purchaseNo = await nextCode(client, 'PUR');
    const total = round2(req.body.quantity * req.body.unitPrice);
    const date = req.body.purchaseDate || new Date().toISOString().slice(0, 10);
    const { rows } = await client.query(
      `INSERT INTO purchases (purchase_no, supplier_id, inventory_id, quantity, unit_price, total, purchase_date, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [purchaseNo, req.body.supplierId || item.rows[0].supplier_id, req.body.inventoryId, req.body.quantity, req.body.unitPrice, total, date, req.body.notes, req.user.id]
    );
    const updated = await client.query(
      `UPDATE inventory SET quantity = quantity + $1, purchase_price = $2 WHERE id = $3 RETURNING *`,
      [req.body.quantity, req.body.unitPrice, req.body.inventoryId]
    );
    await client.query(
      `INSERT INTO inventory_transactions (inventory_id, type, quantity, unit_price, reference, notes, created_by)
       VALUES ($1,'in',$2,$3,$4,$5,$6)`,
      [req.body.inventoryId, req.body.quantity, req.body.unitPrice, purchaseNo, req.body.notes || 'Purchase received', req.user.id]
    );
    await notify(client, { title: 'Purchase Added', message: `${purchaseNo} recorded for ${item.rows[0].name}.`, type: 'success' });
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'purchases', entityId: rows[0].id, details: `${purchaseNo} recorded` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Purchase recorded.', data: { ...rows[0], item: updated.rows[0] } });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listSuppliers(req, res) {
  const params = [];
  let where = '';
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where = `WHERE name ILIKE $1 ESCAPE '\\' OR phone ILIKE $1 ESCAPE '\\'`;
  }
  const { rows } = await query(`SELECT * FROM suppliers ${where} ORDER BY name`, params);
  res.json({ success: true, data: rows });
}

async function createSupplier(req, res) {
  const { rows } = await query(
    `INSERT INTO suppliers (name, contact_person, email, phone, address, status)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.body.name, req.body.contactPerson, req.body.email, req.body.phone, req.body.address, req.body.status || 'active']
  );
  res.status(201).json({ success: true, message: 'Supplier added.', data: rows[0] });
}

async function updateSupplier(req, res) {
  const { rows } = await query(
    `UPDATE suppliers SET name=$1, contact_person=$2, email=$3, phone=$4, address=$5, status=$6 WHERE id=$7 RETURNING *`,
    [req.body.name, req.body.contactPerson, req.body.email, req.body.phone, req.body.address, req.body.status || 'active', req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Supplier not found.');
  res.json({ success: true, message: 'Supplier updated.', data: rows[0] });
}

async function removeSupplier(req, res) {
  await query('DELETE FROM suppliers WHERE id = $1', [req.params.id]);
  res.json({ success: true, message: 'Supplier deleted.' });
}

async function listProducts(req, res) {
  const params = [];
  const where = ['1=1'];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(p.name ILIKE $${params.length} ESCAPE '\\' OR p.sku ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.active === 'true') where.push('p.is_active = TRUE');
  const { rows } = await query(
    `SELECT p.*, c.name AS category_name
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     WHERE ${where.join(' AND ')}
     ORDER BY p.name`,
    params
  );
  res.json({ success: true, data: rows });
}

async function createProduct(req, res) {
  const { rows } = await query(
    `INSERT INTO products (name, sku, category_id, unit, sale_price, description, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.body.name, req.body.sku.toUpperCase(), req.body.categoryId, req.body.unit, req.body.salePrice, req.body.description, req.body.isActive !== false]
  );
  await logActivity(pool, { userId: req.user.id, action: 'create', module: 'products', entityId: rows[0].id, details: `Product ${rows[0].name} added` });
  res.status(201).json({ success: true, message: 'Product added.', data: rows[0] });
}

async function updateProduct(req, res) {
  const { rows } = await query(
    `UPDATE products SET name=$1, sku=$2, category_id=$3, unit=$4, sale_price=$5, description=$6, is_active=$7
     WHERE id=$8 RETURNING *`,
    [req.body.name, req.body.sku.toUpperCase(), req.body.categoryId, req.body.unit, req.body.salePrice, req.body.description, req.body.isActive !== false, req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Product not found.');
  res.json({ success: true, message: 'Product updated.', data: rows[0] });
}

async function removeProduct(req, res) {
  const used = await query('SELECT COUNT(*) FROM order_items WHERE product_id = $1', [req.params.id]);
  if (Number(used.rows[0].count) > 0) {
    await query('UPDATE products SET is_active = FALSE WHERE id = $1', [req.params.id]);
    return res.json({ success: true, message: 'Product hidden because it is used on orders.' });
  }
  await query('DELETE FROM products WHERE id = $1', [req.params.id]);
  res.json({ success: true, message: 'Product deleted.' });
}

async function listCategories(req, res) {
  const params = [];
  let where = '';
  if (req.query.type) {
    params.push(req.query.type);
    where = 'WHERE type = $1';
  }
  const { rows } = await query(`SELECT * FROM categories ${where} ORDER BY name`, params);
  res.json({ success: true, data: rows });
}

module.exports = {
  listInventory, inventoryStats, createItem, updateItem, adjustItem, removeItem,
  listMovements, listPurchases, createPurchase,
  listSuppliers, createSupplier, updateSupplier, removeSupplier,
  listProducts, createProduct, updateProduct, removeProduct, listCategories,
};
