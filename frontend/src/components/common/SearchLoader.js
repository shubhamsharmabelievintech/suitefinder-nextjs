"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import "./SearchLoader.css";

// The full-screen "SuiteFinder." typing loader of the theme. A market search shows it at once; other clicks (links,
// page changes, form buttons) show it only when they take longer than DELAY, so quick actions do not flash.

const DELAY = 300;
const AFTER_LOAD = 800; // the theme hides it 800 ms after the results page has loaded
const GIVE_UP = 20000; // never keep the screen covered when something does not finish
const LISTING = /salon-suites-(and-chairs-)?for-rent-in-/;
const HIDDEN = { visible: false, listing: false };

let state = HIDDEN;
let reason = null; // "search" | "route" (inside this app) | "page" (full page load) | "wait" (a request)
let timers = [];
const listeners = new Set();

function set(next) {
  state = next;
  listeners.forEach((listener) => listener());
}

function stop() {
  timers.forEach(clearTimeout);
  timers = [];
  reason = null;
  if (state.visible) set(HIDDEN);
}

function start(why, { listing = false, delay = DELAY } = {}) {
  timers.forEach(clearTimeout);
  reason = why;
  const show = () => set({ visible: true, listing });
  timers = [setTimeout(stop, GIVE_UP)];
  if (delay) timers.push(setTimeout(show, delay));
  else show();
}

/** A market search: stays until the results are on the screen. */
export function startSearchLoader() {
  start("search", { listing: true, delay: 0 });
}

/** Call on the results page: ends the loader when `results` have been rendered. */
export function useSearchResultsShown(results) {
  useEffect(() => {
    if (reason !== "search") return;
    if (!state.visible) return stop();
    timers.forEach(clearTimeout);
    timers = [setTimeout(stop, AFTER_LOAD)];
  }, [results]);
}

/** Before leaving or reloading the page from code (window.location...). */
export function startPageLoader() {
  start("page", { delay: 0 });
}

/** Shows the loader while `promise` (a request started by a button) is slow. */
export async function withLoader(promise) {
  const ours = reason === null;
  if (ours) start("wait");
  try {
    return await promise;
  } finally {
    if (ours && reason === "wait") stop();
  }
}

const address = (url) => url.pathname + url.search;

/** Navigation inside the application (see instrumentation-client.js). */
function onRoute(event) {
  if (reason === "search") return;
  const target = new URL(event.detail, window.location.href);
  if (address(target) === address(window.location)) return;
  start("route", { listing: LISTING.test(target.pathname) });
}

/** Ordinary links that load a whole page. Clicks handled by the application (preventDefault) are not counted. */
function onClick(event) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest?.("a[href]");
  if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
  if (link.getAttribute("href").startsWith("#")) return; // stays on this page
  const target = new URL(link.href, window.location.href);
  if (!/^https?:$/.test(target.protocol) || /\.(pdf|zip|docx?|xlsx?|csv)$/i.test(target.pathname)) return; // opens no page
  const here = target.origin === window.location.origin && address(target) === address(window.location);
  if (here && link.href.includes("#")) return;
  start("page", { listing: LISTING.test(target.pathname) });
}

/** Ends the "route" loader once the new address is on the screen. */
function RouteWatcher() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    if (reason === "route") stop();
  }, [pathname, query]);
  return null;
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export default function SearchLoader() {
  const { visible, listing } = useSyncExternalStore(subscribe, () => state, () => HIDDEN);

  useEffect(() => {
    const onShow = (event) => event.persisted && stop(); // back button to a page kept by the browser
    window.addEventListener("sf:navigate", onRoute);
    window.addEventListener("click", onClick);
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener("sf:navigate", onRoute);
      window.removeEventListener("click", onClick);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  return (
    <>
      <Suspense fallback={null}>
        <RouteWatcher />
      </Suspense>
      {visible && (
        <div className="typewriter_loader" role="status" aria-label="Loading">
          <div className="flex items-center justify-center">
            <img src="/theme/sf-logo.png" alt="SuiteFinder" />
            <span />
          </div>
          {listing && <p>Finding nearby salons…</p>}
        </div>
      )}
    </>
  );
}
