"use client";

import { useState } from "react";
import Link from "next/link";
import { brandSlug, uniqueValues } from "@/utils/listing";
import { wpLink } from "@/utils/links";

const slugify = (value) => value.toLowerCase().replace(/\s+/g, "-");

/** Text and links below the list. The wording is the fixed template text of the theme (mlp-index.php). */
export default function MarketContent({ market, city, locations, onBrand }) {
  const [open, setOpen] = useState(false);
  const name = market.name;
  // "Cherry Hill NJ" entries link to the city pages; without them (WordPress data) the city name links to WordPress
  const cityStates = uniqueValues(locations, "cityState");
  const cities = cityStates.length ? cityStates : uniqueValues(locations, "city");
  // a city page lists only the brands of that city
  const brands = uniqueValues(city ? locations.filter((item) => item.cityPages?.includes(city.slug)) : locations, "brand");
  const place = city?.name ?? name;
  const citySlugs = new Map(locations.map((item) => [item.cityState, item.citySlug]));
  const heading = "mb-1 font-sans text-base font-bold text-suitemedgrey";
  const paragraph = "mb-4 text-base text-suitemedgrey";

  return (
    <div className="mt-4 pb-6">
      <div className="my-4 flex items-center justify-between gap-4">
        <h2 className="font-sans text-lg font-bold text-suitecharcoal lg:text-xl">
          {locations.length} Salon Suites, Chairs, and Booths for rent in the {name} area
        </h2>
        <button type="button" className="shrink-0 text-xs font-semibold text-suitemedgrey uppercase" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          {open ? "read less" : "read more"} <i className={`fa-solid ${open ? "fa-angle-up" : "fa-angle-down"}`} aria-hidden="true" />
        </button>
      </div>
      {/* kept in the HTML (hidden) so search engines can read it, as on the original */}
      <div className={open ? "mb-6" : "hidden"}>
        <p className={paragraph}>
          We&apos;ve looked everywhere to find the best options for affordable, luxurious, and convenient locations to rent for your independent salon in the
          amazing city of {name}, an excellent hub for independent beauty professionals looking to make their mark. The {name} beauty industry is rich and
          diverse, providing ample opportunities for you to connect with clients and grow your business
        </p>
        <h3 className={heading}>Why Rent Salon Space in {name}?</h3>
        <p className={paragraph}>
          {name} offers a wide range of salon spaces located in prime areas, close to bustling city centers and residential neighborhoods alike. The city is
          home to various amenities and facilities that cater to the needs of independent beauty professionals, from state-of-the-art equipment to
          comfortable and spacious interiors.
        </p>
        <h3 className={heading}>Success Stories</h3>
        <p className={paragraph}>
          &quot;Finding the perfect salon space in {name} was a breeze with SuiteFinder. The listings were comprehensive, and I found a place that met all
          my needs. SuiteFinder also does a good job of providing lots of helpful information on how to run a successful independent salon business.&quot; -
          Jennifer L.
        </p>
        <h3 className={heading}>Local Events and Communities</h3>
        <p className={paragraph}>
          {name} is home to a vibrant community of beauty professionals. Regular events and meetups provide excellent networking opportunities.
        </p>
        <h3 className={heading}>FAQs</h3>
        {[
          [`What are the typical prices for salon chair rentals in ${name}?`, `Prices vary depending on the location and amenities offered. On average, chair rentals in ${name} range from $50-100 per day, and can be less if you rent by the week or longer term.`],
          [`What are the typical prices for salon suite rentals in ${name}?`, `Prices vary depending on the location and amenities offered. On average, salon suite rentals in ${name} range from $250-500 per week, but can be more if you are looking for a large suite with multiple stations, an exterior-facing suite with large windows, or other premium qualities.`],
          [`What is a reasonable price to pay for a salon chair or salon suite rental in ${name}?`, "At SuiteFinder, we recommend that you build your budget for a chair or suite rental based on your income as an independent beauty professional. We recommend you plan to spend no more than 30% of your income renting a space. So, if you can generate $200 per day in income, a reasonable budget would be up to $60 per day. If you are renting on a weekly basis, run this calculation on your weekly income, and take into consideration the number of days per week you plan to work. If you plan to work five days per week and generate $200 per day, that translates to $1000 per week of income. If your weekly income is $1000, you should budget up to $300 per week for your suite or chair rental."],
          ["Are there any hidden fees associated with the rentals listed on SuiteFinder?", "No, we strive to maintain transparency in our listings. SuiteFinder does not charge any fees to beauty professionals who use our service. We expect our partner salons and salon suites to also be up-front and transparent about the costs of their services."],
        ].map(([question, answer]) => (
          <div key={question} className={paragraph}>
            <p>Q: {question}</p>
            <p>A: {answer}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-4 mb-2 font-sans text-base font-bold text-suitemedgrey">Search by city in {name} area</h2>
      <ul className="grid gap-x-2 lg:grid-cols-2">
        {cities.map((entry) => (
          <li key={entry} className="text-base text-suitegreen">
            {cityStates.length ? (
              <Link href={`/${citySlugs.get(entry)}`}>Salon suites for rent in {entry}</Link>
            ) : (
              <a href={wpLink(`/salon-suites-and-chairs-for-rent-in-${slugify(entry)}`)}>Salon suites for rent in {entry}</a>
            )}
          </li>
        ))}
      </ul>
      <h2 className="mt-4 mb-2 font-sans text-base font-bold text-suitemedgrey capitalize">Choose a salon suite, chair, or booth for rent by brand name</h2>
      <ul className="grid gap-x-2 lg:grid-cols-2">
        {brands.map((brand) => (
          <li key={brand} className="text-base text-suitegreen">
            <a
              href={`?brand=${encodeURIComponent(brandSlug(brand))}`}
              onClick={(event) => {
                event.preventDefault();
                onBrand(brand);
              }}
            >
              {brand} for rent in {place}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
