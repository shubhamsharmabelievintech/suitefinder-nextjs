"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { startPageLoader } from "@/components/common/SearchLoader";

export const GOOGLE_CHANNEL = "sf-google";

export const GOOGLE_MESSAGES = {
  unavailable: "Google login is not available yet.",
  cancelled: "Google sign-in was cancelled.",
  expired: "The sign-in took too long. Please try again.",
  admin: "Please log in with your password.",
  failed: "Google sign-in did not work. Please try again.",
};

/** The visitor's market, so a new account starts there. */
function place(market, zip) {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem("sf_market")) || {};
  } catch {}
  return new URLSearchParams({ market: market || saved.market || "", zip: String(zip || saved.zip || "") });
}

/** "Continue with Google" in a popup window, as the social login of the original does. */
export default function GoogleButton({ market, zip }) {
  const { social } = useAuth();
  const [message, setMessage] = useState("");
  const stop = useRef(null);

  useEffect(() => () => stop.current?.(), []);

  const start = () => {
    setMessage("");
    if (!social.google) {
      setMessage(GOOGLE_MESSAGES.unavailable);
      return;
    }
    const width = 600;
    const height = 600;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    const popup = window.open(`/api/auth/google/start?${place(market, zip)}`, "nsl-social-connect", `width=${width},height=${height},left=${left},top=${top}`);
    if (!popup) {
      setMessage("Please allow popups to continue with Google.");
      return;
    }
    stop.current?.();
    // Google's pages cut the link to this window, so the login is noticed by asking the server
    const started = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - started > 5 * 60000) {
        stop.current?.();
        return;
      }
      const data = await fetch("/api/auth/me", { cache: "no-store" }).then((response) => response.json(), () => null);
      if (!data?.user || !stop.current) return;
      stop.current();
      startPageLoader();
      window.location.reload();
    }, 1500);
    const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(GOOGLE_CHANNEL) : null;
    if (channel) {
      channel.onmessage = (event) => {
        if (!event.data?.error) return;
        stop.current?.();
        setMessage(GOOGLE_MESSAGES[event.data.error] ?? GOOGLE_MESSAGES.failed);
      };
    }
    stop.current = () => {
      clearInterval(timer);
      channel?.close();
      stop.current = null;
    };
  };

  return (
    <div>
      <button
        type="button"
        onClick={start}
        className="flex w-full items-center justify-center gap-3 rounded border border-gray-200 bg-white py-2 text-sm text-black/55 shadow-[0_1px_5px_rgb(0_0_0/0.25)] hover:shadow-[0_1px_8px_rgb(0_0_0/0.35)]"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path fill="#4285f4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.86c2.26-2.09 3.58-5.16 3.58-8.81z" />
          <path fill="#34a853" d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.86-3c-1.07.72-2.45 1.14-4.08 1.14-3.13 0-5.78-2.11-6.73-4.96H1.28v3.09A12 12 0 0 0 12 24z" />
          <path fill="#fbbc05" d="M5.27 14.26a7.2 7.2 0 0 1 0-4.52V6.65H1.28a12 12 0 0 0 0 10.7z" />
          <path fill="#ea4335" d="M12 4.78c1.76 0 3.35.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.65l3.99 3.09C6.22 6.89 8.87 4.78 12 4.78z" />
        </svg>
        <span>
          Continue with <b>Google</b>
        </span>
      </button>
      {message && (
        <p role="status" className="mt-2 text-center text-[10px] text-red-600">
          {message}
        </p>
      )}
    </div>
  );
}
