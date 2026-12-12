"use client";

import { useState } from "react";
import { Compass, MapPin, Navigation, RefreshCw, Trees, Footprints, Bike, ExternalLink } from "lucide-react";
import MapLibreMapPanel from "@/components/maplibre-map-panel";

type Place={id:number;name:string;lat:number;lon:number;kind:string;distance:number;tags:Record<string,string>};
type OverpassElement={id:number;lat?:number;lon?:number;center?:{lat:number;lon:number};tags?:Record<string,string>};
type OverpassResponse={elements:OverpassElement[]};
function meters(a:number,b:number,c:number,d:number){const r=6371000,rad=Math.PI/180,dl=(c-a)*rad,dn=(d-b)*rad,x=Math.sin(dl/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin(dn/2)**2;return 2*r*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}
export default function PaceExplore(){
 const [origin,setOrigin]=useState<{lat:number;lon:number}|null>(null);
 const [places,setPlaces]=useState<Place[]>([]);
 const [selected,setSelected]=useState<Place|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 async function discover(){
  if(!navigator.geolocation){setError("Location services are not available in this browser.");return;}
  setLoading(true);setError("");
  navigator.geolocation.getCurrentPosition(async pos=>{
   const lat=pos.coords.latitude,lon=pos.coords.longitude;setOrigin({lat,lon});
   const query=`[out:json][timeout:25];(node["leisure"="park"](around:5000,${lat},${lon});way["leisure"="park"](around:5000,${lat},${lon});relation["leisure"="park"](around:5000,${lat},${lon});way["highway"~"footway|path|pedestrian|cycleway"](around:5000,${lat},${lon});node["route"~"hiking|foot|bicycle"](around:5000,${lat},${lon}););out center tags 40;`;
   try{
    const response=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded;charset=UTF-8"},body:"data="+encodeURIComponent(query)});
    if(!response.ok)throw new Error("OpenStreetMap search is busy. Try again in a moment.");
    const json=await response.json() as OverpassResponse;
    const results=(json.elements??[]).map(el=>{const p=el.center??el;const tags=el.tags??{};const kind=tags.leisure==="park"?"Park":tags.highway==="cycleway"?"Cycle path":tags.highway==="footway"||tags.highway==="pedestrian"?"Walking path":tags.route==="bicycle"?"Cycling route":"Trail";return {id:el.id,name:tags.name??tags["name:en"]??kind,lat:Number(p.lat),lon:Number(p.lon),kind,distance:meters(lat,lon,Number(p.lat),Number(p.lon)),tags};}).filter((p:Place)=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)).sort((a:Place,b:Place)=>a.distance-b.distance).slice(0,24);
    setPlaces(results);setSelected(results[0]??null);
    if(!results.length)setError("No mapped parks or paths were found within 5 km. Try a wider search later.");
   }catch(e){setError(e instanceof Error?e.message:"Could not load nearby places.");}
   finally{setLoading(false);}
  },e=>{setError(e.message||"Location permission was not granted.");setLoading(false);},{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
 }
 return <div className="space-y-5">
  <div className="flex flex-wrap items-end justify-between gap-4"><div><div className="eyebrow mb-2">ROUTE DISCOVERY</div><h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">Find somewhere to move.</h1><p className="muted text-sm mt-2">Discover mapped parks, footpaths and cycling routes around you.</p></div><button onClick={discover} disabled={loading} className="btn-primary flex items-center gap-2">{loading?<RefreshCw size={16} className="animate-spin"/>:<Navigation size={16}/>} {loading?"Searching…":"Find places near me"}</button></div>
  <div className="rounded-xl border border-[#f3c9b7] bg-[#fff7f2] p-3 text-xs text-[#7a3b20]">Location is requested only when you tap “Find places near me”. Coordinates are sent to OpenStreetMap’s public Overpass service to find nearby mapped features. PACE does not store your search location.</div>
  {error&&<div role="status" className="panel p-4 text-sm muted">{error}</div>}
  {selected&&<section className="panel overflow-hidden"><div className="p-4 sm:p-5 flex items-center justify-between"><div><div className="eyebrow mb-1">NEARBY MAP</div><h2 className="font-display text-lg font-semibold">{selected.name}</h2><p className="muted text-xs mt-1">{selected.kind} · {(selected.distance/1000).toFixed(1)} km away</p></div><MapPin className="lime" size={20}/></div><MapLibreMapPanel compact points={[{lat:selected.lat,lon:selected.lon,at:Date.now()}]}/></section>}
  <section className="panel p-5 sm:p-6"><div className="flex items-center justify-between mb-4"><div><div className="eyebrow mb-1">OPENSTREETMAP RESULTS</div><h2 className="font-display text-xl font-semibold">Nearby places</h2></div><span className="text-xs muted">{places.length} found</span></div>
   {!origin?<div className="py-10 text-center"><Compass size={28} className="mx-auto text-[#fc5200] mb-3"/><p className="font-semibold text-sm">Your next route is out there.</p><p className="muted text-xs mt-1">Search nearby mapped parks and paths to get started.</p></div>:places.length===0&&!loading?<p className="muted text-sm">No places to show yet.</p>:<div className="grid sm:grid-cols-2 gap-3">{places.map(place=><button key={place.id} onClick={()=>setSelected(place)} className={`text-left rounded-xl border p-4 transition ${selected?.id===place.id?"border-[#fc5200] bg-[#fff8f4]":"border-[#e8e8e8] hover:border-[#bbb]"}`}><div className="flex items-center gap-2 mb-2 text-[#fc5200]">{place.kind==="Park"?<Trees size={17}/>:place.kind==="Cycle path"||place.kind==="Cycling route"?<Bike size={17}/>:<Footprints size={17}/>}<span className="eyebrow !text-[#fc5200]">{place.kind}</span></div><div className="font-semibold text-sm">{place.name}</div><div className="muted text-xs mt-1">{(place.distance/1000).toFixed(2)} km from your location</div><div className="mt-3 text-[11px] text-[#fc5200] flex items-center gap-1">Show on map <ExternalLink size={11}/></div></button>)}</div>}
  </section>
  <p className="text-[10px] muted">Map data © OpenStreetMap contributors. Results depend on community mapping and may be incomplete. PACE shows nearby places and paths, not verified safe routes or turn-by-turn directions.</p>
 </div>;
}
