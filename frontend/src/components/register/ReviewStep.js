"use client";

import { useState } from "react";
import { BackButton, card, money, primary } from "./shared";

// Step five: the chosen plan and what is charged today.

const REVIEW = {
  free: {
    label: "Free",
    tagline: "Perfect for getting started",
    note: "You're currently on the Free plan.",
    features: [["fa-location-dot", "1 Location", "Get started with ease"], ["fa-chart-column", "Basic Features", "Essential tools included"], ["fa-headset", "Community Support", "Help when you need it"], ["fa-rotate", "Regular Updates", "Stay up to date"]],
  },
  standard: {
    label: "Upgraded",
    tagline: "More power. More possibilities.",
    note: "Upgrade now and unlock more features.",
    features: [["fa-location-dot", "5 Locations", "Expand your reach"], ["fa-chart-column", "Advanced Features", "More tools to do more"], ["fa-headset", "Priority Support", "Get faster help"], ["fa-rotate", "Regular Updates", "Always stay ahead"]],
  },
  fave: {
    label: "Premium",
    tagline: "For growing businesses with bigger goals.",
    note: "Unlock the full potential for your business.",
    popular: true,
    features: [["fa-location-dot", "Unlimited Locations", "Grow without limits"], ["fa-chart-column", "All Features", "Full access to every tool"], ["fa-headset", "Priority Support", "Get premium support"], ["fa-rotate", "Regular Updates", "Always stay ahead"]],
  },
};

export const priceOf = (plans, choice) => (choice.plan === "free" ? plans.free.price : plans[choice.plan][choice.interval === "monthly" ? "monthly" : "annual"]);

function nextBilling(choice) {
  if (choice.plan === "free") return "-";
  const date = new Date();
  if (choice.interval === "monthly") date.setMonth(date.getMonth() + 1);
  else date.setFullYear(date.getFullYear() + 1);
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export default function ReviewStep({ plans, choice, onChoose, onBack, onContinue }) {
  const [open, setOpen] = useState(false);
  const info = REVIEW[choice.plan];
  const price = priceOf(plans, choice);
  const free = choice.plan === "free";
  const monthly = choice.interval === "monthly";
  const options = [
    ...[
      ["standard", "Upgraded Profile"],
      ["fave", "Premium"],
    ].flatMap(([plan, label]) =>
      plans[plan] ? [{ plan, interval: "annually", label: `${label} - $${plans[plan].annual}` }, { plan, interval: "monthly", label: `${label} - $${plans[plan].monthly}` }] : [],
    ),
    { plan: "free", interval: "annually", label: `Basic - $${plans.free.price}` },
  ];

  return (
    <div className={`${card} max-w-2xl`}>
      <h2 className="text-center font-sans text-2xl font-bold">Review your upgrade</h2>
      <p className="mt-2 mb-7 text-center text-sm">Confirm the details of your plan change.</p>
      <div className="review-card mb-8" data-plan={choice.plan}>
        <div className="review-left rounded-l-2xl bg-suitelightgray p-5">
          <p className="mb-2 text-[11px] font-bold tracking-wider text-suitemedgrey uppercase">Your Plan</p>
          <p className="text-[26px] leading-tight font-extrabold">{info.label}</p>
          <p className="mt-1.5 text-[15px] font-semibold text-suitegreen">
            {money(price)} / {free ? "one-time" : monthly ? "month" : "year"}
          </p>
          <p className="mt-2 text-[13px] text-suitemedgrey">{info.tagline}</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 px-1 py-3">
          {info.features.map(([icon, title, text]) => (
            <div key={title} className="flex flex-col items-center gap-1 text-center">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-suitegreen/10 text-suitegreen">
                <i className={`fa-solid ${icon}`} aria-hidden="true" />
              </span>
              <span className="text-xs font-bold">{title}</span>
              <span className="text-[11px] text-suitemedgrey">{text}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col justify-center gap-2.5 p-4">
          <div className="relative">
            <button type="button" aria-expanded={open} className="w-full rounded-xl bg-suitegreen px-3 py-2.5 text-[13px] font-semibold text-white hover:bg-suitedarkgreen" onClick={() => setOpen((value) => !value)}>
              Change Plan <i className="fa-solid fa-angle-down ml-1" aria-hidden="true" />
            </button>
            {open && (
              <ul className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-gray-200 bg-white p-3 shadow-lg">
                {options.map((option) => (
                  <li key={option.label}>
                    <label className="flex cursor-pointer items-center gap-2 py-2 text-xs">
                      <input
                        type="radio"
                        name="change_plan"
                        className="accent-suitegreen"
                        checked={option.plan === choice.plan && (option.plan === "free" || option.interval === choice.interval)}
                        onChange={() => {
                          onChoose(option.plan, option.interval);
                          setOpen(false);
                        }}
                      />
                      {option.label}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-center text-xs text-suitemedgrey">{info.note}</p>
          {info.popular && <span className="self-center rounded-full bg-[#faf1d8] px-2.5 py-1 text-[11px] font-bold text-[#a9791f]">👑 Most Popular</span>}
        </div>
      </div>
      <dl className="mb-8 divide-y divide-gray-200 rounded-xl border border-gray-200 text-sm">
        {[
          ["Billing Cycle", free ? "One Time" : monthly ? "Monthly" : "Annually"],
          ["Discount", "-$0.00"],
          ["Today's Charge", money(price)],
          ["Next Billing Date", nextBilling(choice)],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between px-5 py-3.5">
            <dt>{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className={`${primary} w-full`} onClick={onContinue}>
        Continue to Payment
      </button>
      <div className="mt-4 flex justify-center">
        <BackButton onClick={onBack} />
      </div>
    </div>
  );
}
