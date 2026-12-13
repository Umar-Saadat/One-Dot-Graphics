const PDFDocument = require('pdfkit');

PDFDocument.registerStdFonts(
  require('pdfkit/standard-fonts/Helvetica'),
  require('pdfkit/standard-fonts/HelveticaBold')
);

function money(value) {
  const number = Number(value || 0);
  return `PKR ${number.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
}

function plain(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function fitText(doc, value, maxWidth) {
  let text = plain(value);
  if (!text || doc.widthOfString(text) <= maxWidth) return text;
  while (text.length > 1 && doc.widthOfString(`${text}…`) > maxWidth) text = text.slice(0, -1);
  return `${text}…`;
}

function writeLine(doc, text, x, y) {
  doc.text(text, x, y, { lineBreak: false });
}

function writeFooter(doc) {
  const pages = doc.bufferedPageRange();
  for (let index = 0; index < pages.count; index += 1) {
    doc.switchToPage(pages.start + index);
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const label = `One Dot Graphics  |  Page ${index + 1} of ${pages.count}`;
    doc.fontSize(8).fillColor('#718096');
    const x = Math.max(48, (doc.page.width - doc.widthOfString(label)) / 2);
    writeLine(doc, label, x, doc.page.height - 24);
    doc.page.margins.bottom = bottom;
  }
}

function sendPdf(res, filename, draw) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4', bufferPages: true });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => {
      try {
        const buffer = Buffer.concat(chunks);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Length', buffer.length);
        res.end(buffer);
        resolve();
      } catch (error) {
        reject(error);
      }
    });
    try {
      draw(doc);
      writeFooter(doc);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

function invoicePdf(res, invoice) {
  const company = invoice.company || {};
  const paid = Number(invoice.paid || 0);
  const balance = Number(invoice.total) - paid;
  return sendPdf(res, `${invoice.invoice_no}.pdf`, (doc) => {
    doc.rect(0, 0, doc.page.width, 92).fill('#101B33');
    doc.fillColor('#FFFFFF').fontSize(20);
    writeLine(doc, company.company_name || 'One Dot Graphics', 48, 28);
    doc.fontSize(10).fillColor('#D6DDF0');
    writeLine(doc, company.tagline || 'Design · Print · Grow', 48, 54);
    doc.fontSize(12).fillColor('#FFFFFF');
    const invoiceLabel = 'INVOICE';
    writeLine(doc, invoiceLabel, doc.page.width - 48 - doc.widthOfString(invoiceLabel), 32);
    doc.fontSize(10);
    const number = String(invoice.invoice_no || '');
    writeLine(doc, number, doc.page.width - 48 - doc.widthOfString(number), 52);
    doc.fillColor('#172033').fontSize(10);
    let left = 112;
    for (const line of [company.address, company.phone, company.email].filter(Boolean)) {
      writeLine(doc, fitText(doc, line, 250), 48, left);
      left += 14;
    }
    doc.fontSize(11);
    writeLine(doc, 'Bill to', 330, 112);
    doc.fontSize(12);
    writeLine(doc, fitText(doc, invoice.customer_name, 210), 330, 128);
    doc.fontSize(10).fillColor('#718096');
    let billY = 146;
    for (const line of [invoice.customer_company, invoice.customer_phone, invoice.customer_address, invoice.customer_city].filter(Boolean)) {
      writeLine(doc, fitText(doc, line, 210), 330, billY);
      billY += 14;
    }
    doc.fillColor('#172033').fontSize(10);
    writeLine(doc, `Issue date  ${plain(invoice.issue_date)}`, 48, 210);
    writeLine(doc, `Due date  ${plain(invoice.due_date) || '—'}`, 200, 210);
    writeLine(doc, `Status  ${String(invoice.status || '').toUpperCase()}`, 360, 210);
    writeLine(doc, `Prepared by  ${invoice.created_by_name || '—'}`, 48, 226);

    let y = 258;
    const header = () => {
      doc.rect(48, y, 500, 22).fill('#F7F9FC');
      doc.fillColor('#718096').fontSize(9);
      writeLine(doc, 'Description', 56, y + 6);
      writeLine(doc, 'Qty', 330, y + 6);
      writeLine(doc, 'Price', 390, y + 6);
      writeLine(doc, 'Amount', 470, y + 6);
      y += 30;
      doc.fillColor('#172033').fontSize(10);
    };
    header();
    for (const item of invoice.items || []) {
      if (y > 700) {
        doc.addPage();
        y = 56;
        header();
      }
      writeLine(doc, fitText(doc, item.description, 250), 56, y);
      writeLine(doc, String(item.quantity), 330, y);
      writeLine(doc, money(item.unit_price), 380, y);
      writeLine(doc, money(item.total), 460, y);
      y += 20;
    }
    y += 10;
    const lines = [
      ['Subtotal', money(invoice.subtotal)],
      ['Discount', money(invoice.discount)],
      ['Tax', money(invoice.tax)],
      ['Total', money(invoice.total)],
      ['Advance / paid', money(paid)],
      ['Remaining', money(balance)],
    ];
    for (const [label, value] of lines) {
      if (y > 740) {
        doc.addPage();
        y = 56;
      }
      doc.fillColor('#718096');
      writeLine(doc, label, 340, y);
      doc.fillColor('#172033');
      writeLine(doc, value, 450, y);
      y += 16;
    }
    if (company.invoice_footer) {
      y += 12;
      for (const line of String(company.invoice_footer).split(/\n/)) {
        if (y > 760) {
          doc.addPage();
          y = 56;
        }
        doc.fillColor('#718096').fontSize(9);
        writeLine(doc, fitText(doc, line, 480), 48, y);
        y += 12;
      }
    }
  });
}

function reportPdf(res, report) {
  const rows = (report.rows || []).slice(0, 400);
  const columns = rows[0] ? Object.keys(rows[0]).slice(0, 7) : [];
  return sendPdf(res, `${report.type}-report.pdf`, (doc) => {
    doc.rect(0, 0, doc.page.width, 78).fill('#101B33');
    doc.fillColor('#FFFFFF').fontSize(18);
    writeLine(doc, 'One Dot Graphics', 48, 24);
    doc.fontSize(11).fillColor('#D6DDF0');
    writeLine(doc, fitText(doc, report.title || report.type, 500), 48, 48);
    doc.fillColor('#172033').fontSize(10);
    writeLine(doc, `Period  ${report.from} to ${report.to}`, 48, 96);
    writeLine(doc, `Generated  ${new Date().toISOString().slice(0, 10)}`, 280, 96);
    const summary = Object.entries(report.summary || {});
    let y = 122;
    if (summary.length) {
      doc.fontSize(9).fillColor('#718096');
      writeLine(doc, 'Summary', 48, y);
      y += 16;
      doc.fontSize(10).fillColor('#172033');
      for (const [key, value] of summary) {
        const shown = typeof value === 'number' && !['orders', 'customers', 'items', 'low', 'entries', 'jobs'].includes(key)
          ? money(value)
          : plain(value);
        writeLine(doc, fitText(doc, `${key}: ${shown}`, 500), 48, y);
        y += 14;
      }
      y += 8;
    }
    if (!columns.length) {
      doc.fillColor('#172033').fontSize(10);
      writeLine(doc, 'No rows matched this report.', 48, y);
      return;
    }
    const width = 500 / columns.length;
    const drawHead = () => {
      doc.fontSize(8).fillColor('#718096');
      columns.forEach((column, index) => {
        writeLine(doc, fitText(doc, column, width - 6), 48 + index * width, y);
      });
      y += 16;
      doc.fillColor('#172033').fontSize(8);
    };
    drawHead();
    for (const row of rows) {
      if (y > 760) {
        doc.addPage();
        y = 56;
        drawHead();
      }
      columns.forEach((column, index) => {
        writeLine(doc, fitText(doc, row[column], width - 6), 48 + index * width, y);
      });
      y += 14;
    }
    if ((report.rows || []).length > rows.length) {
      doc.fillColor('#718096').fontSize(8);
      writeLine(doc, `Showing the first ${rows.length} rows. Download Excel for the full extract.`, 48, Math.min(y + 8, 780));
    }
  });
}

async function reportXlsx(res, report) {
  const ExcelJS = require('exceljs');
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
    rows.forEach((row) => sheet.addRow(keys.map((key) => {
      const value = row[key];
      return value instanceof Date ? value.toISOString().slice(0, 10) : value;
    })));
    sheet.getRow(sheet.rowCount - rows.length).font = { bold: true };
  } else {
    sheet.addRow(['No rows matched this report.']);
  }
  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${report.type}-report.xlsx"`);
  res.send(Buffer.from(buffer));
}

const exportersApi = { invoicePdf, reportPdf, reportXlsx };
globalThis.__odgExporters = exportersApi;
module.exports = exportersApi;
