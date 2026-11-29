"use client";
import { useId, useState } from "react";
import { Activity, CalendarDays, ChevronDown, Clock3 } from "lucide-react";
import { clockTime, HOUR, localDay, localHour, planDay, type Snapshot } from "../lib/model";
import type { Slot } from "../lib/planner";

export default function Forecast({s,now,slot,loading}:{s:Snapshot;now:number;slot:Slot|null;loading:boolean}){
  const [period,setPeriod]=useState<"day"|"next">("day"), [active,setActive]=useState<number|null>(null);
  const uid=useId().replace(/:/g,"");
  const day=planDay(now)+(period==="next"?"":"");
  const date=period==="next" ? localDay(Date.parse(day+"T12:00:00Z")+24*HOUR) : day;
  const rows=s.stale?[]:s.hours.filter(h=>localDay(h.at)===date && localHour(h.at)>=5 && localHour(h.at)<=23);
  const values=rows.flatMap(h=>h.pm25===null?[]:[h.pm25]);
  const width=960,height=138, left=42,right=944,top=13,bottom=109;
  const yMax=Math.max(30,Math.ceil(Math.max(0,...values)/3/10)*30);
  const x=(i:number)=>left+(right-left)*i/Math.max(1,rows.length-1);
  const y=(v:number)=>bottom-(bottom-top)*v/yMax;
  const groups:{i:number;v:number}[][]=[];
  rows.forEach((r,i)=>{if(r.pm25===null)return;if(i===0 || rows[i-1].pm25===null || r.at-rows[i-1].at!==HOUR)groups.push([]);groups[groups.length-1]?.push({i,v:r.pm25});});
  const highlighted=slot && rows.map((r,i)=>r.at>=slot.start && r.at<slot.end?i:-1).filter(i=>i>=0);
  const point=active===null?null:rows[active];
  return <section className="panel forecast"><div className="section-top"><div><div className="eyebrow"><Activity size={14}/> Outdoor outlook</div><h2>Hourly air forecast</h2></div>
    <label className="select-wrap"><CalendarDays size={15}/><select aria-label="Forecast day" value={period} onChange={e=>{setPeriod(e.target.value as typeof period);setActive(null);}}><option value="day">{now && planDay(now)!==localDay(now)?"Tomorrow":"Today"}</option><option value="next">Following day</option></select><ChevronDown size={14}/></label></div>
    <div className="chart-legend"><span className="legend-line"/>PM2.5 <span className="muted">µg/m³</span>{highlighted && highlighted.length>0 && <span className="window-key">Lower-pollution window</span>}</div>
    {values.length>0?<><div className="plot" onMouseLeave={()=>setActive(null)}><svg viewBox={"0 0 "+width+" "+height} preserveAspectRatio="none" role="img" aria-label={"Modelled hourly particle levels on "+date+". A table follows."} onMouseMove={e=>{const rect=e.currentTarget.getBoundingClientRect();setActive(Math.max(0,Math.min(rows.length-1,Math.round((((e.clientX-rect.left)/rect.width)*width-left)/(right-left)*(rows.length-1)))));}}>
    <defs><linearGradient id={uid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#61a985" stopOpacity=".27"/><stop offset="100%" stopColor="#61a985" stopOpacity=".015"/></linearGradient></defs>
    {[0,1,2,3].map(i=><g key={i}><line x1={left} x2={right} y1={y(yMax*i/3)} y2={y(yMax*i/3)} stroke="#dfe7de" strokeDasharray="4 5"/><text x={left-10} y={y(yMax*i/3)+4} textAnchor="end">{Math.round(yMax*i/3)}</text></g>)}
    {highlighted && highlighted.length>0 && <rect x={x(highlighted[0])} y={top} width={Math.max(8,x(Math.min(rows.length-1,highlighted[highlighted.length-1]+1))-x(highlighted[0]))} height={bottom-top} fill="#dfebd6" opacity=".55"/>}
    {groups.map((g,i)=>{const pts=g.map(p=>x(p.i)+","+y(p.v)).join(" ");return <g key={i}><polygon points={x(g[0].i)+","+bottom+" "+pts+" "+x(g[g.length-1].i)+","+bottom} fill={"url(#"+uid+")"}/><polyline points={pts} fill="none" stroke="#2f785a" strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>{g.length===1 && <circle cx={x(g[0].i)} cy={y(g[0].v)} r="3" fill="#267052"/>}</g>;})}
    {rows.map((r,i)=>i%3===0 && <text x={x(i)} y={131} textAnchor="middle" key={r.at}>{clockTime(r.at).replace(":00","")}</text>)}
    {point && point.pm25!==null && active!==null && <g><line x1={x(active)} x2={x(active)} y1={top} y2={bottom} stroke="#3d6658" strokeDasharray="3 3"/><circle cx={x(active)} cy={y(point.pm25)} r="4.5" fill="#174b39" stroke="white" strokeWidth="2"/></g>}
    </svg></div>
    <div className="chart-foot"><span><Clock3 size={14}/>{point && point.pm25!==null ? clockTime(point.at)+" IST · "+point.pm25.toFixed(1)+" µg/m³" : "Regional forecast · CAMS / Open-Meteo · IST"}</span><details><summary>Hourly values</summary><div className="table-scroll"><table><caption>Modelled PM2.5 · {date} IST</caption><thead><tr><th>Time</th><th>µg/m³</th></tr></thead><tbody>{rows.map(r=><tr key={r.at}><td>{clockTime(r.at)}</td><td>{r.pm25?.toFixed(1)??"Unavailable"}</td></tr>)}</tbody></table></div></details></div></>:<div className="chart-empty">{loading?"Loading the regional forecast…":"Hourly data is unavailable for this day."}</div>}
  </section>;
}
