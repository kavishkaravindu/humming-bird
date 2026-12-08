// payment-success/page.tsx
import { Suspense } from 'react';
import PaymentSuccessClient from './PaymentSuccessClient';

export default function Page() {
  return (
    <Suspense fallback={<BookingStepSkeleton />}>
      <PaymentSuccessClient />
    </Suspense>
  );
}

function BookingStepSkeleton() {
  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center">
      <div className="text-center">
        <div className="mx-auto mb-5 grid place-items-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--ss-c1)] to-cyan-500 shadow-lg shadow-cyan-500/30">
          <div className="w-7 h-7 animate-spin rounded-full border-4 border-white border-t-transparent" />
        </div>
        <div className="text-lg font-semibold text-slate-800">Loading payment details…</div>
        <div className="text-sm text-slate-500 mt-1">Preparing your receipt</div>
      </div>
    </div>
  );
}