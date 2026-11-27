"use client";

import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps, MAPS_KEY } from "@/utils/googleMaps";

const NO_LABELS = [{ featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] }];

function MapCanvas({ lat, lng, address, title, height, popup }) {
  const element = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!MAPS_KEY) return;
    loadGoogleMaps()
      .then(() => {
        if (!element.current) return;
        const { maps } = window.google;
        const options = popup ? { disableDefaultUI: true, zoomControl: true, styles: NO_LABELS } : { mapTypeControl: false };
        const map = new maps.Map(element.current, { center: { lat, lng }, zoom: 15, ...options });
        // as on the original, the map is centred on the geocoded address
        new maps.Geocoder().geocode({ address }, (results, status) => {
          const position = status === "OK" ? results[0].geometry.location : { lat, lng };
          map.setCenter(position);
          const marker = new maps.Marker({ map, position: popup ? position : { lat, lng } });
          const content = document.createElement("div");
          content.textContent = title;
          const info = new maps.InfoWindow({ content });
          marker.addListener("click", () => info.open(map, marker));
        });
      })
      .catch(() => setFailed(true));
  }, [lat, lng, address, title, popup]);

  if (!MAPS_KEY || failed) {
    return (
      <div style={{ height, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#e5e3df", textAlign: "center", padding: 16, fontSize: 14 }}>
        {failed ? "The map could not be loaded." : "Map unavailable: set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local."}
      </div>
    );
  }
  return <div ref={element} style={{ height, width: "100%", margin: "auto" }} />;
}

/** The small map with the "Expand Map" popup. */
export default function LocationMap({ map, title, height }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-primary viewmap absolute" onClick={() => setOpen(true)}>
        Expand Map
      </button>
      <div id="map-canvas">
        <MapCanvas {...map} title={title} height={height} />
      </div>
      {open && (
        <div className="modal fade show" style={{ display: "block", background: "rgb(0 0 0 / .5)" }} role="dialog" aria-modal="true" aria-label={title} onClick={() => setOpen(false)}>
          <div className="modal-dialog" role="document" onClick={(event) => event.stopPropagation()}>
            <div className="modal-content" style={{ padding: 0 }}>
              <div className="modal-header">
                <h5 className="modal-title">{title}</h5>
                <button type="button" className="close" onClick={() => setOpen(false)} aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div className="modal-body" style={{ padding: 0 }}>
                <MapCanvas {...map} title={title} height={500} popup />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
