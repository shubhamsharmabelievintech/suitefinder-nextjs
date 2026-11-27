"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { wpLink } from "@/utils/links";

// The bell of the header and its panel (new-template-parts/notification-panel.php). The red dot means that something
// arrived since the panel was last opened. Without live updates (Pusher) the list is fetched every minute.

const REFRESH = 60000;
const seenKey = (userId) => `sf_notifications_seen_${userId}`;

// the browser may refuse storage (private window): the dot then appears only for what arrives during this visit
function readSeen(userId) {
  try {
    return Number(localStorage.getItem(seenKey(userId))) || 0;
  } catch {
    return 0;
  }
}
function writeSeen(userId, value) {
  try {
    localStorage.setItem(seenKey(userId), String(value));
  } catch {}
}

function Item({ item, professional, onPick }) {
  const className = "mt-1 flex items-start gap-2 rounded-md p-2 hover:bg-suitegreen/5";
  const content = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-suitegreen font-bold text-suitegreen" aria-hidden="true">
        {item.initial}
      </span>
      <span>
        <span className="block text-base text-suitecharcoal">{item.text}</span>
        <span className="text-sm font-medium text-suitemedgrey">{item.ago}</span>
      </span>
    </>
  );
  return (
    <li>
      {professional ? (
        <Link href={`/edit-professional-profile?tab=message&locationID=${item.locationId}`} onClick={onPick} className={className}>
          {content}
        </Link>
      ) : (
        // the location dashboard is still a WordPress page
        <a href={wpLink(`/edit-location/?tab=v-pills-account-msg&user_id=${item.fromUserId}&loc_id=${item.locationId}`)} className={className}>
          {content}
        </a>
      )}
    </li>
  );
}

function Panel({ items, error, professional, onClose }) {
  const [shown, setShown] = useState(false); // slides in after the first frame
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 10);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const groups = [
    ["Today", items?.filter((item) => item.today) ?? []],
    ["Earlier", items?.filter((item) => !item.today) ?? []],
  ];

  return (
    <div className="fixed inset-0 z-[1100] bg-suitecharcoal/50" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Notification"
        onClick={(event) => event.stopPropagation()}
        className={`absolute inset-y-0 right-0 flex w-full flex-col bg-white transition-all duration-500 ease-in-out lg:w-1/4 lg:min-w-[340px] ${shown ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"}`}
      >
        <div className="flex items-center gap-3 border-b border-suitemedgrey/25 p-4 text-suitecharcoal">
          <button type="button" autoFocus onClick={onClose} className="text-xl lg:order-2 lg:ml-auto" aria-label="Close notifications">
            <i className="fa-solid fa-arrow-left lg:!hidden" aria-hidden="true" />
            <i className="fa-solid fa-xmark max-lg:!hidden" aria-hidden="true" />
          </button>
          <h2 className="font-sans text-2xl font-semibold">Notification</h2>
        </div>
        <div className="flex-1 overflow-auto overscroll-contain px-4 pb-6">
          {!items && <p className="pt-4 text-suitemedgrey">{error ? "Notifications could not be loaded." : "Loading..."}</p>}
          {items && !items.length && <p className="pt-4 text-suitecharcoal">No notifications available.</p>}
          {groups.map(
            ([title, list]) =>
              list.length > 0 && (
                <section key={title} aria-label={title} className="border-b border-suitemedgrey/25 pt-3 pb-2">
                  <h3 className="font-sans text-sm font-medium text-suitemedgrey">{title}</h3>
                  <ul>
                    {list.map((item) => (
                      <Item key={item.id} item={item} professional={professional} onPick={onClose} />
                    ))}
                  </ul>
                </section>
              ),
          )}
        </div>
      </aside>
    </div>
  );
}

export default function NotificationBell({ user }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const [unread, setUnread] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setItems(data.items);
      setError(false);
      const newest = data.items[0]?.at ?? 0;
      const seen = readSeen(user.id);
      if (!seen) writeSeen(user.id, newest || Date.now()); // the first visit starts without a dot
      else setUnread(newest > seen);
    } catch {
      setError(true);
    }
  }, [user.id]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  // what is in the open panel counts as seen
  useEffect(() => {
    if (open && items?.length) writeSeen(user.id, items[0].at);
  }, [open, items, user.id]);

  const show = () => {
    setOpen(true);
    setUnread(false);
    load();
  };
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button type="button" onClick={show} className="relative mr-1 w-max text-suitelightgrey lg:mr-0" aria-label={unread ? "Notifications (new)" : "Notifications"}>
        <i className="fa-solid fa-bell" aria-hidden="true" />
        {unread && <span className="absolute top-0 -right-1 h-2 w-2 rounded-full bg-suitered" />}
      </button>
      {open && createPortal(<Panel items={items} error={error} professional={user.role === "professional"} onClose={close} />, document.body)}
    </>
  );
}
