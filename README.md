# PACE

**Move with purpose.** PACE is a premium fitness and activity platform built around GPS workout tracking, performance analytics, and an athlete community.

## Product direction
- Responsive web application and installable PWA
- GPS activity recording for running, walking, and cycling
- Activity history, pace and distance metrics
- Social feed, clubs, challenges, and leaderboards (phased rollout)
- Privacy-first location controls

## Stack
Next.js 15 · React 19 · TypeScript · CSS · Geolocation API · PWA

## Getting started
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Current status
The first foundation release includes the responsive dashboard, a browser GPS recorder, local activity persistence, and PWA shell. Cloud accounts, server-side activity sync, maps, and social features are planned next.

## Privacy
Location is requested only when the user explicitly starts a recording. The current starter stores recorded sessions locally in the browser; it does not upload location data.
