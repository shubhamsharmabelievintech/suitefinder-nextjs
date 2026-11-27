"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

const MarketContext = createContext({ market: null, selectMarket: () => {} });
export const useMarket = () => useContext(MarketContext);

const KEY = "sf_market";

/** The visitor's market: remembered choice first, otherwise detected from the IP address. */
export default function MarketProvider({ children, initialMarket = null }) {
  const [market, setMarket] = useState(initialMarket);

  const selectMarket = useCallback((next) => {
    setMarket(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const fixed = Boolean(initialMarket);

  useEffect(() => {
    if (fixed) return undefined; // listing page: the URL decides the market
    let active = true;
    async function load() {
      try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        if (saved?.slug) return setMarket(saved);
      } catch {}
      try {
        const response = await fetch("/api/location");
        const data = await response.json();
        if (active) selectMarket(data);
      } catch {}
    }
    load();
    return () => {
      active = false;
    };
  }, [selectMarket, fixed]);

  return <MarketContext.Provider value={{ market, selectMarket }}>{children}</MarketContext.Provider>;
}
