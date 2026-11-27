import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { readCity } from "@/services/pages";
import { SITE_NAME } from "@/constants/site";

// Plain list of the locations of a city (taxonomy-city.php).
export const instant = false;

const load = cache(async (slug, page) => {
  await connection(); // read at request time
  return /^[a-z0-9%_-]{1,200}$/i.test(slug) ? readCity(slug, page) : null; // anything else cannot be a city
});
const pageNumber = async (searchParams) => Math.min(Math.max(parseInt((await searchParams).page, 10) || 1, 1), 1000);

export async function generateMetadata({ params, searchParams }) {
  const city = await load((await params).slug, await pageNumber(searchParams)).catch(() => null);
  if (!city) return { title: `Page not found | ${SITE_NAME}` };
  return { title: `${city.name} | City | ${SITE_NAME}`, alternates: { canonical: `/city/${city.slug}` } };
}

export default async function CityPage({ params, searchParams }) {
  const page = await pageNumber(searchParams);
  const city = await load((await params).slug, page);
  if (!city) notFound();

  return (
    <div className="sf-container">
      <h1 className="my-5 font-display text-lg leading-[21.6px] font-normal">{city.name}</h1>
      {city.locations.map((location) => (
        <article key={location.id} className="mb-[26px] bg-suitegreen p-4 text-white">
          <h2 className="font-sans text-lg leading-[21.6px] font-normal">
            <Link href={location.url}>{location.name}</Link>
          </h2>
          <footer className="mb-[23px] p-2">
            This entry was posted on <Link href={location.url}>{location.date}</Link>
            {location.author && (
              <>
                {" "}
                by <a href={location.author.url}>{location.author.name}</a>
              </>
            )}
            .
          </footer>
        </article>
      ))}
      {(city.hasOlder || city.hasNewer) && (
        <nav className="flex justify-between gap-4 pb-4 text-suitegreen" aria-label="Pages">
          {city.hasOlder ? <Link href={`/city/${city.slug}?page=${page + 1}`}>← Older posts</Link> : <span />}
          {city.hasNewer && <Link href={page === 2 ? `/city/${city.slug}` : `/city/${city.slug}?page=${page - 1}`}>Newer posts →</Link>}
        </nav>
      )}
    </div>
  );
}
