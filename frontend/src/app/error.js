"use client";

export default function ErrorPage({ reset }) {
  return (
    <section className="sf-container py-24 text-center">
      <h1 className="font-display text-4xl text-suitegreen">Something went wrong</h1>
      <p className="mt-4 text-suitemedgrey">The page could not be loaded right now.</p>
      <button type="button" onClick={() => reset()} className="mt-8 rounded-md bg-suitegreen px-6 py-2.5 font-medium text-white">
        Try again
      </button>
    </section>
  );
}
