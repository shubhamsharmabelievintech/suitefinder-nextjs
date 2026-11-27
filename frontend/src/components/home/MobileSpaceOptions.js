"use client";

import { useState } from "react";

const GROUPS = [
  { slugs: ["chairs", "daily"], icon: "/theme/barb-chair.png" },
  { slugs: ["long-term", "suites"], icon: "/theme/suiteclock.png" },
];

/** Phone version of the space type choice: two buttons that open a bottom sheet with checkboxes. */
export default function MobileSpaceOptions({ terms, selected, toggle }) {
  const [openGroup, setOpenGroup] = useState(null);
  const names = Object.fromEntries(terms.map((term) => [term.slug, term.name]));
  const label = (slugs) => {
    const chosen = slugs.filter((slug) => selected.includes(slug));
    return (chosen.length ? chosen : slugs).map((slug) => names[slug] ?? "").join(" and ");
  };

  return (
    <div className="md:hidden">
      <span className="my-2 block text-sm font-normal text-suitecharcoal">Options</span>
      <div className="grid grid-cols-2 gap-4 pb-2">
        {GROUPS.map((group, index) => (
          <button
            key={group.icon}
            type="button"
            onClick={() => setOpenGroup(index)}
            aria-expanded={openGroup === index}
            className="flex items-center rounded-md border border-suitelightgray bg-suitelightgray px-1 py-2 text-xs font-medium text-suitemedgrey"
          >
            <img src={group.icon} alt="" className="mr-1 inline w-5" />
            <span>{label(group.slugs)}</span>
          </button>
        ))}
      </div>
      {openGroup !== null && (
        <div className="fixed inset-0 z-[504] flex flex-col justify-end">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setOpenGroup(null)} />
          <ul className="relative rounded-t-lg bg-white pb-8 text-sm text-suitemedgrey">
            {GROUPS[openGroup].slugs.map((slug) => (
              <li key={slug}>
                <label className="flex cursor-pointer items-center justify-between px-4 py-3">
                  <span>{names[slug]}</span>
                  <input type="checkbox" className="h-4 w-4 accent-suitegreen" checked={selected.includes(slug)} onChange={() => toggle(slug)} />
                </label>
              </li>
            ))}
            <li className="px-4">
              <button type="button" className="w-full rounded-md bg-suitegreen py-2 font-medium text-white" onClick={() => setOpenGroup(null)}>
                Done
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
