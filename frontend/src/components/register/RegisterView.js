"use client";

import { useEffect, useState } from "react";
import { DetailsStep, VerifyStep } from "./AccountSteps";
import LocationStep from "./LocationStep";
import PlanStep from "./PlanStep";
import ReviewStep from "./ReviewStep";
import PaymentStep from "./PaymentStep";
import "./register.css";

// Location registration, following the theme's "New Register Page":
// Account -> Verify Email -> Location -> Plan -> Review -> Payment.
// A logged-in location owner starts at the location.

const STEPS = [
  ["details", "Account"],
  ["verify", "Verify Email"],
  ["location", "Location"],
  ["plan", "Plan"],
  ["review", "Review"],
  ["payment", "Payment"],
];

function Progress({ steps, current }) {
  const at = steps.findIndex(([key]) => key === current);
  return (
    <ol className="flex w-full max-w-xl items-start justify-center">
      {steps.map(([key, label], index) => (
        <li key={key} aria-current={index === at ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5">
          {index > 0 && <span className="absolute top-[13px] right-[calc(50%+16px)] h-0.5 w-[calc(100%-32px)] bg-suitegolden" aria-hidden="true" />}
          <span className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-semibold ${index < at ? "border-suitegreen bg-suitegreen text-white" : index === at ? "border-suitegreen bg-white" : "border-gray-200 bg-white"}`}>
            {index < at ? <i className="fa-solid fa-check" aria-hidden="true" /> : index + 1}
          </span>
          <span className="text-center text-[10px] leading-tight font-medium md:text-xs">{label}</span>
        </li>
      ))}
    </ol>
  );
}

export default function RegisterView({ preselected }) {
  const [options, setOptions] = useState(null);
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState("details");
  const [values, setValues] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", confirm: "", smsConsent: false });
  const [registration, setRegistration] = useState(null);
  const [location, setLocation] = useState(null);
  const [intervals, setIntervals] = useState({ standard: "annually", fave: "annually" });
  const [choice, setChoice] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const read = async (url) => {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        return response.json();
      };
      try {
        const data = await read("/api/register/options");
        if (data.viewer?.role === "brand") return window.location.replace("/");
        if (preselected) {
          const { results } = await read(`/api/register/locations?id=${preselected}`);
          setLocation(results[0] ?? null);
          if (!results[0]) setNotice("Your location is already claimed!");
        }
        setOptions(data);
        if (data.viewer?.role === "location") setStep("location");
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
      return undefined;
    }
    load();
    return () => controller.abort();
  }, [preselected]);

  const go = (next) => {
    setNotice("");
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (failed) return <p className="px-4 py-24 text-center">Registration is not available at the moment. Please try again later.</p>;
  if (!options) {
    return (
      <p className="px-4 py-24 text-center" role="status">
        <i className="fa-solid fa-spinner fa-spin mr-2 text-suitegreen" aria-hidden="true" /> Loading...
      </p>
    );
  }

  const owner = options.viewer?.role === "location";
  const steps = owner ? STEPS.slice(2) : STEPS;
  const buyer = owner
    ? { name: `${options.viewer.firstName} ${options.viewer.lastName}`.trim(), credentials: {} }
    : { name: `${values.firstName} ${values.lastName}`.trim(), credentials: { registrationId: registration?.registrationId } };
  const choose = (plan, interval) => setChoice({ plan, interval: interval ?? intervals[plan] ?? "annually" });

  return (
    <div className="sf-register">
      <div className="border-b border-gray-200 bg-white px-4 py-5">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 lg:flex-row lg:gap-8">
          <h1 className="font-sans text-xl md:text-2xl">Let&apos;s get started with your profile details.</h1>
          <Progress steps={steps} current={step} />
        </div>
      </div>
      <div className="px-4 py-10 sm:px-6">
        {location && ["plan", "review", "payment"].includes(step) && <p className="mb-6 text-center text-sm font-semibold text-suitegreen">{location.title}</p>}
        {notice && (
          <p role="alert" className="mx-auto mb-6 max-w-2xl rounded-xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-600">
            {notice}
          </p>
        )}
        {step === "details" && (
          <DetailsStep
            values={values}
            setValues={setValues}
            onSent={(data) => {
              setRegistration(data);
              go("verify");
            }}
          />
        )}
        {step === "verify" && <VerifyStep values={values} registration={registration} onResent={setRegistration} onVerified={() => go("location")} onChangeEmail={() => go("details")} />}
        {step === "location" && <LocationStep selected={location} onSelect={setLocation} onBack={owner ? null : () => go("details")} onContinue={() => go("plan")} />}
        {step === "plan" && (
          <PlanStep
            plans={options.plans}
            intervals={intervals}
            onInterval={(plan, value) => setIntervals((current) => ({ ...current, [plan]: value }))}
            onSelect={(plan) => {
              choose(plan);
              go("review");
            }}
            onBack={() => go("location")}
          />
        )}
        {step === "review" && <ReviewStep plans={options.plans} choice={choice} onChoose={choose} onBack={() => go("plan")} onContinue={() => go("payment")} />}
        {step === "payment" && (
          <PaymentStep
            options={options}
            choice={choice}
            buyer={buyer}
            locationId={location.id}
            onBack={() => go("review")}
            onFail={(field, message) => {
              // the location was taken meanwhile, or the e-mail has to be verified again
              if (field === "location") setLocation(null);
              go(field === "location" ? "location" : "details");
              setNotice(message);
            }}
          />
        )}
      </div>
    </div>
  );
}
