"use client";

import { useState } from "react";
import Lightbox from "./Lightbox";

// The Splide gallery with thumbnails of the desktop page (same markup and class names, styled by the theme's CSS).

const IMG = "/theme/location/img";
const ARROW = "m15.5 0.932-4.3 4.38 14.5 14.6-14.5 14.5 4.3 4.4 14.6-14.6 4.4-4.3-4.4-4.4-14.6-14.6z";

export default function DesktopGallery({ images, floorImage, video, sff }) {
  // order of the theme: pictures, tour video, floor plan
  const items = [...images.map((image) => ({ image })), ...(video ? [{ video }] : []), ...(floorImage ? [{ image: floorImage, floor: true }] : [])];
  const [active, setActive] = useState(0);
  const [full, setFull] = useState(null);
  const move = (step) => setActive((value) => (value + step + items.length) % items.length);
  const videoIndex = items.findIndex((item) => item.video);

  return (
    <div className="banner-col-small">
      <div id="location-carousel" className="splide splide--fade splide--nav is-initialized is-active is-rendered">
        {sff && (
          <div className="ribbon-star--wrap relative">
            <img className="ribbon-star" src={`${IMG}/star.png`} alt="ribbon star" />
          </div>
        )}
        {items.length > 1 && (
          <div className="splide__arrows">
            {[
              ["prev", -1, "Previous slide"],
              ["next", 1, "Next slide"],
            ].map(([kind, step, label]) => (
              <button key={kind} type="button" className={`splide__arrow splide__arrow--${kind}`} onClick={() => move(step)} aria-label={label}>
                <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
                  <path d={ARROW} />
                </svg>
              </button>
            ))}
          </div>
        )}
        <div className="splide__track">
          <ul className="splide__list main-gallery--list flex">
            {items.map((item, i) => (
              <li
                key={i}
                className={`splide__slide main-gallery--list-item${i === active ? " is-active is-visible" : ""}${item.video ? " youtube-li" : ""}${item.floor ? " floor-img-li" : ""}`}
                style={{ width: "100%", transform: `translateX(${-100 * i}%)`, opacity: i === active ? 1 : 0, zIndex: i === active ? 1 : 0, transition: "opacity .4s", pointerEvents: i === active ? "auto" : "none" }}
                aria-hidden={i !== active}
              >
                <img className="toggle-fullscreen" src={`${IMG}/fullscreen.svg`} alt="Full screen" onClick={() => setFull(i)} />
                {item.video ? (
                  <iframe src={`https://www.youtube.com/embed/${item.video}`} title="Tour video" frameBorder="0" allowFullScreen />
                ) : (
                  <img className={item.floor ? "floor-img" : undefined} src={item.image} alt="" onClick={() => setFull(i)} />
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="thumbnail-floor--wrap flex">
        <div id="location-thumbnails" className="splide splide--slide splide--nav is-initialized is-active is-rendered">
          <div className="splide__track">
            {/* thumbnails are 70px wide; the list scrolls so the active one stays in view */}
            <ul className="splide__list thumbnails" style={{ transform: `translateX(${-Math.max(0, Math.min(active, images.length - 1) - 4) * 70}px)`, transition: "transform .4s" }}>
              {images.map((image, i) => (
                <li key={i} className={`splide__slide thumbnail${i === active ? " is-active is-visible" : ""}`} style={{ width: 70, height: 70 }}>
                  <img src={image} alt="" onClick={() => setActive(i)} />
                </li>
              ))}
            </ul>
          </div>
        </div>
        {video && (
          <li className="youTube-thumb" onClick={() => setActive(videoIndex)}>
            <img src={`${IMG}/tour-video.svg`} alt="Tour video" />
          </li>
        )}
        {floorImage && (
          <li className="floor-plan--thumb" onClick={() => setActive(items.length - 1)}>
            <img src={`${IMG}/floor-plan.svg`} alt="Floor plan" />
          </li>
        )}
      </div>
      {full !== null && <Lightbox items={items} index={full} onChange={setFull} onClose={() => setFull(null)} />}
    </div>
  );
}
