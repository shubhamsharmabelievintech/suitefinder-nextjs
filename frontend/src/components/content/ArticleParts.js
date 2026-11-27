"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MarketProvider, { useMarket } from "@/components/home/MarketProvider";

/** Share icons beside an article. */
export function ShareIcons({ url }) {
  const [copied, setCopied] = useState(false);
  const [full, setFull] = useState(url);
  useEffect(() => {
    const timer = setTimeout(() => setFull(window.location.href), 0);
    return () => clearTimeout(timer);
  }, []);
  const link = encodeURIComponent(full);
  const targets = [
    ["cstmfacebook", "fa-brands fa-facebook-f", "Facebook", `https://www.facebook.com/sharer.php?u=${link}`],
    ["cstmTwitter", "fa-brands fa-twitter customIcon", "Twitter", `https://twitter.com/share?url=${link}`],
    ["cstmPinterest", "fa-brands fa-pinterest-p", "Pinterest", `https://pinterest.com/pin/create/button/?url=${link}`],
    ["cstmMail", "fa-solid fa-envelope", "Email", `mailto:?subject=Suitefinder&body=I%20saw%20this%20and%20thought%20of%20you!%20${link}`],
    ["cstmLinkedIn", "fa-brands fa-linkedin-in", "LinkedIn", `https://www.linkedin.com/shareArticle?mini=true&url=${link}`],
    ["cstmWhatsapp", "fa-brands fa-whatsapp", "WhatsApp", `https://api.whatsapp.com/send?text=${link}`],
  ];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", full);
    }
  };
  return (
    <div className="sticky_social_bar single_articles__social_bar">
      <div className="widget" id="a2a_share_save_widget-2">
        <div className="a2a_kit a2a_kit_size_32 addtoany_list">
          {targets.map(([wrapper, icon, label, href]) => (
            <div key={label} className={`${wrapper} cstmIconHover`}>
              <a className="customIcon" href={href} target="_blank" rel="noopener" aria-label={`Share on ${label}`}>
                <i className={icon} aria-hidden="true" />
              </a>
            </div>
          ))}
          <div className="cstmCopy cstmIconHover">
            <button type="button" className="cpyBtn" onClick={copy} aria-label="Copy link">
              <i className="fa-solid fa-link" aria-hidden="true" />
            </button>
            {copied && <span id="tooltip">Copied..</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function MarketLink() {
  const { market } = useMarket();
  const text = "Search salon suites and chairs for rent in";
  if (!market?.slug) return <span className="brtags" id="single-article-market">{text}</span>;
  return (
    <Link className="single-article-market" href={`/${market.slug}`}>
      {text} {market.market}
    </Link>
  );
}

/** Button to the listing of the visitor's market. */
export function ArticleMarketLink() {
  return (
    <MarketProvider>
      <MarketLink />
    </MarketProvider>
  );
}
