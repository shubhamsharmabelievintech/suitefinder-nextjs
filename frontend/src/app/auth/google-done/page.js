import GoogleDone from "@/components/auth/GoogleDone";
import { SITE_NAME } from "@/constants/site";

export const instant = false;
export const metadata = { title: `Google sign-in | ${SITE_NAME}`, robots: { index: false } };

export default async function GoogleDonePage({ searchParams }) {
  const { error } = await searchParams;
  return <GoogleDone error={String(error ?? "").slice(0, 20)} />;
}
