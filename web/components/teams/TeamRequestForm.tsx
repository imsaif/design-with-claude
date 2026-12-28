"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import styles from "./teams.module.css";

type Field = "email" | "rules";
type Status = "idle" | "sending" | "sent" | "failed";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MESSAGES: Record<Field, string> = {
  email: "Enter an email address like name@company.com.",
  rules: "Tell us at least one rule or way your team works.",
};

function check(field: Field, value: string): string | null {
  const v = value.trim();
  if (field === "email") return EMAIL.test(v) ? null : MESSAGES.email;
  return v ? null : MESSAGES.rules;
}

type Props = {
  /** Tighter spacing for the home page panel. */
  compact?: boolean;
  /** Each change moves focus to the email field (used when its tab opens). */
  focusKey?: number;
};

export function TeamRequestForm({ compact = false, focusKey = 0 }: Props) {
  const id = useId();
  const [values, setValues] = useState({ email: "", team: "", rules: "", website: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [sentTo, setSentTo] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const rulesRef = useRef<HTMLTextAreaElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusKey > 0) emailRef.current?.focus();
  }, [focusKey]);

  const set = (name: keyof typeof values) => (value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    // Clear an error as soon as the person starts correcting it.
    if (name === "email" || name === "rules") {
      setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
    }
  };

  const blur = (field: Field) => {
    const value = values[field];
    if (!value.trim()) return; // never flag a field nobody has typed in yet
    setErrors((e) => ({ ...e, [field]: check(field, value) ?? undefined }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Partial<Record<Field, string>> = {
      email: check("email", values.email) ?? undefined,
      rules: check("rules", values.rules) ?? undefined,
    };
    setErrors(next);
    if (next.email) return emailRef.current?.focus();
    if (next.rules) return rulesRef.current?.focus();

    setStatus("sending");
    try {
      const res = await fetch("/api/team-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSentTo(values.email.trim());
      setStatus("sent");
      requestAnimationFrame(() => doneRef.current?.focus());
    } catch {
      setStatus("failed"); // answers stay in the fields
    }
  }

  if (status === "sent") {
    return (
      <div ref={doneRef} tabIndex={-1} className={`${styles.done} ${compact ? styles.compact : ""}`} role="status">
        <h2 className={styles.doneTitle}>Request received</h2>
        <p>
          We&apos;ll email your team pack to <strong>{sentTo}</strong> within a week. Each one is
          made by hand, so we may write first with a question.
        </p>
      </div>
    );
  }

  const sending = status === "sending";

  return (
    <form className={`${styles.form} ${compact ? styles.compact : ""}`} onSubmit={submit} noValidate>
      <div className={styles.field}>
        <label htmlFor={`${id}-email`}>Work email</label>
        <p id={`${id}-email-help`} className={styles.help}>
          We&apos;ll send your pack here, and nothing else.
        </p>
        <input
          ref={emailRef}
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          aria-required="true"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={`${id}-email-help${errors.email ? ` ${id}-email-error` : ""}`}
          value={values.email}
          onChange={(e) => set("email")(e.target.value)}
          onBlur={() => blur("email")}
        />
        {errors.email && (
          <p id={`${id}-email-error`} className={styles.error}>
            {errors.email}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}-team`}>
          Team or company <span className={styles.optional}>(optional)</span>
        </label>
        <input
          id={`${id}-team`}
          name="team"
          type="text"
          autoComplete="organization"
          value={values.team}
          onChange={(e) => set("team")(e.target.value)}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}-rules`}>What should Claude follow?</label>
        <p id={`${id}-rules-help`} className={styles.help}>
          Your design rules, tokens or how your team reviews work. A few lines is enough, and
          links are fine.
        </p>
        <textarea
          ref={rulesRef}
          id={`${id}-rules`}
          name="rules"
          rows={compact ? 4 : 6}
          required
          aria-required="true"
          aria-invalid={errors.rules ? true : undefined}
          aria-describedby={`${id}-rules-help${errors.rules ? ` ${id}-rules-error` : ""}`}
          value={values.rules}
          onChange={(e) => set("rules")(e.target.value)}
          onBlur={() => blur("rules")}
        />
        {errors.rules && (
          <p id={`${id}-rules-error`} className={styles.error}>
            {errors.rules}
          </p>
        )}
      </div>

      {/* Honeypot: hidden from people and assistive technology. */}
      <div className={styles.trap} aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input
          id={`${id}-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(e) => set("website")(e.target.value)}
        />
      </div>

      {status === "failed" && (
        <p className={styles.failed} role="alert">
          That didn&apos;t send. Your answers are still here, so try again in a moment.
        </p>
      )}

      <button type="submit" className={styles.submit} disabled={sending} aria-disabled={sending}>
        {sending ? "Sending…" : "Request my team pack"}
      </button>
    </form>
  );
}
