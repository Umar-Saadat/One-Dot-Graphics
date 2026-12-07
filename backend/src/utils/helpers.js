function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function priceTotals(items, discount = 0, taxRate = 0) {
  const subtotal = round2(items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0));
  const safeDiscount = Math.min(subtotal, round2(discount || 0));
  const taxable = round2(subtotal - safeDiscount);
  const rate = Number(taxRate) || 0;
  const tax = round2((taxable * rate) / 100);
  return {
    subtotal,
    discount: safeDiscount,
    taxRate: rate,
    tax,
    total: round2(taxable + tax),
  };
}

function paging(query, allowed, fallback) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  const sort = allowed[query.sort] || fallback;
  const direction = String(query.order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  return { page, limit, offset: (page - 1) * limit, sort, direction };
}

function likeTerm(value) {
  return `%${String(value).trim().replace(/[\\%_]/g, '\\$&')}%`;
}

function wantsCsv(req) {
  return req.query.format === 'csv';
}

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((header) => csvEscape(row[header])).join(','));
  }
  return lines.join('\n');
}

function sendCsv(res, filename, rows) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(toCsv(rows));
}

function meta(page, limit, total) {
  return { page, limit, total: Number(total) || 0, pages: Math.max(1, Math.ceil((Number(total) || 0) / limit)) };
}

module.exports = {
  round2,
  priceTotals,
  paging,
  likeTerm,
  wantsCsv,
  sendCsv,
  meta,
};
