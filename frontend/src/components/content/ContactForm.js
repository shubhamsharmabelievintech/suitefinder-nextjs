"use client";

import { useState } from "react";
import { withLoader } from "@/components/common/SearchLoader";

// The fields of the theme's contact form ("Contact Form 7"), with its class names so the theme CSS styles it.

const EMPTY = { name: "", email: "", subject: "", message: "", website: "" };

function Field({ label, name, type = "text", required, values, errors, onChange }) {
  const Tag = type === "textarea" ? "textarea" : "input";
  return (
    <p>
      <label>
        {" "}
        {label}
        <br />
        {/* the plugin stylesheet that normally lays these out is not part of the theme */}
        <span className="wpcf7-form-control-wrap" style={{ display: "block" }}>
          <Tag
            type={type === "textarea" ? undefined : type}
            className={`wpcf7-form-control ${type === "textarea" ? "wpcf7-textarea" : `wpcf7-${type}`}`}
            name={name}
            value={values[name]}
            onChange={onChange}
            maxLength={type === "textarea" ? 5000 : 200}
            required={required}
            cols={type === "textarea" ? 40 : undefined}
            rows={type === "textarea" ? 10 : undefined}
            style={{ width: "100%" }}
            aria-invalid={Boolean(errors[name])}
          />
          {errors[name] && (
            <span className="wpcf7-not-valid-tip" style={{ display: "block", color: "#dc3232", fontSize: 14 }}>
              {errors[name]}
            </span>
          )}
        </span>
      </label>
    </p>
  );
}

export default function ContactForm({ page }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ text: "", sending: false });
  const onChange = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    for (const name of ["name", "email", "subject"]) if (!values[name].trim()) next[name] = "Please fill out this field.";
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = "Please enter an email address.";
    setErrors(next);
    if (Object.keys(next).length) return setStatus({ text: "One or more fields have an error. Please check and try again.", sending: false });

    setStatus({ text: "", sending: true });
    try {
      const response = await withLoader(fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...values, page }) }));
      const data = await response.json();
      if (!response.ok) return setStatus({ text: data.message, sending: false });
      setValues(EMPTY);
      setStatus({ text: data.message, sending: false });
    } catch {
      setStatus({ text: "There was an error trying to send your message. Please try again later.", sending: false });
    }
  };

  const shared = { values, errors, onChange };
  return (
    <div className="wpcf7">
      <form className="wpcf7-form" onSubmit={submit} noValidate>
        <Field label="Your name" name="name" required {...shared} />
        <Field label="Your email" name="email" type="email" required {...shared} />
        <Field label="Subject" name="subject" required {...shared} />
        <Field label="Your message (optional)" name="message" type="textarea" {...shared} />
        {/* left empty by people; automated senders fill it */}
        <input type="text" name="website" value={values.website} onChange={onChange} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px" }} />
        <p>
          <input className="wpcf7-form-control wpcf7-submit" type="submit" value="Submit" disabled={status.sending} />
        </p>
        {status.text && (
          <div className="wpcf7-response-output" role="status" style={{ display: "block" }}>
            {status.text}
          </div>
        )}
      </form>
    </div>
  );
}
