"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import GoogleButton from "./GoogleButton";
import SignupForm from "./SignupForm";
import { Field } from "./fields";
import { startPageLoader, withLoader } from "@/components/common/SearchLoader";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPopup({ onClose }) {
  const [tab, setTab] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!email.trim() || !EMAIL.test(email.trim())) next.email = "Please provide a valid email";
    if (!password) next.password = "Password is required";
    setErrors(next);
    if (next.email || next.password) return;

    setLoading(true);
    try {
      const response = await withLoader(fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      }));
      const data = await response.json();
      if (data.status === "success") {
        startPageLoader();
        window.location.reload(); // same as the original: the page reloads logged in
        return;
      }
      const message = data.message || "Something went wrong!! Please try again!";
      setErrors(data.issueType === "password" ? { password: message } : { email: message });
    } catch {
      setErrors({ email: "Something went wrong!! Please try again!" });
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-[9999] overflow-y-auto overscroll-contain" role="dialog" aria-modal="true" aria-label="Login">
      <div className="flex min-h-full items-center justify-center p-2 sm:p-0">
        <div className="fixed inset-0 bg-black/60" onClick={onClose} />
        <div className="relative w-full rounded-md bg-white text-left shadow-xl sm:my-8 sm:max-w-lg">
          <button type="button" onClick={onClose} className="absolute top-2 right-1 text-gray-400 hover:text-gray-500">
            <span className="sr-only">Close</span>
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="pt-10">
            <div className="mx-2 grid grid-cols-2 rounded-md border border-suitegreen/30 p-1 sm:mx-5" role="tablist">
              {[
                ["join", "I'm New"],
                ["login", "login"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={`block w-full rounded-sm py-[5.5px] text-base leading-6 font-medium capitalize ${tab === key ? "bg-suitegreen text-white" : "text-suitegreen"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {tab === "join" && <SignupForm onLogin={() => setTab("login")} />}
            <form onSubmit={submit} noValidate className="px-2 py-6 sm:px-5" hidden={tab !== "login"}>
              <div className="flex flex-col gap-y-4">
                <Field id="login-email" label="Email" type="email" value={email} onChange={setEmail} error={errors.email} placeholder="Enter your email" autoComplete="username" autoFocus />
                <Field id="login-pass" label="Password" type="password" value={password} onChange={setPassword} error={errors.password} placeholder="Enter your password" autoComplete="current-password" />
              </div>
              <Link href="/reset-password" onClick={onClose} className="ml-auto block w-fit text-[10px] leading-[15px] text-suitegreen uppercase underline">
                forgot password?
              </Link>
              <label className="mb-5 flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="h-4 w-4 cursor-pointer rounded-sm accent-suitegreen" />
                <span className="text-xs font-semibold text-suitegreen">Remember me</span>
              </label>
              <button
                type="submit"
                disabled={loading}
                className="block h-[35px] w-full rounded-sm border border-suitegreen bg-suitegreen px-5 text-sm font-bold text-white uppercase hover:opacity-75 disabled:cursor-wait disabled:opacity-60"
              >
                login
              </button>
              <div className="relative mx-auto my-7 w-4/5 opacity-80">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-suitemedgrey/80" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-2 text-sm text-suitemedgrey capitalize">or continue with</span>
                </div>
              </div>
              <GoogleButton />
            </form>
          </div>
        </div>
      </div>
      {loading && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-white/70" role="status" aria-label="Logging in">
          <img src="/theme/sf-logo.png" alt="" className="w-16 animate-pulse" />
        </div>
      )}
    </div>
  );
}
