import Link from "next/link";
import { ActionButtons, PriceLink, ReadMore } from "./Actions";
import ArticleCarousel from "./ArticleCarousel";
import DesktopGallery from "./DesktopGallery";
import LocationMap from "./LocationMap";
import SearchCta from "./SearchCta";
import SlickSlider from "./SlickSlider";
import { wpLink } from "@/utils/links";

// Desktop and tablet layout, following single-loc-desktop-view-new.php.

const IMG = "/theme/location/img";
// slick settings of the theme: breakpoint => slides shown
const RESPONSIVE = [
  [480, { perView: 1, arrows: false }],
  [767, { perView: 3, arrows: false }],
  [1024, { perView: 3, arrows: false }],
];

function NearbyCard({ card, style }) {
  const more = card.amenities.length - 3;
  return (
    <div className="nearby-loc--card" style={style}>
      {card.sff && (
        <div className="ribbon-star--wrap relative">
          <img className="ribbon-star" src={`${IMG}/star.png`} alt="ribbon star" />
        </div>
      )}
      <div className="imgTag">
        <img src={card.image} alt="" loading="lazy" className="nearby-card--thumbnail" />
        {card.statuses.length > 0 && <span className="locationStatus">{card.statuses.join("")}</span>}
      </div>
      <div className="nearby-card--detail-block">
        <div className="card-detail--head flex align-center justify-between">
          <strong>{card.brand}</strong>
          {card.tourNow && (
            <span className="single_nearby_tour_now">
              <i className="fas fa-bolt" aria-hidden="true" /> Tour Now
            </span>
          )}
        </div>
        <div className="card-detail--body">
          <Link href={card.url}>
            <h4 className="nearby-loc--name">{card.name}</h4>
          </Link>
          <ul className="nearby-amenities-list flex align-center flex-wrap">
            {card.suiteTypes.map((type) => (
              <li key={`suite-${type}`} className="nearby-amenities--item">{`${type} suites `}</li>
            ))}
            {card.amenities.slice(0, 3).map((name) => (
              <li key={name} className="nearby-amenities--item">{`${name} `}</li>
            ))}
            {more > 0 && <li className="nearby-amenities--item">+ {more}</li>}
          </ul>
        </div>
        <div className="card-detail--foot flex align-center justify-between ">
          <Link href={card.url} className="nearby-card--cta-btn btn-normal btn-text btn-icon">
            learn more <i className="fa-solid fa-arrow-right" aria-hidden="true" />
          </Link>
          <span>{card.distance} miles away </span>
        </div>
      </div>
    </div>
  );
}

function Nearby({ title, cards, section, slider }) {
  return (
    <section className={`single-loc--nearby ${section}`}>
      <div className="container">
        <h3 className="nearby-title section-title">{title}</h3>
        <SlickSlider className={`${slider} nearby-slider`} perView={3} responsive={RESPONSIVE}>
          {cards.map((card) => (
            <NearbyCard key={card.id} card={card} />
          ))}
        </SlickSlider>
      </div>
    </section>
  );
}

function FeatureBlock({ title, items }) {
  return (
    <div className="loc-feature--block">
      <h4 className="feature-title">{title}</h4>
      <ul className="features-list flex flex-wrap">
        {items.map((name) => (
          <li key={name} className="features-list--item relative flex align-center">
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function DesktopView({ location }) {
  const { address, viewer, brand } = location;
  const paid = location.plan !== "Free" && location.plan !== "";
  const accent = location.sff ? "text-suitegolden" : "text-suitegreen";
  const street = [address.line1, address.city, address.state && `${address.state} ${address.zip}`].filter(Boolean).join(", ");
  const longDescription = location.descriptionText.split(/\s+/).filter(Boolean).length > 80;

  return (
    <>
      <section className="inner_banner locationhead" id="single-loc-back-bar">
        <div className="container">
          <div className="col-lg-12">
            <h2>
              <Link href={location.market.slug ? `/${location.market.slug}` : "/"}>
                <i className="fas fa-arrow-left-long" aria-hidden="true" />  Back to {location.market.name}
              </Link>
            </h2>
          </div>
        </div>
      </section>

      <section className="single-loc--banner flex">
        <div className="banner-col--big">
          <div className="pb-5 border-b border-b-white">
            <h1 className="loc-name">{location.name}</h1>
            <div className="flex justify-between items-center">
              {location.statuses.map((status) => (
                <span key={status} className="loc-status">
                  {status}
                </span>
              ))}
              {paid && (location.facebook || location.instagram) && (
                <div className="flex gap-3 items-center">
                  {location.website && location.claimed && (
                    <a className="text-suitecharcoal" href={location.website} target="_blank" rel="noopener" aria-label="Website">
                      <i className="fa-solid fa-earth-americas" aria-hidden="true" />
                    </a>
                  )}
                  {location.facebook && (
                    <a className="text-suitecharcoal" href={location.facebook} aria-label="Facebook">
                      <i className="fa-brands fa-facebook" aria-hidden="true" />
                    </a>
                  )}
                  {location.instagram && (
                    <a className="text-suitecharcoal" href={location.instagram} aria-label="Instagram">
                      <i className="fa-brands fa-instagram" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="py-5 border-b border-b-white">
            {(address.line1 || address.line2) && (
              <div className="flex gap-[0.31rem] mb-4 items-baseline">
                <i className={`fa-solid fa-location-dot ${accent}`} aria-hidden="true" />
                <div>
                  <p className="loc-address cursor-pointer">{street}</p>
                  <p className="loc-address cursor-pointer">
                    {address.neighborhood && address.city.toLowerCase() !== address.neighborhood.toLowerCase() ? address.neighborhood : ""}
                  </p>
                </div>
              </div>
            )}
            <div className="flex gap-[0.62rem]">
              <div className="location-review-wrap">
                <ul className="star-review-list">
                  <li className={`star-review-item${location.sff ? " sff--single-location group" : ""}`}>
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                      <path
                        className="fill-suitegreen group-[.sff--single-location]:fill-suitegolden"
                        d="M5.00004 0.833328L6.28754 3.44166L9.16671 3.8625L7.08337 5.89166L7.57504 8.75833L5.00004 7.40416L2.42504 8.75833L2.91671 5.89166L0.833374 3.8625L3.71254 3.44166L5.00004 0.833328Z"
                        stroke={location.sff ? "#d0b762" : "#287D82"}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </li>
                </ul>
                <span className="text-base font-suiteoutfit text-suitecharcoal">
                  {location.rating ? `${location.rating.toFixed(1)} (${location.reviews})` : "No reviews"}
                </span>
              </div>
              <div>|</div>
              {!location.sola && <PriceLink location={location} />}
            </div>
          </div>
          <div className="pt-5 pb-3">{!location.sola && <ActionButtons location={location} />}</div>
        </div>
        <DesktopGallery images={location.images} floorImage={location.floorImage} video={location.video.desktop} sff={location.sff} />
      </section>

      <section className="single-loc--about">
        <div className="container">
          <div className="about-grid grid">
            {location.description && (
              <div className="about-loc--col">
                <h3 className="about-loc--title section-title">About Us </h3>
                <ReadMore html={location.description} long={longDescription} />
              </div>
            )}
            {location.map.lat && location.map.lng && (
              <div className="map-loc--col relative">
                <LocationMap map={location.map} title={location.name} height={246} />
              </div>
            )}
            <div className="loc-features--col flex flex-col">
              {location.suiteTypes.length > 0 && <FeatureBlock title="Suite types" items={location.suiteTypes} />}
              {location.promos.length > 0 && <FeatureBlock title="Current move-in-promos" items={location.promos} />}
              <div className="btn-row flex align-center">
                {location.unclaimed && viewer.role !== "brand" && (
                  <a className="btn-text btn-normal btn-icon" id="business_claim_link" href={location.claimUrl}>
                    <span>Claim this business</span>
                    <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
            {location.brandName !== "Independent" && (
              <div className="loc-brand--col">
                <h4 className="loc-brand--title">About {location.brandName}</h4>
                <div className="loc-brand--block">
                  <div className="brand-block--head flex align-center">
                    {brand?.logo && <img src={brand.logo} alt="" />}
                    <div className="brand-detail--box flex flex-col">
                      <h6>{location.brandName}</h6>
                      {brand?.website && (
                        <a href={brand.website} target="_blank" rel="noopener">
                          {brand.website}
                        </a>
                      )}
                    </div>
                  </div>
                  <p className="brand-description" dangerouslySetInnerHTML={{ __html: brand?.short ?? "" }} />
                  {brand && (
                    <a href={brand.url} className="btn-normal btn-green">
                      view more
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="single-loc--services flex justify-between">
        <div className="services-col--big">
          <h3 className="services--title section-title">Services &amp; Amenities</h3>
          {location.amenities.length > 0 && (
            <div className="services-list--block">
              <h3 className="services-list--title">amenities</h3>
              <ul className="services-list--ul grid align-center">
                {location.amenities.map((item) => (
                  <li key={item.name} className="services-list--li flex align-center">
                    {item.icon && <img src={item.icon} alt="" />}
                    {item.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {location.professionals.length > 0 && (
            <div className="services-list--block">
              <h3 className="services-list--title"> Professionals welcome </h3>
              <ul className="services-list--ul grid align-center">
                {location.professionals.map((name) => (
                  <li key={name} className="services-list--li flex align-center">
                    <img src={`${IMG}/task_alt_golden.svg`} alt="" />
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {viewer.owner && (
            <a href={wpLink("/edit-location?tab=profile&section=amenities")} className="btn-normal btn-light-green btn-icon">
              Edit services &amp; amenities <i className="fa-solid fa-pencil" aria-hidden="true" />
            </a>
          )}
        </div>
        <div className="services-col--small">
          <div className="img--grid flex">
            {[
              ["one", ["img2.png"]],
              ["two", ["eyebrows.jpg", "haircut.jpg"]],
              ["three", ["img1.png", "img8.png"]],
            ].map(([column, files]) => (
              <div key={column} className={`img-grid--col flex flex-col img-grid--col-${column}`}>
                {files.map((file) => (
                  <img key={file} src={`${IMG}/${file}`} alt="" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {viewer.owner && (
        <section className="single-loc--onboarding">
          <div className="container">
            <div className="onboarding-row grid align-center">
              <div className="onboarding-col--one">
                <h4 className="onboarding-text">on boarding process</h4>
                <h2 className="onboarding-percentage">{location.profileCompletion}%</h2>
                <span>of your profile is completed</span>
              </div>
              <div className="onboarding-col--two">
                <progress max="100" value={Number(location.profileCompletion) || 0} />
                <h3>Attract more followers and leads by completing your profile.</h3>
              </div>
              <div className="onboarding-col--three">
                <h3>to complete your profile 100%</h3>
                <a href={wpLink(`/edit-location?tab=${location.plan === "Free" ? "subscription" : "edit-features"}`)} className="btn-normal btn-green">
                  {location.plan === "Free" ? "Upgrade now" : "Update Profile "}
                </a>
                <span className="tooltip-profile">
                  Why is this important?
                  <span className="dashicons dashicons-info-outline" />
                  <span className="tooltiptext tooltip-top">
                    A complete, compelling profile will help your location stand out and help you rent your available suites more quickly.
                  </span>
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {location.brandNearby.length > 0 && (
        <Nearby title={`More ${location.brandName} locations nearby`} cards={location.brandNearby} section="more-nearby" slider="nearby-row--slider" />
      )}
      <Nearby title="Other nearby locations" cards={location.otherNearby} section="other-nearby" slider="nearby-row--slider-other" />
      {location.recentlyViewed && (
        <Nearby title="Recently Viewed locations" cards={location.recentlyViewed} section="recently-nearby" slider="nearby-row--slider-recently" />
      )}
      <section className="review-articles-section">
        <div className="container">
          {location.articles.length > 0 ? (
            <>
              <h3 className="nearby-title section-title">Featured Article</h3>
              <ArticleCarousel articles={location.articles} />
            </>
          ) : (
            <div style={{ minHeight: 30 }} /> /* the empty slider of the original keeps this height */
          )}
        </div>
      </section>
      <SearchCta />
    </>
  );
}
