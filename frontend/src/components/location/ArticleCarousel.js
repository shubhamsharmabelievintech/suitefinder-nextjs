"use client";

import { useEffect, useRef, useState } from "react";

const IMG = "/theme/location/img";

/** "Featured Article" slider (owl carousel markup): one article at a time, changes every 5 seconds. */
export default function ArticleCarousel({ articles }) {
  const stage = useRef(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = articles.length;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || count < 2) return undefined;
    const timer = setTimeout(() => setIndex((value) => (value + 1) % count), 5000);
    return () => clearTimeout(timer);
  }, [index, paused, count]);

  const go = (step) => setIndex((value) => (value + step + count) % count);

  return (
    <div className="review-article-carousel owl-carousel owl-theme relative owl-loaded owl-drag" style={{ display: "block" }} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="owl-stage-outer" ref={stage}>
        <div className="owl-stage" style={{ display: "flex", width: width ? (width + 10) * count : "100%", transform: `translate3d(${-index * (width + 10)}px, 0, 0)`, transition: "transform .4s" }}>
          {articles.map((article, i) => (
            <div key={article.id} className={`owl-item${i === index ? " active" : ""}`} style={{ width: width || "100%", marginRight: 10, flex: "none" }}>
              <div className="md:flex bg-suitelightgrey rounded-xl shadow-lg overflow-hidden">
                <div className="article-thumnail-column relative md:w-1/2">
                  <a href={article.url}>
                    <div className="absolute inset-0 w-full h-full" />
                    <img className="w-full h-full object-cover max-h-[250px] lg:max-h-[450px] min-h-[250px] lg:min-h-[450px]" src={article.image} alt="thumbnail" />
                  </a>
                </div>
                <div className="article-detail-column md:w-1/2 flex flex-col justify-center items-center py-6 px-5 lg:py-4 lg:px-16">
                  <div className="article-detail-wrap">
                    <h6 className="text-sm text-suitegreen font-medium font-suiteoutfit mb-1 text-uppercase flex items-center gap-2">
                      <i className="fa-regular fa-clock" aria-hidden="true" />
                      {article.readTime}
                    </h6>
                    <a href={article.url}>
                      <h2 className="text-2xl text-black font-suiteoutfit font-bold mb-4">{article.title}</h2>
                    </a>
                    <a href={article.url}>
                      <p className="text-base text-suitecharcoal font-suiteoutfit mb-5">{article.excerpt}</p>
                    </a>
                    <a className="text-base font-medium font-suiteoutfit bg-suitegreen text-white px-5 py-2 rounded-sm hover:bg-opacity-75 hover:text-white" href={article.url}>
                      Read More
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      {count > 1 && (
        <>
          <div className="owl-nav">
            <button type="button" className="owl-prev" onClick={() => go(-1)} aria-label="Previous article">
              <img src={`${IMG}/previous_icon.svg`} alt="" />
            </button>
            <button type="button" className="owl-next" onClick={() => go(1)} aria-label="Next article">
              <img src={`${IMG}/next_icon.svg`} alt="" />
            </button>
          </div>
          <div className="owl-dots max-[991px]:hidden">
            {articles.map((article, i) => (
              <button key={article.id} type="button" className={`owl-dot${i === index ? " active" : ""}`} onClick={() => setIndex(i)} aria-label={`Article ${i + 1}`}>
                <span />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
