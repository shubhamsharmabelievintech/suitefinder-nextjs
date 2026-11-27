"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useMarket } from "./MarketProvider";
import useClickOutside from "@/hooks/useClickOutside";

const noopSubscribe = () => () => {};

export default function MarketPicker({ onSelect }) {
  const { market: currentMarket, selectMarket } = useMarket();
  // false on the server and during hydration, so both render the same placeholder
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  // a market given by the page (listing) is known on the server too; a detected one only after hydration
  const market = hydrated || onSelect ? currentMarket : null;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState({ query: "", results: [], error: false });
  const ref = useClickOutside(useCallback(() => setOpen(false), []));

  useEffect(() => {
    const text = query.trim();
    if (!text) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/markets?q=${encodeURIComponent(text)}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        setFound({ query: text, results: data.results, error: false });
      } catch {
        if (!controller.signal.aborted) setFound({ query: text, results: [], error: true });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const text = query.trim();
  const ready = text && found.query === text;

  return (
    <div ref={ref} className="relative flex items-center gap-2 rounded-md px-4 py-1 max-lg:bg-suitelightgray lg:border lg:border-gray-200">
      <i className="fa-solid fa-location-dot h-6 w-6 text-center text-[24px] text-suitegreen" aria-hidden="true" />
      <button type="button" className="flex w-full flex-col text-left leading-tight" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="text-base font-normal text-black">
          {market ? [market.zip, market.market].filter(Boolean).join(" - ") : "Finding your area…"}
        </span>
        <span className="text-xs text-suitemedgrey">{market?.market}</span>
      </button>
      {open && (
        <div className="absolute top-full left-0 z-10 w-full overflow-hidden rounded-b-md bg-white pt-4 shadow-md">
          <input
            autoFocus
            className="mx-auto mb-3 block h-[40px] w-[95%] rounded-md border border-gray-400 px-4 text-base"
            placeholder="Enter city or zip code"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <ul className="flex max-h-60 flex-col overflow-auto text-base">
            {ready && found.error && <li className="px-4 py-2 text-red-600">Search is unavailable. Please try again.</li>}
            {ready && !found.error && found.results.length === 0 && <li className="px-4 py-2">No data</li>}
            {ready &&
              found.results.map((item, index) => (
                <li key={`${item.zip}-${index}`}>
                  <button
                    type="button"
                    className="w-full p-2 px-4 text-left hover:bg-suitegreen/20 hover:text-suitegreen"
                    onClick={() => {
                      const next = { market: item.market, zip: item.zip, slug: item.slug };
                      selectMarket(next);
                      onSelect?.(next);
                      setQuery("");
                      setOpen(false);
                    }}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
