import Link from "next/link";
import { wpLink } from "@/utils/links";

export default function Footer({ menu, footer }) {
  const social = [
    { url: footer?.instagram, icon: "/theme/instagram-new.png", label: "Instagram" },
    { url: footer?.facebook, icon: "/theme/facebook-new.png", label: "Facebook" },
  ].filter((item) => item.url);

  return (
    <footer className="mt-[50px] mb-20 border-t border-suitegreen bg-white lg:mb-20">
      <section className="bg-suitegreen py-[25px]">
        <div className="sf-container">
          <div className="flex flex-col min-[1081px]:flex-row min-[1081px]:items-center">
            <div className="w-full min-[1081px]:w-[30%]">
              {footer?.socialHeading && (
                <h4 className="relative mb-5 font-display text-lg capitalize text-white after:absolute after:-bottom-[7px] after:-left-px after:h-0.5 after:w-[45px] after:bg-white">
                  {footer.socialHeading}
                </h4>
              )}
              <div className="flex flex-wrap gap-2.5">
                {social.map((item) => (
                  <a key={item.label} href={item.url} target="_blank" rel="noopener">
                    <img src={item.icon} alt={item.label} className="w-[30px] rounded-full transition-all duration-300 hover:shadow-[0_7px_10px_rgb(0_0_0/0.16)]" />
                  </a>
                ))}
              </div>
              {/* Address and phone are fixed text in the theme's footer.php */}
              <ul className="relative z-10 mt-6 mb-[19px] flex flex-col items-start gap-2 text-white">
                <li className="flex items-start gap-3">
                  <i className="fa-solid fa-location-dot text-sm" aria-hidden="true" />
                  <p className="text-sm leading-4">
                    312 W. 2nd St #2543 <br /> Casper, WY 82601
                  </p>
                </li>
                <li className="flex items-center gap-3">
                  <i className="fa-solid fa-phone text-sm" aria-hidden="true" />
                  <a href="tel:+312-380-0226" className="text-sm">
                    312-380-0226
                  </a>
                </li>
              </ul>
            </div>
            <ul className="mt-5 flex w-full flex-wrap gap-x-5 min-[1081px]:mt-0 min-[1081px]:w-[70%] min-[1081px]:justify-end">
              {menu.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.url}
                    className="relative text-sm capitalize text-white after:absolute after:-bottom-[3px] after:left-0 after:h-0.5 after:w-0 after:bg-white after:opacity-0 after:transition-all after:duration-300 hover:after:w-full hover:after:opacity-100"
                  >
                    {item.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <section className="py-5 text-center">
        <div className="sf-container flex flex-col gap-2">
          {footer?.shortDescription && (
            <div className="text-sm leading-[15px]" dangerouslySetInnerHTML={{ __html: footer.shortDescription }} />
          )}
          <strong className="text-base">Our payments are fully PCI compliant.</strong>
          <p className="text-sm leading-[15px]">Copyright © 2022 SuiteFinder LLC. All Rights Reserved.</p>
          <p className="text-sm text-suitegreen">
            <Link href="/privacy-policy">Privacy</Link> <span className="text-suitecharcoal">&amp;</span>{" "}
            <a href={wpLink("/terms-of-use/")}>Terms.</a>{" "}
            <a href={wpLink("/how-we-use-personal-information/")}>How We Use Personal Information.</a>
          </p>
        </div>
      </section>
    </footer>
  );
}
