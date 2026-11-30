"use client";

import { useEffect } from "react";
import { GOOGLE_CHANNEL, GOOGLE_MESSAGES } from "./GoogleButton";

/** Shown in the Google window when it comes back: tells the page behind it and closes itself. */
export default function GoogleDone({ error }) {
  useEffect(() => {
    if (typeof BroadcastChannel === "function") {
      const channel = new BroadcastChannel(GOOGLE_CHANNEL);
      channel.postMessage({ error });
      channel.close();
    }
    if (error) return undefined;
    // a window opened by the button closes; otherwise the home page is opened
    window.close();
    const timer = setTimeout(() => window.location.replace("/"), 1500);
    return () => clearTimeout(timer);
  }, [error]);

  return (
    <section className="fixed inset-0 z-[10001] flex flex-col items-center justify-center gap-4 bg-white px-4 text-center">
      <p role="status">{error ? (GOOGLE_MESSAGES[error] ?? GOOGLE_MESSAGES.failed) : "You are signed in."}</p>
      <button type="button" className="rounded-md bg-suitegreen px-8 py-2 font-medium text-white" onClick={() => (window.close(), window.location.assign("/"))}>
        Close
      </button>
    </section>
  );
}
