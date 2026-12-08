<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/72e85acd-7ec3-4ec4-a376-faca0166448d

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Site content (backend API)

Rooms, surf packages, services, the restaurant menu and venues, the gallery, the main texts, contact details,
social links and the promotion banner are managed in the admin and loaded from `GET {VITE_API_URL}/api/public/site`
(default: port 5000 on the same host). See `src/lib/siteData.tsx`.

The site starts with its built-in content (`src/data/hotelData.ts`) and swaps in the API's content once it answers,
so it still works, unchanged, when the API is down. Empty text fields in the admin keep the built-in text.
The API must allow this website's origin (e.g. `http://localhost:3000`) in its CORS settings.
