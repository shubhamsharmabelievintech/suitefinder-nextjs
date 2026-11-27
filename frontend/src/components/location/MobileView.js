import Link from "next/link";
import { MobileActionBar, ShareBar } from "./Actions";
import ArticleCarousel from "./ArticleCarousel";
import LocationMap from "./LocationMap";
import MobileGallery from "./MobileGallery";
import SearchCta from "./SearchCta";
import SlickSlider from "./SlickSlider";
import { wpLink } from "@/utils/links";

// Phone layout, following single-loc-mobile-view.php.

const IMG = "/theme/location/img";

function EditButton({ show, section }) {
  if (!show) return null;
  return (
    <a className="icon-btns mob-editbtn" href={wpLink(`/edit-location?tab=edit-features${section ? `&section=${section}` : ""}`)}>
      <i className="fa fa-pencil cstm-font" aria-hidden="true" />
      Edit
    </a>
  );
}

function FeatureList({ title, items, textClass = "location_features__list_item_text" }) {
  return (
    <div className="grey_box__child_group">
      <h3 className="grey_box__group_title">{title}</h3>
      <ul className="location_features__list single_location__flex flex__wrap two_col_list">
        {items.map((item) => (
          <li key={item.name} className="location_features__list_item grey_box__group_content single_location__flex">
            <img src={item.icon || `${IMG}/checked.png`} alt="location feature icon" className="location_features__list_item_icon" />
            <span className={textClass}>{item.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const named = (list) => list.map((name) => ({ name }));

function NearbyCard({ card, style }) {
  const more = card.amenities.length - 3;
  return (
    <Link href={card.url} className={`nearby_location__card ${card.sff ? "single_nearby_sff" : ""}`} style={style}>
      {card.sff && <img className="ribbon-star" src={`${IMG}/star.png`} alt="ribbon star" />}
      <div className="nearby_location__card_thumbnail_wrap">
        <img src={card.image} alt="location_image" loading="lazy" className="nearby_location__card_thumbnail" />
        {card.statuses.length > 0 && <span className="locStatusTxt nearbyStatus">{card.statuses[0]}</span>}
      </div>
      <div className="nearby_location__card_details">
        <div className="nearby_location__card_heading_box single_location__flex flex__column">
          {card.brand && <h3 className="nearby_location__card_brand grey_box__group_title">{card.brand}</h3>}
          <h4 className="nearby_location__card_title">{card.name}</h4>
        </div>
        <div className="nearby_location__amenities_box single_location__flex flex__wrap">
          {card.suiteTypes.map((type) => (
            <span key={`suite-${type}`}>{type} suites</span>
          ))}
          {card.amenities.slice(0, 3).map((name) => (
            <span key={name}>{name}</span>
          ))}
          {more > 0 && <b>+{more}</b>}
        </div>
        <span className="nearby_location__miles">{card.distance} miles away </span>
      </div>
    </Link>
  );
}

function Nearby({ title, cards, section, slider }) {
  return (
    <section className={`${section} spacer section__gap single_location__flex flex__column padd_0`}>
      <h2 className="location_sec__subtitle">{title}</h2>
      <SlickSlider className={`${slider} nearby_location__sliders location_single_sliders`}>
        {cards.map((card) => (
          <NearbyCard key={card.id} card={card} />
        ))}
      </SlickSlider>
    </section>
  );
}

export default function MobileView({ location }) {
  const { address, viewer, brand } = location;
  const owner = viewer.owner;
  const fullAddress = [address.line1, address.line2, address.city, address.state, address.zip].filter(Boolean).join(", ");

  return (
    <>
      {/* the share bar waits outside the right edge; the original page hides that overflow */}
      <style>{"html, body { overflow-x: clip; }"}</style>
      <div className="container">
        <ul className="cstm_breadcrumbs">
          <li className="cstm_breadcrumbs__item">
            <Link href="/" className="cstm_breadcrumbs__link">
              Home
            </Link>
          </li>
          <li className="cstm_breadcrumbs__item">
            <Link href={location.market.slug ? `/${location.market.slug}` : "/"} className="cstm_breadcrumbs__link">
              {location.market.name}
            </Link>
          </li>
          <li className="cstm_breadcrumbs__item active">
            <a className="cstm_breadcrumbs__link" aria-current="page">
              {location.name}
            </a>
          </li>
        </ul>
      </div>
      <div className="single_location__mobile_container">
        <MobileGallery
          images={location.images}
          floorImage={location.floorImage}
          video={location.video.mobile}
          sff={location.sff}
          editUrl={owner ? wpLink("/edit-location?tab=edit-features&section=banner") : null}
        >
          <div className="mt-4" />
          {owner && location.profileCompletion && (
            <div className="right_completion">
              <div className="txt_progress">
                <span>ON BOARDING PROCESS</span>
                <div className="single_wrap">
                  <h3 className="completion_per">{location.profileCompletion}%</h3>
                  <p>of your profile is completed</p>
                </div>
              </div>
              <div className="Single_progressbar">
                <progress max="100" value={Number(location.profileCompletion) || 0} />
              </div>
              <div className="single_free">
                <div className="free_user_singleloc">
                  <p>Please click below button to complete your profile.</p>
                  <a href={wpLink("/edit-location?tab=edit-features")}>Update Profile </a>
                </div>
              </div>
            </div>
          )}
          <div className="location_title__box single_location__flex flex__column">
            <h1 className="single_location__title">{location.name}</h1>
            <div className="title_box__status_social single_location__flex">
              {location.statuses.length > 0 && <span className="single_location__status single_location__flex">{location.statuses[0]}</span>}
              {location.claimed && (
                <div className="title_box__social_icons single_location__flex">
                  {location.facebook && (
                    <a target="_blank" rel="noopener" href={location.facebook} aria-label="Facebook">
                      <i className="fa-brands fa-facebook" aria-hidden="true" />
                    </a>
                  )}
                  {location.instagram && (
                    <a target="_blank" rel="noopener" href={location.instagram} aria-label="Instagram">
                      <i className="fa-brands fa-instagram" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
          <ShareBar url={location.shareUrl} />
          <section className="location_about_sec spacer section__gap single_location__flex flex__column padd_0">
            <h2 className="location_sec__subtitle">About Us </h2>
            <EditButton show={owner} />
            <div className="grey__box single_location__flex flex__column">
              <div className="grey_box__child_group">
                <h3 className="grey_box__group_title">ADDRESS</h3>
                <p className="grey_box__group_content">{fullAddress}</p>
                {address.neighborhood && address.neighborhood.toLowerCase() !== address.city.toLowerCase() && (
                  <p className="grey_box__group_content">{address.neighborhood}</p>
                )}
              </div>
              {location.suiteTypes.length > 0 && <FeatureList title="suite types" items={named(location.suiteTypes)} />}
              {location.promos.length > 0 && <FeatureList title="Current move-in-promos" items={named(location.promos)} />}
            </div>
          </section>
          {location.descriptionText && (
            <section className="location_desc_sec spacer section__gap single_location__flex flex__column padd_0">
              <h2 className="location_sec__subtitle">description</h2>
              <EditButton show={owner} />
              <div className="grey__box single_location__flex flex__column">
                <p className="grey_box__group_content">{location.descriptionText}</p>
                {location.unclaimed && (
                  <a id="business_claim_link" href={location.claimUrl} className="single_location__green_btn single_location__flex">
                    Claim this Business
                  </a>
                )}
              </div>
            </section>
          )}
          {(location.amenities.length > 0 || location.professionals.length > 0) && (
            <section className="location_amenities_sec spacer section__gap single_location__flex flex__column padd_0">
              <h2 className="location_sec__subtitle">Services &amp; Amenities</h2>
              <EditButton show={owner} section="amenities" />
              <div className="grey__box single_location__flex flex__column">
                {location.amenities.length > 0 && <FeatureList title="amenities" items={location.amenities} />}
                {location.professionals.length > 0 && <FeatureList title="Professionals welcome" items={named(location.professionals)} />}
              </div>
            </section>
          )}
        </MobileGallery>
        {location.map.lat && location.map.lng && (
          <section className="location_map_sec spacer padd_0">
            <div className="col-lg-12 col-md-12 col-xs-12 mapdata p-0">
              <LocationMap map={location.map} title={location.name} height={350} />
            </div>
          </section>
        )}
        <div className="container">
          {location.brandName && location.brandName !== "Independent" && (
            <section className="location_brand_sec spacer section__gap single_location__flex flex__column padd_0">
              <h2 className="location_sec__subtitle">About {location.brandName}</h2>
              <div className="grey__box single_location__flex flex__column">
                <div className="location_brand__row single_location__flex">
                  {brand?.logo && <img className="location_brand__logo" src={brand.logo} alt="brand logo" />}
                  <div className="location_brand__details single_location__flex flex__column">
                    <h3 className="grey_box__group_title">{location.brandName}</h3>
                    {brand?.website && (
                      <a href={brand.website} target="_blank" rel="noopener">
                        Visit Site <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
                {brand?.short && <p className="grey_box__group_content">{brand.short.replace(/<[^>]*>/g, "")}</p>}
                {brand && (
                  <a href={brand.url} className="single_location__green_btn single_location__flex">
                    view more
                  </a>
                )}
              </div>
            </section>
          )}
          {/* The phone page of the original never shows "More <brand> locations nearby" (its market name is empty there). */}
          {location.otherNearby.length > 0 && (
            <Nearby title="Other nearby locations" cards={location.otherNearby} section="location_other_salon" slider="other_salons__slider" />
          )}
          {location.recentlyViewed && (
            <Nearby title="Recently Viewed locations" cards={location.recentlyViewed} section="location_recent_salon" slider="recentView_salons__slider" />
          )}
        </div>
        <section className="review-articles-section">
          <div className="container">
            {location.articles.length > 0 ? (
              <>
                <h3 className="nearby-title section-title">Featured Article</h3>
                <ArticleCarousel articles={location.articles} />
              </>
            ) : (
              <div style={{ minHeight: 30 }} />
            )}
          </div>
        </section>
        <MobileActionBar location={location} />
      </div>
      <SearchCta />
    </>
  );
}
