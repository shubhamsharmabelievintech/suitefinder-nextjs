"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { startSearchLoader } from "@/components/common/SearchLoader";

/** "Search salon suites in" block above the footer (footer.php). */
export default function SearchCta() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [chosen, setChosen] = useState(null);

  useEffect(() => {
    const text = query.trim();
    if (!text || chosen?.label === query) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/markets?q=${encodeURIComponent(text)}`, { signal: controller.signal });
        const data = await response.json();
        setResults((data.results ?? []).map((item) => ({ ...item, query: text })));
      } catch {
        if (!controller.signal.aborted) setResults([]);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, chosen]);

  const shown = results.filter((item) => item.query === query.trim() && chosen?.label !== query);
  const open = (item) => {
    startSearchLoader();
    router.push(`/${item.slug}?zip_code=${encodeURIComponent(item.zip)}`);
  };
  const submit = (event) => {
    event.preventDefault();
    const target = chosen?.label === query ? chosen : shown[0];
    if (target) open(target);
  };

  return (
    <section className="single_articles__cta_search">
      <div className="container">
        <div className="single_articles__cta_search_wrp">
          <h3 className="single_articles__cta_ttl">Search salon suites in</h3>
          <form className="home_bnr_srch search_action" onSubmit={submit} style={{ position: "relative" }}>
            <img src="/theme/location/img/location-srch.png" alt="" />
            <input placeholder="Search Here..." type="search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} name="location-search" id="location-search" aria-label="City or ZIP code" />
            <button type="submit">Find nearby salon suites</button>
            {shown.length > 0 && (
              <ul className="absolute top-full left-0 z-20 max-h-60 w-full overflow-auto rounded-b-md bg-white text-left text-base shadow-md">
                {shown.map((item, index) => (
                  <li key={`${item.zip}-${index}`}>
                    <a
                      href={`/${item.slug}?zip_code=${item.zip}`}
                      className="block px-4 py-2 text-suitecharcoal hover:bg-suitegreen/20"
                      onClick={(event) => {
                        event.preventDefault();
                        setChosen(item);
                        setQuery(item.label);
                      }}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
