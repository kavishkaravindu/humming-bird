// Email is optional: without SMTP_HOST nothing is sent and every function
// returns { sent: false }. A failed email never fails a booking.
import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { depositFor } from '../catalog.js';
import { getSettings } from './catalog-store.js';

const transport = config.smtp.host
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  : null;

export const emailEnabled = Boolean(transport);

const usd = (n) => `$${Number(n || 0).toFixed(2).replace(/\.00$/, '')}`;
const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function summary(booking, settings) {
  const guests = booking.travellerInfo
    .map((t, i) => `  ${i + 1}. ${t.firstName || ''} ${t.lastName || ''} - ${t.package || ''} (${t.room || ''})`)
    .join('\n');
  const extras = booking.addons.length ? booking.addons.map((a) => `${a.title} ${usd(a.price)}`).join(', ') : 'None';
  return [
    `Booking reference: ${booking._id}`,
    `Dates: ${booking.dateRange} (${booking.nights} nights)`,
    `Rooms: ${booking.selectedRooms.join(', ')}`,
    `Packages: ${booking.selectedPackages.join(', ')}`,
    `Guests:\n${guests}`,
    `Extras: ${extras}`,
    `Total: ${usd(booking.finalPrice)} (deposit ${usd(depositFor(booking.finalPrice, settings.depositRate))})`,
  ].join('\n');
}

async function send(message) {
  if (!transport) return { sent: false, reason: 'email not configured' };
  try {
    await transport.sendMail({ from: config.mailFrom, ...message });
    return { sent: true };
  } catch (err) {
    console.error('Email failed:', err.message);
    return { sent: false, reason: 'send failed' };
  }
}

const asHtml = (text) => `<pre style="font-family:inherit;white-space:pre-wrap">${escapeHtml(text)}</pre>`;

/**
 * A message written by staff in the dashboard, to the lead guest. Replies go
 * to the property's inbox (STAFF_EMAIL). Returns { sent, reason }.
 */
export async function sendGuestMessage(booking, subject, body) {
  if (!transport) return { sent: false, reason: 'Email is not set up on the server (SMTP settings in backend/.env).' };
  const settings = await getSettings();
  try {
    await transport.sendMail({
      from: config.mailFrom,
      to: booking.leadEmail,
      replyTo: settings.staffEmail || config.staffEmail || undefined,
      subject,
      text: body,
      html: asHtml(body),
    });
    return { sent: true };
  } catch (err) {
    console.error('Guest email failed:', err.message);
    return { sent: false, reason: `The email server refused the message: ${err.message}` };
  }
}

/** To the lead guest, and a notice to the property. */
export async function sendBookingReceived(booking) {
  if (!transport) return { sent: false };
  const s = await getSettings();
  const text =
    `Thank you for your booking request at ${s.propertyName}.\n\n` +
    `${summary(booking, s)}\n\n` +
    'We will check availability and reply to confirm your stay. No payment has been taken.';
  const results = [];
  if (booking.leadEmail) {
    results.push(await send({ to: booking.leadEmail, subject: `Booking request received - ${booking._id}`, text, html: asHtml(text) }));
  }
  if (s.staffEmail) {
    const staffText = `New booking request from ${booking.leadName} <${booking.leadEmail}>\n\n${summary(booking, s)}`;
    results.push(await send({ to: s.staffEmail, replyTo: booking.leadEmail || undefined, subject: `New booking request ${booking._id}`, text: staffText, html: asHtml(staffText) }));
  }
  return { sent: results.some((r) => r.sent) };
}

/** After checkout. No gateway exists yet, so it says no payment was taken. */
export async function sendCheckoutReceived(booking) {
  if (!transport) return { sent: false };
  const s = await getSettings();
  const text =
    `We have your checkout details for booking ${booking._id} at ${s.propertyName}.\n\n` +
    `${summary(booking, s)}\n\n` +
    'No payment has been taken online. We will contact you about paying the deposit.';
  const results = [];
  if (booking.leadEmail) {
    results.push(await send({ to: booking.leadEmail, subject: `Booking ${booking._id} - next steps`, text, html: asHtml(text) }));
  }
  if (s.staffEmail) {
    const staffText = `Checkout completed (no payment taken) for ${booking._id}.\n\n${summary(booking, s)}`;
    results.push(await send({ to: s.staffEmail, subject: `Checkout completed ${booking._id}`, text: staffText, html: asHtml(staffText) }));
  }
  return { sent: results.some((r) => r.sent) };
}
