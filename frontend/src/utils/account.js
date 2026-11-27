import { wpLink } from "./links";

// Menus of the logged-in header and mobile navigation (profile-dropdown.php, header.php,
// mobile-bottom-fixed-navigation.php). The location dashboard is still a WordPress page.
const pro = (tab) => `/edit-professional-profile?tab=${tab}`;
const loc = (tab) => wpLink(`/edit-location?tab=${tab}`);

export const PRO_INBOX = pro("message");
export const PRO_SALONS = pro("my-offers");

export const PRO_PROFILE_MENU = [
  { label: "My Salons", href: PRO_SALONS },
  { label: "Profile", href: pro("profile") },
  { label: "Preferences", href: pro("preferences") },
];

export const PRO_MORE_MENU = [
  { label: "Profile", href: pro("profile") },
  { label: "Preference", href: pro("preferences") },
  { label: "Followed", href: pro("save") },
];

export const LOCATION_DASHBOARD = loc("dashboard");

export const locationMoreMenu = (viewUrl) => [
  { label: "Preference", href: loc("notification-pref") },
  ...(viewUrl ? [{ label: "View profile", href: viewUrl }] : []),
  { label: "Edit profile", href: loc("edit-features") },
  { label: "My Offers", href: loc("loc-insta-offer") },
  { label: "Bid for leads", href: loc("bidsetting") },
  { label: "Subscription", href: loc("subscription") },
  { label: "Account", href: loc("account") },
  { label: "Billing History", href: loc("billing") },
  { label: "Credit Card", href: loc("credit-card") },
];

export const ADD_LOCATION = wpLink("/register-location");
export const isProfessional = (user) => user?.role === "professional";
export const isLocation = (user) => user?.role === "location";
