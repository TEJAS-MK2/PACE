"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Users, Trophy, ShieldCheck, Globe2, Lock, Plus, UserPlus, UserCheck, Footprints, Bike, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Profile={id:string;username:string;display_name:string|null;is_public:boolean};
type FeedItem={id:string;user_id:string;activity_type:string;started_at:string;duration_seconds:number;distance_meters:number};
type Club={id:string;name:string;description:string;created_at:string};
type OwnActivity={client_id:string;activity_type:string;started_at:string;duration_seconds:number;distance_meters:number};
type Membership={club_id:string;user_id:string};
type FollowRow={following_id:string};
type SharedRow={source_client_id:string};

export default function PaceCommunity({username}:{username:string}){
 const [userId,setUserId]=useState("");
 const [profile,setProfile]=useState<Profile|null>(null);
 const [feed,setFeed]=useState<FeedItem[]>([]);
 const [monthly,setMonthly]=useState<FeedItem[]>([]);
 const [profiles,setProfiles]=useState<Record<string,Profile>>({});
 const [clubs,setClubs]=useState<Club[]>([]);
 const [members,setMembers]=useState<Membership[]>([]);
 const [following,setFollowing]=useState<string[]>([]);
 const [shared,setShared]=useState<string[]>([]);
 const [ownActivities,setOwnActivities]=useState<OwnActivity[]>([]);
 const [busy,setBusy]=useState("");
 const [notice,setNotice]=useState("");
 const [clubName,setClubName]=useState("");
 const [clubDescription,setClubDescription]=useState("");
 const [loading,setLoading]=useState(true);

 const load=useCallback(async()=>{
  setLoading(true);
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){setLoading(false);return;}
  setUserId(user.id);
  const monthStart=new Date();monthStart.setDate(1);monthStart.setHours(0,0,0,0);
  const [p,f,c,m,follow,shares,mine,monthRows]=await Promise.all([
   supabase.from("pace_profiles").select("id,username,display_name,is_public").eq("id",user.id).maybeSingle(),
   supabase.from("pace_public_activities").select("id,user_id,activity_type,started_at,duration_seconds,distance_meters").order("started_at",{ascending:false}).limit(30),
   supabase.from("pace_clubs").select("id,name,description,created_at").order("created_at",{ascending:false}).limit(30),
   supabase.from("pace_club_members").select("club_id,user_id"),
   supabase.from("pace_follows").select("following_id").eq("follower_id",user.id),
   supabase.from("pace_public_activities").select("source_client_id").eq("user_id",user.id),
   supabase.from("pace_activities").select("client_id,activity_type,started_at,duration_seconds,distance_meters").eq("user_id",user.id).order("started_at",{ascending:false}).limit(30),
   supabase.from("pace_public_activities").select("id,user_id,activity_type,started_at,duration_seconds,distance_meters").gte("started_at",monthStart.toISOString()).limit(500)
  ]);
  if(p.data)setProfile(p.data as Profile);
  const items=(f.data??[]) as FeedItem[];setFeed(items);
  const monthlyItems=(monthRows.data??[]) as FeedItem[];setMonthly(monthlyItems);
  setClubs((c.data??[]) as Club[]);setMembers((m.data??[]) as Membership[]);
  setFollowing(((follow.data??[]) as FollowRow[]).map(x=>x.following_id));
  setShared(((shares.data??[]) as SharedRow[]).map(x=>x.source_client_id));
  setOwnActivities((mine.data??[]) as OwnActivity[]);
  const ids=Array.from(new Set([user.id,...items.map(x=>x.user_id),...monthlyItems.map(x=>x.user_id)]));
  if(ids.length){const {data:people}=await supabase.from("pace_profiles").select("id,username,display_name,is_public").in("id",ids);const map:Record<string,Profile>={};for(const person of (people??[]) as Profile[])map[person.id]=person;setProfiles(map);}
  setLoading(false);
 },[]);

 useEffect(()=>{void load();},[load]);

 async function toggleVisibility(){
  if(!profile)return;
  setBusy("profile");setNotice("");
  const next=!profile.is_public;
  const {error}=await supabase.from("pace_profiles").update({is_public:next}).eq("id",userId);
  if(error)setNotice("Could not update profile visibility. Please try again.");
  else{if(!next){await supabase.from("pace_public_activities").delete().eq("user_id",userId);setShared([]);}setProfile({...profile,is_public:next});setNotice(next?"Your profile is now visible to PACE athletes.":"Your profile is private again. Previously shared activity summaries were unpublished.");}
  setBusy("");
 }
 async function toggleShare(item:OwnActivity){
  const key=item.client_id;
  setBusy(key);setNotice("");
  const existing=shared.includes(key);
  const result=existing
   ? await supabase.from("pace_public_activities").delete().eq("user_id",userId).eq("source_client_id",key)
   : await supabase.from("pace_public_activities").insert({user_id:userId,source_client_id:key,activity_type:item.activity_type,started_at:item.started_at,duration_seconds:item.duration_seconds,distance_meters:item.distance_meters});
  if(result.error)setNotice("Could not update activity sharing.");
  else{setShared(old=>existing?old.filter(x=>x!==key):[...old,key]);await load();}
  setBusy("");
 }
 async function toggleFollow(target:string){
  const isFollowing=following.includes(target);setBusy(target);
  const result=isFollowing
   ? await supabase.from("pace_follows").delete().eq("follower_id",userId).eq("following_id",target)
   : await supabase.from("pace_follows").insert({follower_id:userId,following_id:target});
  if(!result.error)setFollowing(old=>isFollowing?old.filter(x=>x!==target):[...old,target]);
  else setNotice("Could not update your following list.");
  setBusy("");
 }
 async function createClub(e:FormEvent){
  e.preventDefault();if(clubName.trim().length<3)return;
  setBusy("club");setNotice("");
  const {data,error}=await supabase.from("pace_clubs").insert({owner_id:userId,name:clubName.trim(),description:clubDescription.trim()}).select("id,owner_id,name,description,created_at").single();
  if(error)setNotice("Club could not be created.");
  else if(data){await supabase.from("pace_club_members").insert({club_id:data.id,user_id:userId});setClubName("");setClubDescription("");setNotice("Your club is live.");await load();}
  setBusy("");
 }
 async function toggleClub(clubId:string){
  const joined=members.some(m=>m.club_id===clubId&&m.user_id===userId);setBusy(clubId);
  const result=joined?await supabase.from("pace_club_members").delete().eq("club_id",clubId).eq("user_id",userId):await supabase.from("pace_club_members").insert({club_id:clubId,user_id:userId});
  if(result.error)setNotice("Could not update club membership.");else await load();
  setBusy("");
 }

 const leaderboard=Object.values(monthly.reduce((acc,a)=>{const row=acc[a.user_id]??{user_id:a.user_id,km:0,sessions:0};row.km+=a.distance_meters/1000;row.sessions++;acc[a.user_id]=row;return acc;},{} as Record<string,{user_id:string;km:number;sessions:number}>)).sort((a,b)=>b.km-a.km).slice(0,10);

 return <div className="space-y-5">
  <div className="flex flex-wrap items-end justify-between gap-4"><div><div className="eyebrow mb-2">PACE COMMUNITY</div><h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">Find your people.</h1><p className="muted text-sm mt-2">Signed in as @{username}. Train together, share progress, and keep each other moving.</p></div><div className="rounded-full border border-[#e6e6e6] px-3 py-2 text-xs muted flex items-center gap-2"><Users size={14} className="lime"/> Community beta</div></div>
  {notice&&<div role="status" className="panel p-3 text-sm">{notice}</div>}
  <section className="panel p-5 sm:p-6"><div className="flex items-start gap-3"><div className="w-10 h-10 rounded-xl bg-[#fc5200]/10 text-[#fc5200] grid place-items-center"><ShieldCheck size={20}/></div><div className="flex-1"><h2 className="font-display text-lg font-semibold">Your privacy, your call</h2><p className="muted text-xs leading-relaxed mt-1">Your profile and workouts start private. Public sharing shows only activity type, date, duration and distance — never your GPS route or exact location.</p></div></div><div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#eee] pt-4"><div className="flex items-center gap-2 text-sm font-semibold">{profile?.is_public?<Globe2 size={16} className="lime"/>:<Lock size={16}/>} {profile?.is_public?"Public athlete profile":"Private athlete profile"}</div><button onClick={toggleVisibility} disabled={!profile||busy==="profile"} className="btn-primary">{busy==="profile"?"Saving…":profile?.is_public?"Make profile private":"Opt in to public profile"}</button></div></section>
  <section className="panel p-5 sm:p-6"><div className="eyebrow mb-1">YOUR ACTIVITY SHARING</div><h2 className="font-display text-xl font-semibold">Choose what appears on your profile</h2><p className="muted text-xs mt-1 mb-4">Only summaries are shared. GPS coordinates and route maps stay private.</p>{ownActivities.length===0?<p className="muted text-xs">Record an activity first and it will appear here.</p>:<div className="divide-y divide-[#eee]">{ownActivities.map(item=><div key={item.client_id} className="py-3 flex flex-wrap items-center gap-3"><div className="flex-1 min-w-0"><div className="font-semibold text-sm">{item.activity_type} · {(item.distance_meters/1000).toFixed(2)} km</div><div className="muted text-[11px]">{new Date(item.started_at).toLocaleDateString()} · {Math.round(item.duration_seconds/60)} min</div></div><button onClick={()=>toggleShare(item)} disabled={busy===item.client_id||!profile?.is_public} className="btn-secondary text-xs">{busy===item.client_id?"Saving…":shared.includes(item.client_id)?"Unshare activity":"Share summary"}</button></div>)}</div>}{!profile?.is_public&&<p className="text-[11px] text-[#a14a22] mt-3">Make your profile public before sharing individual activity summaries.</p>}</section>
  <div className="grid lg:grid-cols-[1.25fr_.75fr] gap-5">
   <section className="panel p-5 sm:p-6"><div className="flex items-center justify-between mb-5"><div><div className="eyebrow mb-1">ATHLETE FEED</div><h2 className="font-display text-xl font-semibold">Recent activity</h2></div><Users size={19} className="lime"/></div>
    {loading?<div className="py-12 text-center muted text-sm"><Loader2 className="animate-spin mx-auto mb-2"/>Loading community…</div>:feed.length===0?<div className="rounded-xl bg-[#f7f7f7] p-6 text-center"><Users size={25} className="mx-auto mb-2 text-[#fc5200]"/><p className="font-semibold text-sm">The feed is quiet for now.</p><p className="muted text-xs mt-1">Opt into a public profile and share an activity to start the community.</p></div>:<div className="divide-y divide-[#eee]">{feed.map(item=>{const person=profiles[item.user_id];return <article key={item.id} className="py-4 first:pt-0 last:pb-0"><div className="flex items-center gap-3"><div className="w-9 h-9 rounded-full bg-[#fc5200]/10 text-[#fc5200] grid place-items-center font-bold text-xs">{(person?.username??"P").slice(0,2).toUpperCase()}</div><div className="flex-1 min-w-0"><div className="text-sm font-semibold">{person?.display_name||person?.username||"PACE athlete"}</div><div className="muted text-[11px]">{new Date(item.started_at).toLocaleString()}</div></div>{item.user_id!==userId&&<button onClick={()=>toggleFollow(item.user_id)} disabled={busy===item.user_id} className="btn-secondary text-xs">{following.includes(item.user_id)?<><UserCheck size={13} className="inline mr-1"/>Following</>:<><UserPlus size={13} className="inline mr-1"/>Follow</>}</button>}</div><div className="ml-12 mt-3 flex items-center gap-5 text-xs"><span className="flex items-center gap-1.5 font-semibold">{item.activity_type==="Ride"?<Bike size={15}/>:<Footprints size={15}/>} {item.activity_type}</span><span><b>{(item.distance_meters/1000).toFixed(2)} km</b></span><span>{Math.round(item.duration_seconds/60)} min</span></div></article>})}</div>}
   </section>
   <section className="panel p-5 sm:p-6"><div className="flex items-center gap-2 mb-1"><Trophy size={18} className="lime"/><div className="eyebrow">MONTHLY LEADERBOARD</div></div><h2 className="font-display text-xl font-semibold mb-4">Distance leaders</h2>{leaderboard.length===0?<p className="muted text-xs leading-relaxed">No public activities this month yet. Shared activities will appear here.</p>:<div className="space-y-3">{leaderboard.map((entry,index)=><div key={entry.user_id} className="flex items-center gap-3"><span className="w-6 text-xs muted font-bold">#{index+1}</span><div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{profiles[entry.user_id]?.display_name||profiles[entry.user_id]?.username||"PACE athlete"}</div><div className="muted text-[10px]">{entry.sessions} sessions</div></div><span className="font-display font-bold text-sm">{entry.km.toFixed(1)} km</span></div>)}</div>}<p className="muted text-[10px] mt-4">Only opted-in profiles and individually shared activity summaries are counted.</p></section>
  </div>
  <section className="panel p-5 sm:p-6"><div className="flex items-center gap-2 mb-1"><Users size={18} className="lime"/><div className="eyebrow">TRAINING GROUPS</div></div><h2 className="font-display text-xl font-semibold">Clubs</h2><p className="muted text-xs mt-1 mb-5">Create a small crew or join a group that matches your rhythm.</p>
   <form onSubmit={createClub} className="grid sm:grid-cols-[1fr_1.4fr_auto] gap-2 mb-5"><input value={clubName} onChange={e=>setClubName(e.target.value)} maxLength={48} minLength={3} placeholder="Club name" className="rounded-xl border px-3 py-3 text-sm"/><input value={clubDescription} onChange={e=>setClubDescription(e.target.value)} maxLength={240} placeholder="What brings your club together?" className="rounded-xl border px-3 py-3 text-sm"/><button disabled={busy==="club"||clubName.trim().length<3} className="btn-primary flex items-center justify-center gap-2"><Plus size={15}/> Create club</button></form>
   {clubs.length===0?<p className="muted text-xs">No clubs yet. Start the first one.</p>:<div className="grid md:grid-cols-2 gap-3">{clubs.map(club=>{const count=members.filter(m=>m.club_id===club.id).length;const joined=members.some(m=>m.club_id===club.id&&m.user_id===userId);return <div key={club.id} className="rounded-xl border border-[#e8e8e8] p-4"><div className="flex justify-between gap-2"><div className="min-w-0"><div className="font-semibold text-sm truncate">{club.name}</div><p className="muted text-xs mt-1">{club.description||"A PACE training crew."}</p></div><span className="text-xs muted whitespace-nowrap">{count} public {count===1?"member":"members"}</span></div><button onClick={()=>toggleClub(club.id)} disabled={busy===club.id} className="btn-secondary text-xs mt-4 w-full">{joined?"Leave club":"Join club"}</button></div>})}</div>}
  </section>
 </div>;
}
