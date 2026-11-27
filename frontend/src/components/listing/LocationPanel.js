"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PRO_NOTE, useLocationActions, useLocationState, useViewCount } from "@/components/actions/LocationActions";
import { useAuth } from "@/components/auth/AuthProvider";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import { loadGoogleMaps, MAPS_KEY } from "@/utils/googleMaps";

// Panel that slides in from the right when a location of the listing is clicked
// (MLP-flow/mlp-single-loc-slideover.php and mlp-single-location.js).

const IMG = "/theme/location/img";
const inbox = (id) => `/edit-professional-profile?tab=message&locationID=${id}`;
const DOLLAR = `${IMG}/clarity_dollar-solid-green.svg`;
const SLIDE_MS = 500;

function Slider({ images }) {
  const [index, setIndex] = useState(0);
  const strip = useRef(null);
  return (
    <div
      ref={strip}
      className="flex h-[250px] shrink-0 snap-x snap-mandatory gap-2.5 overflow-x-auto [scrollbar-width:none] md:h-[300px]"
      onScroll={() => setIndex(Math.round(strip.current.scrollLeft / (strip.current.clientWidth + 10)))}
    >
      {images.map((image, i) => (
        <div key={i} className="relative w-full shrink-0 snap-start">
          <img src={image} alt="" loading={i ? "lazy" : "eager"} className="h-full w-full object-cover" />
          <span className="absolute bottom-2 left-3 rounded-3xl bg-black/50 px-4 py-1 text-sm text-white">
            {i + 1}/{images.length}
          </span>
          {images.length > 1 && i === index && (
            <span className="absolute right-3 bottom-2 flex gap-2">
              {[-1, 1].map((step) => (
                <button
                  key={step}
                  type="button"
                  aria-label={step < 0 ? "Previous picture" : "Next picture"}
                  className="h-8 w-8 rounded-full bg-black/50 text-sm text-white disabled:opacity-30"
                  disabled={i + step < 0 || i + step >= images.length}
                  onClick={() => strip.current.scrollTo({ left: (i + step) * (strip.current.clientWidth + 10), behavior: "smooth" })}
                >
                  <i className={`fa-solid ${step < 0 ? "fa-chevron-left" : "fa-chevron-right"}`} aria-hidden="true" />
                </button>
              ))}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function PanelMap({ map, title }) {
  const element = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!MAPS_KEY) return;
    loadGoogleMaps()
      .then(() => {
        if (!element.current) return;
        const { maps } = window.google;
        const center = { lat: map.lat, lng: map.lng };
        const canvas = new maps.Map(element.current, { center, zoom: 15, disableDefaultUI: true, zoomControl: true });
        new maps.Geocoder().geocode({ address: map.address }, (results, status) => {
          const position = status === "OK" ? results[0].geometry.location : center;
          canvas.setCenter(position);
          const marker = new maps.Marker({ map: canvas, position, title });
          marker.addListener("click", () => window.open(`https://www.google.com/maps?q=${map.lat},${map.lng}`, "_blank", "noopener"));
        });
      })
      .catch(() => setFailed(true));
  }, [map, title]);

  if (!MAPS_KEY || failed) {
    return (
      <div className="mt-4 flex h-[350px] items-center justify-center bg-[#e5e3df] p-4 text-center text-sm text-suitemedgrey">
        {failed ? "The map could not be loaded." : "Map unavailable: set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local."}
      </div>
    );
  }
  return <div ref={element} className="mt-4 h-[350px] w-full" />;
}

export default function LocationPanel({ location, widthFrom, onClose }) {
  const { user } = useAuth();
  const [details, setDetails] = useState({ data: null, error: false });
  const [closing, setClosing] = useState(false);
  // the panel covers the map column; its green top is as high as the header with the filters (desktop)
  const [size] = useState(() => {
    if (window.innerWidth < 768) return {};
    const top = (document.querySelector("header")?.offsetHeight ?? 0) + (document.getElementById("listing-filters")?.offsetHeight ?? 0);
    return { width: widthFrom.current?.offsetWidth || window.innerWidth / 2, top };
  });
  const touch = useRef(null);
  const { data, error } = details;

  const close = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, SLIDE_MS);
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(`/api/locations/${location.id}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        setDetails({ data: await response.json(), error: false });
      } catch {
        if (!controller.signal.aborted) setDetails({ data: null, error: true });
      }
    })();
    return () => controller.abort();
  }, [location.id, user?.id]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [close]);

  useViewCount(location.id);
  const { run } = useLocationActions();
  const viewer = useLocationState(location.id, data?.viewer);
  const role = user?.role ?? data?.viewer?.role ?? null;

  /** Logged out: the login popup. Others than professionals get a note (see LocationActions). */
  const target = { id: location.id, name: location.name, viewer: data?.viewer, unclaimed: !location.plan, inbox: inbox(location.id) };
  const act = (kind) => ({ href: "#", onClick: (event) => (event.preventDefault(), run(kind, target)), title: role && role !== "professional" ? PRO_NOTE : undefined });
  const requested = Boolean(viewer?.pricingRequested);
  const toured = role === "professional" && Boolean(viewer?.tourRequested);
  const following = role === "professional" && Boolean(viewer?.following);
  const offerLabel = requested ? "Reserved" : role && role !== "professional" ? "Offer Requested" : "Request Offer";
  const offerIcon = requested ? <i className="fa-solid fa-check" aria-hidden="true" /> : <img src={DOLLAR} alt="" className="w-5" />;
  const showActions = data && !data.hideActions;
  const cta = "flex items-center justify-center gap-1 border border-suitegreen bg-[#d4e5e6] px-1 py-3 text-center text-xs font-medium text-suitegreen uppercase";
  const textLink = "flex w-fit items-center gap-2 text-base text-suitegreen capitalize";

  const share = async () => {
    const url = new URL(location.url, window.location.origin).href;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        window.alert("Link copied.");
      }
    } catch {
      // the visitor closed the share dialog
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[1000] bg-black/40 transition-opacity duration-500 starting:opacity-0 ${closing ? "opacity-0" : "opacity-100"}`}
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={location.name}
        style={{ width: size.width }}
        className={`absolute inset-y-0 right-0 flex w-full flex-col bg-white transition-transform duration-500 ease-in-out starting:translate-x-full ${closing ? "translate-x-full" : "translate-x-0"}`}
        onClick={(event) => event.stopPropagation()}
        onTouchStart={(event) => (touch.current = { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY, at: Date.now() })}
        onTouchEnd={(event) => {
          // swipe to the right closes the panel
          const start = touch.current;
          if (!start) return;
          const dx = event.changedTouches[0].clientX - start.x;
          const dy = Math.abs(event.changedTouches[0].clientY - start.y);
          if (dx >= 100 && dy <= 100 && Date.now() - start.at <= 400 && !event.target.closest(".snap-x")) close();
        }}
      >
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="sticky top-0 z-10">
            <AnnouncementBar />
            <div className="flex items-start gap-4 bg-suitegreen px-4 pt-5 pb-3" style={{ minHeight: size.top }}>
              <button type="button" autoFocus onClick={close} className="text-lg text-white" aria-label="Close">
                <i className="fa-solid fa-chevron-left md:!hidden" aria-hidden="true" />
                <i className="fa-solid fa-xmark max-md:!hidden" aria-hidden="true" />
              </button>
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="font-sans text-xl font-normal text-white capitalize">{location.name}</h2>
                <span className="text-xs text-suitelightgrey uppercase">{location.brand}</span>
                <div className="flex gap-8 text-sm text-white">
                  <span className="flex items-center gap-1">
                    {location.rating || ""}
                    <i className="fa-solid fa-star text-yellow-300" aria-hidden="true" />
                    {location.reviews || 0}
                  </span>
                  <span className="flex items-center gap-1">
                    <i className="fa-solid fa-location-dot" aria-hidden="true" />
                    {location.distance ?? ""} mi away
                  </span>
                </div>
              </div>
              {showActions && (
                <a {...act("follow")} className="ml-auto flex flex-col items-center text-white uppercase">
                  <i className={`fa-solid ${following ? "fa-circle-check" : "fa-circle-plus"} text-base lg:text-2xl`} aria-hidden="true" />
                  <span className="text-[8px] font-semibold lg:text-[10px]">{following ? "Following" : "Follow"}</span>
                </a>
              )}
            </div>
          </div>

          {error && <p className="p-6 text-center">The details could not be loaded. Please try again.</p>}
          {!data && !error && (
            <div className="animate-pulse" role="status" aria-label="Loading">
              <div className="h-[250px] bg-suitelightgray md:h-[300px]" />
              <div className="m-4 h-4 w-2/3 rounded bg-suitelightgray" />
              <div className="m-4 h-4 w-1/2 rounded bg-suitelightgray" />
            </div>
          )}

          {data && (
            <>
              <Slider images={data.sample && location.image ? [location.image] : data.images} />
              <div className="px-4 pt-4 pb-10">
                <ul className="flex w-3/5 flex-wrap items-center gap-3">
                  {data.suiteTypes.map((type) => (
                    <li key={type} className="rounded-3xl bg-suitegreen/20 px-2 py-1 text-xs text-suitegreen">
                      {type}
                    </li>
                  ))}
                </ul>

                <ul className="mt-4 flex flex-col gap-1">
                  <li className="flex items-center gap-2 text-base text-suitecharcoal">
                    <i className="fa-solid fa-location-dot text-lg text-suitegreen" aria-hidden="true" />
                    <address className="not-italic">{data.address}</address>
                  </li>
                  <li className="flex items-center justify-between gap-2 text-base">
                    {data.website ? (
                      <a href={`https://${data.website}`} target="_blank" rel="noopener" className="flex min-w-0 items-center gap-2 text-suitegreen">
                        <i className="fa-solid fa-globe text-lg" aria-hidden="true" />
                        <span className="truncate">{data.website}</span>
                      </a>
                    ) : (
                      <span />
                    )}
                    <span className="flex items-center gap-2 text-suitegreen">
                      {data.instagram && (
                        <a href={data.instagram} target="_blank" rel="noopener" aria-label="Instagram">
                          <i className="fa-brands fa-instagram text-lg" aria-hidden="true" />
                        </a>
                      )}
                      {data.facebook && (
                        <a href={data.facebook} target="_blank" rel="noopener" aria-label="Facebook">
                          <i className="fa-brands fa-facebook text-lg" aria-hidden="true" />
                        </a>
                      )}
                    </span>
                  </li>
                  <li>
                    <a {...act("message")} className={textLink}>
                      <i className="fa-solid fa-message text-lg" aria-hidden="true" />
                      <span>Send a message</span>
                    </a>
                  </li>
                  {showActions && (
                    <li>
                      <a {...act("offer")} className={textLink}>
                        {offerIcon}
                        <span>{offerLabel}</span>
                      </a>
                    </li>
                  )}
                </ul>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <button type="button" onClick={share} className="flex items-center justify-center gap-2 rounded border border-suitegreen bg-white px-1 py-2 text-center text-xs font-medium text-suitegreen uppercase">
                    <i className="fa-solid fa-arrow-up-from-bracket" aria-hidden="true" />
                    <strong>share</strong>
                  </button>
                </div>

                <div className="mt-5 flex flex-col gap-4">
                  {data.description && (
                    <div>
                      <h3 className="mb-1 font-sans text-sm font-bold uppercase">Description</h3>
                      <p className="text-base font-normal text-suitecharcoal">{data.description}</p>
                    </div>
                  )}
                  {data.amenities.map((group) => (
                    <div key={group.title}>
                      <h3 className="mb-3 font-sans text-sm font-bold uppercase">{group.title}</h3>
                      <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
                        {group.items.map((item) => (
                          <li key={item.name} className="flex items-center gap-1 text-sm text-suitecharcoal">
                            <img src={item.icon} alt="" className="w-4" />
                            <span>{item.name}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                {data.map.lat && data.map.lng && <PanelMap map={data.map} title={location.name} />}

                <div className="mt-5 md:mt-7 md:mb-5">
                  <Link
                    href={location.url}
                    className="flex items-center justify-center gap-2 rounded border border-suitegreen bg-white px-1 py-2 text-center text-xs font-medium text-suitegreen uppercase"
                  >
                    View full profile
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>

        {showActions && (
          <div className="grid shrink-0 grid-cols-3 bg-white">
            <a {...act("offer")} className={cta}>
              {offerIcon}
              <span>{offerLabel}</span>
            </a>
            <a {...act("tour")} className={cta}>
              <i className={`fa-solid ${toured ? "fa-check" : "fa-calendar"}`} aria-hidden="true" />
              <span>{toured ? "Tour Requested" : "Book Tour"}</span>
            </a>
            <a {...act("message")} className={cta}>
              <i className="fa-solid fa-message" aria-hidden="true" />
              <span>Send a message</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
