"use client";

import { useState } from "react";
import { PRO_NOTE, useLocationActions, useLocationState } from "@/components/actions/LocationActions";
import { useAuth } from "@/components/auth/AuthProvider";

// The buttons of the location page. Same visibility rules as the theme. Logged-out visitors get the login popup.

const IMG = "/theme/location/img";
const BUTTON =
  "py-2 px-4 text-center border border-suitegreen text-base font-suiteoutfit flex items-center justify-center rounded-sm gap-2 group-[.sff--single-location]:border-suitegolden";
const OUTLINE = `${BUTTON} bg-white text-suitegreen hover:text-suitegreen group-[.sff--single-location]:text-suitegolden group-[.sff--single-location]:hover:text-suitegolden`;

function followClass(role) {
  if (role === "location" || role === "FreeUser" || role === "brand") return "locationtooltip";
  return role ? "saveLocation" : "logged_out_tour_link";
}

/** States, the signed-in role and the click handlers of the location of this page. */
function useButtons(location) {
  const { user, ready } = useAuth();
  const { run, more } = useLocationActions();
  const viewer = useLocationState(location.id, location.viewer);
  // the server knows the role at first; afterwards the browser (the visitor may log in or out meanwhile)
  const role = ready ? (user?.role ?? null) : viewer.role;
  const target = { id: location.id, name: location.name, viewer: location.viewer, inbox: `/edit-professional-profile?tab=message&locationID=${location.id}` };
  const link = (handler) => ({ href: "#", onClick: (event) => (event.preventDefault(), handler()), title: role && role !== "professional" ? PRO_NOTE : undefined });
  return { role, viewer, press: (kind) => link(() => run(kind, target)), pressMore: () => link(() => more(target)) };
}

/** "Request Offer" link next to the rating (desktop). */
export function PriceLink({ location }) {
  const { viewer, press } = useButtons(location);
  const className = `flex items-center gap-[0.31rem] text-base font-suiteoutfit text-suitecharcoal w-fit${location.sff ? " sff--single-location group" : ""}`;
  return (
    <a {...press("offer")} className={className}>
      {viewer.pricingRequested ? (
        <>
          <i className={`fa-solid fa-check${location.sff ? " group-[.sff--single-location]:text-suitegolden" : ""}`} aria-hidden="true" />
          {viewer.justRequested ? "Reserved" : "Pricing Requested"}
        </>
      ) : (
        <>
          <img src={`${IMG}/clarity_dollar-solid${location.sff ? "" : "-green"}.svg`} alt="" />
          {location.offerText}
        </>
      )}
    </a>
  );
}

/** Follow, Book Tour and Message (desktop). */
export function ActionButtons({ location }) {
  const { role, viewer, press } = useButtons(location);
  const professional = role === "professional";
  const following = professional && viewer.following;
  const requested = professional && viewer.tourRequested;
  return (
    <div className={`grid grid-cols-3 gap-4 mt-4 group${location.sff ? " sff--single-location" : ""}`}>
      <a
        {...press("follow")}
        className={`${BUTTON} bg-suitegreen text-white hover:text-white focus:text-white group-[.sff--single-location]:bg-suitegolden ${followClass(role)} ${following ? "following-btn" : "follow-btn"}`}
      >
        <i className={`fa-solid ${following ? "fa-check" : "fa-plus"}`} aria-hidden="true" />
        <span className="txtSave txtfollow">{following ? "Following" : "Follow"}</span>
      </a>
      <a {...press("tour")} className={OUTLINE}>
        <i className={`fa-solid ${requested ? "fa-check" : "fa-calendar"}`} aria-hidden="true" />
        <span>{requested ? "Tour Requested" : "Book Tour"}</span>
      </a>
      <a {...press("message")} className={OUTLINE}>
        <i className="fa-solid fa-message" aria-hidden="true" />
        <span>Message</span>
      </a>
    </div>
  );
}

/** Bar fixed to the bottom of the mobile page. */
export function MobileActionBar({ location }) {
  const { role, viewer, press, pressMore } = useButtons(location);
  const note = role && role !== "professional";
  const following = role === "professional" && viewer.following;
  return (
    <div className="bottom_sticky__cta_bar single_location__flex flex__column">
      {!location.sola && (
        <div className="bottom_sticky__row single_location__flex">
          {location.website && location.claimed && (
            <a className="single_location__green_inverted_btn single_location__flex" href={location.website}>
              website
            </a>
          )}
          <a {...pressMore()} className={`single_location__green_inverted_btn single_location__flex${note ? " locationtooltip" : ""}`}>
            More
            {note && <span className="locationTooltiptext tooltip-top-locationuser">{PRO_NOTE}</span>}
          </a>
          <a {...press("follow")} className={`btn-light-green btn-normal btn-icon single_location__green_btn single_location__flex ${followClass(role)} ${following ? "following-btn" : "follow-btn"}`}>
            <span className="txtSave txtfollow">{following ? "Following" : "Follow"}</span>
            <span className="locationTooltiptext tooltip-top-locationuser">{PRO_NOTE}</span>
          </a>
        </div>
      )}
      <p className="grey_box__group_content">{location.name}</p>
    </div>
  );
}

export function ReadMore({ html, long }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="about-loc--description-box">
        {/* sanitised on the server (safeHtml) */}
        <p className={`about-loc--description section-description${open ? "" : " text-truncatee"}`} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      {long && (
        <a href="#" role="button" className="btn-read-more btn-normal btn-text" onClick={(event) => (event.preventDefault(), setOpen((value) => !value))}>
          {open ? "Read Less" : "Read More"}
        </a>
      )}
    </>
  );
}

export function ShareBar({ url }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = encodeURIComponent(url);
  const targets = [
    ["fb-icon.svg", "Facebook", `https://www.facebook.com/sharer.php?u=${link}`],
    ["icon_Twitter.svg", "Twitter", `https://twitter.com/share?url=${link}`],
    ["icon_Pinterest.svg", "Pinterest", `https://pinterest.com/pin/create/button/?url=${link}`],
    ["icon_Envelope.svg", "Email", `mailto:?subject=Suitefinder&body=I%20saw%20this%20and%20thought%20of%20you!%20${link}`],
    ["icon_LinkedIn.svg", "LinkedIn", `https://www.linkedin.com/shareArticle?mini=true&url=${link}`],
    ["icon_WhatsApp.svg", "WhatsApp", `https://api.whatsapp.com/send?text=${link}`],
  ];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  };
  return (
    <div className={`sticky_share_bar single_location__flex${open ? " active_social_toggle" : ""}`}>
      <button type="button" className="share_bar__toggle single_location__flex" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label="Share">
        <img src={`${IMG}/share-icon.svg`} alt="" />
      </button>
      <span className="share_icons__row single_location__flex">
        {targets.map(([icon, label, href]) => (
          <a key={label} href={href} target="_blank" rel="noopener">
            <img src={`${IMG}/${icon}`} alt={`Share on ${label}`} />
          </a>
        ))}
        <span className="cstmMail">
          <button type="button" className="cpyBtn copied" onClick={copy} aria-label="Copy link">
            <i className="fa-solid fa-link customIcon" aria-hidden="true" />
          </button>
          {copied && <span id="tooltip">Copied..</span>}
        </span>
      </span>
    </div>
  );
}
