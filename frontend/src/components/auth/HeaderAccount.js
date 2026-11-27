"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { useAuth } from "./AuthProvider";
import useClickOutside from "@/hooks/useClickOutside";
import useHydrated from "@/hooks/useHydrated";
import { ADD_LOCATION, isLocation, isProfessional, LOCATION_DASHBOARD, PRO_INBOX, PRO_PROFILE_MENU } from "@/utils/account";
import { startPageLoader } from "@/components/common/SearchLoader";
import NotificationBell from "@/components/layout/Notifications";

const Divider = () => <div className="hidden self-stretch border border-slate-300/30 lg:block" />;
const itemClass = "block w-full cursor-pointer px-4 py-2 text-left text-suitecharcoal hover:bg-suitegreen/20 hover:text-suitegreen";

function Dropdown({ trigger, children, width = "w-[125px]" }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(useCallback(() => setOpen(false), []));
  return (
    <div ref={ref} className="relative flex">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex items-center gap-2 text-base text-white capitalize">
        {trigger(open)}
      </button>
      {open && (
        <ul className={`absolute top-full right-0 z-[502] mt-4 max-h-[300px] overflow-y-auto rounded-b-lg bg-white text-sm capitalize shadow ${width}`}>{children}</ul>
      )}
    </div>
  );
}

function LocationPicker({ locations }) {
  const stored = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem("location_name"),
    () => null,
  );
  const [chosen, setChosen] = useState(null);
  const current = chosen ?? (locations.some((item) => item.name === stored) ? stored : "Select a Location");
  return (
    <div className="hidden lg:flex">
      <Dropdown
        width="w-[200px]"
        trigger={(open) => (
          <>
            <span className="w-[160px] truncate text-left normal-case">{current}</span>
            <i className={`fa-solid ${open ? "fa-angle-up" : "fa-angle-down"}`} aria-hidden="true" />
          </>
        )}
      >
        <li>
          <a href={ADD_LOCATION} className={`${itemClass} normal-case`}>
            + Add a location
          </a>
        </li>
        {locations.map((location) => (
          <li key={location.id}>
            <button
              type="button"
              className={itemClass}
              onClick={() => {
                setChosen(location.name);
                try {
                  localStorage.setItem("location_name", location.name);
                  localStorage.setItem("location_id", String(location.id));
                } catch {}
                startPageLoader();
                window.location.href = location.url; // outside the dashboard the original opens the location page
              }}
            >
              {location.name}
            </button>
          </li>
        ))}
      </Dropdown>
    </div>
  );
}

/** Right side of the header: user icon (opens the login popup) or the menus of the logged-in role. */
export default function HeaderAccount({ iconAlt }) {
  const { user: sessionUser, openLogin, logout } = useAuth();
  // the server renders the logged-out header; switch only after hydration to avoid a mismatch
  const user = useHydrated() ? sessionUser : null;

  if (!user) {
    return (
      <button type="button" onClick={openLogin} className="hidden lg:ml-auto lg:block" aria-label="Login">
        <img src="/theme/profile-circle-new.svg" alt={iconAlt || "user icon"} width={32} height={32} />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2 max-lg:absolute max-lg:right-0 lg:ml-auto lg:gap-5">
      {isProfessional(user) && (
        <>
          <a href={PRO_INBOX} className="hidden items-center gap-2 text-base text-suitelightgrey capitalize lg:flex">
            <img src="/theme/inbox-icon.svg" alt="" className="h-6 w-6" />
            <span>inbox</span>
          </a>
          <Divider />
          <div className="hidden lg:flex">
            <Dropdown
              trigger={(open) => (
                <>
                  <img src="/theme/user-header-new-desktop.svg" alt="" className="h-6 w-6" />
                  <span>profile</span>
                  <i className={`fa-solid ${open ? "fa-angle-up" : "fa-angle-down"}`} aria-hidden="true" />
                </>
              )}
            >
              {PRO_PROFILE_MENU.map((item) => (
                <li key={item.label}>
                  <a href={item.href} className={itemClass}>
                    {item.label}
                  </a>
                </li>
              ))}
              <li>
                <button type="button" onClick={logout} className={itemClass}>
                  Logout
                </button>
              </li>
            </Dropdown>
          </div>
          <Divider />
        </>
      )}
      {isLocation(user) && (
        <>
          <LocationPicker locations={user.locations ?? []} />
          <Divider />
          <a href={LOCATION_DASHBOARD} className="hidden items-center gap-1 text-base text-suitelightgrey capitalize lg:flex">
            <i className="fa-solid fa-house" aria-hidden="true" />
            <span>Dashboard</span>
          </a>
          <Divider />
        </>
      )}
      {!isProfessional(user) && !isLocation(user) && (
        <>
          <button type="button" onClick={logout} className="hidden text-base text-white lg:block">
            Logout
          </button>
        </>
      )}
      <NotificationBell key={user.id} user={user} />
    </div>
  );
}
