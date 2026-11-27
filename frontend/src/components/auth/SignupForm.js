"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Field, NewPassword, passwordErrors } from "./fields";
import { startPageLoader, withLoader } from "@/components/common/SearchLoader";

// Professional signup in three steps, following the theme's signup popup (onboarding-flow/prof-signup-popup.php).

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const primary = "rounded-sm border border-suitegreen bg-suitegreen px-5 py-1.5 text-sm font-bold text-white uppercase hover:opacity-75 disabled:cursor-wait disabled:opacity-60";
const secondary = "rounded-sm border border-suitegreen bg-white px-5 py-1.5 text-sm font-bold text-suitegreen uppercase hover:opacity-75";
const GENERIC = "Something went wrong!! Please try again!";

async function post(url, body) {
  try {
    const response = await withLoader(fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    return { ok: response.ok, data: await response.json() };
  } catch {
    return { ok: false, data: { message: GENERIC } };
  }
}

function Step({ number, title, active, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className={`z-10 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border border-suitegreen ${active ? "bg-suitegreen text-white" : "bg-white text-suitegreen"}`}>
        {number}
      </span>
      <div className="flex-1 overflow-hidden rounded-md border border-suitegreen">
        <h3 className={`px-3 py-2 font-sans text-base font-medium md:text-lg ${active ? "bg-suitegreen text-white" : "bg-white text-suitegreen"}`}>{title}</h3>
        {active && <div className="p-3">{children}</div>}
      </div>
    </div>
  );
}

export default function SignupForm({ onLogin }) {
  const [step, setStep] = useState(1);
  const [trades, setTrades] = useState([]);
  const [values, setValues] = useState({ trade: 0, firstName: "", lastName: "", phone: "", email: "", password: "", confirm: "", code: "" });
  const [errors, setErrors] = useState({});
  const [otp, setOtp] = useState({ id: "", phone: "", verified: false, asking: false });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (name) => (value) => setValues((current) => ({ ...current, [name]: value }));
  const phone = values.phone.replace(/\D/g, "");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/signup/options", { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => setTrades(data.trades ?? []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const sendCode = async () => {
    setBusy(true);
    const { ok, data } = await post("/api/auth/signup/otp", { phone });
    setBusy(false);
    if (!ok) return setErrors({ phone: data.message });
    set("code")("");
    setErrors({});
    setOtp({ id: data.verificationId, phone, verified: false, asking: true });
  };

  const checkInfo = () => {
    const next = {};
    if (values.firstName.trim().length < 2) next.firstName = "Please enter at least 2 characters.";
    if (values.lastName.trim().length < 2) next.lastName = "Please enter at least 2 characters.";
    if (phone.length !== 10) next.phone = "Please enter a valid phone number.";
    setErrors(next);
    if (Object.keys(next).length) return;
    if (otp.verified && otp.phone === phone) return setStep(3);
    sendCode();
  };

  const verify = async () => {
    if (!/^\d{4}$/.test(values.code)) return setErrors({ code: "Otp verification is required" });
    setBusy(true);
    const { ok, data } = await post("/api/auth/signup/verify", { verificationId: otp.id, code: values.code });
    setBusy(false);
    if (!ok) return setErrors({ code: data.message });
    setErrors({});
    setOtp((current) => ({ ...current, verified: true, asking: false }));
    setStep(3);
  };

  const submit = async () => {
    const next = passwordErrors(values.password, values.confirm);
    if (!EMAIL.test(values.email.trim())) next.email = "Please provide a valid email";
    setErrors(next);
    if (Object.keys(next).length) return;
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem("sf_market")) || {};
    } catch {}
    setBusy(true);
    const { ok, data } = await post("/api/auth/signup", { ...values, phone, verificationId: otp.id, market: saved.market ?? "", zip: String(saved.zip ?? "") });
    setBusy(false);
    if (ok) return setDone(true);
    if (data.field === "otp") {
      setOtp({ id: "", phone: "", verified: false, asking: false });
      setStep(2);
      return setErrors({ phone: data.message });
    }
    if (["firstName", "lastName", "phone"].includes(data.field)) setStep(2);
    setErrors({ [data.field || "email"]: data.message });
  };

  const onEnter = (action) => (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    action();
  };

  if (done) {
    return (
      <div className="pt-2 pb-5 text-center">
        <h2 className="px-3 font-sans text-xl font-bold text-suitegreen/70">Welcome to SuiteFinder Pro</h2>
        <p className="px-3 text-sm text-suitecharcoal capitalize">A Salon Suite for every beauty professional</p>
        <div className="mt-6 px-5">
          <h3 className="font-sans text-base font-semibold text-suitegreen uppercase">To Get Started</h3>
          <div className="my-4 grid grid-cols-3 gap-3 text-xs font-light">
            {[
              ["fa-magnifying-glass", "Explore locations in your area"],
              ["fa-square-plus", "Follow locations for access to exclusive lease offers"],
              ["fa-comments", "Message locations to learn more"],
            ].map(([icon, label]) => (
              <div key={label} className="flex flex-col items-center gap-2 rounded-md border border-gray-100 px-2 py-4">
                <i className={`fa-solid ${icon} text-xl text-suitegreen`} aria-hidden="true" />
                <p>{label}</p>
              </div>
            ))}
          </div>
          <button type="button" className={`${primary} w-full`} onClick={() => (startPageLoader(), window.location.reload())}>
            Get started
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-2 py-5 sm:px-5">
      <h2 className="text-center font-sans text-lg font-semibold text-suitegreen">Become a SuiteFinder Pro</h2>

      <Step number={1} title="What is your speciality?" active={step === 1}>
        <div className="mb-4 flex flex-wrap justify-center gap-x-1 gap-y-2">
          {trades.map((trade) => (
            <button
              key={trade.id}
              type="button"
              aria-pressed={values.trade === trade.id}
              onClick={() => {
                set("trade")(trade.id);
                setErrors({});
                setStep(2);
              }}
              className={`rounded-sm border border-suitegreen/40 px-2 py-0.5 text-sm ${values.trade === trade.id ? "bg-suitegreen text-white" : "text-suitegreen/70"}`}
            >
              {trade.name}
            </button>
          ))}
        </div>
        {values.trade > 0 && (
          <button type="button" className={primary} onClick={() => setStep(2)}>
            Next
          </button>
        )}
        <p className="mt-2 text-xs font-light text-suitecharcoal">
          Existing user?{" "}
          <button type="button" className="text-suitegreen underline" onClick={onLogin}>
            Login
          </button>
        </p>
      </Step>

      <Step number={2} title="Your info" active={step === 2}>
        {otp.asking ? (
          <div className="text-center" onKeyDown={onEnter(verify)}>
            <h4 className="font-sans text-sm font-bold text-suitegreen/70">Phone Verification</h4>
            <p className="mb-2 text-[11px] text-suitemedgrey">Enter the 4-digit code we just sent to your phone</p>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              value={values.code}
              onChange={(event) => set("code")(event.target.value.replace(/\D/g, ""))}
              aria-label="Verification code"
              className="mx-auto mb-1 block w-32 rounded-sm bg-suitelightgray py-1 text-center text-lg tracking-[0.5em]"
            />
            <p role="alert" className="mb-1 min-h-[10px] text-[10px] text-red-600">
              {errors.code}
            </p>
            <button type="button" className={primary} disabled={busy} onClick={verify}>
              Verify Phone Number
            </button>
            <div className="mt-3 flex justify-between text-[11px]">
              <button type="button" className="text-suitemedgrey" onClick={() => setOtp((current) => ({ ...current, asking: false }))}>
                Edit phone number ?
              </button>
              <button type="button" className="font-medium text-suitegreen" disabled={busy} onClick={sendCode}>
                Send again
              </button>
            </div>
          </div>
        ) : (
          <div onKeyDown={onEnter(checkInfo)}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <Field id="signup-first" label="First name" value={values.firstName} onChange={set("firstName")} error={errors.firstName} placeholder="First name" autoComplete="given-name" maxLength={60} />
              <Field id="signup-last" label="Last name" value={values.lastName} onChange={set("lastName")} error={errors.lastName} placeholder="Last name" autoComplete="family-name" maxLength={60} />
              <Field id="signup-phone" label="Mobile number" type="tel" value={values.phone} onChange={set("phone")} error={errors.phone} placeholder="000-000-0000" autoComplete="tel-national" maxLength={14} />
            </div>
            <p className="mb-3 text-[10px] leading-normal text-suitemedgrey">
              By providing your mobile number and selecting &apos;Next&apos; you consent to SuiteFinder and our salon partners sending you promotional text messages
              regarding salon rentals at the number provided. To opt-out, text STOP at any time.
            </p>
            <div className="flex justify-between">
              <button type="button" className={secondary} onClick={() => setStep(1)}>
                previous
              </button>
              <button type="button" className={primary} disabled={busy} onClick={checkInfo}>
                Next
              </button>
            </div>
          </div>
        )}
      </Step>

      <Step number={3} title="Login" active={step === 3}>
        <div onKeyDown={onEnter(submit)}>
          <div className="mb-3 flex flex-col gap-y-3">
            <Field id="signup-email" label="Email" type="email" value={values.email} onChange={set("email")} error={errors.email} placeholder="Enter your email" autoComplete="username" />
            <NewPassword password={values.password} confirm={values.confirm} onPassword={set("password")} onConfirm={set("confirm")} errors={errors} />
          </div>
          <p className="mb-4 text-[10px] leading-normal text-suitemedgrey">
            By clicking Submit, you agree to our{" "}
            <Link href="/privacy-policy" className="text-suitegreen underline">
              Privacy Policy
            </Link>{" "}
            and Terms of Use.
          </p>
          <div className="flex justify-between">
            <button type="button" className={secondary} onClick={() => setStep(2)}>
              previous
            </button>
            <button type="button" className={primary} disabled={busy} onClick={submit}>
              submit
            </button>
          </div>
        </div>
      </Step>
    </div>
  );
}
