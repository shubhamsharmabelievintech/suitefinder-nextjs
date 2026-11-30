"use client";

import { withLoader } from "@/components/common/SearchLoader";

export const GENERIC = "Something went wrong!! Please try again!";
export const card = "mx-auto w-full rounded-2xl border border-gray-200 bg-white p-6 sm:p-10";
export const primary = "rounded-xl bg-suitegreen px-8 py-3 text-sm font-semibold text-white transition hover:bg-suitedarkgreen disabled:cursor-wait disabled:opacity-60";
export const inputClass = (error) =>
  `w-full rounded-xl border bg-white px-4 py-2.5 text-sm outline-none focus:border-suitegreen focus:ring-2 focus:ring-suitegreen/15 ${error ? "border-red-500" : "border-gray-500"}`;

export async function post(url, body) {
  try {
    const response = await withLoader(fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    return { ok: response.ok, data: await response.json() };
  } catch {
    return { ok: false, data: { message: GENERIC } };
  }
}

export function Field({ id, label, error, required = true, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      <p role="alert" className="mt-1 min-h-[1em] text-xs text-red-500">
        {error}
      </p>
    </div>
  );
}

export function BackButton({ onClick, label = "Back" }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-suitemedgrey hover:text-suitecharcoal">
      <i className="fa-solid fa-arrow-left" aria-hidden="true" /> {label}
    </button>
  );
}

export const money = (value) => `$${(Number(value) || 0).toFixed(2)}`;
