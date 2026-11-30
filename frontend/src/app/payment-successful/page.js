import Link from "next/link";
import { SITE_NAME } from "@/constants/site";

export const instant = false;
export const metadata = { title: `Payment successful | ${SITE_NAME}`, robots: { index: false } };

export default async function PaymentSuccessfulPage({ searchParams }) {
  const { location } = await searchParams;
  const slug = /^[a-z0-9%_-]{1,200}$/i.test(String(location ?? "")) ? String(location) : "";
  return (
    <section className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <span className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-suitegreen text-4xl text-white">
        <i className="fa-solid fa-check" aria-hidden="true" />
      </span>
      <h1 className="mb-3 text-3xl text-suitegreen">Congratulations!</h1>
      <p className="mb-8">You have successfully registered your location. Welcome to the SuiteFinder family! A confirmation has been sent to your email.</p>
      <Link href={slug ? `/locations/${slug}` : "/"} className="rounded-full bg-suitegreen px-8 py-3 text-white">
        {slug ? "View your location" : "Back to home"}
      </Link>
    </section>
  );
}
