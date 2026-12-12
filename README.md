# PACE

**Move with purpose.** PACE is a fitness and activity platform for GPS workout tracking, training analytics, route discovery, and an opt-in athlete community.

## Current foundation
- Responsive Next.js 15 + React 19 + TypeScript application
- Installable PWA shell and service worker
- MapLibre GL JS with CARTO Dark Matter basemap
- Live browser GPS recording for running, cycling, and walking
- GPS accuracy filtering, implausible-jump rejection, route polylines, and live map centering
- Local activity history with GPX export and authenticated Supabase sync
- Private-by-default athlete profiles, manually shared activity summaries, follows, clubs, and a monthly leaderboard
- Nearby place/path discovery backed by OpenStreetMap

## Stack
Next.js 15 · React 19 · TypeScript · MapLibre GL JS · CARTO · Supabase · Browser Geolocation API · PWA

## Getting started
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and replace the Supabase and CARTO placeholders with your own project values.
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open http://localhost:3000.

## Maps
PACE uses MapLibre GL JS with CARTO's Dark Matter vector style: `https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json`.

Set `NEXT_PUBLIC_CARTO_API_KEY` to your CARTO browser/public key. You can optionally override the style URL with `NEXT_PUBLIC_CARTO_STYLE_URL`. No Google Maps API key is used. Keep map attribution visible: © OpenStreetMap contributors, © CARTO. Review CARTO's current usage terms and limits before production use.

## Supabase configuration
The frontend requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

The `pace-login` and `pace-register` Edge Functions are deployed to Supabase separately; they are not stored in this repository. Deploy both functions to the configured project and keep their allowed-origin configuration aligned with the production PACE domain. Never put a Supabase service-role key in a `NEXT_PUBLIC_*` variable or commit it to the repository.

## Location and privacy
Browser geolocation requires HTTPS (localhost is allowed for development). PACE requests location when a user starts recording or explicitly requests nearby discovery / location. Activity routes remain private by default. The cloud activity table stores route points for the signed-in account; public sharing exposes only the activity summary and never copies GPS route points to the public feed.

## Current status
PACE is an evolving product and not a complete Strava replacement. GPS recording, activity sync, route discovery, and opt-in community features are implemented, but background GPS recording, turn-by-turn navigation, native mobile integrations, and full offline workout-to-cloud reconciliation remain future work.
