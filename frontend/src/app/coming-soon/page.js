import Link from "next/link";
import { SITE_NAME } from "@/constants/site";

// Shown on the demo site for pages that are not rebuilt yet (see next.config.mjs).

export const metadata = { title: `Coming soon | ${SITE_NAME}`, robots: { index: false } };

export default function ComingSoon() {
  return (
    <section className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="mb-4 text-3xl text-suitegreen">Coming soon</h1>
      <p className="mb-8">This page is part of the next phase and is not in the demo yet.</p>
      <Link href="/" className="rounded-full bg-suitegreen px-8 py-3 text-white">
        Back to home
      </Link>
    </section>
  );
}
