"use client";

import { useEffect, useRef, useState } from "react";

// The popups of the location actions, with the texts of the theme.

const IMG = "/theme/actions";
const GREEN_BUTTON = "rounded-[5px] bg-suitegreen px-5 py-2 text-sm font-semibold text-white hover:opacity-80 disabled:opacity-60";

export function Modal({ label, onClose, className = "max-w-md", children }) {
  const box = useRef(null);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  useEffect(() => {
    // runs before the Escape handler of the side panel behind the popup
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[9000] overflow-y-auto overscroll-contain" role="dialog" aria-modal="true" aria-label={label}>
      <div className="flex min-h-full items-center justify-center p-3">
        <div className="fixed inset-0 bg-black/60" onClick={onClose} />
        <div ref={box} tabIndex={-1} className={`relative w-full overflow-hidden rounded-lg bg-white text-left shadow-xl outline-none ${className}`}>
          {children}
        </div>
      </div>
    </div>
  );
}

const Close = ({ onClick, className = "text-suitemedgrey" }) => (
  <button type="button" onClick={onClick} className={`shrink-0 text-2xl leading-none ${className}`} aria-label="Close">
    <i className="fa-solid fa-xmark" aria-hidden="true" />
  </button>
);

/** Warnings and confirmations ("you are not a professional user!", "Your message has been sent..."). */
export function Alert({ icon = "warning", text, confirm = "OK", cancel, onCancel, onClose }) {
  return (
    <Modal label={text} onClose={onClose}>
      <div className="flex flex-col items-center gap-5 px-6 py-7 text-center">
        <span className={`flex h-20 w-20 items-center justify-center rounded-full border-4 text-4xl ${icon === "success" ? "border-suitegreen/30 text-suitegreen" : "border-amber-200 text-amber-400"}`}>
          <i className={`fa-solid ${icon === "success" ? "fa-check" : "fa-exclamation"}`} aria-hidden="true" />
        </span>
        <p className="text-xl text-suitecharcoal">{text}</p>
        <div className="flex gap-3">
          <button type="button" className={GREEN_BUTTON} onClick={onClose}>
            {confirm}
          </button>
          {cancel && (
            <button type="button" className={GREEN_BUTTON} onClick={onCancel}>
              {cancel}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function UnclaimedNotice({ onSend, onClose }) {
  return (
    <Modal label="Unclaimed Location" onClose={onClose} className="max-w-xl">
      <div className="px-4 pt-4">
        <h2 className="mb-4 text-lg font-semibold">Unclaimed Location</h2>
        <p className="mb-6 text-sm text-gray-600">
          This location has not joined SuiteFinder yet. Click to send your request to the location and we will do our best to connect you with them but cannot guarantee a response.
        </p>
      </div>
      <div className="flex flex-wrap justify-end gap-2.5 bg-suitelightgray/40 px-5 py-2">
        <button type="button" className="rounded bg-gray-200 px-4 py-2 text-xs text-gray-700 hover:bg-gray-300" onClick={onClose}>
          I Understand, Take Me Back
        </button>
        <button type="button" className="rounded bg-suitegreen px-4 py-2 text-xs text-white hover:opacity-70" onClick={onSend}>
          Send Request
        </button>
      </div>
    </Modal>
  );
}

/** "send" returns an error text, or "" when the message has gone. */
export function MessageDialog({ send, onClose }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!message.trim()) return setError("Please write the message");
    setError("");
    setBusy(true);
    setError(await send(message));
    setBusy(false);
  };

  return (
    <Modal label="Type your message below" onClose={onClose} className="max-w-lg">
      <form onSubmit={submit} className="p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-sans text-lg font-semibold text-suitecharcoal">Type your message below</h2>
          <Close onClick={onClose} />
        </div>
        <textarea
          placeholder="write something"
          aria-label="Message"
          maxLength={5000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          className="h-32 w-full rounded border border-gray-300 p-3 text-sm outline-none focus:border-suitegreen"
        />
        <p className="min-h-4 text-xs text-red-600" role="alert">
          {error}
        </p>
        <button type="submit" disabled={busy} className={`${GREEN_BUTTON} mt-2 w-full text-lg`}>
          Send
        </button>
      </form>
    </Modal>
  );
}

/** The next 14 days. */
function tourDays() {
  const pad = (value) => String(value).padStart(2, "0");
  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index + 1);
    return {
      value: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
      month: date.toLocaleDateString("en-US", { month: "long" }),
      day: pad(date.getDate()),
      weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
    };
  });
}

/** "send" returns an error text, or "" when the request has gone. */
export function TourDialog({ name, send, onClose }) {
  const [days] = useState(tourDays);
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const slider = useRef(null);
  const slide = (direction) => slider.current?.scrollBy({ left: direction * slider.current.clientWidth * 0.8, behavior: "smooth" });

  const submit = async (event) => {
    event.preventDefault();
    if (!selected.length) return setError("Please select the dates!");
    setError("");
    setBusy(true);
    setError(await send(selected));
    setBusy(false);
  };
  const arrow = "shrink-0 px-1 text-2xl text-suitegreen";

  return (
    <Modal label={`Request a tour at ${name}`} onClose={onClose} className="max-w-3xl">
      <div className="flex items-start justify-between gap-3 bg-suitegreen px-4 py-3 text-white">
        <div>
          <p className="text-[17px] font-medium">REQUEST A TOUR AT </p>
          <h2 className="font-sans text-[23px] font-medium text-white">{name}</h2>
        </div>
        <Close onClick={onClose} className="text-white" />
      </div>
      <form onSubmit={submit} className="p-4">
        <h3 className="font-sans text-lg font-semibold text-black">Request tour dates: </h3>
        <p className="text-sm text-suitecharcoal">Select dates you prefer. We recommend selecting multiple dates, since availability is not guaranteed.</p>
        <div className="flex items-center">
          <button type="button" className={arrow} onClick={() => slide(-1)} aria-label="Earlier dates">
            <i className="fa-solid fa-caret-left" aria-hidden="true" />
          </button>
          <div ref={slider} className="flex flex-1 snap-x gap-2.5 overflow-x-auto px-1 py-5 [scrollbar-width:none]">
            {days.map((day) => (
              <label key={day.value} className="shrink-0 basis-[calc((100%-1.25rem)/3)] cursor-pointer snap-start transition-transform hover:-translate-y-2 sm:basis-[calc((100%-3.125rem)/6)]">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  value={day.value}
                  checked={selected.includes(day.value)}
                  onChange={() => setSelected((current) => (current.includes(day.value) ? current.filter((item) => item !== day.value) : [...current, day.value]))}
                />
                <span className="flex flex-col items-center rounded-[5px] p-2.5 text-suitegreen uppercase shadow-[0_3px_6px_rgb(0_0_0/0.12)] peer-checked:bg-suitegreen peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-suitegreen">
                  <span className="text-[10px] leading-5">{day.month}</span>
                  <span className="text-[26px] leading-[34px] font-semibold">{day.day}</span>
                  <span className="text-[10px] leading-5">{day.weekday}</span>
                </span>
              </label>
            ))}
          </div>
          <button type="button" className={arrow} onClick={() => slide(1)} aria-label="Later dates">
            <i className="fa-solid fa-caret-right" aria-hidden="true" />
          </button>
        </div>
        <p className="min-h-5 text-sm text-red-600" role="alert">
          {error}
        </p>
        <div className="text-center">
          <button type="submit" disabled={busy} className={`${GREEN_BUTTON} uppercase`}>
            submit my tour request
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function TourSuccess({ onClose }) {
  return (
    <Modal label="Tour requested" onClose={onClose}>
      <div className="p-7 text-center">
        <img src={`${IMG}/checked-animation.gif`} alt="" className="mx-auto w-32" />
        <p className="mt-5 text-base leading-6 text-suitecharcoal">
          <b>Congratulations!</b> You’ve taken a huge step towards finding your next salon suite! Look for a call or text soon from the owner to schedule your tour.
        </p>
        <button type="button" className={`${GREEN_BUTTON} mt-5 w-full text-lg`} onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}

/** The options behind the "More" button of the mobile location page. */
export function MoreOptions({ viewer, onPick, onClose }) {
  const items = [
    { kind: "offer", icon: "request-pricing.svg", label: viewer?.pricingRequested ? "Pricing Requested" : "Request pricing & availability", done: viewer?.pricingRequested },
    { kind: "message", icon: "send-dm.svg", label: "Send DM" },
    { kind: "tour", icon: "tour-bolt.svg", label: viewer?.tourRequested ? "Tour Requested" : "Book Tour", done: viewer?.tourRequested },
  ];
  return (
    <Modal label="More options" onClose={onClose}>
      <div className="py-6">
        <h2 className="px-6 font-sans text-xs font-extrabold tracking-wide text-suitemedgrey uppercase">MORE SUITEFINDER PRO OPTIONS</h2>
        <ul className="mt-2">
          {items.map((item) => (
            <li key={item.kind}>
              <button type="button" onClick={() => onPick(item.kind)} className="flex w-full items-center gap-3 border-b border-suitemedgrey/40 px-6 py-4 text-left text-sm font-medium text-suitecharcoal capitalize last:border-b-0">
                {item.done ? <i className="fa-solid fa-check w-6 text-suitegreen" aria-hidden="true" /> : <img src={`${IMG}/${item.icon}`} alt="" className="w-6" />}
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
