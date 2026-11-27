"use client";

import { useEffect, useState } from "react";

/** Hamburger button (desktop) with the slide-over main menu. */
export default function SlideMenu({ menu, alt }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <span className="flex h-8">
      <button type="button" onClick={() => setOpen(true)} className="hidden lg:block" aria-expanded={open}>
        <img src="/theme/ham-menu-bars.svg" alt={alt || "menu bars"} width={32} height={33} />
      </button>
      <div className={`fixed inset-0 z-[503] hidden lg:block ${open ? "visible" : "invisible delay-500"}`} role="dialog" aria-modal="true" inert={!open}>
        <div
          className={`absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`}
          onClick={() => setOpen(false)}
        />
        <div
          className={`absolute inset-y-0 left-0 flex w-full max-w-md flex-col bg-white py-6 shadow-xl transition-transform duration-500 ease-in-out sm:duration-700 ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="px-6">
            <button type="button" onClick={() => setOpen(false)} className="rounded-md text-gray-500" aria-label="Close menu">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <ul className="mt-6 flex flex-1 flex-col gap-7 overflow-y-auto px-6">
            {menu.map((item) => (
              <li key={item.id}>
                <a href={item.url} className="text-3xl font-medium text-suitemedgrey hover:text-suitegreen">
                  {item.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </span>
  );
}
