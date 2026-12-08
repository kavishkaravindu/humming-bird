/**
 * The website's content (rooms, packages, services, menu, gallery, texts and
 * contact details) is managed in the admin and served by the backend API.
 *
 * Set VITE_API_URL to the address the API is served at (for example
 * https://api.hummingbirdsurfhouse.com). Without it, port 5000 on the host this
 * website was opened on is used.
 */
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;

const API_PORT = 5000;

/**
 * Where the API is served. Without VITE_API_URL it is the same host this
 * website was opened on, on port 5000, so the site works from another device on
 * the network (http://192.168.x.x:3000) as well as from http://localhost:3000.
 */
export function apiBaseUrl(): string {
  const configured = env?.VITE_API_URL;
  if (configured) return configured.replace(/\/$/, '');
  const { protocol, hostname } = window.location;
  return `${protocol}//${hostname}:${API_PORT}`;
}
