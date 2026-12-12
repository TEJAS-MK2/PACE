# PACE

**Move with purpose.** PACE is a premium fitness and activity platform built around GPS workout tracking, performance analytics, and an athlete community.

## Current foundation
- Responsive Next.js + TypeScript application
- Installable PWA shell and service worker
- MapLibre GL JS maps with a dark CARTO basemap (no Google Maps API key required)
- Live browser GPS recording for running, cycling, and walking
- Accuracy filtering, implausible-jump rejection, route polylines, and live map centering
- Local activity history with GPX export
- Privacy-first location handling: recording starts only after an explicit user action

## Stack
Next.js 15 · React 19 · TypeScript · MapLibre GL JS · CARTO basemap · Browser Geolocation API · PWA

## Getting started
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Maps
PACE uses MapLibre GL JS with CARTO's dark basemap style. No Google Maps API key or billing account is needed. Map tiles and style data are loaded from CARTO; map attribution is displayed on the map. Use of the public basemap is subject to the provider's usage policy and fair-use limits.

## Location and privacy
Browser geolocation requires HTTPS (localhost is allowed for development). PACE asks for location only when the user starts a workout or explicitly taps Locate me. The current release stores workout tracks in browser local storage and does not upload location data. Export saved tracks as GPX from the activity list.

## Product roadmap
- Cloud accounts, database-backed activities, and cross-device sync
- Athlete profiles, following, clubs, feed, and challenges
- Route discovery, segments, leaderboards, and performance analytics
- Background recording and native mobile integrations

## Current status
This is an early product foundation, not yet a complete Strava replacement. Cloud sync, social features, and production monitoring are not implemented yet.
