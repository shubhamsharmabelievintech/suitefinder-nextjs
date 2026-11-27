import { connection } from "next/server";
import ResetPassword from "@/components/auth/ResetPassword";
import { Themed } from "@/components/content/ContentViews";
import { api } from "@/lib/api";
import { wpLink } from "@/utils/links";
import { SITE_NAME } from "@/constants/site";

export const instant = false;
export const metadata = {
  title: `Reset Password | ${SITE_NAME}`,
  robots: { index: false },
  referrer: "no-referrer", // the address holds the secret key
};

export default async function ResetPasswordPage({ searchParams }) {
  await connection();
  const key = String((await searchParams).key ?? "").slice(0, 100);
  const status = await api(`/auth/reset?key=${encodeURIComponent(key)}`).catch(() => ({ available: true, valid: false }));
  if (!status.available) {
    return (
      <p className="px-4 py-16 text-center">
        <a href={wpLink("/reset-password/")} className="text-suitegreen underline">
          Reset your password
        </a>
      </p>
    );
  }

  return (
    <>
      <Themed file="page/page" wrapper="sf-page page page-template-default">
        <section className="title-section">
          <h1 className="page-entry-title">Reset Password</h1>
        </section>
      </Themed>
      {/* outside the theme wrapper: its general form styles would override the form */}
      <ResetPassword resetKey={key} keyValid={status.valid} />
    </>
  );
}
