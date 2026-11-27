import { cache } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import BrandLocations from "@/components/brand/BrandLocations";
import { HeaderPicture, Intro } from "@/components/brand/BrandParts";
import MarketProvider from "@/components/home/MarketProvider";
import SearchCta from "@/components/location/SearchCta";
import { readBrandPage } from "@/services/pages";
import { SITE_NAME } from "@/constants/site";

// Brand page (single-brands.php), read from MongoDB. Unknown addresses answer with a real 404.
export const instant = false;

const load = cache(async (slug) => {
  await connection(); // read at request time
  return readBrandPage(slug);
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const brand = await load(slug).catch(() => null);
  if (!brand) return { title: `Page not found | ${SITE_NAME}` };
  return {
    title: `${brand.name} | ${SITE_NAME}`,
    description: brand.seoDescription || undefined,
    alternates: { canonical: `/brands/${brand.slug}` },
  };
}

export default async function BrandPage({ params }) {
  const { slug } = await params;
  const brand = await load(slug);
  if (!brand) notFound();

  return (
    <>
      <link rel="stylesheet" href="/theme/brand/page.css" precedence="default" />
      {/* classes of the theme's <body>, which its stylesheet relies on */}
      <div className="sf-brand wp-embed-responsive wp-theme-suitefinder brands-template-default single single-brands font-suiteoutfit full-width custom-font-enabled single-author">
        <div className="cstm_banner_wrp">
          <section className="locprofile_header cstm_banner_container">
            <div className="cstm_banner_row">
              <div className="col-sm-12 banner_logo_sec">
                <div className="btn_logo" id="single_loc_logo">
                  <div className="logo_div">
                    <a href={`/brands/${brand.slug}`}>
                      <img src={brand.logo} className="img-fluid" alt="logo" />
                    </a>
                  </div>
                </div>
              </div>
              <div className="col-sm-12 banner_dtl_sec">
                <h1 className="banner_ttl">{brand.name}</h1>
                <div className="banner_addr_wrp">{brand.intro && <Intro html={brand.intro} />}</div>
                <div className="banner_social_row">
                  {brand.socials.map((item) => (
                    <a key={item.label} target="_blank" rel="noopener" href={item.url} aria-label={item.label}>
                      <i className={item.icon} aria-hidden="true" />
                    </a>
                  ))}
                </div>
                <div className="loc_social banner_btn_row">
                  {brand.claimUrl && (
                    <a className="business_claim_link banner_cta_btn" href={brand.claimUrl}>
                      Claim this Brand
                    </a>
                  )}
                  {brand.website && (
                    <a className="website_link banner_cta_btn" target="_blank" rel="noopener" href={brand.website}>
                      Website{" "}
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                        <path d="M11 1L1 11M2.56566 1L11 1L11 9.43434" stroke="#D0B762" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>
          <HeaderPicture image={brand.headerImage} />
        </div>

        <section className="about_brand_section">
          <div className="container">
            <div className="about_brand_row">
              <div className="about_brand_image">
                <img src={brand.aboutImage} alt="brand-image" />
              </div>
              <div className="about_brand_content">
                {brand.aboutTitle && <h2 className="fancy_heading">{brand.aboutTitle}</h2>}
                {brand.aboutText && <p dangerouslySetInnerHTML={{ __html: brand.aboutText }} />}
              </div>
            </div>
          </div>
        </section>

        <MarketProvider>
          <BrandLocations slug={brand.slug} name={brand.name} />
        </MarketProvider>
        <SearchCta />
      </div>
    </>
  );
}
