import { Suspense } from "react";
import Link from "next/link";
import AnnouncementBar from "./AnnouncementBar";
import SlideMenu from "./SlideMenu";
import HeaderAccount from "@/components/auth/HeaderAccount";

export default function Header({ menu, alt }) {
  return (
    <div className="sticky top-0 z-[502]">
      {/* reads the current address */}
      <Suspense fallback={null}>
        <AnnouncementBar />
      </Suspense>
      <header className="bg-suitegreen px-2 py-3 md:px-4">
        <nav className="sf-container relative flex items-center justify-center !px-0 lg:justify-start lg:gap-5">
          <SlideMenu menu={menu} alt={alt?.hamburger} />
          <Link href="/">
            <img
              src="/theme/Suite-Finder-logo-white.png"
              alt={alt?.logo || "SuiteFinder"}
              className="h-[34px] w-[123px] object-contain lg:h-[48px] lg:w-[175px]"
            />
          </Link>
          <HeaderAccount iconAlt={alt?.userIcon} />
        </nav>
      </header>
    </div>
  );
}
