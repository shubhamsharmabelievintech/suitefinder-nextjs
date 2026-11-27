"use client";

import { useEffect } from "react";

/** Full screen view of the pictures (and the tour video). */
export default function Lightbox({ items, index, onChange, onClose }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onChange((index + 1) % items.length);
      if (event.key === "ArrowLeft") onChange((index - 1 + items.length) % items.length);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [index, items.length, onChange, onClose]);

  const item = items[index];
  const button = "absolute z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-xl text-white hover:bg-black/80";

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Pictures">
      <button type="button" className={`${button} top-3 right-3`} onClick={onClose} aria-label="Close">
        <i className="fa-solid fa-xmark" aria-hidden="true" />
      </button>
      <span className="absolute top-4 left-4 text-sm text-white">
        {index + 1} / {items.length}
      </span>
      {item.video ? (
        <iframe className="aspect-video w-full max-w-4xl" src={`https://www.youtube.com/embed/${item.video}`} title="Tour video" allowFullScreen />
      ) : (
        <img src={item.image} alt="" className="max-h-full max-w-full object-contain" />
      )}
      {items.length > 1 && (
        <>
          <button type="button" className={`${button} left-3`} onClick={() => onChange((index - 1 + items.length) % items.length)} aria-label="Previous picture">
            <i className="fa-solid fa-chevron-left" aria-hidden="true" />
          </button>
          <button type="button" className={`${button} right-3`} onClick={() => onChange((index + 1) % items.length)} aria-label="Next picture">
            <i className="fa-solid fa-chevron-right" aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}
