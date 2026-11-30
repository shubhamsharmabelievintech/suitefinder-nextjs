"use client";

import { useEffect, useRef, useState } from "react";
import { BackButton, card, Field, inputClass, money, post, primary } from "./shared";
import { priceOf } from "./ReviewStep";
import TermsDialog from "./TermsDialog";
import { startPageLoader } from "@/components/common/SearchLoader";

// Step six: card and billing address. The card fields belong to Stripe (Stripe.js): the number never reaches this
// website, only the ID of the payment method does.

const STRIPE_SCRIPT = "https://js.stripe.com/v3/";
const STATES = "AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming"
  .split(",")
  .map((entry) => entry.split(":"));
const CARD_FIELDS = [
  ["cardNumber", "Card Number", "1234 5678 9012 3456"],
  ["cardExpiry", "Expiry (MM / YY)", "MM / YY"],
  ["cardCvc", "CVV", "123"],
];

let loading;
function loadStripe() {
  loading ??= new Promise((resolve, reject) => {
    if (window.Stripe) return resolve(window.Stripe);
    const script = document.createElement("script");
    script.src = STRIPE_SCRIPT;
    script.onload = () => resolve(window.Stripe);
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("load"));
    };
    return document.head.appendChild(script);
  });
  return loading;
}

export default function PaymentStep({ options, choice, buyer, locationId, onBack, onFail }) {
  const { publishableKey, ready } = options.payment;
  const price = priceOf(options.plans, choice);
  const [values, setValues] = useState({ name: buyer.name, address: "", address2: "", city: "", state: "", zip: "" });
  const [errors, setErrors] = useState({});
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const stripe = useRef(null);
  const elements = useRef({});
  const mounts = useRef({});
  const set = (name) => (event) => {
    const value = name === "zip" ? event.target.value.replace(/\D/g, "").slice(0, 5) : event.target.value;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
  };

  useEffect(() => {
    if (!ready) return undefined;
    let active = true;
    const made = [];
    loadStripe()
      .then((Stripe) => {
        if (!active) return;
        stripe.current = Stripe(publishableKey);
        const group = stripe.current.elements();
        for (const [type, , placeholder] of CARD_FIELDS) {
          const element = group.create(type, { placeholder, style: { base: { fontSize: "14px", color: "#444444" } } });
          element.mount(mounts.current[type]);
          element.on("change", (event) => setErrors((current) => ({ ...current, [type]: event.error?.message ?? "" })));
          elements.current[type] = element;
          made.push(element);
        }
        setLoaded(true);
      })
      .catch(() => active && setErrors({ cardNumber: "Payment library failed to load. Please refresh and try again." }));
    return () => {
      active = false;
      made.forEach((element) => element.destroy());
    };
  }, [ready, publishableKey]);

  const check = () => {
    const next = {};
    if (!values.name.trim()) next.name = "Please enter the name on the card.";
    for (const [field, message] of [["address", "Please add the address."], ["city", "Please add the city."], ["state", "Please add the state."], ["zip", "Please add the ZIP code."]]) {
      if (!values[field].trim()) next[field] = message;
    }
    setErrors(next);
    if (!Object.keys(next).length) setTerms(true);
  };

  const fail = (field, message) => {
    setBusy(false);
    setErrors({ [field]: message });
  };

  const pay = async () => {
    setTerms(false);
    setBusy(true);
    const made = await stripe.current.createPaymentMethod({
      type: "card",
      card: elements.current.cardNumber,
      billing_details: { name: values.name, address: { line1: values.address, line2: values.address2 || undefined, city: values.city, state: values.state, postal_code: values.zip, country: "US" } },
    });
    if (made.error) return fail("cardNumber", made.error.message);
    const started = await post("/api/register/checkout", {
      ...buyer.credentials,
      locationId,
      plan: choice.plan,
      interval: choice.interval,
      paymentMethodId: made.paymentMethod.id,
      billing: values,
      acceptTerms: true,
    });
    if (!started.ok) {
      if (started.data.field === "location" || started.data.field === "account") {
        setBusy(false);
        return onFail(started.data.field, started.data.message);
      }
      return fail(["name", "address", "city", "state", "zip"].includes(started.data.field) ? started.data.field : "cardNumber", started.data.message);
    }
    if (started.data.clientSecret) {
      const confirmed = await stripe.current.confirmCardPayment(started.data.clientSecret, { payment_method: made.paymentMethod.id });
      if (confirmed.error) return fail("cardNumber", confirmed.error.message || "Your payment has been declined.");
    }
    const done = await post("/api/register/confirm", { claimId: started.data.claimId });
    if (!done.ok) return fail("cardNumber", done.data.message);
    startPageLoader();
    window.location.assign(`/payment-successful?claim=location&location=${encodeURIComponent(done.data.locationUrl.split("/").pop())}`);
    return undefined;
  };

  const label = `${choice.plan === "free" ? "Basic (one-time)" : `${choice.plan === "fave" ? "Premium" : "Upgraded"} (${choice.interval === "monthly" ? "monthly" : "annual"})`}`;
  const input = (name, title, placeholder, extra = {}) => (
    <Field id={`pay-${name}`} label={title} error={errors[name]} required={name !== "address2"}>
      <input id={`pay-${name}`} className={inputClass(errors[name])} placeholder={placeholder} value={values[name]} onChange={set(name)} maxLength={100} {...extra} />
    </Field>
  );

  return (
    <div className="mx-auto grid max-w-[900px] grid-cols-1 items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
      <div className={card}>
        <h2 className="font-sans text-2xl font-bold">Payment details</h2>
        <p className="mt-2 mb-6 text-sm">Enter your card information to complete your upgrade.</p>
        <div className="mb-6 flex flex-wrap items-center gap-2.5">
          {[["disc.png", "Discover"], ["visa.png", "Visa"], ["mastercard.png", "Mastercard"], ["american.png", "American Express"]].map(([file, name]) => (
            <img key={file} src={`/theme/register/${file}`} alt={name} className="h-7 w-[42px] object-contain" />
          ))}
        </div>
        {!ready && (
          <p role="status" className="mb-6 rounded-xl border border-suitegolden bg-suitegolden/10 p-4 text-sm">
            Payment is not set up yet. Add the Stripe keys to accept payments.
          </p>
        )}
        <form noValidate onSubmit={(event) => event.preventDefault()} className="space-y-1">
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            {CARD_FIELDS.map(([type, title]) => (
              <div key={type} className={type === "cardNumber" ? "sm:col-span-2" : ""}>
                <Field id={`pay-${type}`} label={title} error={errors[type]}>
                  <div ref={(element) => (mounts.current[type] = element)} id={`pay-${type}`} className={`min-h-[42px] rounded-xl border bg-white px-4 py-3 ${errors[type] ? "border-red-500" : "border-gray-500"}`} />
                </Field>
              </div>
            ))}
          </div>
          {input("name", "Name on Card", "John Doe", { autoComplete: "cc-name" })}
          <h3 className="border-t border-gray-200 pt-3 pb-2 font-sans text-sm font-semibold">Billing Address</h3>
          {input("address", "Address", "123 Main Street", { autoComplete: "address-line1" })}
          {input("address2", "Billing Address (Apt / Suite)", "Suite 200 (optional)", { autoComplete: "address-line2" })}
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-3">
            {input("city", "City", "City", { autoComplete: "address-level2" })}
            <Field id="pay-state" label="State" error={errors.state}>
              <select id="pay-state" className={inputClass(errors.state)} value={values.state} onChange={set("state")} autoComplete="address-level1">
                <option value="">Select a state</option>
                {STATES.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            {input("zip", "ZIP Code", "ZIP Code", { autoComplete: "postal-code", inputMode: "numeric" })}
          </div>
        </form>
        <div className="mt-8">
          <BackButton onClick={onBack} label="Back to Review" />
        </div>
      </div>
      <aside className="rounded-2xl border border-gray-200 bg-white p-6 lg:sticky lg:top-24">
        <h3 className="mb-5 font-sans text-base font-bold">Order Summary</h3>
        <div className="mb-4 space-y-2.5 text-sm">
          {[
            [label, money(price)],
            ["Discount", "-$0.00"],
            ["Tax", "$0.00"],
          ].map(([name, value]) => (
            <div key={name} className="flex justify-between">
              <span>{name}</span>
              <span className="font-semibold">{value}</span>
            </div>
          ))}
        </div>
        <div className="my-4 h-px bg-gray-200" />
        <div className="mb-6 flex justify-between text-base font-bold">
          <span>Total</span>
          <span className="text-suitedarkgreen">{money(price)}</span>
        </div>
        <button type="button" className={`${primary} mb-5 w-full`} disabled={!ready || !loaded || busy} onClick={check}>
          <i className="fa-solid fa-lock mr-2" aria-hidden="true" />
          Pay Securely {money(price)}
        </button>
        <div className="flex flex-wrap gap-2 text-[11px]">
          {["Secure payment", "PCI compliant", "SSL encrypted"].map((name) => (
            <span key={name} className="rounded-full bg-suitelightgrey px-2.5 py-1">
              {name}
            </span>
          ))}
        </div>
      </aside>
      {terms && <TermsDialog onCancel={() => setTerms(false)} onAgree={pay} />}
      {busy && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 p-4" role="alert">
          <div className="max-w-md rounded-2xl bg-white p-8 text-center">
            <i className="fa-solid fa-spinner fa-spin mb-4 text-3xl text-suitegreen" aria-hidden="true" />
            <p className="mb-2 text-xl font-semibold">Please wait a moment.</p>
            <p className="text-sm">Your payment is in progress and may take up to a minute. Please don&apos;t close or leave this page until confirmation appears.</p>
          </div>
        </div>
      )}
    </div>
  );
}
