"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { startSearchLoader } from "@/components/common/SearchLoader";
import MarketPicker from "./MarketPicker";
import MobileSpaceOptions from "./MobileSpaceOptions";
import { useMarket } from "./MarketProvider";
import useClickOutside from "@/hooks/useClickOutside";

const BANNER = "https://www.suitefinder.net/wp-content/themes/suitefinder/images/homepage/SuiteFinder-homepage-image.jpg";
// pill groups in the order of the original desktop markup
const GROUPS = [
  ["chairs", "daily"],
  ["long-term", "suites"],
];

export function SpacePills({ terms, selected, toggle }) {
  const bySlug = Object.fromEntries(terms.map((term) => [term.slug, term]));
  return (
    <div className="flex gap-8">
      {GROUPS.map((group) => (
        <div key={group[0]} className="grid w-1/2 grid-cols-2 overflow-hidden rounded-3xl border border-gray-400">
          {group.map((slug, index) => (
            <label key={slug} className={`flex cursor-pointer items-center justify-center border-gray-400 ${index === 0 ? "border-r-[0.5px]" : "border-l-[0.5px]"}`}>
              <input type="checkbox" className="peer sr-only" checked={selected.includes(slug)} onChange={() => toggle(slug)} />
              <span className="flex w-full items-center justify-center gap-1 bg-white p-2 text-xs font-bold text-suitemedgrey peer-checked:bg-suitegreen/25 peer-checked:text-suitegreen peer-focus-visible:underline">
                <i className="fa-solid fa-check" aria-hidden="true" />
                {bySlug[slug]?.name ?? ""}
              </span>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}

export function SpecialtySelect({ options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(useCallback(() => setOpen(false), []));
  return (
    <div ref={ref} className="relative flex-1 text-base text-suitemedgrey">
      <button
        type="button"
        className="flex w-full items-center justify-between max-lg:rounded-md max-lg:border max-lg:border-suitemedgrey max-lg:bg-white max-lg:p-2 lg:border-b-2 lg:border-gray-200 lg:px-0.5"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
      >
        <span className="text-sm">{value || "Select your specialty"}</span>
        <i className={`fa-solid ${open ? "fa-caret-up" : "fa-caret-down"}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="text-sm max-lg:fixed max-lg:inset-0 max-lg:z-[501] max-lg:flex max-lg:flex-col max-lg:justify-end lg:absolute lg:z-20 lg:mt-1 lg:w-full">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />
          <ul className="relative w-full overflow-auto bg-white max-lg:max-h-[70vh] max-lg:rounded-t-lg max-lg:pb-24 lg:rounded lg:border lg:border-gray-400 lg:py-1 lg:shadow-md">
            {options.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  className={`w-full p-2 text-left font-normal hover:bg-gray-100 max-lg:px-4 max-lg:py-3 ${option.name === value ? "text-suitegreen" : ""}`}
                  onClick={() => {
                    onChange(option.name);
                    setOpen(false);
                  }}
                >
                  {option.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function Hero({ spaceTerms, specialties }) {
  const { market } = useMarket();
  const router = useRouter();
  const [selected, setSelected] = useState(["chairs", "daily", "long-term", "suites"]);
  const [specialty, setSpecialty] = useState("");
  const [errors, setErrors] = useState({});

  const toggle = (slug) =>
    setSelected((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]));

  const search = () => {
    const next = { spaces: selected.length === 0, specialty: !specialty };
    setErrors(next);
    if (next.spaces || next.specialty || !market) return;
    // same query parameters as the original search redirect
    const query = new URLSearchParams({
      market_name: market.market,
      zip_code: String(market.zip),
      location_space_terms: JSON.stringify(selected),
      specialityTermName: specialty,
    });
    startSearchLoader();
    router.push(`/${market.slug}?${query}`);
  };

  return (
    <section className="flex flex-col">
      <img src={BANNER} alt="" className="aspect-video h-full max-h-[150px] w-full object-cover object-bottom md:max-h-[213px] lg:max-h-[400px]" />
      <div className="rounded-lg bg-white pb-4 md:m-5 lg:mx-auto lg:w-full lg:max-w-[700px] lg:-translate-y-1/2 lg:border lg:border-gray-200 lg:p-8">
        <div className="px-4 max-lg:py-4">
          <div className="flex flex-col gap-3 lg:gap-6">
            <div className="mt-2 space-y-2 text-center">
              <h1 className="text-sm font-bold tracking-[3.22px] text-suitegreen lg:text-4xl">FIND YOUR DREAM SALON</h1>
              <p className="text-sm text-suitemedgrey lg:text-lg">Search salon suites and chairs for rent near me</p>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-suitecharcoal uppercase">ZIP CODE</span>
              <MarketPicker />
            </div>
            {/* From 768px: pills. Phones: the "Options" buttons below the specialty field, as on the original. */}
            <div className="relative pb-2 max-md:hidden">
              <SpacePills terms={spaceTerms} selected={selected} toggle={toggle} />
              {errors.spaces && selected.length === 0 && (
                <span className="absolute top-full text-[10px] leading-[10px] text-red-600">Please select at least one option</span>
              )}
            </div>
            <div className="relative flex items-center gap-2 lg:pb-2">
              <span className="text-sm text-suitemedgrey max-lg:hidden">Specialty</span>
              <SpecialtySelect options={specialties} value={specialty} onChange={setSpecialty} />
              {errors.specialty && !specialty && (
                <span className="absolute top-full text-[10px] leading-[10px] text-red-600">Please select the option</span>
              )}
            </div>
            <div className="relative max-md:-mt-1">
              <MobileSpaceOptions terms={spaceTerms} selected={selected} toggle={toggle} />
              {errors.spaces && selected.length === 0 && (
                <span className="text-[10px] leading-[10px] text-red-600 md:hidden">Please select at least one option</span>
              )}
            </div>
            <button
              type="button"
              onClick={search}
              className="m-auto block w-full min-w-32 rounded-md border border-suitegreen bg-suitegreen px-5 py-2 text-center font-medium text-white shadow-md hover:opacity-75 max-lg:text-sm lg:text-lg"
            >
              SEARCH NOW
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
