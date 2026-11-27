"use client";

import { useLocationActions, useLocationState } from "@/components/actions/LocationActions";

const inbox = (id) => `/edit-professional-profile?tab=message&locationID=${id}`;

export default function LocationCard({ location, onHover, onOpen }) {
  const { run } = useLocationActions();
  // picture, name and rating open the side panel (data from this application only); ctrl/middle click still opens the page
  const openPanel = (event) => {
    if (!onOpen || !location.url.startsWith("/") || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen(location);
  };
  const fave = location.plan === "sff";
  const viewer = useLocationState(location.id, null, { fetch: true });
  const following = Boolean(viewer?.following);
  const offered = Boolean(viewer?.pricingRequested);
  const toured = Boolean(viewer?.tourRequested);
  const target = { id: location.id, name: location.name, unclaimed: !location.plan, inbox: inbox(location.id) };
  const press = (kind) => ({ href: "#", onClick: (event) => (event.preventDefault(), run(kind, target)) });
  const check = <i className="fa-solid fa-check" aria-hidden="true" />;
  const actions = [
    { kind: "offer", label: offered ? "Reserved" : "Request Offer", className: "bg-gradient-to-tr from-[#49a6aa] to-suitegreen text-white", icon: offered ? check : <img src="/theme/hand-shake.svg" alt="" className="w-4" /> },
    { kind: "tour", label: toured ? "Tour Requested" : "Book Tour", className: "bg-suitegreen/30 text-suitegreen", icon: toured ? check : <i className="fa-solid fa-calendar-days" aria-hidden="true" /> },
    { kind: "message", label: "Message", className: "bg-suitelightgray text-suitecharcoal", icon: <i className="fa-solid fa-message" aria-hidden="true" /> },
  ];

  return (
    <li
      className={`overflow-hidden rounded-[10px] bg-white ${fave ? "shadow-[0_4px_12px_rgb(208_183_98/0.45)]" : "shadow-sm"}`}
      onMouseEnter={() => onHover?.(location.id)}
      onMouseLeave={() => onHover?.(null)}
    >
      <div className="flex gap-3 py-2 pl-2">
        <a href={location.url} onClick={openPanel} className="relative w-1/3 shrink-0" aria-label={location.name}>
          {location.image ? (
            <img src={location.image} alt="Location Image" loading="lazy" className="h-full max-h-48 min-h-[140px] w-full rounded-[10px] object-cover md:min-h-48" />
          ) : (
            <span className="block h-full min-h-[140px] w-full rounded-[10px] bg-suitelightgray md:min-h-48" />
          )}
          {fave && (
            <span className="absolute top-[0.32rem] left-[0.32rem] rounded bg-suitegolden px-4 py-[3.5px] text-[10px] font-medium text-white uppercase md:text-xs">
              Suitefinder fave
            </span>
          )}
          {location.imageCount > 0 && (
            <span className="absolute bottom-[0.32rem] left-[0.31rem] flex items-center gap-1 rounded-[10px] bg-suitegreen px-4 py-[3.5px] text-xs font-medium text-white">
              <img src="/theme/camera.svg" alt="" className="w-3" />
              {location.imageCount}
            </span>
          )}
        </a>
        <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1 pr-2.5 pb-1">
          <div className="flex items-start justify-between gap-2">
            <a href={location.url} onClick={openPanel} className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-suitecharcoal uppercase">{location.brand}</span>
              <h2 className="font-sans text-lg leading-6 font-bold text-black md:text-2xl md:leading-8">{location.name}</h2>
              <span className="text-sm leading-6 text-black md:text-base">{location.address}</span>
            </a>
            <a {...press("follow")} className={`flex flex-col items-center uppercase ${following ? "text-suitegreen" : "text-suitemedgrey"}`}>
              <i className={`fa-solid ${following ? "fa-circle-check" : "fa-circle-plus"} text-base lg:text-2xl`} aria-hidden="true" />
              <span className="text-[8px] font-semibold lg:text-[10px]">{following ? "Following" : "Follow"}</span>
            </a>
          </div>
          <div className="flex cursor-pointer flex-wrap justify-between gap-2 text-xs lg:w-9/12" onClick={openPanel}>
            <span className="flex items-center gap-1">
              {location.rating > 0 && <i className="fa-solid fa-star text-suitegreen" aria-hidden="true" />}
              {location.rating > 0 ? `${location.rating} (${location.reviews})` : "No reviews"}
            </span>
            {location.distance !== null && (
              <span className="flex items-center gap-1 font-bold">
                <i className="fa-solid fa-location-dot text-suitegreen lg:text-base" aria-hidden="true" />
                {location.distance} miles away
              </span>
            )}
          </div>
          {location.suiteTypes.length > 0 && (
            <ul className="mt-1 flex flex-wrap items-center gap-2">
              {location.suiteTypes.map((type) => (
                <li key={type} className="rounded-3xl bg-suitegreen px-2 py-[2px] text-center text-[10px] text-white md:px-3 md:py-1 md:text-xs">
                  {type}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 px-2 pb-2">
        {actions.map((action) => (
          <a key={action.kind} {...press(action.kind)} className={`flex items-center justify-center gap-1 rounded-md p-2 py-2.5 text-[10px] font-medium uppercase md:gap-2 md:text-xs ${action.className}`}>
            {action.icon}
            <span>{action.label}</span>
          </a>
        ))}
      </div>
    </li>
  );
}
