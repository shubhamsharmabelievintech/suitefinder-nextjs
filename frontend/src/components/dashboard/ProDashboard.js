"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { wpLink } from "@/utils/links";
import Followed from "./Followed";
import Inbox from "./Inbox";
import MySalons from "./MySalons";
import Preferences from "./Preferences";
import Profile from "./Profile";

// The professional dashboard (/edit-professional-profile) with the menu of the theme's sidebar. The tab names of the
// original addresses are understood.

const TABS = [
  { key: "message", label: "Inbox", icon: "fa-message", old: ["v-pills-account-msg"], view: Inbox },
  { key: "my-offers", label: "My Salons", icon: "fa-store", old: ["v-pills-offer-card"], view: MySalons },
  { key: "profile", label: "Profile", icon: "fa-user", old: ["v-pills-edit-prof"], view: Profile },
  { key: "preferences", label: "Preferences", icon: "fa-sliders", old: ["v-pills-preference-prof"], view: Preferences },
  { key: "save", label: "Followed", icon: "fa-circle-check", old: ["v-pills-save-content"], view: Followed },
];

const find = (name) => TABS.find((tab) => tab.key === name || tab.old.includes(name));
const address = (tab) => `/edit-professional-profile?tab=${tab.key}`;

export default function ProDashboard({ tab, locationId }) {
  const { user, ready, openLogin, logout } = useAuth();
  const active = find(tab) ?? TABS[0]; // as on WordPress, the inbox

  if (!ready) {
    return (
      <p className="px-4 py-16 text-center text-suitemedgrey" role="status">
        Loading...
      </p>
    );
  }
  if (!user) {
    return (
      <div className="px-4 py-16 text-center">
        <p className="mb-4 text-suitecharcoal">You must be logged in to edit your profile.</p>
        <button type="button" onClick={openLogin} className="rounded-md bg-suitegreen px-8 py-2 font-medium text-white">
          Login
        </button>
      </div>
    );
  }
  if (user.role !== "professional") {
    return (
      <p className="px-4 py-16 text-center text-suitecharcoal">
        This dashboard is for beauty professionals.{" "}
        <a href={wpLink("/")} className="text-suitegreen underline">
          Go to SuiteFinder
        </a>
      </p>
    );
  }

  const View = active.view;
  const item = (entry) => {
    const className = `flex items-center gap-1.5 rounded-md p-2 text-base font-semibold whitespace-nowrap hover:bg-suitegreen/10 hover:text-suitegreen ${
      entry.key === active.key ? "bg-suitegreen/10 text-suitegreen" : "text-suitemedgrey"
    }`;
    const content = (
      <>
        <i className={`fa-solid ${entry.icon} w-6 text-center`} aria-hidden="true" />
        {entry.label}
      </>
    );
    return (
      <Link href={address(entry)} className={className} aria-current={entry.key === active.key ? "page" : undefined}>
        {content}
      </Link>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 pb-24 lg:flex-row lg:items-start">
      <nav aria-label="Dashboard" className="lg:w-56 lg:shrink-0 lg:rounded-lg lg:border lg:border-gray-200 lg:p-3">
        <ul className="flex flex-wrap gap-1 lg:flex-col lg:gap-3">
          <li>
            <Link href="/" className="flex items-center gap-1.5 rounded-md p-2 text-base font-semibold text-suitemedgrey hover:text-suitegreen">
              <i className="fa-solid fa-magnifying-glass w-6 text-center" aria-hidden="true" />
              Search
            </Link>
          </li>
          {TABS.map((entry) => (
            <li key={entry.key}>{item(entry)}</li>
          ))}
          <li className="lg:mt-2">
            <button type="button" onClick={logout} className="w-full rounded-md bg-suitered/20 p-2 px-4 text-base font-bold whitespace-nowrap text-suitered">
              Logout
            </button>
          </li>
        </ul>
      </nav>
      <div className="min-w-0 flex-1">
        <h1 className="mb-4 font-sans text-2xl font-bold text-suitecharcoal">{active.label}</h1>
        <View key={`${active.key}|${locationId}`} locationId={locationId} />
      </div>
    </div>
  );
}
