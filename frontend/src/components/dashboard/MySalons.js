"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocationActions, useLocationState } from "@/components/actions/LocationActions";
import { dashboardRequest } from "./api";

// "My Salons" tab: the locations the professional asked for an offer, follows or wants to tour, and received offers.

const FOLLOWED_AT_FIRST = 4;
const inboxOf = (id) => `/edit-professional-profile?tab=message&locationID=${id}`;
const HEADING = "rounded-md bg-suitegreen/5 p-4 font-sans text-base font-semibold text-suitecharcoal uppercase md:text-lg";

function Card({ salon }) {
  const { run } = useLocationActions();
  const viewer = useLocationState(salon.id, null);
  const toured = viewer?.tourRequested ?? salon.tourRequested;
  const inbox = inboxOf(salon.id);
  const target = { id: salon.id, name: salon.name, inbox };
  const button = "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md text-xs";
  const status = (
    <>
      <i className="fa-regular fa-handshake" aria-hidden="true" />
      {salon.status}
    </>
  );
  const details = (
    <>
      <span className="block text-base text-suitemedgrey">{salon.brand}</span>
      <h3 className="font-sans text-xl font-normal text-suitecharcoal">{salon.name}</h3>
      <span className="block text-base text-suitemedgrey">{salon.address}</span>
      <span className="block text-base">
        <i className="fa-solid fa-star mr-1 text-suitegreen" aria-hidden="true" />
        {salon.rating ? `${salon.rating}${salon.reviews ? ` (${salon.reviews})` : ""}` : "No reviews"}
      </span>
    </>
  );
  const picture = (
    <>
      <img src={salon.image} alt="" loading="lazy" className="h-full min-h-[120px] w-full rounded-md object-cover" />
      {salon.imageCount > 0 && (
        <span className="absolute right-2 bottom-3 rounded-md bg-suitegreen px-2 py-[2px] text-xs text-white">
          <i className="fa-solid fa-camera mr-1" aria-hidden="true" />
          {salon.imageCount}
        </span>
      )}
    </>
  );

  return (
    <li className="flex flex-col rounded-md bg-white shadow-sm">
      <div className="flex flex-1 gap-3 p-2">
        {salon.url ? (
          <Link href={salon.url} className="relative max-h-[160px] w-1/3 shrink-0" aria-label={salon.name}>
            {picture}
          </Link>
        ) : (
          <div className="relative max-h-[160px] w-1/3 shrink-0">{picture}</div>
        )}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          {salon.url ? <Link href={salon.url}>{details}</Link> : <div>{details}</div>}
          {salon.offer && (
            <div>
              <p className="text-3xl text-suitegreen">${salon.offer.amount}</p>
              <p className="text-base break-words text-suitemedgrey">{salon.offer.terms}</p>
              <p className="text-base text-suitegreen">{salon.offer.validity}</p>
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-around gap-1 px-2 pb-2">
        {salon.answered ? (
          <Link href={inbox} className={`${button} bg-gradient-to-tr from-[#49A6AA] to-suitegreen text-white`}>
            {status}
          </Link>
        ) : (
          <span className={`${button} bg-gradient-to-tr from-[#49A6AA] to-suitegreen text-white`}>{status}</span>
        )}
        {toured ? (
          <Link href={inbox} className={`${button} bg-suitegreen/15 text-suitegreen`}>
            <i className="fa-solid fa-check" aria-hidden="true" />
            Tour Requested
          </Link>
        ) : (
          <button type="button" onClick={() => run("tour", target)} className={`${button} bg-suitegreen/15 text-suitegreen`}>
            <i className="fa-solid fa-calendar-days" aria-hidden="true" />
            Book Tour
          </button>
        )}
        <Link href={inbox} className={`${button} bg-suitelightgray text-suitecharcoal`}>
          <i className="fa-solid fa-message" aria-hidden="true" />
          Message
        </Link>
      </div>
    </li>
  );
}

const Cards = ({ items }) => (
  <ul className="mt-5 grid grid-cols-1 gap-x-5 gap-y-8 lg:grid-cols-2">
    {items.map((salon, index) => (
      <Card key={`${salon.id}-${index}`} salon={salon} />
    ))}
  </ul>
);

function Section({ title, items, children }) {
  if (!items.length) return null;
  return (
    <section aria-label={title}>
      <h2 className={HEADING}>{title}</h2>
      <Cards items={children ? items.slice(0, children.shown) : items} />
      {children && items.length > children.shown && (
        <button type="button" onClick={children.more} className="mx-auto mt-5 block rounded-md bg-suitegreen px-8 py-2 font-medium text-white">
          Load More
        </button>
      )}
    </section>
  );
}

export default function MySalons() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(FOLLOWED_AT_FIRST);
  const [archive, setArchive] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const result = await dashboardRequest("dashboard/salons");
      if (result.error) setError(result.error);
      else setData(result.data);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  if (!data) {
    return (
      <p className="text-suitemedgrey" role={error ? "alert" : "status"}>
        {error || "Loading..."}
      </p>
    );
  }
  if (!Object.values(data).some((items) => items.length)) {
    return (
      <p className="text-suitecharcoal">
        {"You haven't connected with any locations yet. "}
        <Link href="/" className="text-suitegreen underline">
          Click here
        </Link>{" "}
        to search for nearby locations.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      <Section title="My Salons" items={data.requested} />
      <Section title="Followed" items={data.followed}>
        {{ shown, more: () => setShown((value) => value + FOLLOWED_AT_FIRST) }}
      </Section>
      <Section title="Touring" items={data.touring} />
      <Section title="Reserved" items={data.reserved} />
      {data.archived.length > 0 && (
        <section aria-label="Archived Offers">
          <button type="button" onClick={() => setArchive((open) => !open)} aria-expanded={archive} className={`${HEADING} flex w-full items-center justify-between`}>
            Archived Offers
            <i className={`fa-solid text-lg text-suitegreen ${archive ? "fa-circle-chevron-up" : "fa-circle-chevron-down"}`} aria-hidden="true" />
          </button>
          {archive && <Cards items={data.archived} />}
        </section>
      )}
    </div>
  );
}
