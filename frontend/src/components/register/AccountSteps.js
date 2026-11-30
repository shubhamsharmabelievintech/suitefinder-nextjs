"use client";

import { useEffect, useRef, useState } from "react";
import { card, Field, inputClass, post, primary } from "./shared";

// Steps one and two: profile details, then the code sent to the e-mail address.

const strong = (value) => value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);

const formatPhone = (value) => {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  if (digits.length < 4) return digits;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}${digits.length > 6 ? `-${digits.slice(6)}` : ""}`;
};

export function DetailsStep({ values, setValues, onSent }) {
  const [errors, setErrors] = useState({});
  const [shown, setShown] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (name) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : name === "phone" ? formatPhone(event.target.value) : event.target.value;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!values.firstName.trim()) next.firstName = "Please enter your first name.";
    if (!values.lastName.trim()) next.lastName = "Please enter your last name.";
    if (!values.email.trim()) next.email = "Please enter your email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = "Please enter a valid email address.";
    if (!values.phone) next.phone = "Please enter your mobile number.";
    else if (values.phone.replace(/\D/g, "").length < 7) next.phone = "Please enter a valid mobile number.";
    if (!values.password) next.password = "Please create a password.";
    else if (!strong(values.password)) next.password = "Password must be at least 8 characters and include uppercase, lowercase, number and special character.";
    if (!values.confirm) next.confirm = "Please confirm your password.";
    else if (values.confirm !== values.password) next.confirm = "Passwords do not match.";
    if (!values.smsConsent) next.smsConsent = "Please agree to receive text messages to continue.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    const { ok, data } = await post("/api/register/email-code", values);
    setBusy(false);
    if (ok) return onSent(data);
    return setErrors({ [data.field || "email"]: data.message });
  };

  const input = (name, label, props) => (
    <Field id={`register-${name}`} label={label} error={errors[name]}>
      <input id={`register-${name}`} className={inputClass(errors[name])} value={values[name]} onChange={set(name)} {...props} />
    </Field>
  );
  const secret = (name, label, placeholder) => (
    <Field id={`register-${name}`} label={label} error={errors[name]}>
      <div className="relative">
        <input id={`register-${name}`} type={shown[name] ? "text" : "password"} autoComplete="new-password" placeholder={placeholder} className={`${inputClass(errors[name])} pr-11`} value={values[name]} onChange={set(name)} />
        <button type="button" className="absolute top-1/2 right-3 -translate-y-1/2 text-suitemedgrey hover:text-suitegreen" aria-label={shown[name] ? "Hide password" : "Show password"} onClick={() => setShown((current) => ({ ...current, [name]: !current[name] }))}>
          <i className={`fa-regular ${shown[name] ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true" />
        </button>
      </div>
    </Field>
  );

  return (
    <div className={`${card} max-w-[680px]`}>
      <form noValidate className="space-y-2" onSubmit={submit}>
        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          {input("firstName", "First Name", { autoComplete: "given-name", placeholder: "John", maxLength: 60 })}
          {input("lastName", "Last Name", { autoComplete: "family-name", placeholder: "Doe", maxLength: 60 })}
        </div>
        {input("email", "Email Address", { type: "email", autoComplete: "email", placeholder: "john.doe@example.com" })}
        <Field id="register-phone" label="Mobile Number" error={errors.phone}>
          <div className={`flex rounded-xl border bg-white focus-within:border-suitegreen focus-within:ring-2 focus-within:ring-suitegreen/15 ${errors.phone ? "border-red-500" : "border-gray-500"}`}>
            <span className="flex shrink-0 items-center gap-1.5 rounded-l-xl border-r border-gray-500 bg-suitelightgrey px-3 text-sm">+1</span>
            <input id="register-phone" type="tel" autoComplete="tel-national" placeholder="(555) 123-4567" className="w-full min-w-0 rounded-r-xl bg-transparent px-4 py-2.5 text-sm outline-none" value={values.phone} onChange={set("phone")} />
          </div>
        </Field>
        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          {secret("password", "Password", "Create a password")}
          {secret("confirm", "Confirm Password", "Confirm your password")}
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 select-none">
          <input type="checkbox" checked={values.smsConsent} onChange={set("smsConsent")} className="h-4 w-4 shrink-0 accent-suitegreen" />
          <span className="text-xs leading-relaxed">
            By providing your phone number, you agree to receive text messages from SuiteFinder. Message and data rates may apply. Message frequency varies. SuiteFinder will not sell or share your information.
          </span>
        </label>
        <p role="alert" className="min-h-[1em] text-xs text-red-500">
          {errors.smsConsent}
        </p>
        <button type="submit" disabled={busy} className={`${primary} w-full`}>
          {busy ? "Sending verification..." : "Continue"}
        </button>
      </form>
    </div>
  );
}

export function VerifyStep({ values, registration, onVerified, onResent, onChangeEmail }) {
  const [digits, setDigits] = useState(() => Array(registration.codeLength).fill(""));
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(30);
  const [busy, setBusy] = useState(false);
  const [askRole, setAskRole] = useState(false);
  const boxes = useRef([]);

  useEffect(() => {
    boxes.current[0]?.focus();
  }, []);
  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const type = (index, value) => {
    const typed = value.replace(/\D/g, "");
    const next = [...digits];
    if (!typed) next[index] = "";
    else typed.slice(0, next.length - index).split("").forEach((digit, offset) => (next[index + offset] = digit));
    setDigits(next);
    if (typed) boxes.current[Math.min(index + typed.length, next.length - 1)]?.focus();
  };

  const verify = async () => {
    const code = digits.join("");
    if (code.length !== registration.codeLength) return setError(`Please enter the complete ${registration.codeLength}-digit verification code.`);
    setError("");
    setBusy(true);
    const { ok, data } = await post("/api/register/email-verify", { registrationId: registration.registrationId, code });
    setBusy(false);
    if (!ok) return setError(data.message);
    return data.needsRoleChange ? setAskRole(true) : onVerified();
  };

  const resend = async () => {
    setBusy(true);
    const { ok, data } = await post("/api/register/email-code", values);
    setBusy(false);
    if (!ok) return setError(data.message || "Unable to resend the verification code. Please try again.");
    setDigits(Array(data.codeLength).fill(""));
    setError("");
    setSeconds(30);
    boxes.current[0]?.focus();
    return onResent(data);
  };

  const changeRole = async () => {
    setBusy(true);
    const { ok, data } = await post("/api/register/change-role", { registrationId: registration.registrationId });
    setBusy(false);
    setAskRole(false);
    return ok ? onVerified() : setError(data.message);
  };

  return (
    <div className={`${card} max-w-md text-center`}>
      <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-suitegreen/10 text-3xl text-suitegreen">
        <i className="fa-regular fa-envelope" aria-hidden="true" />
      </div>
      <h2 className="font-sans text-2xl font-bold">Verify your email</h2>
      <p className="mt-2 text-sm">We&apos;ve sent a verification code to:</p>
      <p className="mb-6 font-semibold break-all">{values.email}</p>
      <div className="mb-2 flex justify-center gap-2 sm:gap-3">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => (boxes.current[index] = element)}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Digit ${index + 1}`}
            value={digit}
            onChange={(event) => type(index, digit && event.target.value.length === 2 ? event.target.value.replace(digit, "") : event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") verify();
              if ((event.key === "Backspace" && !digit) || event.key === "ArrowLeft") boxes.current[index - 1]?.focus();
              if (event.key === "ArrowRight") boxes.current[index + 1]?.focus();
            }}
            className="h-14 w-12 rounded-xl border-2 border-gray-200 text-center text-lg font-bold outline-none focus:border-suitegreen"
          />
        ))}
      </div>
      <p role="alert" className="mb-4 min-h-[1em] text-xs text-red-500">
        {error}
      </p>
      <div className="mb-6 flex items-center justify-between text-sm">
        <span>{seconds > 0 ? <>Resend code in <b>00:{String(seconds).padStart(2, "0")}</b></> : null}</span>
        <button type="button" disabled={seconds > 0 || busy} onClick={resend} className="font-semibold text-suitegreen hover:underline disabled:text-suitemedgrey disabled:no-underline">
          Resend code
        </button>
      </div>
      <button type="button" disabled={busy} onClick={verify} className={`${primary} w-full`}>
        Verify Email
      </button>
      <button type="button" onClick={onChangeEmail} className="mt-4 text-sm font-medium hover:text-suitegreen">
        Change email
      </button>
      <p className="mt-4 text-xs text-suitemedgrey">We&apos;ll never share your email with anyone.</p>

      {askRole && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <p className="mb-2 font-semibold">This email belongs to a professional account.</p>
            <p className="mb-5 text-sm">To register a location it becomes a location owner account when your payment is complete. Your password stays the same. Do you want to change it?</p>
            <div className="flex gap-3">
              <button type="button" className="flex-1 rounded-xl border border-gray-300 py-2.5 text-sm font-semibold" onClick={() => setAskRole(false)}>
                No
              </button>
              <button type="button" disabled={busy} className={`${primary} flex-1`} onClick={changeRole}>
                Yes, change
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
