import { connection } from "next/server";
import GetStartedView from "@/components/getStarted/GetStartedView";
import { readPlans } from "@/services/pages";
import { SITE_NAME } from "@/constants/site";

export const instant = false;
export const metadata = {
  title: `Get Started | ${SITE_NAME}`,
  description: "Grow your business with SuiteFinder: list your salon suite location, get noticed and connect with qualified leads.",
  alternates: { canonical: "/get-started" },
};

export default async function GetStartedPage() {
  await connection(); // prices are read at request time
  return <GetStartedView plans={await readPlans()} />;
}
