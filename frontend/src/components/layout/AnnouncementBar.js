"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AnnouncementBar() {
  const [open, setOpen] = useState(true);
  const path = usePathname();

  // Below 976px the original closes the bar by itself after 10 seconds (initAnnouncement in custom.js).
  useEffect(() => {
    if (window.innerWidth >= 976) return undefined;
    const timer = setTimeout(() => setOpen(false), 10000);
    return () => clearTimeout(timer);
  }, []);
  if (path === "/get-started") return null; // as on the original, not on the page it leads to

  return (
    <div className="relative z-[503] w-full">
      <div className={`grid transition-[grid-template-rows] duration-300 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden bg-suiteannounce">
          <div className="sf-container relative flex items-center gap-4 !px-3 py-2 lg:justify-between lg:!py-3">
            <p className="text-left text-[13px] font-medium text-suitecharcoal lg:flex-1 lg:text-center lg:text-lg">
              Have suites or chairs for rent?{" "}
              <Link href="/get-started" className="font-semibold text-suitegreen underline hover:no-underline">
                List on SuiteFinder today.
              </Link>
            </p>
            <button type="button" aria-label="Close announcement" className="ml-auto text-base text-suitegreen lg:ml-0" onClick={() => setOpen(false)}>
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      {!open && (
        <button
          type="button"
          className="absolute right-12 flex items-center gap-1 rounded-b-md border-2 border-t-0 border-suitegreen bg-suiteannounce px-3 text-sm text-suitegreen md:hidden"
          onClick={() => setOpen(true)}
        >
          <span className="font-medium">List</span>
          <i className="fa-solid fa-plus" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
