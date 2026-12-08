'use client';
// Renders the booking steps only once the catalog (rooms, packages, prices)
// is settled for this page load: from the API, the session cache, or the
// built-in fallback in lib/hummingbird.ts. See lib/catalog.ts.
//
// It sits in the (booking) layout, which stays mounted between steps, so the
// catalog is loaded once per page load and step changes are instant.
import { useEffect, useState } from 'react';
import type React from 'react';
import BookingStepSkeleton from '@/components/booking_engine/BookingStepSkeleton';
import { catalogReady, loadCatalog } from '@/lib/catalog';

export default function CatalogGate({ children }: { children: React.ReactNode }) {
  // Always false on the first render, so the server HTML and the first client
  // render agree; the effect flips it at once when the catalog is ready.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (catalogReady()) {
      setReady(true);
      return;
    }
    let alive = true;
    loadCatalog().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  return ready ? <>{children}</> : <BookingStepSkeleton />;
}
