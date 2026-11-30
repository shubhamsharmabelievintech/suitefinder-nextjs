"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BackButton, card, inputClass, primary } from "./shared";

// Step three: choose a location that nobody has registered yet.

export const locationLabel = (item) => [item.title, item.market, item.address, item.city, item.state, item.zip].filter(Boolean).join(" - ");

export default function LocationStep({ selected, onSelect, onBack, onContinue }) {
  const [query, setQuery] = useState(selected ? locationLabel(selected) : "");
  const [found, setFound] = useState({ query: "", results: [] });
  const [error, setError] = useState("");
  const text = selected ? "" : query.trim();

  useEffect(() => {
    if (!text) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/register/locations?q=${encodeURIComponent(text)}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error();
        setFound({ query: text, results: data.results });
      } catch {
        if (!controller.signal.aborted) setError("Search is unavailable. Please try again.");
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  return (
    <div className={`${card} max-w-2xl`}>
      <h2 className="font-sans text-2xl font-bold">Select your location</h2>
      <p className="mt-2 mb-6 text-sm">Search and select the location you want to register.</p>
      <div className="relative">
        <input
          type="text"
          aria-label="Search your location"
          placeholder="Search your location"
          autoComplete="off"
          className={`${inputClass(error)} py-3 pr-11`}
          value={selected ? locationLabel(selected) : query}
          onChange={(event) => {
            onSelect(null);
            setError("");
            setQuery(event.target.value);
          }}
        />
        <i className="fa-solid fa-magnifying-glass absolute top-1/2 right-4 -translate-y-1/2 text-suitemedgrey" aria-hidden="true" />
      </div>
      {text && found.query !== text && !error && <p className="mt-2 text-xs text-suitemedgrey">Please wait...</p>}
      {text && found.query === text && (
        <ul className="mt-2 max-h-72 overflow-auto rounded-xl border border-gray-200">
          {found.results.length === 0 && <li className="px-4 py-3 text-sm">No locations found.</li>}
          {found.results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="w-full px-4 py-2.5 text-left text-sm hover:bg-suitegreen/10 hover:text-suitegreen"
                onClick={() => {
                  setQuery(locationLabel(item));
                  onSelect(item);
                }}
              >
                {locationLabel(item)}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="alert" className="mt-2 min-h-[1em] text-xs text-red-500">
        {error}
      </p>
      <p className="mt-6 text-center text-sm">
        Can&apos;t find your location?{" "}
        <Link href="/support-form" className="font-semibold text-suitegreen hover:underline">
          My Location is not here.
        </Link>
      </p>
      <div className="mt-8 flex items-center justify-between gap-3">
        {onBack ? <BackButton onClick={onBack} /> : <span />}
        <button type="button" className={primary} onClick={() => (selected ? onContinue() : setError("Please Select a Location"))}>
          Continue <i className="fa-solid fa-arrow-right ml-1" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
