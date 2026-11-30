import { cache, Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import ListingView from "@/components/listing/ListingView";
import ListingSkeleton from "@/components/listing/ListingSkeleton";
import ContentView from "@/components/content/ContentViews";
import ListingSignup from "@/components/auth/ListingSignup";
import { readContent } from "@/services/pages";
import { getCityState, getMarket, getMarketListing } from "@/services/content/mlp";
import { bestOrder, brandSlug, uniqueValues } from "@/utils/listing";
import { SITE_NAME } from "@/constants/site";

// Root addresses, as on WordPress: listing of a market ("salon-suites-for-rent-in-...") or of a city
// ("salon-suites-and-chairs-for-rent-in-..."), otherwise a page or an article.
// The address is checked before anything is streamed, so unknown URLs answer with a real 404.
export const instant = false;

const resolve = cache(async (slug) => {
  const city = await getCityState(slug);
  if (city) return { market: city.market, city };
  const market = await getMarket(slug);
  if (market) return { market, city: null };
  await connection(); // pages and articles are read at request time
  const content = await readContent(slug);
  return content ? { content } : null;
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const found = await resolve(slug).catch(() => null);
  if (!found) return { title: `Page not found | ${SITE_NAME}` };
  const { market, city, content } = found;
  if (content) {
    return {
      title: `${content.title} | ${SITE_NAME}`,
      description: content.seoDescription || content.excerpt || undefined,
      alternates: { canonical: `/${content.slug}` },
    };
  }
  if (city) {
    return {
      title: city.seoTitle || `${city.name} | City-state | ${SITE_NAME}`,
      description: `Salon suites and chairs for rent in ${city.name}.`,
      alternates: { canonical: `/${city.slug}` },
    };
  }
  return {
    title: `${market.name} | Market | ${SITE_NAME}`,
    description: `Salon suites, chairs, and booths for rent in the ${market.name} area.`,
    alternates: { canonical: `/${market.slug}` },
  };
}

async function Listing({ market, city, zip, brand, cleared }) {
  await connection(); // the "Best" order is shuffled on every visit, as on the original
  const locations = await getMarketListing(market);
  if (!locations) {
    return <p className="px-4 py-16 text-center">The listing could not be loaded. Please try again in a moment.</p>;
  }
  // a city page starts with the cities named in its title ticked in the City filter, as the theme does
  const cities = city && !cleared ? uniqueValues(locations, "city").filter((name) => city.name.includes(name)) : [];
  const brands = brand ? uniqueValues(locations, "brand").filter((name) => brandSlug(name) === brand) : [];
  return (
    <ListingView
      key={`${city?.slug ?? market.slug}|${brand}|${cleared}`}
      market={market}
      city={city}
      locations={bestOrder(locations)}
      zip={zip || city?.zip || ""}
      initialFilters={{ cities, brands, distance: 0 }}
    />
  );
}

export default async function RootPage({ params, searchParams }) {
  const { slug } = await params;
  if (slug === "salon-suites-for-rent") redirect("/"); // the WordPress front page
  const found = await resolve(slug);
  if (!found) notFound();
  if (found.content) return <ContentView content={found.content} />;
  const query = await searchParams;
  const zip = String(query.zip_code ?? "").replace(/\D/g, "").slice(0, 5);
  const brand = brandSlug(String(query.brand ?? "").slice(0, 120));

  // after a search the signup popup goes straight to Google (step one of the popup is the search itself)
  const searched = ["market_name", "zip_code", "location_space_terms", "specialityTermName"].some((name) => query[name]);

  return (
    <>
      <Suspense key={slug} fallback={<ListingSkeleton name={found.city?.name ?? found.market.name} />}>
        <Listing market={found.market} city={found.city} zip={zip} brand={brand} cleared={query.clear !== undefined} />
      </Suspense>
      <ListingSignup key={`signup|${slug}|${searched}`} searched={searched} marketName={String(query.market_name ?? found.market.name).slice(0, 100)} zip={zip} />
    </>
  );
}
