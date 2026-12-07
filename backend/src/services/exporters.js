const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

function money(value) {
  const number = Number(value || 0);
  return `PKR ${number.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
}

function writeFooter(doc) {
  const pages = doc.bufferedPageRange();
  for (let index = 0; index < pages.count; index += 1) {
    doc.switchToPage(index);
    doc.fontSize(9).fillColor('#718096').text(
      `One Dot Graphics  ·  Page ${index + 1} of ${pages.count}`,
      48,
      doc.page.height - 36,
      { align: 'center', width: doc.page.width - 96 }
    );
  }
}

function sendPdf(res, filename, draw) {
  const doc = new PDFDocument({ margin: 48, size: 'A4', bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);
  draw(doc);
  writeFooter(doc);
  doc.end();
}

function invoicePdf(res, invoice) {
  const company = invoice.company || {};
  const paid = Number(invoice.paid || 0);
  const balance = Number(invoice.total) - paid;
  sendPdf(res, `${invoice.invoice_no}.pdf`, (doc) => {
    doc.rect(0, 0, doc.page.width, 92).fill('#101B33');
    doc.fillColor('#FFFFFF').fontSize(20).text(company.company_name || 'One Dot Graphics', 48, 28);
    doc.fontSize(10).fillColor('#D6DDF0').text(company.tagline || 'Design · Print · Grow', 48, 54);
    doc.fontSize(12).fillColor('#FFFFFF').text('INVOICE', 360, 32, { align: 'right', width: 180 });
    doc.fontSize(10).text(invoice.invoice_no, 360, 52, { align: 'right', width: 180 });
    doc.fillColor('#172033');
    doc.fontSize(10).text(company.address || '', 48, 112, { width: 240 });
    doc.text(company.phone || '', 48, 140);
    doc.text(company.email || '', 48, 154);
    doc.fontSize(11).text('Bill to', 330, 112);
    doc.fontSize(12).text(invoice.customer_name, 330, 128, { width: 210 });
    doc.fontSize(10).fillColor('#718096').text(
      [invoice.customer_company, invoice.customer_phone, invoice.customer_address, invoice.customer_city].filter(Boolean).join('\n'),
      330,
      146,
      { width: 210 }
    );
    doc.fillColor('#172033').fontSize(10).text(`Issue date  ${invoice.issue_date || ''}`, 48, 196);
    doc.text(`Due date  ${invoice.due_date || '—'}`, 200, 196);
    doc.text(`Status  ${String(invoice.status || '').toUpperCase()}`, 360, 196);
    doc.text(`Prepared by  ${invoice.created_by_name || '—'}`, 48, 212);

    const top = 244;
    doc.rect(48, top, 500, 22).fill('#F7F9FC');
    doc.fillColor('#718096').fontSize(9);
    doc.text('Description', 56, top + 6, { width: 230 });
    doc.text('Qty', 300, top + 6, { width: 50, align: 'right' });
    doc.text('Price', 360, top + 6, { width: 70, align: 'right' });
    doc.text('Amount', 440, top + 6, { width: 90, align: 'right' });
    let y = top + 30;
    doc.fillColor('#172033').fontSize(10);
    for (const item of invoice.items || []) {
      if (y > 700) {
        doc.addPage();
        y = 56;
      }
      doc.text(item.description, 56, y, { width: 230 });
      doc.text(String(item.quantity), 300, y, { width: 50, align: 'right' });
      doc.text(money(item.unit_price), 360, y, { width: 70, align: 'right' });
      doc.text(money(item.total), 440, y, { width: 90, align: 'right' });
      y += 22;
    }
    y += 8;
    const lines = [
      ['Subtotal', money(invoice.subtotal)],
      ['Discount', money(invoice.discount)],
      ['Tax', money(invoice.tax)],
      ['Total', money(invoice.total)],
      ['Advance / paid', money(paid)],
      ['Remaining', money(balance)],
    ];
    for (const [label, value] of lines) {
      doc.fillColor('#718096').text(label, 340, y, { width: 80 });
      doc.fillColor('#172033').text(value, 430, y, { width: 100, align: 'right' });
      y += 16;
    }
    if (company.invoice_footer) {
      doc.fillColor('#718096').fontSize(9).text(company.invoice_footer, 48, y + 18, { width: 480 });
    }
  });
}

function reportPdf(res, report) {
  const rows = (report.rows || []).slice(0, 400);
  const columns = rows[0] ? Object.keys(rows[0]).slice(0, 7) : [];
  sendPdf(res, `${report.type}-report.pdf`, (doc) => {
    doc.rect(0, 0, doc.page.width, 78).fill('#101B33');
    doc.fillColor('#FFFFFF').fontSize(18).text('One Dot Graphics', 48, 24);
    doc.fontSize(11).fillColor('#D6DDF0').text(report.title || report.type, 48, 48);
    doc.fillColor('#172033').fontSize(10).text(`Period  ${report.from} to ${report.to}`, 48, 96);
    doc.text(`Generated  ${new Date().toISOString().slice(0, 10)}`, 280, 96);
    const summary = Object.entries(report.summary || {});
    let y = 122;
    if (summary.length) {
      doc.fontSize(9).fillColor('#718096').text('Summary', 48, y);
      y += 16;
      doc.fontSize(10).fillColor('#172033');
      for (const [key, value] of summary) {
        const shown = typeof value === 'number' && !['orders', 'customers', 'items', 'low', 'entries', 'jobs'].includes(key)
          ? money(value)
          : String(value);
        doc.text(`${key}: ${shown}`, 48, y, { continued: false });
        y += 14;
      }
      y += 8;
    }
    if (!columns.length) {
      doc.text('No rows matched this report.', 48, y);
      return;
    }
    const width = 500 / columns.length;
    doc.fontSize(8).fillColor('#718096');
    columns.forEach((column, index) => {
      doc.text(column, 48 + index * width, y, { width: width - 4 });
    });
    y += 16;
    doc.fillColor('#172033');
    for (const row of rows) {
      if (y > 760) {
        doc.addPage();
        y = 56;
      }
      columns.forEach((column, index) => {
        doc.text(String(row[column] ?? ''), 48 + index * width, y, { width: width - 4 });
      });
      y += 14;
    }
    if ((report.rows || []).length > rows.length) {
      doc.fillColor('#718096').text(`Showing the first ${rows.length} rows. Download Excel for the full extract.`, 48, y + 8);
    }
  });
}

async function reportXlsx(res, report) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'One Dot Graphics';
  const sheet = workbook.addWorksheet('Report');
  sheet.addRow(['One Dot Graphics']);
  sheet.addRow([report.title || report.type]);
  sheet.addRow([`Period ${report.from} to ${report.to}`]);
  sheet.addRow([]);
  Object.entries(report.summary || {}).forEach(([key, value]) => sheet.addRow([key, value]));
  sheet.addRow([]);
  const rows = (report.rows || []).slice(0, 5000);
  if (rows[0]) {
    const keys = Object.keys(rows[0]);
    sheet.addRow(keys);
    rows.forEach((row) => sheet.addRow(keys.map((key) => row[key])));
    sheet.getRow(sheet.rowCount - rows.length).font = { bold: true };
  } else {
    sheet.addRow(['No rows matched this report.']);
  }
  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${report.type}-report.xlsx"`);
  res.send(Buffer.from(buffer));
}

module.exports = { invoicePdf, reportPdf, reportXlsx };
