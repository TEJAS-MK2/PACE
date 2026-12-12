# PACE

**Move with purpose.** PACE is a premium fitness and activity platform built around GPS workout tracking, performance analytics, and an athlete community.

## Current foundation
- Responsive Next.js + TypeScript web application
- Installable PWA shell and service worker
- Google Maps JavaScript API integration with a custom dark map style
- Live browser GPS recording for running, cycling, and walking
- Accuracy filtering, implausible-jump rejection, route polylines, and live map centering
- Local activity history with GPX export
- Privacy-first location handling: recording starts only after an explicit user action

## Stack
Next.js 15 · React 19 · TypeScript · Google Maps JavaScript API · Browser Geolocation API · PWA

## Getting started
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open http://localhost:3000.

## Google Maps setup
PACE reads the browser Maps key from `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`. For a prototype, Google offers a Maps Demo Key with limited daily quotas and supported features; production use requires a standard key and billing. See [Google's setup guide](https://developers.google.com/maps/documentation/javascript/get-api-key) and [Demo Key guide](https://developers.google.com/maps/documentation/javascript/demo-key).

For a production browser key:
1. Enable the Maps JavaScript API in Google Cloud.
2. Restrict the key to your deployed HTTPS domain and localhost development origins.
3. Restrict API access to only the APIs actually used.
4. Configure quotas and budget alerts in Google Cloud.
5. Add the key to your hosting provider's environment variables as `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.

A browser key is visible to users by design. Protect it with HTTP-referrer and API restrictions; never put a service-account credential or server-side secret in a `NEXT_PUBLIC_` variable.

## Location and privacy
Browser geolocation requires HTTPS (localhost is allowed for development). PACE asks for location only when the user starts a workout or explicitly taps Locate me. The current release stores workout tracks in browser local storage and does not upload location data. Export saved tracks as GPX from the activity list.

## Product roadmap
- Cloud accounts, database-backed activities, and cross-device sync
- Athlete profiles, following, clubs, feed, and challenges
- Route discovery, segments, leaderboards, and performance analytics
- Background recording and native mobile integrations

## Current status
This is an early product foundation, not yet a complete Strava replacement. Cloud sync, social features, and production monitoring are not implemented yet.
