import RegisterView from "@/components/register/RegisterView";
import { SITE_NAME } from "@/constants/site";

export const instant = false;
export const metadata = {
  title: `Register Location | ${SITE_NAME}`,
  description: "Register your salon suite location on SuiteFinder.",
  alternates: { canonical: "/register-location" },
};

// "?loca=" is the Base64 of a location ID, used by the "claim" links of location pages.
export default async function RegisterLocationPage({ searchParams }) {
  const { loca } = await searchParams;
  const id = Number(Buffer.from(String(loca ?? "").slice(0, 40), "base64").toString("utf8"));
  return <RegisterView preselected={Number.isInteger(id) && id > 0 ? id : null} />;
}
