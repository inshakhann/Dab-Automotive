import { useEffect, useRef, useState } from "react";

type Point = {latitude:number; longitude:number};
type Pin = {lat:()=>number;lng:()=>number};
type Maps = {Map:new (node:HTMLElement,options:object)=>{
  addListener:(event:string,fn:(e:{latLng:Pin|null})=>void)=>{remove:()=>void};
  setCenter:(pin:Pin)=>void; getCenter:()=>Pin|undefined;
}};
const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
let loading:Promise<Maps>|undefined;
function loadMaps(){
  if(!loading) loading=new Promise<Maps>((resolve,reject)=>{
    const host=window as Window & {google?:{maps:Maps};gm_authFailure?:()=>void};
    if(host.google?.maps?.Map)return resolve(host.google.maps);
    const script=document.createElement("script");
    host.gm_authFailure=()=>window.dispatchEvent(new Event("dab-map-error"));
    script.src="https://maps.googleapis.com/maps/api/js?key="+encodeURIComponent(key!);
    script.onerror=()=>reject();
    script.onload=()=>host.google?.maps?.Map ? resolve(host.google.maps):reject();
    document.head.append(script);
  });
  return loading;
}

export function PickupMap({select}:{select:(p:Point)=>void}){
  const [state,set]=useState<"off"|"loading"|"ready"|"error">("off");
  const node=useRef<HTMLDivElement>(null);
  const center=useRef<()=>Pin|undefined>(()=>undefined);
  useEffect(()=>{
    if(state!=="loading")return;
    let active=true;
    const timer=setTimeout(()=>set("error"),15000);
    loadMaps().then(maps=>{
      if(!active||!node.current)return;
      const map=new maps.Map(node.current,{center:{lat:33.6531382,lng:73.0417772},zoom:14,
        streetViewControl:false,fullscreenControl:false,mapTypeControl:false,keyboardShortcuts:true});
      map.addListener("click",e=>{if(e.latLng)map.setCenter(e.latLng)});
      center.current=()=>map.getCenter();
      set("ready");
    }).catch(()=>{if(active)set("error")});
    return ()=>{active=false;clearTimeout(timer)};
  },[state]);
  useEffect(()=>{
    const fail=()=>set("error");
    window.addEventListener("dab-map-error",fail);
    return ()=>window.removeEventListener("dab-map-error",fail);
  },[]);
  if(!key||process.env.NEXT_PUBLIC_PICKUP_MAP_ENABLED!=="true"||state==="error")
    return <p role="status">Google map unavailable. Enter the pickup coordinates below.</p>;
  return <section className="stack">
    {state==="off" ? <button className="jump" type="button" onClick={()=>set("loading")}>Load Google Maps to select a pickup point</button> :
    <>
      <p role="status">{state==="loading"?"Loading map…":"Click a location or pan with the arrow keys. Use the centre pin to fill the coordinates."}</p>
      <div style={{position:"relative"}}>
        <div ref={node} style={{height:300}} />
        <span aria-hidden style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",background:"var(--color-accent)",border:"3px solid black",borderRadius:"50%",width:18,height:18,pointerEvents:"none"}}/>
      </div>
      <button type="button" className="jump" disabled={state!=="ready"} onClick={()=>{
        const p=center.current();
        if(p)select({latitude:+p.lat().toFixed(7),longitude:+p.lng().toFixed(7)});
      }}>Use centre pin</button>
    </>}
  </section>
}
