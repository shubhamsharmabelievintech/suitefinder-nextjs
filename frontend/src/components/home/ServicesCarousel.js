"use client";

import { useEffect, useRef, useState } from "react";
import { SERVICES } from "@/constants/home";

/** Same breakpoints as the Owl Carousel settings in the theme. */
function settings(windowWidth) {
  if (windowWidth >= 1100) return { items: 1, padding: 150, gap: 0 };
  if (windowWidth >= 1024) return { items: 2, padding: 0, gap: 20 };
  if (windowWidth >= 767) return { items: 3, padding: 0, gap: 20 };
  if (windowWidth >= 600) return { items: 2, padding: 0, gap: 20 };
  return { items: 1, padding: 0, gap: 20 };
}

export default function ServicesCarousel() {
  const viewport = useRef(null);
  const touch = useRef(null);
  const [index, setIndex] = useState(0);
  const [layout, setLayout] = useState({ items: 1, padding: 150, gap: 0, width: 0 });

  useEffect(() => {
    const measure = () => setLayout({ ...settings(window.innerWidth), width: viewport.current?.clientWidth ?? 0 });
    // measure now (ResizeObserver only reports once the browser renders a frame) and again on every size change
    const initial = setTimeout(measure, 0);
    const observer = new ResizeObserver(measure);
    observer.observe(viewport.current);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(initial);
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const { items, padding, gap, width } = layout;
  const slide = width ? (width - padding * 2 - gap * (items - 1)) / items : 0;
  const last = SERVICES.length - items;
  const current = Math.min(index, last);
  const go = (step) => setIndex(Math.max(0, Math.min(last, current + step)));

  return (
    <section className="flex flex-wrap items-center justify-between pb-20 pl-[calc(50vw-575px)] max-[1025px]:flex-col max-[1025px]:pt-[60px] max-[1025px]:pl-[max(15px,calc(50vw-575px))]">
      <div className="w-[40%] max-[1025px]:w-full">
        <h2 className="font-display text-[50px] leading-[60px] text-suitegolden uppercase max-[1025px]:pr-[15px]">
          A SALON SUITE FOR EVERY BEAUTY PROFESSIONAL
        </h2>
        <p className="mt-10 text-[22px] leading-[35px] font-light text-suitegolden">
          For every specialty, we can help you find the perfect salon suite.
        </p>
        <div className="mt-[55px] flex">
          <button type="button" onClick={() => go(-1)} aria-label="Previous service" className="mr-[30px] rotate-180">
            <img src="/theme/right-arrow-serv.jpg" alt="" width={36} height={36} />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next service">
            <img src="/theme/right-arrow-serv.jpg" alt="" width={36} height={36} />
          </button>
        </div>
      </div>
      <div
        ref={viewport}
        className="w-[58%] overflow-hidden max-[1025px]:mt-[50px] max-[1025px]:w-full"
        onTouchStart={(event) => (touch.current = event.touches[0].clientX)}
        onTouchEnd={(event) => {
          const moved = event.changedTouches[0].clientX - touch.current;
          if (Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
        }}
      >
        <ul
          className="flex transition-transform duration-300"
          style={{ gap, paddingInline: padding, transform: `translateX(${-current * (slide + gap)}px)` }}
        >
          {SERVICES.map((service, position) => {
            const active = position >= current && position < current + items;
            return (
              <li key={service.name} className={`shrink-0 transition-transform duration-300 ${active ? "scale-100" : "scale-90"}`} style={{ width: slide || "100%" }}>
                <div className="relative flex h-full w-full max-w-[407px] flex-col border-[25px] border-suitegreen max-[1025px]:border-[20px]">
                  <h3 className="absolute bottom-0 left-[15px] z-[1] mb-5 font-display text-[35px] leading-[48px] text-white uppercase max-[769px]:text-2xl">
                    {service.name}
                  </h3>
                  <img src={service.image} alt={service.alt} title={service.name} loading="lazy" className={`h-full min-h-0 w-full object-cover transition-[filter] duration-300 ${active ? "grayscale-0" : "grayscale"}`} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
