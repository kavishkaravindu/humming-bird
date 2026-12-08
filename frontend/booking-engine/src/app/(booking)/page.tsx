// (booking)/page.tsx — the address the website's Book Now buttons open.
// It starts a fresh booking; see book-now/BookNowClient.tsx.
'use client';
import dynamic from 'next/dynamic';
import BookingStepSkeleton from '@/components/booking_engine/BookingStepSkeleton';

const BookNowClient = dynamic(() => import('./book-now/BookNowClient'), {
  ssr: false,
  loading: () => <BookingStepSkeleton />,
});

export default function Page() {
  return <BookNowClient />;
}
