"use client";

import { FormEvent, useEffect, useState } from "react";
import { Activity, ArrowRight, Check, Copy, Eye, EyeOff, Fingerprint, KeyRound, LoaderCircle, ShieldCheck, UserRound } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import Dashboard from "@/components/dashboard";
import ThemeToggle from "@/components/theme-toggle";
import { supabase, supabaseConfigured } from "@/lib/supabase";

type Mode = "signin" | "create";
type Credentials = { username: string; code: string };

export default function PaceAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<Mode>("signin");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Credentials | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);
  const [showRecoveryHelp, setShowRecoveryHelp] = useState(false);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setUsername(data.session?.user.user_metadata?.username ?? "");
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next?.user.user_metadata?.username) setUsername(next.user.user_metadata.username);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!supabaseConfigured) { setError("PACE cloud is not configured on this deployment yet."); return; }
    const name = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(name)) {
      setError("Use 3–20 characters: lowercase letters, numbers or underscores.");
      return;
    }
    if (mode === "signin" && !/^\d{8}$/.test(code)) {
      setError("Enter your 8-digit PACE access code.");
      return;
    }
    setBusy(true);
    try {
      const functionName = mode === "create" ? "pace-register" : "pace-login";
      const body = mode === "create" ? { username: name } : { username: name, access_code: code };
      const { data, error: invokeError } = await supabase.functions.invoke(functionName, { body });
      if (invokeError) {
        const response = invokeError.context instanceof Response ? invokeError.context : null;
        const status = response?.status;
        const payload = response ? await response.clone().json().catch(() => null) as { error?: string; message?: string; code?: string } | null : null;
        const serverMessage = typeof data?.error === "string" ? data.error : payload?.error ?? payload?.message;
        if (status === 404 || payload?.code === "NOT_FOUND") throw new Error(`PACE ${functionName} is unavailable. The authentication Edge Function may not be deployed to this Supabase project yet.`);
        if (status === 429) throw new Error(serverMessage ?? "Too many attempts. Please wait before trying again.");
        if (mode === "signin" && (status === 400 || status === 401 || serverMessage === "Invalid username or access code.")) throw new Error("That username or 8-digit access code is incorrect. Check both and try again.");
        throw new Error(serverMessage ?? invokeError.message ?? "PACE could not reach its authentication service. Check your connection and try again.");
      }
      if (data?.error) throw new Error(String(data.error));
      if (data?.session?.access_token && data?.session?.refresh_token) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (sessionError) throw sessionError;
      }
      if (mode === "create") {
        if (!data?.access_code) throw new Error("The account was created but the code could not be displayed. Please contact support.");
        setError("");
        setCreated({ username: data.username, code: data.access_code });
        setCopied(false);
        setConfirmedSaved(false);
      } else {
        setCode("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCredentials() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText("PACE username: " + created.username + "\nPACE access code: " + created.code);
      setCopied(true);
    } catch {
      setError("Clipboard access was blocked. Write down your code before continuing.");
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setSession(null);
    setUsername("");
    setCode("");
  }

  if (loading) return <main className="min-h-screen grid place-items-center"><div className="flex items-center gap-3 text-sm text-[#737373]"><LoaderCircle aria-hidden="true" className="animate-spin text-[#fc5200]" size={18}/> Preparing your PACE session…</div></main>;

  if (!supabaseConfigured) return <main className="min-h-screen grid place-items-center px-5"><section className="panel max-w-md p-8 text-center"><div className="text-[#fc5200] mb-4"><ShieldCheck size={30} className="mx-auto"/></div><h1 className="font-display text-2xl font-semibold">PACE cloud setup pending</h1><p className="muted text-sm leading-6 mt-3">The application is deployed without its public Supabase environment variables. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the hosting project, then redeploy.</p></section></main>;

  if (created) return (
    <main className="min-h-screen grid place-items-center px-5 py-12">
      <div className="absolute right-5 top-5 z-20"><ThemeToggle /></div>
      <section className="w-full max-w-md panel p-6 sm:p-8">
        <div className="w-12 h-12 rounded-2xl bg-[#fc5200]/10 border border-[#fc5200]/20 text-[#fc5200] grid place-items-center mb-6"><ShieldCheck size={23}/></div>
        <div className="eyebrow mb-2">YOUR PACE ID IS READY</div>
        <h1 className="font-display text-3xl font-semibold tracking-[-.06em]">Your PACE ID is ready.</h1>
        <p className="muted text-sm leading-6 mt-3">This is your permanent 8-digit sign-in code. PACE only shows it once. Save it somewhere private before continuing.</p>
        <div className="rounded-2xl bg-[#f2f2f2] border border-[#dddddd] p-4 mt-6">
          <div className="eyebrow mb-2">USERNAME</div><div className="font-display text-lg font-semibold">{created.username}</div>
          <div className="eyebrow mt-5 mb-2">YOUR 8-DIGIT ACCESS CODE</div>
          <div className="font-display text-3xl sm:text-4xl tracking-[.2em] text-[#fc5200] tabular-nums">{created.code}</div>
        </div>
        {error && <p role="alert" className="mt-3 rounded-xl border border-[#f2b8b5] bg-[#fff0ef] px-3 py-2 text-xs text-[#a12622]">{error}</p>}
        <button type="button" onClick={copyCredentials} className="btn-secondary w-full mt-4 flex items-center justify-center gap-2">{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? "Credentials copied" : "Copy + save credentials"}</button>
        <label className="mt-4 flex items-start gap-3 rounded-xl border border-[#e4e7e4] p-3 text-sm leading-5"><input type="checkbox" checked={confirmedSaved} onChange={e => setConfirmedSaved(e.target.checked)} className="mt-1 accent-[#fc5200]"/> <span>I have saved my username and 8-digit code somewhere private.</span></label>
        <button type="button" disabled={!confirmedSaved} onClick={() => setCreated(null)} className="btn-primary w-full mt-3 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">I have saved my code <ArrowRight size={16}/></button>
        <p className="text-[11px] muted text-center mt-4">Never share your code. Anyone with it can access your PACE account.</p>
      </section>
    </main>
  );

  if (session) return <Dashboard username={username || session.user.user_metadata?.username || "Athlete"} onSignOut={signOut}/>;

  return (
    <main className="min-h-screen grid place-items-center px-5 py-12 relative overflow-hidden">
      <div className="absolute right-5 top-5 z-20"><ThemeToggle /></div>
      <div className="absolute inset-0 grid-bg opacity-40 pointer-events-none"/>
      <section className="w-full max-w-md relative">
        <header className="flex items-center justify-center gap-3 mb-9" aria-label="PACE — Move with purpose">
          <span aria-hidden="true" className="w-11 h-11 rounded-[14px] bg-[#fc5200] text-[#ffffff] grid place-items-center"><Activity size={24} strokeWidth={3}/></span>
          <span className="font-display text-3xl font-bold tracking-[-.09em]">PACE<span className="text-[#fc5200]">.</span></span>
        </header>
        <div className="panel p-6 sm:p-8 shadow-2xl shadow-black/20">
          <div className="eyebrow mb-2">{mode === "signin" ? "YOUR TRAINING STARTS HERE" : "JOIN THE PACE COMMUNITY"}</div>
          <h1 className="font-display text-3xl font-semibold tracking-[-.06em]">{mode === "signin" ? "Welcome back." : "Find your pace."}</h1>
          <p className="muted text-sm mt-2 mb-7">{mode === "signin" ? "Sign in with your username and secure PACE access code." : "Choose a username. We'll generate an 8-digit PACE access code."}</p>
          <form method="post" onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="pace-username" className="eyebrow block mb-2">USERNAME</label>
              <span className="relative block">
                <UserRound aria-hidden="true" size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#737373]"/>
                <input id="pace-username" name="username" value={username} onBlur={() => setUsernameTouched(true)} onChange={e => { const next = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20); setUsername(next); setUsernameTouched(true); if (/^[a-z0-9_]{3,20}$/.test(next)) setError(current => current === "Use 3–20 characters: lowercase letters, numbers or underscores." ? "" : current); }} autoComplete="username" aria-invalid={usernameTouched && username.length > 0 && !/^[a-z0-9_]{3,20}$/.test(username)} maxLength={20} minLength={3} required aria-describedby="username-help" placeholder="e.g. pace_runner" className="w-full rounded-xl bg-[#f2f2f2] border border-[#dddddd] focus:border-[#fc5200] outline-none pl-11 pr-4 py-3.5 text-sm placeholder:text-[#999999]"/>
              </span>
              <p id="username-help" className={`text-xs mt-2 ${usernameTouched && username.length > 0 && !/^[a-z0-9_]{3,20}$/.test(username) ? "text-[#c2410c]" : "muted"}`}>{usernameTouched && username.length > 0 && !/^[a-z0-9_]{3,20}$/.test(username) ? "Use 3–20 characters: lowercase letters, numbers or underscores." : "3–20 characters. Use lowercase letters, numbers or underscores."}</p>
            </div>
            {mode === "signin" && <div>
              <label htmlFor="pace-access-code" className="eyebrow block mb-2">PACE ACCESS CODE</label>
              <span className="relative block">
                <KeyRound aria-hidden="true" size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#737373]"/>
                <input id="pace-access-code" name="access_code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0,8))} type={showCode ? "text" : "password"} inputMode="numeric" pattern="[0-9]{8}" autoComplete="current-password" maxLength={8} minLength={8} required aria-describedby="access-code-help" placeholder="8-digit code" className="w-full rounded-xl bg-[#f2f2f2] border border-[#dddddd] focus:border-[#fc5200] outline-none pl-11 pr-12 py-3.5 text-sm placeholder:text-[#999999] tracking-[.12em]"/>
                <button type="button" onClick={() => setShowCode(v => !v)} aria-label={showCode ? "Hide access code" : "Show access code"} aria-pressed={showCode} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-[#737373]"><span aria-hidden="true">{showCode ? <EyeOff size={18}/> : <Eye size={18}/>}</span></button>
              </span>
              <p id="access-code-help" className="muted text-xs mt-2">Enter the 8 digits from your PACE ID.</p>
            </div>}
            {error && <p role="alert" aria-live="assertive" className="rounded-xl border border-[#f2b8b5] bg-[#fff0ef] text-[#a12622] text-sm px-3 py-3">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full py-3.5 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-wait">
              {busy ? <LoaderCircle size={16} className="animate-spin"/> : <Fingerprint aria-hidden="true" size={17}/>}
              {busy ? "Please wait…" : mode === "signin" ? "Sign in to PACE" : "Create my PACE ID"}
            </button>
          </form>
          {mode === "signin" && <div className="mt-4 text-center"><button type="button" onClick={() => setShowRecoveryHelp(v => !v)} className="text-xs font-semibold text-[#fc5200] underline underline-offset-4">Lost your code?</button>{showRecoveryHelp && <div className="mt-3 rounded-xl border border-[#e4e7e4] bg-[#f7f8f7] p-3 text-left text-xs leading-5 muted">PACE IDs currently use a one-time 8-digit access code. This deployment does not yet have a verified-email recovery or reset flow, so we cannot safely issue a replacement code. Check your password manager, secure notes or the place where you saved your PACE ID. Do not share your code with anyone. Email-based recovery will require adding a verified email address and a dedicated secure reset service.</div>}</div>}
          <div className="flex items-center gap-3 my-6"><span className="h-px bg-[#29332b] flex-1"/><span className="text-[10px] muted uppercase tracking-widest">or</span><span className="h-px bg-[#29332b] flex-1"/></div>
          <button type="button" onClick={() => { setMode(mode === "signin" ? "create" : "signin"); setError(""); setCode(""); }} className="btn-secondary w-full">{mode === "signin" ? "Create a new PACE ID" : "I already have a PACE ID"}</button>
          <p className="text-[10px] muted text-center leading-5 mt-6"><ShieldCheck aria-hidden="true" size={12} className="inline mr-1 text-[#fc5200]"/> Your code is securely hashed by Supabase Auth. Never share it.</p>
        </div>
        <footer className="text-center text-[10px] muted mt-6 tracking-wide">PACE · MOVE WITH PURPOSE<div className="mt-3 flex justify-center gap-4"><a href="/privacy" className="underline underline-offset-4">Privacy</a><a href="/terms" className="underline underline-offset-4">Terms</a><a href="/help" className="underline underline-offset-4">Help</a></div></footer>
      </section>
    </main>
  );
}
