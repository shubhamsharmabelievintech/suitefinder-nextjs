"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import SignupPopup from "./SignupPopup";

const DELAY = 4000;

/** On listing pages the original opens the signup popup after four seconds for visitors who are not logged in. */
export default function ListingSignup({ searched, marketName, zip }) {
  const { user, ready, social, loginOpen } = useAuth();
  const [due, setDue] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDue(true), DELAY);
    return () => clearTimeout(timer);
  }, []);

  if (!due || !ready || user || closed || loginOpen) return null;
  // the original popup cannot be closed; while Google is not set up it can, so nobody is stuck in front of it
  return <SignupPopup searched={searched} marketName={marketName} zip={zip} onClose={social.google ? undefined : () => setClosed(true)} />;
}
