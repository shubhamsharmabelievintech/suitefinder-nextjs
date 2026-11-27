"use client";

import { useState } from "react";
import { useAuth } from "./AuthProvider";
import { Field, NewPassword, passwordErrors } from "./fields";
import { withLoader } from "@/components/common/SearchLoader";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const button = "block h-[35px] w-full rounded-sm border border-suitegreen bg-suitegreen px-5 text-sm font-bold text-white uppercase hover:opacity-75 disabled:cursor-wait disabled:opacity-60";

/** Without a key: ask for the link by e-mail. With a key from that e-mail: choose the new password. */
export default function ResetPassword({ resetKey, keyValid }) {
  const { openLogin } = useAuth();
  const [values, setValues] = useState({ email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ message: "", done: false, busy: false });
  const set = (name) => (value) => setValues((current) => ({ ...current, [name]: value }));
  const choosing = Boolean(resetKey) && keyValid;

  const submit = async (event) => {
    event.preventDefault();
    const next = choosing ? passwordErrors(values.password, values.confirm) : EMAIL.test(values.email.trim()) ? {} : { email: "Please provide a valid email" };
    setErrors(next);
    if (Object.keys(next).length) return;
    setState({ message: "", done: false, busy: true });
    try {
      const response = await withLoader(fetch(choosing ? "/api/auth/reset" : "/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(choosing ? { key: resetKey, password: values.password } : { email: values.email.trim() }),
      }));
      const data = await response.json();
      setState({ message: data.message, done: response.ok, busy: false });
    } catch {
      setState({ message: "Something went wrong!! Please try again!", done: false, busy: false });
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10">
      {resetKey && !keyValid && (
        <p role="alert" className="mb-5 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          This link is no longer valid. Please ask for a new one.
        </p>
      )}
      {state.done ? (
        <div className="text-center">
          <p role="status" className="mb-5 text-base">
            {state.message}
          </p>
          {choosing && (
            <button type="button" className={button} onClick={openLogin}>
              login
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-y-4">
          {choosing ? (
            <NewPassword password={values.password} confirm={values.confirm} onPassword={set("password")} onConfirm={set("confirm")} errors={errors} />
          ) : (
            <>
              <p className="text-sm">Please enter your email address. You will receive a link to create a new password.</p>
              <Field id="reset-email" label="Email" type="email" value={values.email} onChange={set("email")} error={errors.email} placeholder="Enter your email" autoComplete="username" />
            </>
          )}
          {state.message && (
            <p role="alert" className="text-sm text-red-600">
              {state.message}
            </p>
          )}
          <button type="submit" className={button} disabled={state.busy}>
            {choosing ? "Save password" : "Reset password"}
          </button>
        </form>
      )}
    </div>
  );
}
