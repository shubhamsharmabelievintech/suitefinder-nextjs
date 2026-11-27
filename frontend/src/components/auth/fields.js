"use client";

// Underlined input of the theme's login and signup popups.
export function Field({ id, label, type = "text", value, onChange, error, ...rest }) {
  return (
    <div className="w-full">
      <label htmlFor={id} className="mb-0 block text-[10px] leading-[15px] font-bold text-suitemedgrey uppercase">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-error`}
        className={`mt-1 block h-[22px] w-full border-0 border-b-2 bg-transparent px-0.5 text-sm font-light text-suitecharcoal outline-none placeholder:text-xs placeholder:text-suitemedgrey/70 ${
          error ? "border-red-600/60" : "border-gray-200 focus:border-suitegreen"
        }`}
        {...rest}
      />
      {/* the line keeps its height when empty, as on the original (invisible message) */}
      <p id={`${id}-error`} role="alert" className="mt-1 min-h-[10px] text-[10px] leading-[10px] text-[#e02424]">
        {error}
      </p>
    </div>
  );
}

export const PASSWORD_RULES = [
  ["uppercase", (value) => /[A-Z]/.test(value)],
  ["lowercase", (value) => /[a-z]/.test(value)],
  ["symbol", (value) => /[^A-Za-z0-9\s]/.test(value)],
  ["number", (value) => /\d/.test(value)],
  ["8+ chars", (value) => value.length >= 8],
];

/** New password twice, with the theme's list of rules that turn dark when met. */
export function NewPassword({ password, confirm, onPassword, onConfirm, errors }) {
  const item = (label, met) => (
    <li key={label} className={`text-[10px] capitalize ${met ? "font-semibold text-suitegreen" : "text-suitemedgrey/50"}`}>
      {label}
    </li>
  );
  return (
    <>
      <div className="w-full">
        <Field id="new-password" label="Password" type="password" value={password} onChange={onPassword} error={errors.password} placeholder="Enter your password" autoComplete="new-password" />
        <ul className="flex flex-wrap gap-2">{PASSWORD_RULES.map(([label, test]) => item(label, test(password)))}</ul>
      </div>
      <div className="w-full">
        <Field id="confirm-password" label="Confirm Password" type="password" value={confirm} onChange={onConfirm} error={errors.confirm} placeholder="Confirm your password" autoComplete="new-password" />
        <ul className="flex gap-2">{item("passwords match", Boolean(confirm) && confirm === password)}</ul>
      </div>
    </>
  );
}

export function passwordErrors(password, confirm) {
  const errors = {};
  if (!password) errors.password = "Password is required";
  else if (password !== password.trim() || !PASSWORD_RULES.every(([, test]) => test(password))) errors.password = "The password does not meet the rules.";
  if (!confirm) errors.confirm = "Confirm Password is required";
  else if (confirm !== password) errors.confirm = "Passwords do not match";
  return errors;
}
