"use client";

import { useState } from "react";
import { BackButton } from "./shared";

// Step four: the three plans of the theme's page.

const IMAGES = "/theme/register";
const perMonth = (annual) => (annual / 12).toFixed(2);

const dollar = (
  <span className="relative top-1 mr-1 inline-block h-5 w-5 rounded-full bg-suitelightgrey text-center">
    <i className="fa-solid fa-dollar-sign fa-xs absolute right-1/2 bottom-1/2 translate-x-1/2 translate-y-1/2 text-suitegreen" aria-hidden="true" />
  </span>
);

const FREE = [
  ["subs-check.svg", "Maintain your Location's Profile", "Add photos, a floorplan, a video tour, description, amenities, etc. to promote your location"],
  ["subs-check.svg", "Connect with interested beauty pros", "Beauty pros interested in your location can follow, message, book a tour, and request an offer from you"],
  ["subs-trophy.svg", "Get full contact info for leads", "Get each lead’s name, email, and cell - validated and with permission to email, call, and SMS", true],
  ["video.svg", "Chat with leads through SuiteFinder Messages, SMS, or email", "Interacting with leads is simple and straightforward", true],
  ["subs-check.svg", "Bid to receive even more leads", "Get more leads by bidding for the opportunity to present offers to every beauty pro searching in your area", true],
  ["subs-check.svg", "Send offers to interested beauty pros", "Send personalized offers to beauty pros or save an offer and have SuiteFinder present it to beauty pros automatically on your behalf"],
];
const STANDARD = [
  ["arrow.svg", "Get More Leads", "Upgraded profiles get 2X lead volume by appearing higher in SuiteFinder’s search results"],
  ["arrow.svg", "Include External Links on Profile", "Build interest by linking to your business website and social media pages"],
  ["cross.svg", "Cancel with no hassle", "If you decide to cancel, do so easily in one click on the SuiteFinder Site"],
];
const FAVE = [
  ["pin.svg", "Pin listing to top of results", "Get the most leads in your market with a prominent, prioritized listing"],
  ["comment.svg", "Highlight listing in gold", "Stand out and get more views with a listing highlighted in gold"],
  ["upgraded_plus_icon2.svg", "Get full contact info of leads at no cost", "Get each lead’s name, email, and cell - validated and with permission to email, call, and SMS (unlimited)"],
  ["bookmark.svg", "Appear on the homepage", "Attract the most interest by appearing on SuiteFinder’s homepage"],
  ["upgraded_plus_icon2.svg", "Get the most leads", "Premium locations get 3X lead volume"],
  ["upgraded_location.svg", "SuiteFinder location review", "We’ll throw in a free review article for annual subscribers, which will appear on our homepage and on your profile"],
];

function Features({ items, light = false }) {
  return (
    <ul className="flex-1 space-y-3">
      {items.map(([icon, title, text, paid]) => (
        <li key={title} className="flex items-start gap-2">
          <img src={`${IMAGES}/${icon}`} alt="" className="h-8 w-8" />
          <span>
            <h4 className={`font-sans text-base font-semibold ${light ? "text-suitelightgrey" : ""}`}>
              {paid && dollar}
              {title}
            </h4>
            <p className={`text-sm ${light ? "text-suitelightgrey" : "text-suitemedgrey"}`}>{text}</p>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Preview({ kind, filled, heading, border }) {
  return (
    <div className="mt-4">
      <h3 className="text-center font-sans text-base font-bold">{heading}</h3>
      <div className={`grid grid-cols-2 gap-5 rounded-2xl border bg-white p-4 ${border}`}>
        <ul className={`listing-preview is-${kind} flex w-full flex-col items-center justify-between`}>
          {[0, 1, 2, 3, 4].map((index) => (
            <li key={index} className={filled.includes(index) ? "is-filled" : ""} />
          ))}
        </ul>
        <img src={`${IMAGES}/map1.png`} alt="" className="h-full w-full rounded-md object-cover" />
      </div>
    </div>
  );
}

function Price({ plan, interval }) {
  return (
    <div className="mb-5">
      <p className="text-5xl font-semibold">
        ${interval === "monthly" ? plan.monthly : perMonth(plan.annual)} <small className="text-base font-light">Per Month</small>
      </p>
      <p className={`mt-3 text-base font-light ${interval === "monthly" ? "invisible" : ""}`}>${plan.annual} Per Year</p>
    </div>
  );
}

function Switch({ value, onChange, track, active, idle }) {
  return (
    <div className={`mb-6 grid w-full grid-cols-2 gap-3 rounded-md p-1 text-base font-semibold ${track}`}>
      {[
        ["monthly", "Monthly"],
        ["annually", "Annually (Save 17%)"],
      ].map(([key, label]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={`rounded-md p-2 ${value === key ? active : idle}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default function PlanStep({ plans, intervals, onInterval, onSelect, onBack }) {
  const [tab, setTab] = useState("fave"); // phones show one plan at a time
  const shown = (key) => (tab === key ? "flex" : "hidden md:flex");
  const select = "w-full rounded-md px-4 py-3 text-base font-semibold";

  return (
    <div className="mx-auto max-w-[1200px]">
      <div className="mb-9 text-center">
        <h2 className="font-sans text-2xl font-bold">Choose your plan</h2>
        <p className="mt-2 text-sm">Select the plan that works best for your business.</p>
      </div>
      <div className="mb-4 flex gap-2 md:hidden" role="tablist" aria-label="Choose a plan">
        {[
          ["fave", "Premium"],
          ["standard", "Upgrade"],
          ["free", "Basic"],
        ].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`flex-1 rounded-[10px] border py-2.5 text-[13px] font-semibold ${tab === key ? "border-suitegreen bg-suitegreen text-white" : "border-suitegolden bg-white"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
        <div className={`${shown("free")} flex-col rounded-xl border-2 border-gray-200 px-4 py-10`}>
          <h3 className="mb-5 font-sans text-2xl font-bold">Basic Profile</h3>
          <p className="mb-10 text-5xl font-semibold">
            ${plans.free.price} <small className="text-base font-light text-gray-400">One Time Charge</small>
          </p>
          <Features items={FREE} />
          <Preview kind="free" filled={[4]} heading="Minimal Presence with this plan" border="border-suitemedgrey" />
          <div className="mt-4 p-5">
            <button type="button" className={`${select} bg-suitegreen text-white`} onClick={() => onSelect("free")}>
              Select Plan &amp; Continue
            </button>
          </div>
        </div>
        {plans.standard && (
          <div className={`${shown("standard")} flex-col rounded-xl border-2 border-suitegreen bg-suitegreen px-4 py-10 text-suitelightgrey`}>
            <h3 className="mb-5 font-sans text-2xl font-bold text-suitelightgrey">Upgraded Profile</h3>
            <Price plan={plans.standard} interval={intervals.standard} />
            <Switch value={intervals.standard} onChange={(value) => onInterval("standard", value)} track="bg-[#AAE5E2]" active="bg-suitegreen text-suitelightgrey" idle="text-suitegreen" />
            <div className="mb-6 rounded-md bg-suitedarkgreen px-4 py-3 text-center text-base font-semibold">Basic Profile</div>
            <img src={`${IMAGES}/upgraded_plus_icon.svg`} alt="plus" className="mx-auto mb-5" />
            <Features items={STANDARD} light />
            <div className="text-suitelightgrey">
              <Preview kind="standard" filled={[2, 3]} heading="Moderate Presence with this plan" border="border-suitegreen" />
            </div>
            <div className="mt-4 p-5">
              <button type="button" className={`${select} bg-suitelightgrey text-suitegreen`} onClick={() => onSelect("standard")}>
                Select Plan &amp; Continue
              </button>
            </div>
          </div>
        )}
        {plans.fave && (
          <div className={`${shown("fave")} flex-col rounded-xl border-2 border-suitegolden bg-suitegolden/10 px-4 py-10`}>
            <h3 className="mb-5 font-sans text-2xl font-bold">Premium</h3>
            <Price plan={plans.fave} interval={intervals.fave} />
            <Switch value={intervals.fave} onChange={(value) => onInterval("fave", value)} track="bg-[#F9EECB]" active="bg-suitegolden text-suitelightgrey" idle="text-suitecharcoal" />
            <div className="mb-6 rounded-md bg-suitegolden px-4 py-3 text-center text-base font-semibold text-suitelightgrey">Upgraded Profile</div>
            <img src={`${IMAGES}/fave_plus_icon1.svg`} alt="plus" className="mx-auto mb-5" />
            <Features items={FAVE} />
            <div className="text-suitegolden">
              <Preview kind="fave" filled={[0, 1]} heading="Prime Listings with this plan" border="border-suitegolden" />
            </div>
            <div className="mt-4 px-5 pb-5">
              <p className="px-4 py-2 text-center text-base font-semibold text-suitegolden">Limited Availability</p>
              <button type="button" className={`${select} bg-suitegolden text-white`} onClick={() => onSelect("fave")}>
                Select Plan &amp; Continue
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="mt-8 flex justify-center">
        <BackButton onClick={onBack} />
      </div>
    </div>
  );
}
