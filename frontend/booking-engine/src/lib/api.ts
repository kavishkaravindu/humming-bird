// src/lib/api.ts
//
// Client for the Hummingbird booking API (the backend/ folder: Express +
// MongoDB). Each step imports `api as axios`: it answers with the same
// { status, data } shape as axios, and a failed request rejects with
// `error.response = { status, data }`, so the steps' error handling works as is.
//
// Where the API is:
//   NEXT_PUBLIC_API_URL, e.g. https://api.hummingbirdsurfhouse.com/api
//   otherwise port 5000 on the host this page was opened on (/api), so it also
//   works from another device on the local network.
//
// Routes (see backend/src/routes):
//   POST /bookings                          -> 201 booking (priced by the server)
//   POST /bookings/send-confirmation        -> 200 { sent }
//   GET  /bookings/:id                      -> 200 booking | 404
//   POST /bookings/generate-payment-session -> 200 { sessionId } (no gateway yet)
//   POST /bookings/update-payment-status    -> 200 booking (DEPOSIT_PENDING, never paid)
//   POST /bookings/send-paid-email          -> 200 { sent }
//   POST /forms/submit                      -> 201 check-in form

/**
 * Kept for the steps, which build URLs as `${API_BASE_URL}/bookings`. The
 * client adds the API address itself, because it depends on the page's host.
 */
export const API_BASE_URL = '';

/** There is no payment gateway yet: checkout records the request, nothing is charged. */
export const PAYMENTS_ENABLED = false;

const CONFIGURED_API_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export function apiUrl(): string {
  if (CONFIGURED_API_URL) return CONFIGURED_API_URL;
  if (typeof window === 'undefined') return 'http://localhost:5000/api';
  return `${window.location.protocol}//${window.location.hostname}:5000/api`;
}

type ApiResponse<T = any> = { status: number; data: T };

type ApiError = Error & {
  response?: { status: number; data: { error?: string; message?: string } };
  request?: unknown;
  code?: string;
};

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<ApiResponse<T>> {
  const url = /^https?:\/\//.test(path) ? path : `${apiUrl()}${path.startsWith('/') ? '' : '/'}${path}`;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    // Same shape as an axios network error: no `response`.
    const error = new Error('We could not reach the booking server. Please check your connection and try again.') as ApiError;
    error.request = {};
    error.code = 'ERR_NETWORK';
    throw error;
  }

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const message = data?.message || data?.error || `Request failed (${res.status})`;
    const error = new Error(message) as ApiError;
    error.response = { status: res.status, data: { error: message, message } };
    throw error;
  }
  return { status: res.status, data: data as T };
}

export const api = {
  get: <T = any>(url: string) => request<T>('GET', url),
  post: <T = any>(url: string, body?: unknown, _config?: unknown) => request<T>('POST', url, body),
};
