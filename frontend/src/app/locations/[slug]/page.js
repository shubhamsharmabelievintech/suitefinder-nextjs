import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ViewCounter } from "@/components/actions/LocationActions";
import DesktopView from "@/components/location/DesktopView";
import MobileView from "@/components/location/MobileView";
import { readLocationPage } from "@/services/pages";
import { isPhone } from "@/utils/device";
import { SITE_NAME } from "@/constants/site";

// Single location page, read from the backend. Unknown addresses answer with a real 404, so nothing is streamed before the
// location is found. The page depends on the visitor (device and login), so it is not cached.
export const instant = false;

const SESSION = "sf_app_session"; // set by the backend at login

/** Only the session cookie of this website is passed on to the backend. */
async function session() {
  const value = (await cookies()).get(SESSION)?.value;
  return value ? `${SESSION}=${encodeURIComponent(value)}` : "";
}

const load = cache(async (slug) => {
  await connection(); // read at request time
  return readLocationPage(slug, await session());
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const location = await load(slug).catch(() => null);
  if (!location || location.hidden) return { title: `Page not found | ${SITE_NAME}` };
  return {
    title: `${location.name} | ${SITE_NAME}`,
    description: location.seoDescription || undefined,
    alternates: { canonical: `/locations/${location.slug}` },
  };
}

export default async function LocationPage({ params }) {
  const { slug } = await params;
  const location = await load(slug);
  if (!location) notFound();
  if (location.hidden) redirect("/");

  const phone = isPhone((await headers()).get("user-agent") || "");
  const view = phone ? "mobile" : "desktop";
  // classes of the theme's <body>, which its stylesheet relies on
  const wrapper = `sf-loc-${view} wp-embed-responsive wp-theme-suitefinder single single-locations font-suiteoutfit full-width custom-font-enabled${location.sff ? " sff--single-location" : ""}`;

  return (
    <>
      <link rel="stylesheet" href={`/theme/location/${view}.css`} precedence="default" />
      <div className={wrapper}>{phone ? <MobileView location={location} /> : <DesktopView location={location} />}</div>
      <ViewCounter key={location.id} id={location.id} />
    </>
  );
}
