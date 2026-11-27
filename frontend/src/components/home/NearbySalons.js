"use client";

import { useEffect, useState } from "react";
import { useMarket } from "./MarketProvider";

export default function NearbySalons() {
  const { market } = useMarket();
  const slug = market?.slug;
  const [state, setState] = useState({ slug: null, locations: [], error: false });

  useEffect(() => {
    if (!slug) return undefined;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(`/api/nearby?slug=${encodeURIComponent(slug)}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        setState({ slug, locations: data.locations, error: false });
      } catch {
        if (!controller.signal.aborted) setState({ slug, locations: [], error: true });
      }
    })();
    return () => controller.abort();
  }, [slug]);

  const loading = !slug || state.slug !== slug;

  return (
    <section className="relative bg-suitegolden pt-[100px] pb-[234px] max-[601px]:pt-[50px] max-[601px]:pb-[70px]">
      <div className="sf-container">
        <h2 className="mx-auto flex w-fit text-center font-display text-[45px] tracking-[2.48px] text-white uppercase [text-shadow:0_3px_6px_#00000029] max-[601px]:text-[30px]">
          <img src="/theme/hair-spray.png" alt="Spray icon" className="mr-5 h-[50px] w-[50px] max-[601px]:hidden" />
          Salon suites near you
        </h2>
        <div className="mt-[65px] grid w-full grid-cols-4 gap-[15px] max-[1025px]:grid-cols-2 max-[601px]:mt-[35px] max-[601px]:grid-cols-1 max-[601px]:gap-2.5" aria-live="polite">
          {loading &&
            [0, 1, 2, 3].map((item) => <div key={item} className="h-[360px] animate-pulse rounded-[5px] bg-white/60 max-[601px]:h-[240px]" />)}
          {!loading &&
            state.locations.map((location) => (
              <a key={location.id} href={location.url}>
                <article className="flex h-full flex-col rounded-[5px] bg-white p-2.5 shadow-card max-[601px]:px-0 max-[601px]:pt-0">
                  {location.image ? (
                    <img src={location.image} alt={location.imageAlt} loading="lazy" className="h-[250px] min-h-[250px] w-full object-cover max-[601px]:h-[150px] max-[601px]:min-h-[150px] max-[601px]:rounded-t-[5px]" />
                  ) : (
                    <div className="h-[250px] w-full bg-suitelightgray max-[601px]:h-[150px]" />
                  )}
                  <div className="mt-5 flex h-full flex-col justify-between max-[601px]:mt-2.5 max-[601px]:px-2.5">
                    <h4 className="font-display text-[22px] leading-[30px] tracking-[1.21px] text-suitelisting max-[601px]:text-lg max-[601px]:leading-normal">
                      {location.title}
                    </h4>
                    <div className="flex flex-col text-xs font-semibold text-suiteoffer">
                      <span>{[location.city, location.state].filter(Boolean).join(", ")}</span>
                      <span>{location.neighborhood}</span>
                    </div>
                  </div>
                </article>
              </a>
            ))}
        </div>
        {!loading && state.error && <p className="mt-6 text-center text-white">Salon suites could not be loaded. Please try again later.</p>}
        {!loading && !state.error && state.locations.length === 0 && (
          <h3 className="mt-6 text-center font-display text-2xl text-white">There are no salons near you!</h3>
        )}
      </div>
      <img src="/theme/wavesOpacity.svg" alt="" className="pointer-events-none absolute -bottom-px left-0 w-full rotate-180 max-[601px]:h-[50px]" />
    </section>
  );
}
