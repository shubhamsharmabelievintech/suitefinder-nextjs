"use client";

import { useState } from "react";
import Lightbox from "./Lightbox";
import SlickSlider from "./SlickSlider";

const IMG = "/theme/location/img";

const Slide = ({ children, ...props }) => <div {...props}>{children}</div>;

/** Picture slider of the mobile page with the "Tour video" and "Floor Plan" buttons below it. */
export default function MobileGallery({ images, floorImage, video, sff, editUrl, children }) {
  // order of the theme: pictures, tour video, floor plan
  const items = [...images.map((image) => ({ image })), ...(video ? [{ video }] : []), ...(floorImage ? [{ image: floorImage, floor: true }] : [])];
  const [jump, setJump] = useState({ to: 0, key: 0 });
  const [active, setActive] = useState(0);
  const [full, setFull] = useState(null);
  const show = (to) => {
    setActive(to);
    setJump((value) => ({ to, key: value.key + 1 }));
  };

  const open = (i) => (event) => {
    event.preventDefault();
    setFull(i);
  };

  return (
    <>
      <div className="pos_relativeedit">
        <SlickSlider key={jump.key} className="location_image__slider_sec location_single_sliders location_image__slick padd_0" initial={jump.to} arrows={false} dots onChange={setActive}>
          {items.map((item, i) => (
            <Slide key={i} className={`location_image__slide_item relative${sff ? " suit_fav_class_loc" : ""}`}>
              <h5 className="normal-count">
                {active + 1}/{items.length}
              </h5>
              <a className="gallery-triger-click" href={item.image || "#"} onClick={open(i)} aria-label="Open picture">
                <img className="ribbon-star" src={`${IMG}/star.png`} alt="location-star" />
              </a>
              <a className="gallery-triger-click gallery-trigger-icon" href={item.image || "#"} onClick={open(i)} aria-label="Full screen">
                <img className="full-screen Zoom-sc" src={`${IMG}/full-screen.png`} alt="full-screen" />
              </a>
              <a className="gallery-triger-click" href={item.image || "#"} onClick={open(i)}>
                {item.video ? (
                  <iframe className="location_slider__img youtube-video" src={`https://www.youtube.com/embed/${item.video}`} title="Tour video" frameBorder="0" allowFullScreen />
                ) : (
                  <img className={`location_slider__img${item.floor ? " floor-img" : ""}`} src={item.image} alt="" />
                )}
              </a>
            </Slide>
          ))}
        </SlickSlider>
        {editUrl && (
          <a className="icon-btns banner-editbtn" href={editUrl}>
            <i className="fa fa-pencil cstm-font" aria-hidden="true" />
            Edit
          </a>
        )}
      </div>
      <div className="container">
        {video && (
          <button type="button" className="youtube-mob-btn single_location__green_btn w-100 mb-2" onClick={() => show(items.findIndex((item) => item.video))}>
            <img src={`${IMG}/ph_video-fill.svg`} alt="" />
            <span>Tour video</span>
          </button>
        )}
        {floorImage && (
          <button type="button" className="floor-plan--mob-btn single_location__green_btn w-100" onClick={() => show(items.length - 1)}>
            <img src={`${IMG}/floor-plan-icon.svg`} alt="" />
            <span>Floor Plan</span>
          </button>
        )}
        {children}
      </div>
      {full !== null && <Lightbox items={items} index={full} onChange={setFull} onClose={() => setFull(null)} />}
    </>
  );
}
