'use client';
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 as FaCheckCircle, FileDown as FaFileDownload, Home as FaHome } from "lucide-react";
// `axios` is the booking API client. See src/lib/api.ts.
import { API_BASE_URL, api as axios } from '@/lib/api';
import {
  CHECK_IN_TIME,
  CHECK_OUT_TIME,
  DEPOSIT_RATE,
  PROPERTY_NAME,
  PROPERTY_LOCATION,
  balanceAfterDeposit,
  depositFor,
  money,
} from '@/lib/hummingbird';
import { useSiteUrl } from '@/lib/use-site-url';
import { Wordmark } from '@/components/booking_engine/BookingNavbar';

const PaymentSuccess = () => {
    const siteUrl = useSiteUrl();
    const searchParams = useSearchParams();
    const bookingId = searchParams?.get("bookingId") ?? null;
    const [booking, setBooking] = useState(null);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const receiptRef = useRef(null);
    const hasRunRef = useRef(false);

    // 1. Fetch booking
    const fetchBooking = async () => {
        if (!bookingId) {
            setLoading(false);
            return;
        }

        try {
            const res = await axios.get(`${API_BASE_URL}/bookings/${bookingId}`);
            setBooking(res.data);
        } catch (err) {
            console.error("Error fetching booking:", err);
        } finally {
            setLoading(false);
        }
    };

    // 2. Send the checkout email (sent once per booking, if the server has email set up)
    const sendConfirmation = async () => {
        if (!bookingId) return;

        try {
            await axios.post(`${API_BASE_URL}/bookings/send-paid-email`, { id: bookingId });
        } catch (err) {
            console.error("Failed to send paid email:", err);
        }
    };

    // 3. Download the summary as a PDF.
    //    The PDF is drawn directly with jsPDF (loaded only when the guest asks
    //    for it). It is not a screenshot of the page: html2canvas cannot read
    //    the oklch()/oklab() colours Tailwind 4 emits, and fails on them.
    const downloadScreenshotPdf = async () => {
        if (!booking || downloading) return;
        setDownloading(true);

        try {
            const { default: jsPDF } = await import("jspdf");
            const pdf = new jsPDF("p", "mm", "a4");
            const left = 20;
            const right = pdf.internal.pageSize.getWidth() - 20;
            let y = 26;

            const guest = booking.travellerInfo?.[0] || {};
            const total = booking.finalPrice || 0;
            const deposit = depositFor(total);
            const [from, to] = String(booking.dateRange || '').split(' - ');

            const rule = () => {
                pdf.setDrawColor(215, 205, 185);
                pdf.line(left, y, right, y);
                y += 9;
            };
            const heading = (text: string) => {
                pdf.setFont("helvetica", "bold").setFontSize(8).setTextColor(154, 127, 74);
                pdf.text(text.toUpperCase(), left, y, { charSpace: 0.8 });
                y += 7;
            };
            const row = (label: string, value: string) => {
                pdf.setFont("helvetica", "normal").setFontSize(10).setTextColor(110, 104, 94);
                pdf.text(label, left, y);
                pdf.setTextColor(30, 30, 28);
                const lines = pdf.splitTextToSize(value || '-', 105);
                pdf.text(lines, right, y, { align: "right" });
                y += 6.5 * lines.length;
            };

            pdf.setFont("times", "normal").setFontSize(22).setTextColor(28, 38, 32);
            pdf.text(PROPERTY_NAME, left, y);
            pdf.setFont("helvetica", "normal").setFontSize(9).setTextColor(110, 104, 94);
            pdf.text(PROPERTY_LOCATION, left, y + 6);
            pdf.setFontSize(10).setTextColor(30, 30, 28);
            pdf.text(`Booking ${String(booking._id)}`, right, y, { align: "right" });
            pdf.setFontSize(9).setTextColor(110, 104, 94);
            pdf.text(new Date(booking.completedAt || Date.now()).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), right, y + 6, { align: "right" });
            y += 16;
            rule();

            heading("Guest");
            row("Name", `${guest.firstName || ''} ${guest.lastName || ''}`.trim());
            row("Email", guest.email || '');
            row("Phone", `${guest.countryCode || ''} ${guest.phone || ''}`.trim());
            row("Country", guest.country || '');
            y += 3;
            rule();

            heading("Stay");
            row("Property", booking.selectedCamp || PROPERTY_NAME);
            row("Check-in", `${from || ''} (from ${CHECK_IN_TIME})`);
            row("Check-out", `${to || ''} (until ${CHECK_OUT_TIME})`);
            row("Guests", String(booking.travellerInfo?.length || 1));
            row("Rooms", (booking.selectedRooms || []).join(', '));
            row("Packages", (booking.selectedPackages || []).join(', '));
            if ((booking.addons || []).length > 0) {
                row("Transfers", booking.addons.map((a) => `${a.title} (${a.price ? money(a.price) : 'included'})`).join(', '));
            }
            y += 3;
            rule();

            heading("Payment");
            row("Total booking amount", money(total));
            row(`Deposit (${Math.round(DEPOSIT_RATE * 100)}%) - not charged yet`, money(deposit));
            pdf.setFont("helvetica", "bold");
            row("Balance due on arrival", money(balanceAfterDeposit(total)));
            y += 3;
            rule();

            pdf.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(110, 104, 94);
            pdf.text(
                pdf.splitTextToSize(
                    "No payment was taken online. We will confirm availability and contact you about the deposit. For any questions, please contact info@hummingbirdsurfhouse.com.",
                    right - left,
                ),
                left,
                y,
            );

            pdf.save(`Hummingbird-Surf-House-Booking-${String(bookingId).slice(-6)}.pdf`);
        } catch (err) {
            console.error("Could not create the PDF:", err);
        } finally {
            setDownloading(false);
        }
    };

    // The page never navigates away or downloads anything by itself: the guest
    // stays here until they choose a button.
    useEffect(() => {
        if (bookingId && !hasRunRef.current) {
            hasRunRef.current = true;
            fetchBooking();
            sendConfirmation();
        }
        if (!bookingId) setLoading(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bookingId]);

    if (loading) return <div className="status-message">Loading payment details...</div>;
    if (!booking) return <div className="status-message error">Booking not found.</div>;

    const t = booking.travellerInfo?.[0] || {};
    const formattedDate = new Date(booking.completedAt || Date.now()).toLocaleString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    const finalPrice = booking.finalPrice || 0;
    const depositAmount = depositFor(finalPrice);
    const dueAmount = balanceAfterDeposit(finalPrice);
    const depositPct = Math.round(DEPOSIT_RATE * 100);
    const [checkIn, checkOut] = String(booking.dateRange || '').split(' - ');

    const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
        <div className="flex items-baseline justify-between gap-6 py-2.5 border-b border-hairline last:border-b-0">
            <span className="text-[10.5px] font-medium tracking-[0.2em] uppercase text-muted shrink-0">{label}</span>
            <span className="text-sm text-ink text-right">{value}</span>
        </div>
    );

    return (
        <main className="min-h-screen bg-ivory px-4 sm:px-6 py-10 sm:py-14">
            <div className="mx-auto max-w-3xl">
                {/* Confirmation */}
                <div className="text-center mb-8 sm:mb-10">
                    <FaCheckCircle className="mx-auto w-10 h-10 text-olive" strokeWidth={1.25} />
                    <p className="eyebrow text-champagne-deep mt-5">Booking request received</p>
                    <h1 className="mt-3 text-3xl sm:text-4xl text-charcoal">
                        Thank you, {t.firstName || 'guest'}
                    </h1>
                    <p className="mt-3 text-sm sm:text-base text-muted max-w-xl mx-auto leading-relaxed">
                        Your request has been sent to {PROPERTY_NAME}. Your room is reserved once we
                        confirm availability by email. A summary of the booking is below.
                    </p>
                </div>

                {/* Payment notice */}
                <div className="mb-6 border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-800 leading-relaxed">
                    <strong>No payment taken.</strong> Online payment is not available yet. The property has your
                    booking request and will contact you about the deposit.
                </div>

                {/* Receipt */}
                <div ref={receiptRef} className="bg-white border border-hairline p-6 sm:p-9">
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-hairline">
                        <div>
                            <Wordmark />
                            <p className="mt-3 text-xs text-muted">{PROPERTY_LOCATION}</p>
                        </div>
                        <div className="sm:text-right">
                            <p className="eyebrow text-champagne-deep">Booking summary</p>
                            <p className="mt-2 font-montserrat text-xl text-charcoal tabular-nums">
                                #{String(booking._id).slice(-6)}
                            </p>
                            <p className="mt-1 text-xs text-muted">{formattedDate}</p>
                        </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-x-10 gap-y-6 py-6 border-b border-hairline">
                        <div>
                            <p className="eyebrow text-champagne-deep mb-2">Guest</p>
                            <p className="text-sm text-ink">{t.firstName} {t.lastName}</p>
                            <p className="text-sm text-muted break-all">{t.email}</p>
                            <p className="text-sm text-muted">{t.countryCode} {t.phone}</p>
                            <p className="text-sm text-muted">{t.country}</p>
                        </div>
                        <div>
                            <p className="eyebrow text-champagne-deep mb-2">Stay</p>
                            <p className="text-sm text-ink">{booking.selectedCamp || PROPERTY_NAME}</p>
                            <p className="text-sm text-muted">Check-in: {checkIn || '-'} (from {CHECK_IN_TIME})</p>
                            <p className="text-sm text-muted">Check-out: {checkOut || '-'} (until {CHECK_OUT_TIME})</p>
                            <p className="text-sm text-muted">
                                Guests: {booking.travellerInfo?.length || 1}
                            </p>
                        </div>
                    </div>

                    <div className="py-6 border-b border-hairline">
                        <p className="eyebrow text-champagne-deep mb-2">Details</p>
                        <Row label="Rooms" value={(booking.selectedRooms || []).join(', ') || '-'} />
                        <Row label="Packages" value={(booking.selectedPackages || []).join(', ') || '-'} />
                        {(booking.addons || []).length > 0 && (
                            <Row
                                label="Transfers"
                                value={booking.addons.map((a) => `${a.title} (${a.price ? money(a.price) : 'included'})`).join(', ')}
                            />
                        )}
                    </div>

                    <div className="pt-6">
                        <Row label="Total booking amount" value={<span className="tabular-nums">{money(finalPrice)}</span>} />
                        <Row
                            label={`Deposit (${depositPct}%) — not charged yet`}
                            value={<span className="tabular-nums">{money(depositAmount)}</span>}
                        />
                        <div className="flex items-baseline justify-between gap-6 pt-4">
                            <span className="text-[10.5px] font-medium tracking-[0.2em] uppercase text-muted">
                                Balance due on arrival
                            </span>
                            <span className="font-montserrat text-2xl text-charcoal tabular-nums">
                                {money(dueAmount)}
                            </span>
                        </div>
                    </div>

                    <p className="mt-8 pt-5 border-t border-hairline text-xs text-muted leading-relaxed">
                        Thank you for choosing {PROPERTY_NAME}. For any questions, please contact
                        info@hummingbirdsurfhouse.com.
                    </p>
                </div>

                {/* Actions */}
                <div className="mt-6 flex flex-col sm:flex-row gap-3 sm:justify-center">
                    <button type="button" onClick={downloadScreenshotPdf} disabled={downloading} className="btn btn-primary">
                        <FaFileDownload className="w-4 h-4" strokeWidth={1.5} />
                        {downloading ? 'Preparing…' : 'Download PDF'}
                    </button>
                    <a href={siteUrl} className="btn btn-outline">
                        <FaHome className="w-4 h-4" strokeWidth={1.5} />
                        Back to website
                    </a>
                </div>
            </div>
        </main>
    );
};

export default PaymentSuccess;
