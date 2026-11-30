"use client";

import { useState } from "react";
import { primary } from "./shared";

// "SuiteFinder Terms and Conditions" of the theme's payment step.

const SECTIONS = [
  ["1. About SuiteFinder", "SuiteFinder is a digital platform designed to connect salon suite owners with salon professionals seeking rental opportunities. We provide subscription-based listing, visibility, and marketing tools to help you promote your suites and manage inquiries."],
  ["2. Subscriptions and Billing", "Subscription Plans: SuiteFinder offers different subscription tiers (e.g., Standard, Fave, Premium), each with distinct features and pricing. Billing Cycle: Subscriptions renew automatically unless canceled before renewal. Payment Method: You authorize SuiteFinder to charge your selected payment method for recurring fees. Non-Refundable Fees: All payments are non-refundable unless stated otherwise. Disputed Charges: Filing disputes before contacting us may result in account suspension."],
  ["3. Cancellation and Termination", "You may cancel your subscription anytime; cancellation takes effect at the end of your billing cycle. SuiteFinder may suspend or terminate accounts for misuse, non-payment, or violations. No refunds for terminated accounts."],
  ["4. Account Responsibilities", "You must keep your profile accurate, ensure your listings comply with laws, and protect your login credentials."],
  ["5. Listings and Content", "You own your content but grant SuiteFinder a license to display/promote it. We may remove misleading or inappropriate content."],
  ["6. Service Modifications", "We may modify features or plans anytime. Continued use means you accept updates."],
  ["7. Limitation of Liability", "SuiteFinder is not liable for lost revenue or disputes. Maximum liability is limited to your last 3 months of paid fees."],
  ["8. Indemnification", "You agree to indemnify SuiteFinder against claims resulting from your use or violations."],
  ["9. Dispute Resolution", "Contact support@suitefinder.net for issues. Legal disputes follow the laws of [Your State/Country] and courts of [City/State]."],
  ["10. Contact Information", "Email: support@suitefinder.net. Address: SuiteFinder, [Insert Address]"],
  ["11. Acceptance of Terms", "By subscribing, you confirm you have read, understood, and agree to these Terms."],
];

export default function TermsDialog({ onCancel, onAgree }) {
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#142130]/60 p-4" role="dialog" aria-modal="true" aria-label="SuiteFinder Terms and Conditions">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white">
        <h2 className="px-6 pt-6 text-center font-sans text-xl font-bold">SuiteFinder Terms and Conditions</h2>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm leading-relaxed">
          <p>
            <strong>Effective Date:</strong> 1st Nov 2025
            <br />
            <strong>Last Updated:</strong> 19th Nov 2025
          </p>
          <p>Welcome to SuiteFinder! These Terms and Conditions (“Terms”) govern your use of SuiteFinder’s subscription services and platform. By subscribing to or using any SuiteFinder services, you agree to these Terms. Please read them carefully.</p>
          {SECTIONS.map(([title, text]) => (
            <div key={title}>
              <h4 className="mb-1 font-sans text-base font-semibold">{title}</h4>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-200 px-6 pt-4 pb-6">
          <label className="flex cursor-pointer items-start gap-2.5 select-none">
            <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-suitegreen" checked={agreed} onChange={(event) => (setAgreed(event.target.checked), setError(""))} />
            <span className="text-xs leading-relaxed">I agree to the Terms &amp; Conditions, Fulfillment Policy and Privacy Policy.</span>
          </label>
          <p role="alert" className="mt-1 mb-3 min-h-[1em] text-xs text-red-500">
            {error}
          </p>
          <div className="flex gap-3">
            <button type="button" className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-semibold" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className={`${primary} flex-1 !px-2`} onClick={() => (agreed ? onAgree() : setError("Please accept Terms & Conditions. You must check the box before continuing."))}>
              I Agree &amp; Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
