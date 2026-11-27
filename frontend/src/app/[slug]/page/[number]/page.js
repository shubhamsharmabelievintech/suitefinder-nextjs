import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import ContentView from "@/components/content/ContentViews";
import { readContent } from "@/services/pages";
import { SITE_NAME } from "@/constants/site";

// Further pages of an article list ("/suitefinder-guides/page/2").
export const instant = false;

const load = cache(async (slug, number) => {
  await connection(); // read at request time
  return /^[1-9]\d{0,3}$/.test(number) ? readContent(slug, Number(number)) : null;
});

export async function generateMetadata({ params }) {
  const { slug, number } = await params;
  const content = await load(slug, number).catch(() => null);
  return { title: content ? `${content.title} | Page ${number} | ${SITE_NAME}` : `Page not found | ${SITE_NAME}` };
}

export default async function ListPage({ params }) {
  const { slug, number } = await params;
  if (number === "1") redirect(`/${slug}`);
  const content = await load(slug, number);
  if (content?.kind !== "list") notFound();
  return <ContentView content={content} />;
}
