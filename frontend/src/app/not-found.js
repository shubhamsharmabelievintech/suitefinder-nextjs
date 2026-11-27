import Link from "next/link";

export default function NotFound() {
  return (
    <section className="sf-container py-24 text-center">
      <h1 className="font-display text-4xl text-suitegreen">Page not found</h1>
      <p className="mt-4 text-suitemedgrey">We could not find the page you were looking for.</p>
      <Link href="/" className="mt-8 inline-block rounded-md bg-suitegreen px-6 py-2.5 font-medium text-white">
        Search salon suites
      </Link>
    </section>
  );
}
