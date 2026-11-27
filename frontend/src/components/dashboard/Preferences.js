"use client";

import { useEffect, useState } from "react";
import { dashboardRequest } from "./api";

// "Preferences" tab (new-template-parts/notification-preferences.php).

const GROUPS = [
  { name: "marketing", title: "Marketing emails", options: [["email", "E-mail"], ["none", "None"]] },
  { name: "account", title: "Notifications about your account", options: [["sms", "SMS"], ["email", "E-mail"], ["both", "Both"], ["none", "None"]] },
];

export default function Preferences() {
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState({ text: "", error: false });

  useEffect(() => {
    const timer = setTimeout(async () => {
      const { data, error } = await dashboardRequest("dashboard/preferences");
      if (error) setMessage({ text: error, error: true });
      else setForm(data);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  if (!form) {
    return (
      <p className="text-suitemedgrey" role={message.error ? "alert" : "status"}>
        {message.text || "Loading..."}
      </p>
    );
  }

  const save = async (event) => {
    event.preventDefault();
    const { data, error } = await dashboardRequest("dashboard/preferences", form);
    if (data) setForm(data);
    setMessage(error ? { text: error, error: true } : { text: "Changes saved successfully!", error: false });
  };

  return (
    <form onSubmit={save} className="max-w-2xl">
      <h2 className="rounded-md bg-[#C9DEE0]/15 px-2 py-3 font-sans text-[28px] font-semibold tracking-[0.5px] text-suitegreen">Notification Preferences</h2>
      <p className="my-4 px-2 text-base text-suitecharcoal">{"For the categories listed below, you can choose how you'd like to be reached."}</p>
      {GROUPS.map((group) => (
        <fieldset key={group.name} className="mt-6 px-2">
          <legend className="mb-3 text-lg font-medium text-suitecharcoal">{group.title}</legend>
          <div className="flex flex-wrap gap-5">
            {group.options.map(([value, label]) => (
              <label key={value} className="flex cursor-pointer items-center gap-2 text-base text-suitecharcoal">
                <input
                  type="radio"
                  name={group.name}
                  value={value}
                  checked={form[group.name] === value}
                  onChange={() => {
                    setForm((current) => ({ ...current, [group.name]: value }));
                    setMessage({ text: "", error: false });
                  }}
                  className="h-4 w-4 accent-suitegreen"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <button type="submit" className="mx-auto mt-6 block rounded-md bg-suitegreen px-8 py-2 font-medium text-white">
        Save Changes
      </button>
      <p className={`mt-2 min-h-5 text-center text-sm ${message.error ? "text-red-600" : "text-suitegreen"}`} role="status">
        {message.text}
      </p>
    </form>
  );
}
