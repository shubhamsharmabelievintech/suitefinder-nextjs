"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FilterDropdown from "./FilterDropdown";
import ListingMap from "./ListingMap";
import LocationCard from "./LocationCard";
import LocationPanel from "./LocationPanel";
import MarketContent from "./MarketContent";
import MarketPicker from "@/components/home/MarketPicker";
import { startSearchLoader, useSearchResultsShown } from "@/components/common/SearchLoader";
import MarketProvider from "@/components/home/MarketProvider";
import { brandSlug, filterLocations, SORTS, sortLocations, uniqueValues } from "@/utils/listing";

const BATCH = 20;
const DISTANCES = [5, 10, 25, 50].map((value) => ({ value, label: `${value} Miles` }));
const NO_FILTERS = { cities: [], brands: [], distance: 0 };

export default function ListingView({ market, city, locations, zip, initialFilters = NO_FILTERS }) {
  const router = useRouter();
  const [filters, setFilters] = useState(initialFilters);
  const [pickedBrand, setPickedBrand] = useState(initialFilters.brands[0] ?? ""); // chosen through a brand link
  const [sort, setSort] = useState(SORTS[0]);
  const [openFilter, setOpenFilter] = useState(null);
  const [visible, setVisible] = useState(BATCH);
  const [hovered, setHovered] = useState(null);
  const [showMap, setShowMap] = useState(false);
  const [selected, setSelected] = useState(null); // location shown in the side panel
  const mapColumn = useRef(null);
  const sentinel = useRef(null);
  const closePanel = useCallback(() => setSelected(null), []);
  useSearchResultsShown(locations);

  const filtered = useMemo(() => filterLocations(locations, filters), [locations, filters]);
  const ordered = useMemo(() => sortLocations(filtered, sort), [filtered, sort]);
  const hiddenCount = locations.length - filtered.length;

  const update = (next) => {
    setFilters((current) => ({ ...current, ...next }));
    setVisible(BATCH);
  };
  const toggleIn = (field, value) =>
    update({ [field]: filters[field].includes(value) ? filters[field].filter((item) => item !== value) : [...filters[field], value] });
  const close = useCallback(() => setOpenFilter(null), []);

  /** "<brand> for rent in ..." link below the list: tick that brand, as the theme does. */
  const pickBrand = (brand) => {
    update({ brands: [brand] });
    setPickedBrand(brand);
    window.history.pushState({}, "", `${window.location.pathname}?brand=${encodeURIComponent(brandSlug(brand))}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const place = city?.name ?? market.name;
  const bannerBrand = pickedBrand && filters.brands.includes(pickedBrand) ? pickedBrand.replace(/salon suite?s?/i, "").trim() : "";

  // load more cards when the end of the list comes into view
  useEffect(() => {
    const node = sentinel.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && setVisible((count) => count + BATCH),
      { rootMargin: "600px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, ordered.length]);

  const dropdown = (key, label, props) => (
    <FilterDropdown label={label} open={openFilter === key} onToggle={() => setOpenFilter(openFilter === key ? null : key)} onClose={close} {...props} />
  );

  return (
    <>
      {city && (
        <div className="bg-suitegreen px-4 pt-2.5 md:min-h-[54px]">
          <div className="sf-container !px-0 md:!px-2.5">
            <h1 className="font-sans text-xl leading-8 font-normal text-white md:text-[28px] md:leading-[34px]">
              <a href={`/${city.slug}`}>
                {bannerBrand && `${bannerBrand} `}Salon suites and chairs for rent in <span>{city.name}</span>
              </a>
            </h1>
          </div>
        </div>
      )}

      <div className="bg-suitegreen px-4 pt-2 pb-4 md:pt-3 md:pb-[19px]" id="listing-filters">
        <div className="sf-container flex flex-col gap-2 !px-0 md:flex-row md:gap-2.5">
          <div className="rounded bg-white md:w-[360px]">
            <MarketProvider initialMarket={{ market: place, zip, slug: market.slug }}>
              <MarketPicker onSelect={(next) => {
                startSearchLoader();
                router.push(`/${next.slug}?market_name=${encodeURIComponent(next.market)}&zip_code=${encodeURIComponent(next.zip)}`);
              }} />
            </MarketProvider>
          </div>
          <div className="flex gap-2.5 md:overflow-visible">
            {dropdown("cities", "City", {
              type: "checkbox",
              options: uniqueValues(locations, "city").map((value) => ({ value, label: value })),
              selected: filters.cities,
              onChange: (value) => toggleIn("cities", value),
              onClear: () => update({ cities: [] }),
            })}
            {dropdown("brands", "Brand", {
              type: "checkbox",
              options: uniqueValues(locations, "brand").map((value) => ({ value, label: value })),
              selected: filters.brands,
              onChange: (value) => toggleIn("brands", value),
              onClear: () => update({ brands: [] }),
            })}
            {dropdown("distance", "Distance", {
              type: "radio",
              options: DISTANCES,
              selected: filters.distance ? [filters.distance] : [],
              onChange: (value) => update({ distance: value }),
              onClear: () => update({ distance: 0 }),
            })}
          </div>
        </div>
      </div>

      <section className="bg-suitelightgray px-4 pt-4 lg:pr-0 lg:pl-[max(1rem,calc((100%-1170px)/2))]">
        <div className="flex flex-col gap-8 md:flex-row">
          <div className={`md:basis-1/2 md:pt-1 ${showMap ? "max-md:hidden" : ""}`}>
            <h2 className="mb-4 font-sans text-base text-suitemedgrey md:text-lg md:leading-7" aria-live="polite">
              {hiddenCount > 0
                ? `${filtered.length} Salon Suites, Chairs, and Booths for rent in the ${market.name} area (${hiddenCount} hidden)`
                : `${locations.length} Salon Suites, Chairs, and Booths for rent in the ${market.name} area`}
            </h2>
            <div className="mb-3 flex justify-center">
              <div className="flex overflow-hidden rounded-3xl bg-white text-xs font-semibold text-suitegreen uppercase md:text-sm">
                {SORTS.map((option) => {
                  const active = sort.key === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSort(active && option.key !== "best" ? { ...sort, ascending: !sort.ascending } : option);
                        setVisible(BATCH);
                      }}
                      className={`flex items-center gap-1 px-3 py-3 md:px-6 ${active ? "bg-suitegreen/20" : ""}`}
                    >
                      {option.label}
                      {active && option.key !== "best" && <i className={`fa-solid ${sort.ascending ? "fa-arrow-up" : "fa-arrow-down"} text-[10px]`} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
            <ul className="flex flex-col gap-4">
              {ordered.slice(0, visible).map((location) => (
                <LocationCard key={location.id} location={location} onHover={setHovered} onOpen={setSelected} />
              ))}
            </ul>
            {/* loads automatically near the end of the list; the button also works without scrolling */}
            {visible < ordered.length && (
              <div ref={sentinel} className="flex justify-center py-4">
                <button type="button" className="rounded bg-white px-5 py-2 text-sm font-semibold text-suitegreen shadow-sm" onClick={() => setVisible((count) => count + BATCH)}>
                  Show more ({ordered.length - visible} more)
                </button>
              </div>
            )}
            {ordered.length === 0 && <p className="rounded-lg bg-white p-6 text-center">No locations match these filters.</p>}
            {hiddenCount > 0 && (
              <button type="button" className="mt-4 w-full text-center text-sm text-suitegreen underline" onClick={() => update(NO_FILTERS)}>
                Filters are limiting your results. Show all {locations.length} locations in the {market.name} area
              </button>
            )}
            <MarketContent market={market} city={city} locations={locations} onBrand={pickBrand} />
          </div>
          <div ref={mapColumn} className={`md:sticky md:top-[124px] md:h-[calc(100vh-124px)] md:basis-1/2 ${showMap ? "h-[70vh]" : "max-md:hidden"}`}>
            <ListingMap locations={ordered} hoveredId={hovered} />
          </div>
        </div>
      </section>

      {selected && <LocationPanel key={selected.id} location={selected} widthFrom={mapColumn} onClose={closePanel} />}

      <button
        type="button"
        onClick={() => setShowMap((value) => !value)}
        className="fixed bottom-24 left-1/2 z-[500] -translate-x-1/2 rounded-full bg-suitegreen px-5 py-2 text-sm font-semibold text-white shadow-lg md:hidden"
      >
        <i className={`fa-solid ${showMap ? "fa-list" : "fa-map"} mr-2`} aria-hidden="true" />
        {showMap ? "List" : "Map"}
      </button>
    </>
  );
}
