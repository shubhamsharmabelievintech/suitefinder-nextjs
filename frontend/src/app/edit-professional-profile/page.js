import { connection } from "next/server";
import ProDashboard from "@/components/dashboard/ProDashboard";
import { SITE_NAME } from "@/constants/site";

export const instant = false;
export const metadata = { title: `Manage Profile | ${SITE_NAME}`, robots: { index: false } };

export default async function ProfessionalDashboardPage({ searchParams }) {
  await connection();
  const { tab, locationID } = await searchParams;
  const locationId = /^\d{1,10}$/.test(locationID) ? Number(locationID) : 0; // opens that conversation
  return <ProDashboard tab={String(tab ?? "").slice(0, 40)} locationId={locationId} />;
}
