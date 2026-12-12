import Link from "next/link";

const pages = {
  privacy: {
    eyebrow: "PACE · PRIVACY",
    title: "Your movement is personal.",
    intro: "PACE is designed around private-by-default activity tracking. You choose whether to make your athlete profile public or share an activity summary.",
    sections: [
      ["Information you provide", "PACE processes your username and authentication information to create and secure your account. The 8-digit access code is used by the current PACE ID sign-in flow. Keep it private."],
      ["Activity and location data", "When you record a workout, PACE uses your device location to calculate and display your route. Signed-in activity records may be synchronized to the PACE Supabase project. Nearby discovery sends your current coordinates to the OpenStreetMap Overpass service only after you request a nearby search."],
      ["Sharing and visibility", "Profiles start private. If you opt into a public profile and share an activity, PACE publishes a limited summary such as activity type, date, duration and distance. GPS route coordinates are not included in the public activity summary."],
      ["Storage and third parties", "PACE uses Supabase for authentication and cloud data, Vercel for hosting, and OpenStreetMap services for map and nearby-place data. Their services are subject to their own terms and privacy policies."],
      ["Your choices", "You can keep your profile private, unshare activity summaries, and sign out. Contact the PACE team through the project repository for privacy questions or account assistance."]
    ]
  },
  terms: {
    eyebrow: "PACE · TERMS",
    title: "Move with purpose. Use PACE responsibly.",
    intro: "PACE is an evolving fitness-tracking and community product. By using it, you agree to use the service lawfully and responsibly.",
    sections: [
      ["Fitness and safety", "PACE is not medical advice, a coaching service, or an emergency service. Route data and nearby map features may be incomplete or inaccurate. Check local conditions and use your own judgement before exercising."],
      ["Account security", "You are responsible for keeping your PACE ID access code private and for activity performed through your account. Do not share your code with another person."],
      ["Location and route data", "GPS accuracy depends on your device, surroundings and permissions. PACE does not guarantee route accuracy, safety, elevation accuracy or uninterrupted recording."],
      ["Community conduct", "Do not impersonate others, harass athletes, publish unlawful content or misuse location and activity information. Respect other athletes' privacy."],
      ["Availability", "PACE is provided as an evolving service and may change, be interrupted or have features removed as the product develops."]
    ]
  },
  help: {
    eyebrow: "PACE · HELP",
    title: "A clearer start.",
    intro: "A few practical notes for getting started with PACE.",
    sections: [
      ["Create your PACE ID", "Choose a username with 3–20 lowercase letters, numbers or underscores. PACE generates an 8-digit access code. Copy it and save it in a password manager or another private place before leaving the confirmation screen."],
      ["Lost your access code?", "The current authentication service does not yet support verified-email recovery. Check your password manager or secure notes. Do not send your access code to anyone. A secure reset flow needs a verified email address and a dedicated backend function."],
      ["Record an activity", "Open Home, choose Run, Ride or Walk, then start recording. Allow location access while using the app. Keep the screen open during a recording; background GPS recording is not guaranteed."],
      ["Sync and offline use", "Completed activities are saved locally when browser storage is available and synced to your account when connected. If sync fails, reopen PACE when online to retry. Do not clear browser data before confirming your activities are synced."],
      ["Contact", "For product issues or feature requests, use the issue tracker in the PACE GitHub repository."]
    ]
  },
  about: {
    eyebrow: "ABOUT PACE",
    title: "Move with purpose.",
    intro: "PACE is an athlete-first movement log for runners, walkers and cyclists. It brings activity recording, training progress, route discovery and an opt-in community into one focused experience.",
    sections: [
      ["Built around progress", "Track sessions, review distance and active time, build consistency and export your GPS routes."],
      ["Made for local movement", "Explore mapped parks and paths around your current location. Early discovery is based on OpenStreetMap data and is not turn-by-turn navigation."],
      ["A community by choice", "Profiles start private. You decide when to share activity summaries and join the wider PACE community."],
      ["The product is evolving", "PACE is actively developed. Some features common to mature fitness platforms, including secure access-code recovery, detailed splits, kudos, advanced personal records and background GPS recording, are still on the roadmap."]
    ]
  }
} as const;

export default function InfoPage({ page }: { page: keyof typeof pages }) {
  const content = pages[page];
  return <main className="min-h-screen px-5 py-12 sm:py-20">
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-[#fc5200]">← Back to PACE</Link>
      <div className="mt-12 panel p-6 sm:p-10">
        <div className="eyebrow mb-3">{content.eyebrow}</div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-.06em]">{content.title}</h1>
        <p className="muted mt-4 leading-7">{content.intro}</p>
        <div className="mt-8 space-y-7">
          {content.sections.map(([heading, body]) => <section key={heading}>
            <h2 className="font-display text-lg font-semibold">{heading}</h2>
            <p className="muted text-sm leading-7 mt-2">{body}</p>
          </section>)}
        </div>
        <p className="muted text-xs mt-10 border-t pt-5">PACE · MOVE WITH PURPOSE</p>
      </div>
    </div>
  </main>;
}
