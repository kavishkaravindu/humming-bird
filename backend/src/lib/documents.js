// Invoices (PDF) and report exports (CSV, Excel, PDF).
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { depositFor, toCents } from '../catalog.js';

const money = (n, currency = 'USD') => `${currency === 'USD' ? '$' : `${currency} `}${toCents(n).toFixed(2)}`;
const day = (d, tz) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz }) : '-');

/** Stream an invoice PDF for a booking and its payments. */
export function writeInvoice(res, { booking, payments, settings, download = false }) {
  const tz = settings.timezone || 'Asia/Colombo';
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Invoice ${booking._id}`, Author: settings.propertyName } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="invoice-${booking._id}.pdf"`);
  doc.pipe(res);

  const ink = '#1f2a2e';
  const muted = '#6b7578';
  const accent = '#136f7a';
  const left = 50;
  const right = 545;

  doc.fillColor(accent).fontSize(20).font('Helvetica-Bold').text(settings.propertyName, left, 50);
  doc.fillColor(muted).fontSize(9).font('Helvetica').text(settings.invoice?.address || settings.location, left, 76);
  if (settings.invoice?.taxId) doc.text(`Tax ID: ${settings.invoice.taxId}`);
  doc.fillColor(ink).fontSize(18).font('Helvetica-Bold').text('INVOICE', 350, 50, { width: right - 350, align: 'right' });
  doc.fontSize(9).font('Helvetica').fillColor(muted)
    .text(`Invoice no. ${booking._id}`, 350, 74, { width: right - 350, align: 'right' })
    .text(`Date: ${day(new Date(), tz)}`, { width: right - 350, align: 'right' })
    .text(`Booking status: ${booking.status.replace('_', ' ').toLowerCase()}`, { width: right - 350, align: 'right' });

  const lead = booking.travellerInfo?.[0] || {};
  let y = 130;
  doc.fillColor(muted).fontSize(8).font('Helvetica-Bold').text('BILL TO', left, y);
  doc.fillColor(ink).fontSize(10).font('Helvetica')
    .text(booking.leadName || '', left, y + 12)
    .text(booking.leadEmail || '')
    .text(`${lead.countryCode || ''} ${lead.phone || ''}`.trim())
    .text(lead.country || '');
  doc.fillColor(muted).fontSize(8).font('Helvetica-Bold').text('STAY', 330, y);
  doc.fillColor(ink).fontSize(10).font('Helvetica')
    .text(`Check-in: ${day(booking.checkIn, tz)} from ${settings.checkInTime}`, 330, y + 12)
    .text(`Check-out: ${day(booking.checkOut, tz)} by ${settings.checkOutTime}`)
    .text(`${booking.nights} night(s), ${booking.travellerInfo.length} guest(s)`)
    .text((booking.assignments || []).map((a) => a.unitName).filter(Boolean).join(', ') || '');

  // Lines
  y = 220;
  const row = (label, detail, amount, bold = false) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor(ink).text(label, left, y, { width: 300 });
    if (detail) doc.font('Helvetica').fontSize(8).fillColor(muted).text(detail, left, doc.y, { width: 300 });
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor(ink).text(amount, 400, y, { width: right - 400, align: 'right' });
    y = Math.max(doc.y, y + 14) + 8;
  };
  doc.moveTo(left, y - 6).lineTo(right, y - 6).strokeColor('#e3ded4').stroke();
  doc.fontSize(8).font('Helvetica-Bold').fillColor(muted).text('DESCRIPTION', left, y).text('AMOUNT', 400, y, { width: right - 400, align: 'right' });
  y += 18;
  for (const p of booking.selectedPackages || []) row(p, null, '');
  for (const r of booking.selectedRooms || []) row(r, null, '');
  const stayTotal = toCents((booking.totalPrice || 0) - (booking.addons || []).reduce((s, a) => s + (a.price || 0), 0) - Math.max(0, booking.adjustment?.amount || 0));
  row(`Accommodation & packages, ${booking.nights} night(s)`, (booking.travellerInfo || []).map((t) => `${t.firstName} ${t.lastName}: ${t.package}`).join('\n'), money(stayTotal));
  for (const a of booking.addons || []) row(a.title, a.price ? null : 'Included in package', money(a.price || 0));
  const adj = booking.adjustment?.amount || 0;
  if (adj) row(adj < 0 ? 'Discount' : 'Surcharge', booking.adjustment.reason || null, `${adj < 0 ? '-' : ''}${money(Math.abs(adj))}`);

  doc.moveTo(330, y).lineTo(right, y).strokeColor('#e3ded4').stroke();
  y += 8;
  const deposit = depositFor(booking.finalPrice, settings.depositRate);
  const totalRow = (label, value, bold) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10).fillColor(ink).text(label, 330, y).text(value, 400, y, { width: right - 400, align: 'right' });
    y += bold ? 20 : 16;
  };
  totalRow('Total', money(booking.finalPrice), true);
  totalRow(`Deposit (${Math.round(settings.depositRate * 100)}%)`, money(deposit));
  totalRow('Paid', money(booking.amountPaid || 0));
  totalRow('Balance due', money(Math.max(0, booking.finalPrice - (booking.amountPaid || 0))), true);

  if (payments.length) {
    y += 10;
    doc.fontSize(8).font('Helvetica-Bold').fillColor(muted).text('PAYMENTS RECEIVED', left, y);
    y += 14;
    for (const p of payments) {
      doc.font('Helvetica').fontSize(9).fillColor(ink)
        .text(`${day(p.receivedAt, tz)} · ${p.method.replace('_', ' ')}${p.reference ? ` · ${p.reference}` : ''}`, left, y, { width: 330 })
        .text(money(p.amount), 400, y, { width: right - 400, align: 'right' });
      y += 14;
    }
  }
  if (settings.invoice?.bankDetails) {
    y += 14;
    doc.fontSize(8).font('Helvetica-Bold').fillColor(muted).text('BANK DETAILS', left, y);
    doc.font('Helvetica').fontSize(9).fillColor(ink).text(settings.invoice.bankDetails, left, y + 12, { width: 300 });
  }
  doc.fontSize(9).fillColor(muted).font('Helvetica').text(settings.invoice?.footer || '', left, 770, { width: right - left, align: 'center' });
  doc.end();
}

/* ------------------------------------------------------------- report export */

const csvCell = (value) => {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // never run as a formula in Excel
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * Send a report table as csv, xlsx or pdf.
 * report = { title, subtitle, columns: [{ key, label, type?: 'money'|'number'|'date'|'percent' }], rows, totals? }
 */
export async function sendReport(res, format, report, { filename, tz = 'Asia/Colombo' } = {}) {
  const show = (col, v) => {
    if (v == null || v === '') return '';
    if (col.type === 'date') return day(v, tz);
    if (col.type === 'money') return toCents(v).toFixed(2);
    if (col.type === 'percent') return `${Math.round(v * 1000) / 10}%`;
    return v;
  };
  const base = filename.replace(/[^a-z0-9-]+/gi, '-');

  if (format === 'csv') {
    const lines = [report.columns.map((c) => csvCell(c.label)).join(',')];
    for (const r of report.rows) lines.push(report.columns.map((c) => csvCell(show(c, r[c.key]))).join(','));
    if (report.totals) lines.push(report.columns.map((c) => csvCell(show(c, report.totals[c.key]))).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`);
    return res.send(`ï»¿${lines.join('\r\n')}`);
  }

  if (format === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Hummingbird Admin';
    const ws = wb.addWorksheet(report.title.slice(0, 31));
    ws.addRow([report.title]).font = { bold: true, size: 14 };
    if (report.subtitle) ws.addRow([report.subtitle]).font = { color: { argb: 'FF6B7578' } };
    ws.addRow([]);
    const header = ws.addRow(report.columns.map((c) => c.label));
    header.font = { bold: true };
    header.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1EDE5' } };
    });
    const value = (c, v) => {
      if (v == null || v === '') return null;
      if (c.type === 'date') return new Date(v);
      if (c.type === 'money' || c.type === 'number' || c.type === 'percent') return Number(v);
      // Text is stored as text: Excel never evaluates it as a formula.
      return String(v);
    };
    for (const r of report.rows) ws.addRow(report.columns.map((c) => value(c, r[c.key])));
    if (report.totals) ws.addRow(report.columns.map((c) => value(c, report.totals[c.key]))).font = { bold: true };
    report.columns.forEach((c, i) => {
      const col = ws.getColumn(i + 1);
      col.width = Math.max(12, Math.min(40, c.label.length + 4));
      if (c.type === 'money') col.numFmt = '#,##0.00';
      if (c.type === 'percent') col.numFmt = '0.0%';
      if (c.type === 'date') col.numFmt = 'dd mmm yyyy';
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${base}.xlsx"`);
    await wb.xlsx.write(res);
    return res.end();
  }

  // PDF
  const doc = new PDFDocument({ size: 'A4', layout: report.columns.length > 6 ? 'landscape' : 'portrait', margin: 36 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${base}.pdf"`);
  doc.pipe(res);
  const width = doc.page.width - 72;
  const colW = width / report.columns.length;
  doc.font('Helvetica-Bold').fontSize(15).fillColor('#1f2a2e').text(report.title);
  if (report.subtitle) doc.font('Helvetica').fontSize(9).fillColor('#6b7578').text(report.subtitle);
  doc.moveDown();
  const drawRow = (cells, bold, fill) => {
    const y = doc.y;
    if (fill) doc.rect(36, y - 3, width, 16).fill(fill);
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor('#1f2a2e');
    cells.forEach((cell, i) => {
      const right = ['money', 'number', 'percent'].includes(report.columns[i].type);
      doc.text(String(cell ?? ''), 36 + i * colW + 2, y, { width: colW - 4, align: right ? 'right' : 'left', lineBreak: false, ellipsis: true });
    });
    doc.y = y + 16;
    doc.x = 36;
    if (doc.y > doc.page.height - 50) doc.addPage();
  };
  drawRow(report.columns.map((c) => c.label), true, '#f1ede5');
  for (const r of report.rows) drawRow(report.columns.map((c) => show(c, r[c.key])), false);
  if (report.totals) drawRow(report.columns.map((c) => show(c, report.totals[c.key])), true, '#f7f5f0');
  if (!report.rows.length) doc.font('Helvetica').fontSize(9).fillColor('#6b7578').text('No data for this period.');
  doc.end();
}

export { money as formatMoney };
