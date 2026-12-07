const { query, pool } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { paging, likeTerm, meta } = require('../utils/helpers');
const { nextCode } = require('../services/sequences');
const { logActivity, flagLowStock } = require('../services/activity');
const { isPrivileged } = require('../utils/access');

const JOB_STATUSES = ['new', 'pending', 'approved', 'in_production', 'quality_check', 'finishing', 'ready', 'completed', 'cancelled'];

async function ownJobEmployeeId(user) {
  if (isPrivileged(user) || user.permissions.includes('jobs.create')) return null;
  const { rows } = await query('SELECT id FROM employees WHERE user_id = $1', [user.id]);
  return rows[0]?.id || 0;
}

async function assertOwnJob(user, job) {
  const ownId = await ownJobEmployeeId(user);
  if (ownId === null) return;
  if (Number(job.employee_id) !== Number(ownId)) throw httpError(403, 'This job is not assigned to you.');
}

const sorts = {
  created_at: 'j.created_at',
  due_date: 'j.due_date',
  status: 'j.status',
  job_no: 'j.job_no',
};

async function deductMaterials(client, jobId, userId) {
  const materials = await client.query(
    `SELECT m.inventory_id, m.quantity, i.name, i.quantity AS on_hand, i.min_quantity, i.purchase_price
     FROM printing_job_materials m
     JOIN inventory i ON i.id = m.inventory_id
     WHERE m.job_id = $1
     FOR UPDATE OF i`,
    [jobId]
  );
  for (const material of materials.rows) {
    if (Number(material.on_hand) < Number(material.quantity)) {
      throw httpError(400, `${material.name} does not have enough stock for this job.`);
    }
  }
  for (const material of materials.rows) {
    const updated = await client.query(
      `UPDATE inventory SET quantity = quantity - $1 WHERE id = $2 RETURNING id, name, quantity, min_quantity`,
      [material.quantity, material.inventory_id]
    );
    await client.query(
      `INSERT INTO inventory_transactions (inventory_id, type, quantity, unit_price, reference, notes, created_by)
       VALUES ($1, 'out', $2, $3, $4, $5, $6)`,
      [material.inventory_id, material.quantity, material.purchase_price, `JOB-${jobId}`, 'Used by a printing job', userId]
    );
    await flagLowStock(client, updated.rows[0]);
  }
  return materials.rows.length;
}

async function saveMaterials(client, jobId, materials) {
  await client.query('DELETE FROM printing_job_materials WHERE job_id = $1', [jobId]);
  for (const material of materials || []) {
    await client.query(
      `INSERT INTO printing_job_materials (job_id, inventory_id, quantity) VALUES ($1,$2,$3)`,
      [jobId, material.inventoryId, material.quantity]
    );
  }
}

async function listJobs(req, res) {
  const page = paging(req.query, sorts, 'j.created_at');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(j.job_no ILIKE $${params.length} ESCAPE '\\' OR j.title ILIKE $${params.length} ESCAPE '\\' OR c.name ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.status) {
    params.push(req.query.status);
    where.push(`j.status = $${params.length}`);
  }
  if (req.query.employeeId) {
    params.push(req.query.employeeId);
    where.push(`j.employee_id = $${params.length}`);
  }
  const ownId = await ownJobEmployeeId(req.user);
  if (ownId !== null) {
    params.push(ownId);
    where.push(`j.employee_id = $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(
    `SELECT COUNT(*) FROM printing_jobs j
     LEFT JOIN orders o ON o.id = j.order_id
     LEFT JOIN customers c ON c.id = o.customer_id
     ${clause}`,
    params
  );
  params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT j.*, e.name AS employee_name, o.order_no, c.name AS customer_name
     FROM printing_jobs j
     LEFT JOIN employees e ON e.id = j.employee_id
     LEFT JOIN orders o ON o.id = j.order_id
     LEFT JOIN customers c ON c.id = o.customer_id
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function getJob(req, res) {
  const { rows } = await query(
    `SELECT j.*, e.name AS employee_name, o.order_no, c.name AS customer_name
     FROM printing_jobs j
     LEFT JOIN employees e ON e.id = j.employee_id
     LEFT JOIN orders o ON o.id = j.order_id
     LEFT JOIN customers c ON c.id = o.customer_id
     WHERE j.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Printing job not found.');
  await assertOwnJob(req.user, rows[0]);
  const materials = await query(
    `SELECT m.id, m.inventory_id, m.quantity, i.name, i.unit, i.sku
     FROM printing_job_materials m JOIN inventory i ON i.id = m.inventory_id
     WHERE m.job_id = $1`,
    [req.params.id]
  );
  res.json({ success: true, data: { ...rows[0], materials: materials.rows } });
}

async function createJob(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const jobNo = await nextCode(client, 'JOB');
    const status = req.body.status || 'new';
    const { rows } = await client.query(
      `INSERT INTO printing_jobs (
         job_no, order_id, title, description, paper_type, paper_size, colors, quantity,
         machine, employee_id, status, start_date, due_date, specifications, completed_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [
        jobNo, req.body.orderId, req.body.title, req.body.description, req.body.paperType, req.body.paperSize,
        req.body.colors, req.body.quantity, req.body.machine, req.body.employeeId, status, req.body.startDate,
        req.body.dueDate, req.body.specifications, status === 'completed' ? new Date() : null,
      ]
    );
    await saveMaterials(client, rows[0].id, req.body.materials);
    if (status === 'completed' && req.body.materials.length) {
      await deductMaterials(client, rows[0].id, req.user.id);
      await client.query('UPDATE printing_jobs SET stock_deducted = TRUE WHERE id = $1', [rows[0].id]);
    }
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'jobs', entityId: rows[0].id, details: `Job ${jobNo} created` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Printing job created.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateJob(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT * FROM printing_jobs WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!current.rows[0]) throw httpError(404, 'Printing job not found.');
    await assertOwnJob(req.user, current.rows[0]);
    const status = req.body.status || current.rows[0].status;
    if (!current.rows[0].stock_deducted) {
      await saveMaterials(client, req.params.id, req.body.materials);
    }
    let stockDeducted = current.rows[0].stock_deducted;
    let completedAt = current.rows[0].completed_at;
    if (status === 'completed' && !stockDeducted) {
      await deductMaterials(client, req.params.id, req.user.id);
      stockDeducted = true;
      completedAt = new Date();
    }
    if (status === 'completed' && !completedAt) completedAt = new Date();
    const { rows } = await client.query(
      `UPDATE printing_jobs SET
         order_id=$1, title=$2, description=$3, paper_type=$4, paper_size=$5, colors=$6, quantity=$7,
         machine=$8, employee_id=$9, status=$10, start_date=$11, due_date=$12, specifications=$13,
         stock_deducted=$14, completed_at=$15
       WHERE id=$16 RETURNING *`,
      [
        req.body.orderId, req.body.title, req.body.description, req.body.paperType, req.body.paperSize,
        req.body.colors, req.body.quantity, req.body.machine, req.body.employeeId, status, req.body.startDate,
        req.body.dueDate, req.body.specifications, stockDeducted, completedAt, req.params.id,
      ]
    );
    if (current.rows[0].status !== status) {
      await client.query(
        `INSERT INTO job_events (job_id, from_status, to_status, user_id, note) VALUES ($1,$2,$3,$4,$5)`,
        [rows[0].id, current.rows[0].status, status, req.user.id, 'Updated with the job']
      );
    }
    await logActivity(client, { userId: req.user.id, action: 'update', module: 'jobs', entityId: rows[0].id, details: `Job ${rows[0].job_no} updated` });
    await client.query('COMMIT');
    res.json({ success: true, message: 'Printing job updated.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateJobStatus(req, res) {
  if (!JOB_STATUSES.includes(req.body.status)) throw httpError(400, 'Unknown job status.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT * FROM printing_jobs WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!current.rows[0]) throw httpError(404, 'Printing job not found.');
    await assertOwnJob(req.user, current.rows[0]);
    let stockDeducted = current.rows[0].stock_deducted;
    let completedAt = current.rows[0].completed_at;
    if (req.body.status === 'completed' && !stockDeducted) {
      await deductMaterials(client, req.params.id, req.user.id);
      stockDeducted = true;
      completedAt = new Date();
    }
    const { rows } = await client.query(
      `UPDATE printing_jobs SET status=$1, stock_deducted=$2, completed_at=$3 WHERE id=$4 RETURNING *`,
      [req.body.status, stockDeducted, completedAt, req.params.id]
    );
    await client.query(
      `INSERT INTO job_events (job_id, from_status, to_status, user_id) VALUES ($1,$2,$3,$4)`,
      [rows[0].id, current.rows[0].status, req.body.status, req.user.id]
    );
    await logActivity(client, { userId: req.user.id, action: 'status', module: 'jobs', entityId: rows[0].id, details: `${rows[0].job_no} marked ${req.body.status}` });
    await client.query('COMMIT');
    res.json({ success: true, message: 'Job status updated.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function removeJob(req, res) {
  const existing = await query('SELECT id, job_no, status, employee_id FROM printing_jobs WHERE id = $1', [req.params.id]);
  if (!existing.rows[0]) throw httpError(404, 'Printing job not found.');
  await assertOwnJob(req.user, existing.rows[0]);
  if (existing.rows[0].status === 'completed') throw httpError(409, 'Completed jobs stay on record.');
  await query('DELETE FROM printing_jobs WHERE id = $1', [req.params.id]);
  await logActivity(pool, { userId: req.user.id, action: 'delete', module: 'jobs', entityId: req.params.id, details: `Job ${existing.rows[0].job_no} deleted` });
  res.json({ success: true, message: 'Printing job deleted.' });
}

module.exports = { listJobs, getJob, createJob, updateJob, updateJobStatus, removeJob };
