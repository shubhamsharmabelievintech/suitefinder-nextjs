"use client";

import { Children, cloneElement, useEffect, useRef, useState } from "react";

// A small slider with the same markup and class names as the jQuery "slick" slider of the theme, so the theme's CSS
// styles it. settings: [[max window width, { perView, arrows }], ...] from small to large, like slick's "responsive".

export default function SlickSlider({ className = "", children, perView = 1, arrows = true, dots = false, responsive = [], initial = 0, onChange }) {
  const slides = Children.toArray(children);
  const list = useRef(null);
  const start = useRef(null);
  const [size, setSize] = useState({ width: 0, window: 0 });
  const [index, setIndex] = useState(initial);

  useEffect(() => {
    const element = list.current;
    const measure = () => {
      const style = getComputedStyle(element);
      setSize({ width: element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), window: window.innerWidth });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const first = setTimeout(measure, 0); // a background tab may not report sizes until it is drawn
    return () => {
      clearTimeout(first);
      observer.disconnect();
    };
  }, []);

  const active = { perView, arrows, ...(responsive.find(([max]) => size.window && size.window <= max)?.[1] ?? {}) };
  const last = Math.max(0, slides.length - active.perView);
  const current = Math.min(index, last);
  const width = size.width / active.perView;
  const go = (next) => {
    const value = Math.max(0, Math.min(last, next));
    setIndex(value);
    onChange?.(value);
  };
  const swipeEnd = (x) => {
    if (start.current === null) return;
    const moved = x - start.current;
    start.current = null;
    if (Math.abs(moved) > 40) go(current + (moved < 0 ? 1 : -1));
  };
  const scrolls = slides.length > active.perView;
  const arrow = (kind, label, step, disabled) =>
    active.arrows && scrolls ? (
      <button type="button" className={`slick-${kind} slick-arrow${disabled ? " slick-disabled" : ""}`} aria-disabled={disabled} onClick={() => go(current + step)}>
        {/* hidden text, as in the theme: only the arrow picture shows */}
        <span className="sr-only">{label}</span>
      </button>
    ) : null;

  return (
    <div className={`${className} slick-initialized slick-slider${dots ? " slick-dotted" : ""}`}>
      {arrow("prev", "Previous", -1, current === 0)}
      <div
        className="slick-list"
        ref={list}
        style={{ touchAction: "pan-y" }}
        onPointerDown={(event) => (start.current = event.clientX)}
        onPointerUp={(event) => swipeEnd(event.clientX)}
        onPointerCancel={(event) => swipeEnd(event.clientX)}
        onDragStart={(event) => event.preventDefault()}
      >
        <div
          className="slick-track"
          style={{ display: "flex", width: size.width ? width * slides.length : "100%", transform: `translate3d(${-current * width}px, 0, 0)`, transition: "transform .5s ease" }}
        >
          {slides.map((slide, i) => (
            <div
              key={slide.key}
              className={`slick-slide${i >= current && i < current + active.perView ? " slick-active" : ""}${i === current ? " slick-current" : ""}`}
              style={{ width: size.width ? width : `${100 / perView}%`, flex: "none" }}
            >
              {/* like slick: one wrapper, and the slide itself becomes a full width inline block */}
              <div>{cloneElement(slide, { style: { width: "100%", display: "inline-block" } })}</div>
            </div>
          ))}
        </div>
      </div>
      {arrow("next", "Next", 1, current === last)}
      {dots && scrolls && (
        <ul className="slick-dots">
          {slides.map((slide, i) => (
            <li key={slide.key} className={i === current ? "slick-active" : ""}>
              <button type="button" aria-label={`Slide ${i + 1}`} onClick={() => go(i)}>
                {i + 1}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
