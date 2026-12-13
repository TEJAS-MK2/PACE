"use client";

import { useMemo } from "react";
import { Activity, Bike, CalendarDays, Footprints, Gauge, TrendingUp, Waves } from "lucide-react";

type TrainingActivity = { id:string; type:"Run"|"Ride"|"Walk"; distance:number; duration:number; date:string; points?:unknown[] };

function formatDuration(seconds:number) {
  const h=Math.floor(seconds/3600), m=Math.floor((seconds%3600)/60);
  return h ? `${h}h ${m}m` : `${m} min`;
}
function paceLabel(activity:TrainingActivity) {
  if(activity.distance<=0 || activity.duration<=0) return "—";
  if(activity.type==="Ride") return `${(activity.distance*3600/activity.duration).toFixed(1)} km/h`;
  const pace=activity.duration/60/activity.distance;
  return `${Math.floor(pace)}:${String(Math.round((pace%1)*60)).padStart(2,"0")} /km`;
}
function weekStart(date:Date) {
  const d=new Date(date); d.setHours(0,0,0,0);
  const day=(d.getDay()+6)%7; d.setDate(d.getDate()-day); return d;
}

export default function PaceTraining({ activities }:{activities:TrainingActivity[]}) {
  const data=useMemo(()=>{
    const now=new Date(), thisWeek=weekStart(now);
    const weeks=Array.from({length:8},(_,i)=>{
      const start=new Date(thisWeek); start.setDate(start.getDate()-(7*(7-i)));
      const end=new Date(start); end.setDate(end.getDate()+7);
      const items=activities.filter(a=>{const t=Date.parse(a.date);return t>=start.getTime()&&t<end.getTime()});
      return {label:start.toLocaleDateString(undefined,{month:"short",day:"numeric"}),km:items.reduce((s,a)=>s+a.distance,0),count:items.length,seconds:items.reduce((s,a)=>s+a.duration,0)};
    });
    const current=activities.filter(a=>Date.parse(a.date)>=thisWeek.getTime()&&Date.parse(a.date)<=now.getTime());
    const previousStart=new Date(thisWeek);previousStart.setDate(previousStart.getDate()-7);
    const previous=activities.filter(a=>{const t=Date.parse(a.date);return t>=previousStart.getTime()&&t<thisWeek.getTime()});
    const totalKm=activities.reduce((s,a)=>s+a.distance,0);
    const totalSeconds=activities.reduce((s,a)=>s+a.duration,0);
    const activeDays=new Set(activities.filter(a=>Date.now()-Date.parse(a.date)<=28*86400000).map(a=>new Date(a.date).toDateString())).size;
    const types=["Run","Ride","Walk"].map(type=>({type,count:activities.filter(a=>a.type===type).length,km:activities.filter(a=>a.type===type).reduce((s,a)=>s+a.distance,0)}));
    const recent=[...activities].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,5);
    return {weeks,currentKm:current.reduce((s,a)=>s+a.distance,0),currentCount:current.length,previousKm:previous.reduce((s,a)=>s+a.distance,0),totalKm,totalSeconds,activeDays,types,recent,maxWeek:Math.max(...weeks.map(w=>w.km),1)};
  },[activities]);
  const delta=data.currentKm-data.previousKm;
  const deltaLabel=data.previousKm===0?(data.currentKm>0?"First active week":"No activity yet"):`${delta>=0?"+":""}${delta.toFixed(1)} km vs last week`;
  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><div className="eyebrow mb-2">TRAINING INTELLIGENCE</div><h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Understand your rhythm.</h1><p className="muted text-sm mt-2">A clear view of your recorded training load and consistency.</p></div><div className="text-xs muted flex items-center gap-2"><CalendarDays size={15}/> Last 8 weeks</div></div>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      <div className="panel p-4 sm:p-5"><div className="eyebrow mb-3">THIS WEEK</div><div className="metric">{data.currentKm.toFixed(1)}<span className="text-sm muted ml-1">km</span></div><p className="text-xs muted mt-2">{deltaLabel}</p></div>
      <div className="panel p-4 sm:p-5"><div className="eyebrow mb-3">SESSIONS THIS WEEK</div><div className="metric">{data.currentCount}</div><p className="text-xs muted mt-2">Recorded activities</p></div>
      <div className="panel p-4 sm:p-5"><div className="eyebrow mb-3">ACTIVE DAYS · 28D</div><div className="metric">{data.activeDays}<span className="text-sm muted ml-1">/ 28</span></div><p className="text-xs muted mt-2">Days with a recorded session</p></div>
      <div className="panel p-4 sm:p-5"><div className="eyebrow mb-3">TOTAL DISTANCE</div><div className="metric">{data.totalKm.toFixed(1)}<span className="text-sm muted ml-1">km</span></div><p className="text-xs muted mt-2">{formatDuration(data.totalSeconds)} recorded</p></div>
    </div>
    <div className="grid xl:grid-cols-[1.5fr_1fr] gap-5">
      <section className="panel p-5 sm:p-6"><div className="flex items-center justify-between gap-3 mb-6"><div><div className="eyebrow mb-1">WEEKLY DISTANCE</div><h2 className="font-display text-xl font-semibold">Volume trend</h2></div><TrendingUp className="text-[#fc5200]" size={20}/></div>
        <div className="h-48 flex items-end gap-2 sm:gap-3">{data.weeks.map((w,i)=><div key={w.label+i} className="flex-1 h-full flex flex-col justify-end items-center gap-2 min-w-0"><div className="w-full max-w-[42px] flex-1 flex items-end"><div className="w-full rounded-t-md transition-all" title={`${w.km.toFixed(1)} km`} style={{height:`${Math.max(w.km/data.maxWeek*100,w.km>0?4:1)}%`,background:i===7?"#fc5200":w.km>0?"#ffad86":"var(--line)"}}/></div><span className="text-[9px] sm:text-[10px] muted whitespace-nowrap">{w.label}</span><span className="text-[9px] muted tabular-nums">{w.km.toFixed(0)}</span></div>)}</div><p className="muted text-[10px] mt-4">Distance in kilometres. The current week may be incomplete.</p>
      </section>
      <section className="panel p-5 sm:p-6"><div className="eyebrow mb-1">ACTIVITY MIX</div><h2 className="font-display text-xl font-semibold mb-5">How you move</h2>
        <div className="space-y-5">{data.types.map(t=>{const Icon=t.type==="Ride"?Bike:t.type==="Walk"?Footprints:Activity;const pct=data.totalKm?Math.round(t.km/data.totalKm*100):0;return <div key={t.type}><div className="flex items-center justify-between mb-2"><span className="flex items-center gap-2 text-sm font-semibold"><Icon size={16} className="text-[#fc5200]"/>{t.type}</span><span className="text-xs muted">{t.count} · {t.km.toFixed(1)} km</span></div><div className="progress"><span style={{width:pct+"%"}}/></div></div>})}</div>
      </section>
    </div>
    <section className="panel p-5 sm:p-6"><div className="flex items-center gap-2 mb-1"><Gauge size={17} className="text-[#fc5200]"/><div className="eyebrow">RECENT PERFORMANCE</div></div><h2 className="font-display text-xl font-semibold mb-4">Your latest sessions</h2>
      {data.recent.length===0?<p className="muted text-sm py-6">Your training insights will appear after your first recorded activity.</p>:<div className="divide-y divide-[var(--line)]">{data.recent.map(a=><div key={a.id} className="py-3 flex items-center gap-3"><div className="w-9 h-9 rounded-xl bg-[#fc5200]/10 text-[#fc5200] grid place-items-center">{a.type==="Ride"?<Bike size={17}/>:a.type==="Walk"?<Footprints size={17}/>:<Activity size={17}/>}</div><div className="flex-1 min-w-0"><div className="text-sm font-semibold">{a.type} · {a.distance.toFixed(2)} km</div><div className="muted text-[11px] mt-1">{new Date(a.date).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})} · {formatDuration(a.duration)}</div></div><div className="text-right"><div className="text-sm font-semibold tabular-nums">{paceLabel(a)}</div><div className="muted text-[10px] mt-1">{a.type==="Ride"?"Average speed":"Average pace"}</div></div></div>)}</div>}
    </section>
    <div className="rounded-2xl border border-[#fc5200]/20 bg-[#fc5200]/[.06] p-4 sm:p-5 flex gap-3"><Waves size={19} className="text-[#fc5200] shrink-0 mt-0.5"/><div><div className="text-sm font-semibold">Train sustainably</div><p className="muted text-xs leading-relaxed mt-1">Use trends as context, not a target to chase every day. Increase training gradually and make recovery part of the plan. PACE only analyses sessions recorded in this app.</p></div></div>
  </section>;
}
