import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import Hero from "@/components/home/Hero";
import MarketProvider from "@/components/home/MarketProvider";
import NearbySalons from "@/components/home/NearbySalons";
import RecentArticles from "@/components/home/RecentArticles";
import ServicesCarousel from "@/components/home/ServicesCarousel";
import Testimonials from "@/components/home/Testimonials";
import WhyChoose from "@/components/home/WhyChoose";
import { getHomeContent } from "@/services/content/home";

async function HeroSection() {
  await connection();
  const home = await getHomeContent();
  return <Hero spaceTerms={home?.spaceTerms ?? []} specialties={home?.specialties ?? []} />;
}

/** The original template hides this section when wp_is_mobile() (phone or tablet user agent). */
async function Services() {
  const agent = (await headers()).get("user-agent") || "";
  if (/Mobile|Android|Silk\/|Kindle|BlackBerry|Opera Mini|Opera Mobi/i.test(agent)) return null;
  return <ServicesCarousel />;
}

async function Articles() {
  await connection();
  const home = await getHomeContent();
  return <RecentArticles blocks={home?.articles ?? null} />;
}

export default function HomePage() {
  return (
    <MarketProvider>
      <Suspense fallback={<Hero spaceTerms={[]} specialties={[]} />}>
        <HeroSection />
      </Suspense>
      <Suspense fallback={null}>
        <Services />
      </Suspense>
      <NearbySalons />
      <WhyChoose />
      <Suspense fallback={<RecentArticles loading />}>
        <Articles />
      </Suspense>
      <Testimonials />
    </MarketProvider>
  );
}
