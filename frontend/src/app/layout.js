import { Suspense } from "react";
import { connection } from "next/server";
import { DM_Serif_Display, Outfit } from "next/font/google";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import AuthProvider from "@/components/auth/AuthProvider";
import SearchLoader from "@/components/common/SearchLoader";
import { LocationActionsProvider } from "@/components/actions/LocationActions";
import { getLayout } from "@/services/content/home";
import { SITE_DESCRIPTION, SITE_NAME } from "@/constants/site";
import "./globals.css";

const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });
const dmSerif = DM_Serif_Display({ variable: "--font-dm-serif", subsets: ["latin"], weight: "400" });

export const metadata = {
  title: `${SITE_NAME} | Salon suites available for rent near me`,
  description: SITE_DESCRIPTION,
};

async function SiteHeader() {
  await connection();
  const layout = await getLayout();
  return <Header menu={layout?.headerMenu ?? []} alt={layout?.alt} />;
}

async function SiteFooter() {
  await connection();
  const layout = await getLayout();
  return <Footer menu={layout?.footerMenu ?? []} footer={layout?.footer} />;
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${outfit.variable} ${dmSerif.variable} antialiased`}>
      <head>
        {/* Font Awesome files copied from the theme */}
        <link rel="stylesheet" href="/fontawesome/css/all.min.css" precedence="default" />
      </head>
      {/* browser extensions add attributes to <body> before React starts (for example "cz-shortcut-listen") */}
      <body suppressHydrationWarning>
        <AuthProvider>
        <LocationActionsProvider>
        <Suspense fallback={<Header menu={[]} />}>
          <SiteHeader />
        </Suspense>
        <main>{children}</main>
        <Suspense fallback={null}>
          <SiteFooter />
        </Suspense>
        {/* reads the current address, so it renders with the request */}
        <Suspense fallback={null}>
          <MobileBottomNav />
        </Suspense>
        </LocationActionsProvider>
        </AuthProvider>
        <SearchLoader />
      </body>
    </html>
  );
}
