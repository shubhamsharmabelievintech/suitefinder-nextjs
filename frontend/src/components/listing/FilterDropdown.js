"use client";

import { useCallback } from "react";
import useClickOutside from "@/hooks/useClickOutside";

/** Filter button with a dropdown (desktop) or bottom sheet (phones). `type` is "checkbox" or "radio". */
export default function FilterDropdown({ label, type, options, selected, open, onToggle, onClose, onChange, onClear }) {
  const ref = useClickOutside(useCallback(() => open && onClose(), [open, onClose]));
  const active = selected.length > 0;
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`h-full rounded px-4 py-2 text-sm font-semibold md:px-5 md:py-3 ${active ? "bg-suitegolden text-white" : "bg-white text-suitegreen"}`}
      >
        {label}
        {active && type === "checkbox" ? ` (${selected.length})` : ""}
      </button>
      {open && (
        <div className="max-md:fixed max-md:inset-0 max-md:z-[504] max-md:flex max-md:flex-col max-md:justify-end md:absolute md:top-full md:left-0 md:z-30 md:mt-2 md:w-72">
          <div className="absolute inset-0 bg-slate-900/50 md:hidden" onClick={onClose} />
          <div className="relative rounded-t-lg bg-white shadow-suiteShadow md:rounded-lg">
            <ul className="max-h-[50vh] overflow-y-auto py-2 text-sm text-suitecharcoal">
              {options.map((option) => (
                <li key={option.value}>
                  <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-2 hover:bg-suitelightgray">
                    <span>{option.label}</span>
                    <input
                      type={type}
                      name={label}
                      className="h-4 w-4 accent-suitegreen"
                      checked={selected.includes(option.value)}
                      onChange={() => onChange(option.value)}
                    />
                  </label>
                </li>
              ))}
              {options.length === 0 && <li className="px-4 py-2">No options</li>}
            </ul>
            <div className="flex justify-between border-t border-gray-200 px-4 py-3 max-md:pb-8">
              <button type="button" className="text-sm font-semibold text-suitemedgrey" onClick={onClear}>
                Clear
              </button>
              <button type="button" className="rounded bg-suitegreen px-4 py-1.5 text-sm font-semibold text-white" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
