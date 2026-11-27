"use client";

import { useEffect, useRef, useState } from "react";
import Lightbox from "@/components/location/Lightbox";

/** Intro text of the brand; from four lines on the theme cuts it ("clamp_text"). */
export function Intro({ html }) {
  const text = useRef(null);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const element = text.current;
    // count the lines the way the theme does
    const previous = element.style.lineHeight;
    element.style.lineHeight = "1000px";
    const lines = Math.floor(element.getBoundingClientRect().height / 1000);
    element.style.lineHeight = previous;
    const frame = setTimeout(() => setLong(lines >= 4), 0);
    return () => clearTimeout(frame);
  }, [html]);
  // sanitised on the server (safeHtml)
  return <p ref={text} className={`locdesc${long ? " clamp_text" : ""}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Large picture below the banner; a click opens it full screen. */
export function HeaderPicture({ image }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="location_slider">
      <div className="slider-for locprofile_slider slick-initialized slick-slider">
        <div className="slick-list">
          <div className="slick-track" style={{ width: "100%" }}>
            <div className="slick-slide slick-current slick-active" style={{ width: "100%" }}>
              <div>
                <div className="slide" style={{ width: "100%", display: "inline-block" }}>
                  <img src={image} alt="location-image" onClick={() => setOpen(true)} style={{ cursor: "zoom-in" }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {open && <Lightbox items={[{ image }]} index={0} onChange={() => {}} onClose={() => setOpen(false)} />}
    </section>
  );
}
