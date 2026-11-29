"use client";
import { useEffect, useRef } from "react";
import type { Road } from "../lib/roads";

export function RoadMap({roads,recommended,selected,labels,onSelect}:{
  roads:Road[]; recommended:number; selected:number; labels:string[]; onSelect:(index:number)=>void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const choose = useRef(onSelect);
  useEffect(() => { choose.current = onSelect; },[onSelect]);
  useEffect(() => {
    let dispose: (()=>void) | undefined;
    let cancelled = false;
    void import("leaflet").then(L => {
      if (cancelled || !host.current) return;
      const map = L.map(host.current,{scrollWheelZoom:false});
      dispose = () => map.remove();
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
        maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      const points = roads.flatMap(road=>road.geometry.coordinates.map(([lon,lat]):[number,number]=>[lat,lon]));
      map.fitBounds(L.latLngBounds(points),{padding:[24,24]});
      const lines = roads.map((road,index) => L.polyline(
        road.geometry.coordinates.map(([lon,lat])=>[lat,lon]),
        {className:"vaayu-route",color:index===recommended ? "#176344" : "#657d82",weight:index===selected ? 7 : 4},
      ).addTo(map).bindTooltip(labels[index],{sticky:true}).on("click",()=>choose.current(index)));
      lines[selected]?.bringToFront();
      const observer = new ResizeObserver(()=>map.invalidateSize());
      observer.observe(host.current);
      dispose = () => {observer.disconnect();map.remove();};
    }).catch(() => {});
    return () => {cancelled=true;dispose?.();};
  },[roads,recommended,selected,labels]);
  return <div className="road-map" ref={host} aria-label="Journey route map" />;
}
