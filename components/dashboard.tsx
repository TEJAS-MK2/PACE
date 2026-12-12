"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowUpRight, Bike, Compass, Flame, Footprints, Gauge, MapPin, Menu, MoreHorizontal, Play, Plus, Route, ShieldCheck, Trophy, Users, Watch, Pause, Square, Download } from "lucide-react";
import MapLibreMapPanel from "@/components/maplibre-map-panel";
import { supabase } from "@/lib/supabase";
import PaceCommunity from "@/components/pace-community";
import PaceExplore from "@/components/pace-explore";
import ThemeToggle from "@/components/theme-toggle";

type ActivityKind = "Run" | "Ride" | "Walk";
type Point = { lat:number; lon:number; at:number; accuracy?:number; altitude?:number|null };
type SavedActivity = { id:string; type:ActivityKind; distance:number; duration:number; date:string; points:Point[] };
type ActivityRow = { id:string; name:string; kind:ActivityKind; distance:string; time:string; pace:string; duration:string; color:string; record?:SavedActivity };

function exportGPX(activity:SavedActivity){const points=activity.points.map(p=>`<trkpt lat="${p.lat}" lon="${p.lon}"><ele>${p.altitude??0}</ele><time>${new Date(p.at).toISOString()}</time></trkpt>`).join("");const xml=`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="PACE" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>PACE ${activity.type}</name><trkseg>${points}</trkseg></trk></gpx>`;const url=URL.createObjectURL(new Blob([xml],{type:"application/gpx+xml"}));const a=document.createElement("a");a.href=url;a.download=`pace-${activity.type.toLowerCase()}-${activity.date.slice(0,10)}.gpx`;a.click();URL.revokeObjectURL(url);}
function fmtTime(s:number){const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=s%60;return h?String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(sec).padStart(2,"0"):String(m).padStart(2,"0")+":"+String(sec).padStart(2,"0")}
function distance(points:Point[]){let total=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],r=6371000,dLat=(b.lat-a.lat)*Math.PI/180,dLon=(b.lon-a.lon)*Math.PI/180,x=Math.sin(dLat/2)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dLon/2)**2;total+=2*r*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}return total;}
const MAX_SYNC_ROUTE_POINTS = 5000;
function getTimeGreeting(now = new Date()) {
 const hour = now.getHours();
 if (hour < 12) return "Good morning";
 if (hour < 17) return "Good afternoon";
 return "Good evening";
}
function isPoint(value:unknown): value is Point {
 if (!value || typeof value !== "object") return false;
 const point = value as Partial<Point>;
 return Number.isFinite(point.lat)&&Number.isFinite(point.lon)&&Number.isFinite(point.at)&&Math.abs(point.lat as number)<=90&&Math.abs(point.lon as number)<=180;
}
function parseSavedActivities(value:unknown):SavedActivity[] {
 if (!Array.isArray(value)) return [];
 return value.filter((entry): entry is SavedActivity => {
  if (!entry || typeof entry !== "object") return false;
  const item=entry as Partial<SavedActivity>;
  return typeof item.id==="string"&&item.id.length>0&&(item.type==="Run"||item.type==="Ride"||item.type==="Walk")&&Number.isFinite(item.distance)&&Number(item.distance)>=0&&Number.isFinite(item.duration)&&Number(item.duration)>=0&&typeof item.date==="string"&&Number.isFinite(Date.parse(item.date))&&Array.isArray(item.points);
 }).map(item=>({...item,points:item.points.filter(isPoint)})).slice(0,100);
}
function compactRouteForSync(points:Point[],maxPoints=MAX_SYNC_ROUTE_POINTS):Point[] {
 if(points.length<=maxPoints)return points;
 if(maxPoints<2)return points.length?[points[0]]:[];
 return Array.from({length:maxPoints},(_,index)=>points[Math.round(index*(points.length-1)/(maxPoints-1))]);
}
function writeLocalActivities(activities:SavedActivity[]):boolean {
 try{localStorage.setItem("pace-activities",JSON.stringify(activities));return true;}catch{return false;}
}

export default function Dashboard({username = "Athlete", onSignOut}: {username?: string; onSignOut?: () => void}){
 const [tab,setTab]=useState("Overview"),[tracking,setTracking]=useState(false),[paused,setPaused]=useState(false),[seconds,setSeconds]=useState(0),[points,setPoints]=useState<Point[]>([]),[kind,setKind]=useState<ActivityKind>("Run"),[saved,setSaved]=useState<SavedActivity[]>([]),[error,setError]=useState(""),[mobileOpen,setMobileOpen]=useState(false),[cloudStatus,setCloudStatus]=useState<"syncing"|"synced"|"offline">("syncing");
 const watchId=useRef<number|null>(null), timer=useRef<ReturnType<typeof setInterval>|null>(null), pausedRef=useRef(false), lastAccepted=useRef<Point|null>(null);
 useEffect(()=>{
  let alive=true;
  async function hydrateAndSync(){
   try {
    let local:SavedActivity[]=[];
    let localReadFailed=false;
    try {
     const resetVersion="pace-global-user-reset-2026-12-12";
     if(localStorage.getItem("pace-data-epoch")!==resetVersion){localStorage.removeItem("pace-activities");localStorage.setItem("pace-data-epoch",resetVersion);}
     const raw=localStorage.getItem("pace-activities");if(raw)local=parseSavedActivities(JSON.parse(raw));
    } catch {localReadFailed=true;}
    if(alive)setSaved(local);
    const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;
    if(!user){if(alive)setCloudStatus("offline");return;}
    const {data:remote,error:fetchError}=await supabase.from("pace_activities").select("client_id,activity_type,started_at,duration_seconds,distance_meters,route_points").order("started_at",{ascending:false}).limit(100);if(fetchError)throw fetchError;
    const cloud:SavedActivity[]=(remote??[]).map(row=>({id:row.client_id,type:(row.activity_type==="Ride"?"Ride":row.activity_type==="Walk"?"Walk":"Run") as ActivityKind,distance:Number(row.distance_meters)/1000,duration:Number(row.duration_seconds),date:row.started_at,points:Array.isArray(row.route_points)?compactRouteForSync(row.route_points.filter(isPoint)):[]})).filter(item=>item.id&&Number.isFinite(item.distance)&&Number.isFinite(item.duration)&&Number.isFinite(Date.parse(item.date)));
    const merged=Array.from(new Map([...cloud,...local].map(item=>[item.id,item])).values()).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,100);
    if(alive){setSaved(merged);setCloudStatus(local.length?"syncing":"synced");}
    const mergedStored=writeLocalActivities(merged);
    if(local.length){
     const rows=local.map(item=>({user_id:user.id,client_id:item.id,activity_type:item.type,started_at:item.date,duration_seconds:item.duration,distance_meters:item.distance*1000,route_points:compactRouteForSync(item.points)}));
     for(let offset=0;offset<rows.length;offset+=5){
      const {error:uploadError}=await supabase.from("pace_activities").upsert(rows.slice(offset,offset+5),{onConflict:"user_id,client_id",ignoreDuplicates:true});if(uploadError)throw uploadError;
     }
    }
    if(alive){setCloudStatus("synced");setError(!mergedStored?"PACE could not update browser storage. Cloud activities are available, but offline changes may not be retained.":localReadFailed?"The local activity cache could not be read; PACE restored any workouts available from your account.":"");}
   } catch {if(alive){setCloudStatus("offline");setError("Could not sync PACE activities. Your locally saved workouts will be retried when you reopen the app and reconnect.");}}
  }
  void hydrateAndSync();
  if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{if(alive)setError("Offline support could not be enabled on this device. PACE can still be used online.");});
  return()=>{alive=false;if(watchId.current!==null)navigator.geolocation?.clearWatch(watchId.current);if(timer.current)clearInterval(timer.current)};
 },[]);
 const km=distance(points)/1000;
 const pace=km>0?seconds/60/km:0;
 const speedKmh=seconds>0?km*3600/seconds:0;
 const liveMetricValue=kind==="Ride"?(speedKmh>0?speedKmh.toFixed(1):"—"):(pace>0?Math.floor(pace)+":"+String(Math.round((pace%1)*60)).padStart(2,"0"):"—:—");
 const liveMetricLabel=kind==="Ride"?"KM/H":"MIN/KM";
 function start(){setError("");if(!navigator.geolocation){setError("GPS is not supported by this browser.");return;}if(!window.isSecureContext){setError("GPS requires HTTPS or localhost. Open PACE over a secure connection.");return;}setTracking(true);setPaused(false);pausedRef.current=false;lastAccepted.current=null;timer.current=setInterval(()=>setSeconds(v=>v+1),1000);watchId.current=navigator.geolocation.watchPosition(pos=>{if(pausedRef.current)return;const coords=pos.coords;const accuracy=coords.accuracy??999;if(accuracy>35)return;const p:Point={lat:coords.latitude,lon:coords.longitude,at:pos.timestamp,accuracy,altitude:coords.altitude};const previous=lastAccepted.current;if(previous){const segment=distance([previous,p]);const elapsed=Math.max((p.at-previous.at)/1000,1);const maxSpeed=kind==="Ride"?35:12;if(segment<3&&elapsed<12)return;if(segment/elapsed>maxSpeed)return;}lastAccepted.current=p;setPoints(old=>[...old,p]);},err=>setError(err.message),{enableHighAccuracy:true,maximumAge:1000,timeout:20000});}
 function pause(){setPaused(v=>{pausedRef.current=!v;return !v});if(timer.current){clearInterval(timer.current);timer.current=null}else timer.current=setInterval(()=>setSeconds(v=>v+1),1000)}
 function finish(){
  if(watchId.current!==null)navigator.geolocation.clearWatch(watchId.current);
  watchId.current=null;if(timer.current)clearInterval(timer.current);timer.current=null;pausedRef.current=false;setTracking(false);setPaused(false);
  if(points.length>1&&km>=0.01){
   const item:SavedActivity={id:crypto.randomUUID(),type:kind,distance:km,duration:seconds,date:new Date().toISOString(),points};
   const next=[item,...saved].slice(0,100);setSaved(next);const savedLocally=writeLocalActivities(next);setCloudStatus("syncing");
   if(!savedLocally)setError("Browser storage is full or unavailable. PACE will still try to save this workout to your account.");
   void (async()=>{try{
    const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;if(!user)throw new Error("No active PACE session.");
    const {error:uploadError}=await supabase.from("pace_activities").upsert({user_id:user.id,client_id:item.id,activity_type:item.type,started_at:item.date,duration_seconds:item.duration,distance_meters:item.distance*1000,route_points:compactRouteForSync(item.points)},{onConflict:"user_id,client_id",ignoreDuplicates:true});
    if(uploadError)throw uploadError;setCloudStatus("synced");setError(savedLocally?"":"Workout synced to your account, but this device could not keep a local backup.");
   }catch{setCloudStatus("offline");setError(savedLocally?"Workout saved on this device. Cloud sync failed; PACE will retry next time you open the app with a connection.":"The workout could not be saved locally or synced. Check your connection and available device storage.");}})();
  }else if(points.length<=1)setError("Not enough accurate GPS points to save this activity.");
  setPoints([]);lastAccepted.current=null;setSeconds(0);
 }
 const currentMonthKm=useMemo(()=>{const now=new Date();return saved.filter(a=>{const d=new Date(a.date);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();}).reduce((n,a)=>n+a.distance,0);},[saved]);
 const weekActivity=useMemo(()=>{const days=Array.from({length:7},(_,i)=>{const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()-(6-i));const km=saved.filter(a=>new Date(a.date).toDateString()===date.toDateString()).reduce((n,a)=>n+a.distance,0);return {d:date.toLocaleDateString(undefined,{weekday:"short"}),km};});const max=Math.max(...days.map(d=>d.km),0.01);return days.map(d=>({...d,v:d.km/max*100}));},[saved]);
 const currentStreak=useMemo(()=>{const days=new Set(saved.map(a=>new Date(a.date).toDateString()));let streak=0;const date=new Date();date.setHours(0,0,0,0);if(!days.has(date.toDateString()))date.setDate(date.getDate()-1);while(days.has(date.toDateString())){streak++;date.setDate(date.getDate()-1);}return streak;},[saved]);
 const recentActivities:ActivityRow[]=[...saved.map(a=>({id:a.id,record:a,name:a.type+" session",kind:a.type,distance:a.distance.toFixed(2)+" km",time:new Date(a.date).toLocaleString(),pace:"—",duration:fmtTime(a.duration),color:"lime"}))].slice(0,5);
 return <main className="min-h-screen pb-12">
  <header className="border-b border-[#e6e6e6] sticky top-0 z-30 bg-[#f5f5f5]/90 backdrop-blur-xl"><div className="shell h-[72px] flex items-center justify-between">
   <a href="#" className="flex items-center gap-2.5"><span className="w-8 h-8 rounded-[10px] bg-[#fc5200] text-[#ffffff] grid place-items-center"><Activity size={19} strokeWidth={3}/></span><span className="font-display text-[22px] font-bold tracking-[-.08em]">PACE<span className="text-[#fc5200]">.</span></span></a>
   <nav className="desktop-nav flex items-center gap-8">{["Overview","Activities","Explore","Community"].map(n=><button key={n} onClick={()=>setTab(n)} className={`navlink ${tab===n?"active":""}`}>{n}</button>)}</nav>
   <div className="flex items-center gap-3"><ThemeToggle/><button className="btn-primary hidden sm:flex items-center gap-2" onClick={()=>{setTab("Overview");document.getElementById("recorder")?.scrollIntoView({behavior:"smooth"})}}><Plus size={16}/> Record activity</button><button type="button" title="Sign out" aria-label="Sign out of PACE" onClick={onSignOut} className="w-9 h-9 rounded-full border border-[#dddddd] grid place-items-center text-[#fc5200] font-bold text-xs">{username.slice(0,2).toUpperCase()}</button><button className="md:hidden text-[#242428]" onClick={()=>setMobileOpen(!mobileOpen)} aria-label="Toggle menu"><Menu/></button></div>
  </div>{mobileOpen&&<div className="shell pb-4 flex gap-5 flex-wrap">{["Overview","Activities","Explore","Community"].map(n=><button key={n} className="navlink" onClick={()=>{setTab(n);setMobileOpen(false)}}>{n}</button>)}</div>}</header>
  <div className="shell pt-9">
  {error&&!tracking&&<div role="status" className="mb-5 rounded-xl border border-[#f2b8b5] bg-[#fff0ef] px-4 py-3 text-sm text-[#a12622]">{error}</div>}
  {tab==="Overview"?<>
   <div className="flex flex-wrap items-end justify-between gap-4 mb-8"><div className="pace-welcome"><div className="min-w-0 relative z-10"><div className="eyebrow mb-3">{new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"}).toUpperCase()} · YOUR TRAINING SPACE</div><h1 className="font-display text-3xl sm:text-[42px] font-semibold tracking-[-.065em] leading-[1.05]">{getTimeGreeting()}, {username.replace(/_/g, " ")}<span className="lime">.</span></h1><p className="muted text-sm mt-3 max-w-md">Every session is a step forward. Make today count.</p></div><div className="pace-welcome-art" aria-hidden="true"><svg viewBox="0 0 320 150" fill="none"><path d="M8 116C42 116 52 33 92 57S137 128 171 85 219 8 250 40 287 86 312 20" stroke="#FC5200" strokeWidth="4" strokeLinecap="round"/><path d="M8 136C45 136 60 87 92 98S142 142 178 111 225 54 252 75 286 106 312 68" stroke="#FC5200" strokeOpacity=".2" strokeWidth="2" strokeLinecap="round"/><circle cx="250" cy="40" r="7" fill="#FC5200"/><circle cx="250" cy="40" r="16" stroke="#FC5200" strokeOpacity=".25" strokeWidth="2"/></svg><span>FIND YOUR PACE</span></div></div><div className="flex items-center gap-2 text-xs muted border border-[#e2e2e2] rounded-full px-3 py-2"><ShieldCheck size={14} className="lime"/> {cloudStatus==="syncing"?"Syncing activities…":cloudStatus==="synced"?"Activities synced to your PACE account":"Saved locally · cloud sync pending"}</div></div>
   <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-5">
    {[{label:"DISTANCE THIS MONTH",value:currentMonthKm.toFixed(1),unit:"km",delta:"All recorded",up:true,icon:Route},{label:"ACTIVITIES",value:String(saved.length),unit:"sessions",delta:"Recorded sessions",up:true,icon:Activity},{label:"ACTIVE TIME",value:(saved.reduce((n,a)=>n+a.duration,0)/3600).toFixed(1),unit:"hours",delta:"Recorded time",up:true,icon:Watch},{label:"CURRENT STREAK",value:String(currentStreak),unit:"days",delta:"Consecutive active days",up:true,icon:Flame}].map(m=><div key={m.label} className="panel p-4 sm:p-5"><div className="flex justify-between items-center mb-5"><span className="eyebrow text-[9px] sm:text-[10px]">{m.label}</span><m.icon size={16} className="text-[#737373]"/></div><div className="flex items-baseline gap-2"><span className="metric">{m.value}</span><span className="text-xs muted">{m.unit}</span></div><div className="flex items-center gap-1 mt-2 text-[11px] text-[#fc5200]"><ArrowUpRight size={13}/> {m.delta}</div></div>)}
   </section>
   <div className="grid grid-cols-1 xl:grid-cols-[1.55fr_1fr] gap-5">
    <div className="space-y-5">
     <section id="recorder" className="panel overflow-hidden">
      <div className="p-5 sm:p-6 flex items-center justify-between"><div><div className="eyebrow mb-1">ACTIVITY RECORDER</div><h2 className="font-display text-xl font-semibold tracking-tight">Ready when you are.</h2></div><span className="text-[10px] uppercase tracking-wider text-[#fc5200] bg-[#fc5200]/10 border border-[#fc5200]/20 rounded-full px-3 py-1.5">GPS enabled</span></div>
      {!tracking?<div className="px-5 sm:px-6 pb-6"><div className="flex gap-2 mb-4">{[{n:"Run",I:Footprints},{n:"Ride",I:Bike},{n:"Walk",I:Compass}].map(({n,I})=><button key={n} onClick={()=>setKind(n as ActivityKind)} className={`flex-1 rounded-xl py-3 border flex items-center justify-center gap-2 text-sm font-semibold ${kind===n?"bg-[#fc5200]/10 border-[#fc5200]/50 text-[#fc5200]":"bg-[#f2f2f2] border-[#e2e2e2] text-[#737373]"}`}><I size={16}/>{n}</button>)}</div><div className="rounded-xl overflow-hidden mb-4"><MapLibreMapPanel points={points} live={tracking}/></div><button onClick={start} className="btn-primary w-full flex justify-center items-center gap-2 py-3.5"><Play size={16} fill="currentColor"/> Start {kind.toLowerCase()}</button><p className="text-[10px] muted text-center mt-3">GPS permission is requested only when you start recording.</p></div>:
      <div className="px-5 sm:px-6 pb-6"><div className="rounded-xl overflow-hidden mb-4"><MapLibreMapPanel points={points} live={tracking}/></div><div className="grid-bg rounded-xl p-5 mb-4"><div className="eyebrow text-center mb-2">LIVE {kind.toUpperCase()} · GPS RECORDING</div><div className="font-display text-5xl sm:text-6xl text-center tracking-[-.06em] tabular-nums">{fmtTime(seconds)}</div><div className="grid grid-cols-3 gap-2 mt-5 text-center"><div><div className="metric text-2xl">{km.toFixed(2)}</div><div className="eyebrow mt-1">KM</div></div><div><div className="metric text-2xl">{liveMetricValue}</div><div className="eyebrow mt-1">{liveMetricLabel}</div></div><div><div className="metric text-2xl">{points.length}</div><div className="eyebrow mt-1">GPS POINTS</div></div></div></div>{error&&<p className="text-xs text-red-400 mb-3">{error}</p>}<div className="flex gap-2"><button onClick={pause} className="btn-secondary flex-1 flex items-center justify-center gap-2">{paused?<Play size={15}/>:<Pause size={15}/>} {paused?"Resume":"Pause"}</button><button onClick={finish} className="btn-primary flex-1 flex items-center justify-center gap-2"><Square size={14} fill="currentColor"/> Finish</button></div></div>}
     </section>
     <section className="panel p-5 sm:p-6"><div className="flex justify-between items-center mb-5"><div><div className="eyebrow mb-1">YOUR PROGRESS</div><h2 className="font-display text-xl font-semibold">Weekly activity</h2></div><span className="text-xs muted">Last 7 days</span></div><div className="flex items-end justify-between gap-2 h-[150px] px-1">{weekActivity.map((b,i)=><div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-2"><div className="w-full max-w-[34px] rounded-t-md relative" style={{height:b.v+"%",background:b.km>0?"#fc5200":"#e5e5e5"}}/><span className="text-[10px] muted">{b.d}</span></div>)}</div><div className="flex justify-between mt-4 pt-4 border-t border-[#e8e8e8] text-xs"><span className="muted">{saved.filter(a=>Date.now()-Date.parse(a.date)<7*86400000).length} activities in the last 7 days</span><span className="lime font-semibold">{saved.reduce((n,a)=>n+a.distance,0).toFixed(1)} km recorded</span></div><div className="progress mt-3"><span style={{width:Math.min(saved.filter(a=>Date.now()-Date.parse(a.date)<7*86400000).length/5*100,100)+"%"}}/></div></section>
     <section className="panel p-5 sm:p-6"><div className="flex items-center justify-between mb-4"><div><div className="eyebrow mb-1">RECENT SESSIONS</div><h2 className="font-display text-xl font-semibold">Your activity</h2></div><button onClick={()=>setTab("Activities")} className="text-xs lime font-bold">View all ↗</button></div><div className="divide-y divide-[#e8e8e8]">{recentActivities.map((a,i)=><div key={i} className="activity-row -mx-2 px-2 py-4 rounded-lg flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-[#fc5200]/10 text-[#fc5200] grid place-items-center">{a.kind==="Ride"?<Bike size={18}/>:<Footprints size={18}/>}</div><div className="flex-1 min-w-0"><div className="text-sm font-semibold">{a.name}</div><div className="text-[11px] muted mt-1">{a.time}</div></div><div className="text-right"><div className="text-sm font-display font-semibold">{a.distance}</div><div className="text-[11px] muted mt-1">{a.duration}</div></div>{a.record?<button onClick={()=>{if(a.record) exportGPX(a.record)}} aria-label="Export GPX route" title="Export GPX" className="text-[#fc5200] p-2"><Download size={16}/></button>:<button aria-label="More activity options" className="text-[#777777]"><MoreHorizontal size={18}/></button>}</div>)}</div></section>
    </div>
    <aside className="space-y-5">
     <section className="panel overflow-hidden"><div className="p-5 pb-3 flex justify-between items-center"><div><div className="eyebrow mb-1">ROUTE DISCOVERY</div><h2 className="font-display text-xl font-semibold">Explore nearby</h2></div><Compass className="lime" size={20}/></div><div className="h-[150px] grid-bg flex items-center justify-center"><div className="text-center"><MapPin className="lime mx-auto mb-2" size={25}/><div className="text-xs font-semibold">Explore routes on the map</div><div className="text-[10px] muted mt-1">Route discovery is coming next</div></div></div><div className="p-5 pt-4"><p className="text-sm font-semibold">Parks, paths and cycleways nearby</p><p className="text-[11px] muted mt-1">Discover mapped places around your current location.</p><button onClick={()=>setTab("Explore")} className="btn-secondary w-full mt-4">Discover nearby</button></div></section>
     <section className="panel p-5"><div className="flex items-center justify-between mb-4"><div><div className="eyebrow mb-1">COMMUNITY</div><h2 className="font-display text-xl font-semibold">Your people</h2></div><Users size={19} className="lime"/></div><p className="text-xs muted leading-relaxed">Share selected workout summaries, follow athletes and create training clubs. Your profile starts private.</p><button onClick={()=>setTab("Community")} className="btn-secondary w-full mt-4">Open community</button></section>
     <section className="panel p-5"><div className="flex items-center gap-2 mb-4"><Trophy size={17} className="lime"/><div className="eyebrow">MONTHLY CHALLENGE</div></div><h3 className="font-display text-lg font-semibold">The 50K Club</h3><p className="text-xs muted mt-1">Cover 50 kilometres this month.</p><div className="flex justify-between text-xs mt-5 mb-2"><span className="muted">Your progress</span><span className="font-semibold">{currentMonthKm.toFixed(1)} / 50 km</span></div><div className="progress"><span style={{width:Math.min(currentMonthKm/50*100,100)+"%"}}/></div><div className="text-[10px] muted mt-3">Challenge progress will use your recorded activities.</div></section>
     <section className="rounded-2xl border border-[#38442d] bg-gradient-to-br from-[#ffffff] to-[#ffffff] p-5"><div className="flex items-center gap-2 text-[#fc5200] mb-3"><Gauge size={18}/><span className="eyebrow !text-[#fc5200]">PACE INSIGHT</span></div><p className="font-display text-lg font-semibold leading-snug">Consistency beats intensity.</p><p className="text-xs text-[#737373] leading-relaxed mt-2">A steady training rhythm is a strong foundation. Build gradually and leave room for recovery.</p></section>
    </aside>
   </div>
   </>:tab==="Activities"?<section className="panel p-5 sm:p-6"><div className="eyebrow mb-1">TRAINING LOG</div><h1 className="font-display text-3xl font-semibold">All activities</h1><p className="muted text-sm mt-2 mb-5">Your recorded sessions and private GPS routes.</p>{saved.length===0?<div className="py-12 text-center muted text-sm">No activities yet. Record your first session to get started.</div>:<div className="divide-y divide-[#eee]">{saved.map(a=><article key={a.id} className="py-4 grid sm:grid-cols-[1fr_auto_auto] gap-3 items-center"><div><div className="font-semibold text-sm">{a.type} · {a.distance.toFixed(2)} km</div><div className="muted text-xs mt-1">{new Date(a.date).toLocaleString()} · {fmtTime(a.duration)}</div><div className="muted text-[11px] mt-1">{a.points.length} GPS points · Private route</div></div><button onClick={()=>exportGPX(a)} className="btn-secondary flex items-center justify-center gap-2 text-xs"><Download size={14}/> Export GPX</button><button onClick={()=>{setPoints(a.points);setTab("Overview");document.getElementById("recorder")?.scrollIntoView({behavior:"smooth"})}} className="btn-secondary text-xs">View route</button></article>)}</div>}</section>:tab==="Explore"?<PaceExplore/>:<PaceCommunity username={username}/>}<footer className="mt-10 pt-5 border-t border-[#e6e6e6] flex flex-wrap justify-between gap-3 text-[10px] muted"><span>© 2026 PACE · MOVE WITH PURPOSE</span><span className="flex gap-4"><a href="/privacy">Privacy</a><a href="/help">Help</a><a href="/about">About</a><a href="/terms">Terms</a></span></footer>
  </div>
 </main>
}
