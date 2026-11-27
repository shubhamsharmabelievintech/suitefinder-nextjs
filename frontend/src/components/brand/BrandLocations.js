"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMarket } from "@/components/home/MarketProvider";
import SlickSlider from "@/components/location/SlickSlider";
import { loadGoogleMaps, MAPS_KEY } from "@/utils/googleMaps";

// Map and location cards of the visitor's market. As on the original, both sections are hidden when the brand has no
// location there. (The original also prints a fixed "1.9 miles away" on every card; that made-up value is left out.)

// slick settings of the theme: maximum window width => slides shown
const RESPONSIVE = [
  [767, { perView: 1, arrows: false }],
  [1024, { perView: 2, arrows: false }],
];

function Card({ card, style }) {
  const more = card.amenities.length - 3;
  return (
    <Link href={card.url} style={style}>
      <div className={`locdata single_nearby_cards ${card.sff ? "single_nearby_sff" : ""}`}>
        <div className="list_image 22">
          {card.sff && <img className="ribbon-star" src="/theme/location/img/star.png" alt="Salon Suite For Rent" />}
          <img src={card.image} alt="" loading="lazy" className="img-fluid" style={card.sample ? { objectFit: "unset" } : undefined} />
        </div>
        <div className="loc-content">
          <div className="single_nearby_head_txt_wrp">
            <span className="barnlink">{card.brand}</span>
            <span className="single_nearby_tour_now">
              {card.tourNow && (
                <span className="single_nearby_tour_now">
                  <i className="fas fa-bolt" aria-hidden="true" /> Tour Now{" "}
                </span>
              )}
            </span>
          </div>
          <h5>{card.name}</h5>
          <p className="single_nearby_amenities_wrp">
            {card.suiteTypes.map((type) => `${type} suites  | `).join("")}
            {card.amenities.slice(0, 3).map((name) => (
              <span key={name}>{name} | </span>
            ))}
            {more > 0 && <span>+{more}</span>}
          </p>
        </div>
      </div>
    </Link>
  );
}

function BrandMap({ locations }) {
  const element = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!MAPS_KEY) return;
    loadGoogleMaps()
      .then(() => {
        if (!element.current) return;
        const { maps } = window.google;
        const points = locations.filter((item) => item.lat && item.lng);
        const map = new maps.Map(element.current, {
          zoom: 10,
          center: points[0] ? { lat: points[0].lat, lng: points[0].lng } : { lat: 39.95, lng: -75.16 },
          disableDefaultUI: true,
          zoomControl: true,
          styles: [{ featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] }],
        });
        const info = new maps.InfoWindow();
        points.forEach((item) => {
          const marker = new maps.Marker({ map, position: { lat: item.lat, lng: item.lng }, title: `${item.name}, ${item.address}` });
          marker.addListener("click", () => {
            const link = document.createElement("a");
            link.href = item.url;
            link.textContent = `Visit ${item.name}`;
            info.setContent(link);
            info.open(map, marker);
          });
        });
      })
      .catch(() => setFailed(true));
  }, [locations]);

  if (!MAPS_KEY || failed) {
    return (
      <div id="brandmap" style={{ width: "100%", height: 400, display: "flex", alignItems: "center", justifyContent: "center", background: "#e5e3df", padding: 16, textAlign: "center", fontSize: 14 }}>
        {failed ? "The map could not be loaded." : "Map unavailable: set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local."}
      </div>
    );
  }
  return <div id="brandmap" ref={element} style={{ width: "100%", height: 400 }} />;
}

export default function BrandLocations({ slug, name }) {
  const { market } = useMarket();
  const marketName = market?.market;
  const [found, setFound] = useState({ market: null, locations: [], error: false });

  useEffect(() => {
    if (!marketName) return undefined;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(`/api/brands/${slug}/locations?market=${encodeURIComponent(marketName)}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        setFound({ market: marketName, locations: data.locations, error: false });
      } catch {
        if (!controller.signal.aborted) setFound({ market: marketName, locations: [], error: true });
      }
    })();
    return () => controller.abort();
  }, [slug, marketName]);

  if (!marketName || found.market !== marketName) return null;
  if (found.error) return <p className="py-8 text-center">The locations could not be loaded. Please try again later.</p>;
  const { locations } = found;
  if (!locations.length) return null;

  return (
    <>
      <section className="map_loc_section">
        <div className="container">
          <div className="map_area">
            <div className="map_div_brand" style={{ marginBottom: "unset" }}>
              <BrandMap locations={locations} />
            </div>
            <div className="map-count">
              <i className="fas fa-location-dot" aria-hidden="true" />
              <p>
                <span className="loc_counts">{locations.length}</span> locations across <span className="selected_city_name">{marketName}</span>
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="brand_loc_section">
        <div className="container">
          <div className="row">
            <div className="col-lg-12 col-md-12 col-xs-12 other_near_loc pb-0 px-0 mb-5">
              <h2 className="locbrand_title fancy_heading mb-5">
                {name} locations in <span className="selected_city_name">{marketName}</span>
              </h2>
              <SlickSlider key={marketName} className="brand_loc_slider" perView={3} responsive={RESPONSIVE}>
                {locations.map((card) => (
                  <Card key={card.id} card={card} />
                ))}
              </SlickSlider>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
