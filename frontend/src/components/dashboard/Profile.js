"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/actions/Dialogs";
import { useAuth } from "@/components/auth/AuthProvider";
import { startPageLoader } from "@/components/common/SearchLoader";
import { dashboardRequest } from "./api";

// "Profile" tab: specialty, name and phone number (a new number is confirmed with a code), and deactivation.

const INPUT = "w-full rounded-md border border-gray-300 px-3 py-2 text-base text-suitecharcoal outline-none focus:border-suitegreen disabled:bg-gray-100";
const BUTTON = "rounded-md bg-suitegreen px-9 py-2 font-medium text-white disabled:opacity-60";

/** "(555) 010-2030" while typing, as on the theme. */
const masked = (value) => {
  const d = value.replace(/\D/g, "").slice(0, 10);
  if (d.length < 4) return d;
  return d.length < 7 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
};

function Row({ id, label, error, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-suitecharcoal">
        {label}
      </label>
      {children}
      {error && (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** "check" returns an error text, or "" when the code was right and the profile saved. */
function CodeDialog({ check, resend, onClose }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (!code) return;
    setError(await check(code));
  };
  return (
    <Modal label="Enter Mobile Verification Code" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3 p-6 text-center">
        <h2 className="font-sans text-lg font-semibold">Enter Mobile Verification Code</h2>
        <input inputMode="numeric" autoComplete="one-time-code" maxLength={4} aria-label="Verification code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} className={`${INPUT} text-center tracking-[0.5em]`} />
        <p className="min-h-4 text-xs text-red-600" role="alert">
          {error}
        </p>
        <button type="submit" className={BUTTON}>
          Verify
        </button>
        <button type="button" onClick={async () => setError(await resend())} className="text-sm text-suitegreen underline">
          Resend OTP
        </button>
      </form>
    </Modal>
  );
}

export default function Profile() {
  const { refresh } = useAuth();
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null); // the stored profile
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState("");
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const { data, error } = await dashboardRequest("dashboard/profile");
      if (error) return setErrors({ form: error });
      setSaved(data);
      setForm({ ...data, phone: masked(data.phone) });
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  if (!form) {
    return (
      <p className="text-suitemedgrey" role={errors.form ? "alert" : "status"}>
        {errors.form || "Loading..."}
      </p>
    );
  }

  const set = (name) => (value) => {
    setDone("");
    setForm((current) => ({ ...current, [name]: value }));
  };
  const phone = form.phone.replace(/\D/g, "");

  const save = async (verificationId) => {
    const { data, error, field } = await dashboardRequest("dashboard/profile", {
      firstName: form.firstName,
      lastName: form.lastName,
      phone,
      trade: form.trade,
      verificationId,
    });
    if (error) {
      setErrors({ [field || "form"]: error });
      return error;
    }
    setErrors({});
    setSaved(data);
    setForm({ ...data, phone: masked(data.phone) });
    setDone("Profile updated.");
    refresh(); // the header shows the name
    return "";
  };

  /** Sends a code and opens the popup that confirms it. */
  const confirmPhone = async () => {
    const sent = await dashboardRequest("dashboard/profile/phone-code", { phone });
    if (sent.error) return setErrors({ [sent.field || "form"]: sent.error });
    let verificationId = sent.data.verificationId;
    setErrors({});
    setDialog({
      type: "code",
      check: async (code) => {
        const verified = await dashboardRequest("auth/signup/verify", { verificationId, code });
        if (verified.error) return verified.error;
        const error = await save(verificationId);
        setDialog(null);
        return error;
      },
      resend: async () => {
        const again = await dashboardRequest("dashboard/profile/phone-code", { phone });
        if (!again.error) verificationId = again.data.verificationId;
        return again.error || "";
      },
    });
  };

  const submit = (event) => {
    event.preventDefault();
    setDone("");
    if (phone && phone.length !== 10) return setErrors({ phone: "Please enter a valid phone number." });
    return phone && phone !== saved.phone ? confirmPhone() : save();
  };

  const deactivate = async () => {
    const { error } = await dashboardRequest("dashboard/deactivate", {});
    setDialog(null);
    if (error) return setErrors({ form: error });
    startPageLoader();
    window.location.assign("/");
  };

  return (
    <section aria-label="Profile" className="mx-auto w-full max-w-xl">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-suitecharcoal">Specialty: </legend>
          <div className="flex flex-wrap gap-2">
            {form.trades.map((trade) => (
              <label key={trade.id} className="cursor-pointer">
                <input type="radio" name="trade" className="peer sr-only" checked={form.trade === trade.id} onChange={() => set("trade")(trade.id)} />
                <span className="block rounded-full border border-suitegreen px-4 py-1 text-sm text-suitegreen peer-checked:bg-suitegreen peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-suitegreen">{trade.name}</span>
              </label>
            ))}
          </div>
          {errors.trade && <p className="mt-1 text-xs text-red-600">{errors.trade}</p>}
        </fieldset>
        <Row id="first-name" label="First Name" error={errors.firstName}>
          <input id="first-name" className={INPUT} maxLength={60} autoComplete="given-name" value={form.firstName} onChange={(event) => set("firstName")(event.target.value)} />
        </Row>
        <Row id="last-name" label="Last Name" error={errors.lastName}>
          <input id="last-name" className={INPUT} maxLength={60} autoComplete="family-name" value={form.lastName} onChange={(event) => set("lastName")(event.target.value)} />
        </Row>
        <Row id="email" label="E-mail *">
          <input id="email" className={INPUT} value={form.email} disabled readOnly />
        </Row>
        <Row id="phone" label="Phone Number" error={errors.phone || errors.otp}>
          <input id="phone" className={INPUT} inputMode="tel" autoComplete="tel-national" value={form.phone} onChange={(event) => set("phone")(masked(event.target.value))} />
        </Row>
        {errors.form && (
          <p className="text-sm text-red-600" role="alert">
            {errors.form}
          </p>
        )}
        <p className="min-h-5 text-center text-sm text-suitegreen" role="status">
          {done}
        </p>
        <button type="submit" className={`${BUTTON} mx-auto`}>
          Update
        </button>
      </form>
      <div className="mt-6 flex justify-center">
        <button type="button" onClick={() => setDialog({ type: "deactivate" })} className="rounded-md bg-suitered/20 px-9 py-2 text-sm font-bold text-suitered">
          Deactivate
        </button>
      </div>

      {dialog?.type === "code" && <CodeDialog check={dialog.check} resend={dialog.resend} onClose={() => setDialog(null)} />}
      {dialog?.type === "deactivate" && (
        <Modal label="Are you sure?" onClose={() => setDialog(null)}>
          <div className="flex flex-col items-center gap-4 p-6 text-center">
            <h2 className="font-sans text-2xl font-semibold">Are you sure?</h2>
            <p className="text-lg text-suitecharcoal">Are you sure you want to deactivate your account?</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={deactivate} className="rounded-[5px] bg-[#3085d6] px-4 py-2 font-medium text-white">
                Yes, deactivate it!
              </button>
              <button type="button" onClick={() => setDialog(null)} className="rounded-[5px] bg-[#d33] px-4 py-2 font-medium text-white">
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
