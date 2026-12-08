// payment-request/page.tsx
import { Suspense } from 'react';
import PaymentRequestClient from './PaymentRequestClient';

export default function Page() {
  return (
    <Suspense fallback={<BookingStepSkeleton />}>
      <PaymentRequestClient />
    </Suspense>
  );
}

// Need to import the skeleton inside the component
function BookingStepSkeleton() {
  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center">
      <div className="text-center">
        <div className="mx-auto mb-5 grid place-items-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--ss-c1)] to-cyan-500 shadow-lg shadow-cyan-500/30">
          <div className="w-7 h-7 animate-spin rounded-full border-4 border-white border-t-transparent" />
        </div>
        <div className="text-lg font-semibold text-slate-800">Loading your booking…</div>
        <div className="text-sm text-slate-500 mt-1">Preparing your payment details</div>
      </div>
    </div>
  );
}