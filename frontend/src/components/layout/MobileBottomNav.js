"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import useHydrated from "@/hooks/useHydrated";
import { isLocation, isProfessional, LOCATION_DASHBOARD, locationMoreMenu, PRO_INBOX, PRO_MORE_MENU, PRO_SALONS } from "@/utils/account";
import { wpLink } from "@/utils/links";

const itemClass = "flex w-full flex-col items-center justify-center gap-1 px-4 py-2 text-suitemedgrey";
const Item = ({ icon, label }) => (
  <>
    <i className={icon} aria-hidden="true" />
    <span className="text-xs font-normal">{label}</span>
  </>
);

/** Bottom navigation below 976px. Logged out: Search, Inbox, Login. Logged in: per role. */
export default function MobileBottomNav() {
  const { user: sessionUser, openLogin, logout } = useAuth();
  const user = useHydrated() ? sessionUser : null;
  const [more, setMore] = useState(false);

  // the location page has its own bar at the bottom
  const hidden = usePathname().startsWith("/locations/");

  let items;
  let menu = [];
  if (isProfessional(user)) {
    items = [
      { label: "Search", icon: "fa-solid fa-magnifying-glass", href: "/" },
      { label: "Inbox", icon: "fa-regular fa-message", href: PRO_INBOX },
      { label: "My Salons", icon: "fa-solid fa-shop", href: PRO_SALONS },
    ];
    menu = PRO_MORE_MENU;
  } else if (isLocation(user)) {
    items = [
      { label: "Dashboard", icon: "fa-solid fa-house", href: LOCATION_DASHBOARD },
      { label: "Leads", icon: "fa-solid fa-user-group", href: wpLink("/edit-location?tab=leads") },
      { label: "Inbox", icon: "fa-regular fa-message", href: wpLink("/edit-location?tab=inbox") },
    ];
    menu = locationMoreMenu(user.locations?.[0]?.url);
  } else if (user) {
    items = [{ label: "Search", icon: "fa-solid fa-magnifying-glass", href: "/" }];
  } else {
    items = [
      { label: "Search", icon: "fa-solid fa-magnifying-glass", href: "/" },
      { label: "Inbox", icon: "fa-regular fa-message", onClick: openLogin },
      { label: "Login", icon: "fa-regular fa-user", onClick: openLogin },
    ];
  }

  if (hidden) return null;

  return (
    <div className="fixed -bottom-px z-[501] block w-full border-t border-gray-200 bg-white px-4 py-2 pb-5 lg:hidden">
      {user && more && (
        <ul className="absolute right-2 bottom-full mb-2 max-h-[60vh] w-52 overflow-y-auto rounded-lg bg-white py-1 text-sm shadow-suiteShadow">
          {menu.map((entry) => (
            <li key={entry.label}>
              <a href={entry.href} className="block px-4 py-2 text-suitecharcoal">
                {entry.label}
              </a>
            </li>
          ))}
          <li>
            <button type="button" onClick={logout} className="block w-full px-4 py-2 text-left font-semibold text-suitegreen">
              Log Out
            </button>
          </li>
        </ul>
      )}
      <ul className={`grid ${user ? "grid-cols-4" : "grid-cols-3"}`}>
        {items.map((item) => (
          <li key={item.label}>
            {item.href ? (
              <a href={item.href} className={itemClass}>
                <Item {...item} />
              </a>
            ) : (
              <button type="button" onClick={item.onClick} className={itemClass}>
                <Item {...item} />
              </button>
            )}
          </li>
        ))}
        {user && (
          <li>
            <button type="button" className={itemClass} aria-expanded={more} onClick={() => setMore((value) => !value)}>
              <Item icon="fa-solid fa-ellipsis" label="More" />
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
