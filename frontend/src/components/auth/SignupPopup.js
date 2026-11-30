"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import GoogleButton from "./GoogleButton";
import MarketPicker from "@/components/home/MarketPicker";
import MobileSpaceOptions from "@/components/home/MobileSpaceOptions";
import MarketProvider, { useMarket } from "@/components/home/MarketProvider";
import { SpacePills, SpecialtySelect } from "@/components/home/Hero";
import { startPageLoader, startSearchLoader, withLoader } from "@/components/common/SearchLoader";

// The professional signup popup of the theme (prof-signup-flow):
// search -> sign in with Google -> complete your profile -> verify the mobile number.

const button =
  "block w-full rounded-md border border-suitegreen bg-suitegreen px-5 py-2 text-center text-lg font-medium text-white uppercase shadow-md hover:opacity-75 disabled:cursor-wait disabled:opacity-60";
const heading = "font-sans text-sm font-bold text-suitegreen uppercase lg:text-xl";
const GENERIC = "Something went wrong!! Please try again!";

async function post(url, body) {
  try {
    const response = await withLoader(fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    return { ok: response.ok, data: await response.json() };
  } catch {
    return { ok: false, data: { message: GENERIC } };
  }
}

/** Step one: the search. Searching opens the listing again, where the popup continues with Google. */
function SearchStep({ onLogin }) {
  const { market } = useMarket();
  const router = useRouter();
  const [options, setOptions] = useState({ spaceTerms: [], specialties: [] });
  const [selected, setSelected] = useState(["chairs", "daily", "long-term", "suites"]);
  const [specialty, setSpecialty] = useState("");
  const [errors, setErrors] = useState({});
  const toggle = (slug) => setSelected((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]));

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/pages/home", { signal: controller.signal })
      .then((response) => response.json())
      .then(({ data }) => data && setOptions({ spaceTerms: data.spaceTerms ?? [], specialties: data.specialties ?? [] }))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const search = () => {
    const next = { spaces: selected.length === 0, specialty: !specialty };
    setErrors(next);
    if (next.spaces || next.specialty || !market) return;
    const query = new URLSearchParams({
      market_name: market.market,
      zip_code: String(market.zip),
      location_space_terms: JSON.stringify(selected),
      specialityTermName: specialty,
    });
    startSearchLoader();
    router.push(`/${market.slug}?${query}`);
  };

  return (
    <div className="space-y-4">
      <div className="mt-2 space-y-2 text-center">
        <h2 className="font-sans text-sm font-bold tracking-[2px] text-suitemedgrey uppercase lg:text-xl">Welcome to</h2>
        <img src="/theme/signup/logo-new.png" alt="Suitefinder logo" className="m-auto w-32" />
        <p className="text-sm text-suitemedgrey lg:text-xl">Let&rsquo;s find your dream salon.</p>
      </div>
      <div className="mx-auto flex w-full flex-col gap-4 sm:w-[75%]">
        <div>
          <span className="mb-1 block text-xs font-medium text-suitegreen">ZIP CODE</span>
          <MarketPicker />
        </div>
        <div>
          <div className="max-md:hidden">
            <SpacePills terms={options.spaceTerms} selected={selected} toggle={toggle} />
          </div>
          <MobileSpaceOptions terms={options.spaceTerms} selected={selected} toggle={toggle} />
          {errors.spaces && selected.length === 0 && <p className="mt-1 text-[10px] text-red-600">Please select at least one option</p>}
        </div>
        <div>
          <div className="flex">
            <SpecialtySelect options={options.specialties} value={specialty} onChange={setSpecialty} />
          </div>
          {errors.specialty && !specialty && <p className="mt-1 text-[10px] text-red-600">Please select the option</p>}
        </div>
        <button type="button" className={button} onClick={search}>
          Search now
        </button>
      </div>
      <p className="!mt-8 text-center text-sm text-suitecharcoal">
        Already have an account?{" "}
        <button type="button" className="text-suitegreen underline hover:opacity-75" onClick={onLogin}>
          Login
        </button>
      </p>
    </div>
  );
}

/** Step three: sign in with Google. */
function GoogleStep({ marketName, zip }) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <img src="/theme/signup/google-logo.png" alt="" className="w-6" />
        <span>Sign in with Google</span>
      </div>
      <div className="flex items-center gap-1">
        <div className="flex-[60%]">
          <span className="block text-xl text-suitecharcoal">Sign in with your Google Account to continue</span>
          <span className="inline-block text-sm text-suitemedgrey">No more passwords to remember. Signing in is fast, simple and secure.</span>
        </div>
        <div className="flex-[40%]">
          <img src="/theme/signup/google-logo.png" alt="Google Logo" className="m-auto w-full lg:w-1/2" />
        </div>
      </div>
      <GoogleButton market={marketName} zip={zip} />
    </div>
  );
}

const dashed = (value) => {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join("-");
};

function ProfileInput({ id, label, error, className = "", ...rest }) {
  return (
    <label htmlFor={id} className={`relative flex flex-col ${className}`}>
      <span className="absolute -top-2 left-4 bg-white px-0.5 text-xs font-medium text-suitemedgrey">{label}</span>
      <input id={id} className="h-12 w-full rounded-sm border border-suitemedgrey px-4 text-base outline-none hover:border-suitegreen focus:border-suitegreen" aria-invalid={Boolean(error)} {...rest} />
      {error && <span className="mt-1 text-xs text-red-500">{error}</span>}
    </label>
  );
}

/** Steps four and five: name and mobile number, then the code. */
function ProfileSteps() {
  const { user } = useAuth();
  const [values, setValues] = useState({ firstName: user.firstName, lastName: user.lastName, phone: "" });
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(null); // { verificationId, codeLength } once the code is on its way
  const [digits, setDigits] = useState([]);
  const [otpError, setOtpError] = useState("");
  const [busy, setBusy] = useState(false);
  const boxes = useRef([]);
  const set = (name) => (event) => setValues((current) => ({ ...current, [name]: name === "phone" ? dashed(event.target.value) : event.target.value.replace(/[^\p{L} .'-]/gu, "") }));

  const sendCode = async () => {
    const next = {};
    if (values.firstName.trim().length < 2) next.firstName = "Please enter at least 2 characters.";
    if (values.lastName.trim().length < 2) next.lastName = "Please enter at least 2 characters.";
    if (values.phone.length !== 12) next.phone = "Please enter a valid phone number.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    const { ok, data } = await post("/api/auth/profile/code", values);
    setBusy(false);
    if (!ok) return setErrors({ [data.field || "phone"]: data.message });
    setDigits(Array(data.codeLength).fill(""));
    setOtpError("");
    setSent(data);
  };

  useEffect(() => {
    if (sent) boxes.current[0]?.focus();
  }, [sent]);

  const verify = async (code) => {
    setBusy(true);
    const { ok, data } = await post("/api/auth/profile/verify", { verificationId: sent.verificationId, code });
    if (ok) {
      startPageLoader();
      return window.location.reload();
    }
    setBusy(false);
    return setOtpError(data.message || GENERIC);
  };

  /** One digit per box; a pasted or suggested code fills them all. Complete codes are checked at once. */
  const type = (index, value) => {
    const typed = value.replace(/\D/g, "");
    const next = [...digits];
    if (!typed) next[index] = "";
    else typed.slice(0, next.length - index).split("").forEach((digit, offset) => (next[index + offset] = digit));
    setDigits(next);
    setOtpError("");
    if (typed) boxes.current[Math.min(index + typed.length, next.length - 1)]?.focus();
    if (next.every(Boolean) && !busy) verify(next.join(""));
  };

  if (sent) {
    return (
      <div>
        <div className="mt-2 space-y-4 text-center">
          <h2 className={heading}>Verify your mobile number</h2>
          <p className="text-sm text-suitemedgrey">Check your messages and enter the code below</p>
        </div>
        <fieldset className="mt-3 flex justify-center gap-1" disabled={busy}>
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(element) => (boxes.current[index] = element)}
              type="tel"
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label={`Digit ${index + 1}`}
              value={digit}
              onChange={(event) => type(index, digit && event.target.value.length === 2 ? event.target.value.replace(digit, "") : event.target.value)}
              onKeyDown={(event) => event.key === "Backspace" && !digit && boxes.current[index - 1]?.focus()}
              className="h-10 w-10 rounded p-1 text-center text-2xl font-medium text-suitegreen ring-1 ring-suitemedgrey outline-none ring-inset focus:ring-2 focus:ring-suitegreen"
            />
          ))}
        </fieldset>
        {otpError && (
          <p role="alert" className="mt-2 text-center text-xs text-red-500">
            {otpError}
          </p>
        )}
        <div className="mt-5 flex justify-between gap-4 px-6 text-sm text-suitegreen">
          <button type="button" onClick={() => setSent(null)}>
            <i className="fa-solid fa-chevron-left" aria-hidden="true" /> Back
          </button>
          <button type="button" disabled={busy} onClick={sendCode}>
            Re-send code
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        sendCode();
      }}
    >
      <h2 className={`mt-2 text-center ${heading}`}>Complete your profile</h2>
      <div className="mt-6 grid grid-cols-2 gap-x-2 gap-y-4">
        <ProfileInput id="signup-first" label="FIRST NAME" placeholder="First Name" autoComplete="given-name" maxLength={60} value={values.firstName} onChange={set("firstName")} error={errors.firstName} />
        <ProfileInput id="signup-last" label="LAST NAME" placeholder="Last Name" autoComplete="family-name" maxLength={60} value={values.lastName} onChange={set("lastName")} error={errors.lastName} />
        <ProfileInput id="signup-phone" label="MOBILE NUMBER" type="tel" placeholder="000-000-0000" autoComplete="tel-national" value={values.phone} onChange={set("phone")} error={errors.phone} className="col-span-2" />
      </div>
      <p className="mt-4 mb-2 text-sm text-suitemedgrey">
        <span className="block font-extrabold text-suitegreen">Why do we ask for your mobile number?</span>
        We use SMS to notify you when you receive responses from locations you contact. Disable these notifications at any time in Preferences.
      </p>
      <button type="submit" className={`${button} mt-5`} disabled={busy}>
        Continue
      </button>
      <p className="mt-2 text-xs text-suitemedgrey">
        By providing your mobile number and selecting &apos;Continue&apos; you consent to SuiteFinder and our salon partners sending you promotional text messages regarding
        salon rentals at the number provided, using an automatic telephone dialing system. Message frequency varies. Message and data rates may apply.
      </p>
    </form>
  );
}

/** A logged-in professional sees the profile steps; a visitor sees the search or, after searching, Google. */
export default function SignupPopup({ searched = false, marketName = "", zip = "", onClose }) {
  const { user, openLogin } = useAuth();

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[9998] overflow-y-auto overscroll-contain" role="dialog" aria-modal="true" aria-label="Sign up">
      <div className="flex min-h-full items-end justify-center sm:items-center sm:p-4">
        <div className="fixed inset-0 bg-gray-500/75" />
        <div className="relative w-full rounded-t-lg bg-white px-4 pt-5 pb-6 text-left shadow-xl sm:my-2 sm:max-w-2xl sm:rounded-lg sm:p-6">
          {onClose && (
            <button type="button" onClick={onClose} className="absolute top-2 right-4 text-xl text-suitegreen" aria-label="Close">
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          )}
          {user ? (
            <ProfileSteps />
          ) : searched ? (
            <GoogleStep marketName={marketName} zip={zip} />
          ) : (
            <MarketProvider>
              <SearchStep onLogin={openLogin} />
            </MarketProvider>
          )}
        </div>
      </div>
    </div>
  );
}
