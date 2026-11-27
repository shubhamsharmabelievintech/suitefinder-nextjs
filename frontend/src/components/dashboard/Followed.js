"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { dashboardRequest } from "./api";

// "Followed" tab: saved locations, three at a time.

export default function Followed() {
  const [list, setList] = useState({ items: [], total: 0, loading: true, error: "" });

  const load = useCallback(async (offset) => {
    const { data, error } = await dashboardRequest(`dashboard/saved?offset=${offset}`);
    setList((current) => {
      if (error) return { ...current, loading: false, error };
      const before = offset ? current.items : [];
      const added = data.items.filter((item) => !before.some((other) => other.id === item.id)).map((item) => ({ ...item, following: true }));
      return { items: [...before, ...added], total: data.total, loading: false, error: "" };
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => load(0), 0);
    return () => clearTimeout(timer);
  }, [load]);

  /** The button of a card: "Following" removes the location, "Follow" saves it again. */
  const toggle = async (item) => {
    const { error } = item.following
      ? await dashboardRequest("dashboard/saved/remove", { locationId: item.id })
      : await dashboardRequest("actions/follow", { locationId: item.id });
    setList((current) => {
      if (error) return { ...current, error };
      const change = item.following ? -1 : 1;
      return { ...current, error: "", total: current.total + change, items: current.items.map((other) => (other.id === item.id ? { ...other, following: !item.following } : other)) };
    });
  };

  // how many of the saved locations are already on the screen
  const shown = list.items.filter((item) => item.following).length;
  const loadMore = () => {
    setList((current) => ({ ...current, loading: true }));
    load(shown);
  };

  return (
    <section aria-label="Followed locations" className="flex flex-col gap-4">
      {list.error && (
        <p className="text-sm text-red-600" role="alert">
          {list.error}
        </p>
      )}
      {!list.loading && !list.error && !list.items.length && <p className="rounded-md bg-suitelightgray/60 p-5 text-center text-suitecharcoal">No Following Location</p>}
      <ul className="flex flex-col gap-4">
        {list.items.map((item) => (
          <li key={item.id} className={`flex flex-col overflow-hidden rounded-lg border bg-white shadow-sm sm:flex-row ${item.sff ? "border-suitegolden" : "border-gray-200"}`}>
            <Link href={item.url} className="relative shrink-0 sm:w-64">
              <img src={item.image} alt="" className="h-48 w-full object-cover sm:h-full" />
              {item.sff && <span className="absolute top-2 left-2 rounded bg-suitegolden px-3 py-1 text-[10px] font-medium text-white uppercase">Suitefinder fave</span>}
              {item.statuses.length > 0 && <span className="absolute bottom-2 left-2 rounded bg-suitegreen px-3 py-1 text-xs text-white">{item.statuses.join(", ")}</span>}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
              <span className="text-xs font-medium text-suitecharcoal uppercase">{item.brand}</span>
              <Link href={item.url}>
                <h3 className="font-sans text-xl font-bold text-black">{item.name}</h3>
              </Link>
              <p className="text-sm text-suitecharcoal">{item.address}</p>
              {item.neighborhood && <p className="text-sm text-suitecharcoal">{item.neighborhood}</p>}
              <p className="text-sm text-suitemedgrey">
                {[...item.suiteTypes.map((type) => `${type} suites`), ...item.amenities, ...(item.moreAmenities ? [`+${item.moreAmenities}`] : [])].join(" | ")}
              </p>
              <div className="mt-auto flex gap-3">
                <Link href={item.url} className="rounded border border-suitegreen px-5 py-1.5 text-sm font-medium text-suitegreen">
                  View
                </Link>
                <button type="button" onClick={() => toggle(item)} className={`flex items-center gap-2 rounded border border-suitegreen px-5 py-1.5 text-sm font-medium ${item.following ? "bg-suitegreen text-white" : "text-suitegreen"}`}>
                  <i className={`fa-solid ${item.following ? "fa-check" : "fa-plus"}`} aria-hidden="true" />
                  {item.following ? "Following" : "Follow"}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {!list.loading && shown < list.total && (
        <button type="button" onClick={loadMore} className="mx-auto rounded-md bg-suitegreen px-8 py-2 font-medium text-white">
          Load More
        </button>
      )}
    </section>
  );
}
