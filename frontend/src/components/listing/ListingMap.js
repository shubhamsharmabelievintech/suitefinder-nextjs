"use client";

import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps, MAPS_KEY as KEY } from "@/utils/googleMaps";

export default function ListingMap({ locations, hoveredId }) {
  const element = useRef(null);
  const map = useRef(null);
  const markers = useRef(new Map());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!KEY) return;
    loadGoogleMaps()
      .then(() => {
        if (!element.current || map.current) return;
        map.current = new window.google.maps.Map(element.current, { zoom: 10, center: { lat: 39.95, lng: -75.16 }, mapTypeControl: false, streetViewControl: false });
        setReady(true);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const { maps } = window.google;
    const bounds = new maps.LatLngBounds();
    const info = new maps.InfoWindow();
    const created = markers.current;
    locations.forEach((location) => {
      if (location.lat === null || location.lng === null) return;
      const marker = new maps.Marker({ map: map.current, position: { lat: location.lat, lng: location.lng }, title: location.name });
      marker.addListener("click", () => {
        const link = document.createElement("a");
        link.href = location.url;
        link.textContent = location.name;
        info.setContent(link);
        info.open(map.current, marker);
      });
      created.set(location.id, marker);
      bounds.extend(marker.getPosition());
    });
    if (!bounds.isEmpty()) map.current.fitBounds(bounds);
    return () => {
      created.forEach((marker) => marker.setMap(null));
      created.clear();
      info.close();
    };
  }, [ready, locations]);

  useEffect(() => {
    markers.current.forEach((marker, id) => {
      marker.setAnimation(id === hoveredId ? window.google.maps.Animation.BOUNCE : null);
    });
  }, [hoveredId]);

  if (!KEY || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#e5e3df] p-6 text-center text-sm text-suitemedgrey">
        {failed ? "The map could not be loaded." : "Map unavailable: set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local."}
      </div>
    );
  }
  return <div ref={element} className="h-full w-full bg-[#e5e3df]" />;
}
