/**
 * The booking engine is a separate application (the `booking-engine/` folder).
 * Every Book Now / Reserve button on this website opens it in a NEW browser
 * tab — never inside this page, an iframe or a modal — so the website stays
 * open, untouched, in its own tab.
 *
 * Set VITE_BOOKING_ENGINE_URL to the address the booking engine is served at
 * (for example https://book.hummingbirdsurfhouse.com). Without it, port 3100 on
 * the host this website was opened on is used.
 */
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;

const BOOKING_ENGINE_PORT = 3100;

/**
 * Where the booking engine is served. Without VITE_BOOKING_ENGINE_URL it is
 * the same host this website was opened on, on port 3100, so the buttons work
 * from another device on the network (http://192.168.x.x:3000) as well as from
 * http://localhost:3000.
 */
export function bookingEngineUrl(): string {
  const configured = env?.VITE_BOOKING_ENGINE_URL;
  if (configured) return configured.replace(/\/$/, '');
  const { protocol, hostname } = window.location;
  return `${protocol}//${hostname}:${BOOKING_ENGINE_PORT}`;
}

/**
 * Open the booking engine in a new tab. Call it directly from a click handler.
 *
 * - Pass the dates from the availability bar (YYYY-MM-DD) to have the booking
 *   engine open with that stay already selected.
 * - Pass a surf package (its title and the room it is sold with) to have the
 *   booking engine open on the calendar with that package and room already
 *   chosen, skipping its Room and Package steps.
 */
export function openBookingEngine(options?: {
  checkIn?: string;
  checkOut?: string;
  package?: string;
  room?: string;
}): void {
  const params = new URLSearchParams();
  if (options?.checkIn && options?.checkOut) {
    params.set('checkIn', options.checkIn);
    params.set('checkOut', options.checkOut);
  }
  if (options?.package) {
    params.set('package', options.package);
    if (options.room) params.set('room', options.room);
  }
  const query = params.toString() ? `?${params}` : '';
  // `noopener` keeps the new tab from reaching back into this one.
  window.open(`${bookingEngineUrl()}/${query}`, '_blank', 'noopener,noreferrer');
}
