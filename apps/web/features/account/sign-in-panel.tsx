"use client";

import { buttonVariants, cn } from "@northnectar/ui";
import { MailIcon } from "@northnectar/ui/icons";
import { useEffect, useState, type FormEvent } from "react";
import { browserSupabase } from "@/lib/supabase/browser";

const input =
  "h-[52px] w-full rounded-[12px] border-[1.5px] border-[#ddd3bf] bg-white px-4 text-[16px] text-ink placeholder:text-[#736c5a] focus:border-forest-600 focus:outline-none";
const RESEND_SECONDS = 60;

/** Shows "Continue with Google" only once Google sign-in is switched on in Supabase. */
function useGoogleEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { external?: { google?: boolean } } | null) =>
        setEnabled(Boolean(s?.external?.google)),
      )
      .catch(() => setEnabled(false));
  }, []);
  return enabled;
}

function friendlyError(message: string): string {
  if (/after \d+ seconds|rate limit|too many/i.test(message))
    return "Please wait a minute before asking for another code.";
  if (/expired|invalid|token/i.test(message))
    return "That code is not right or has expired. Check it, or ask for a new one.";
  if (/email/i.test(message) && /invalid/i.test(message))
    return "Please enter a valid email address.";
  return "Something went wrong. Please try again.";
}

/**
 * Sign in without a password: a one-time code sent by email (Supabase sets its length), or Google.
 * New customers get an account automatically; orders placed with the same email appear in "My
 * orders".
 */
export function SignInPanel() {
  const google = useGoogleEnabled();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const sendCode = async (event?: FormEvent) => {
    event?.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: e } = await browserSupabase().auth.signInWithOtp({
      email: address,
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    if (e) return setError(friendlyError(e.message));
    setEmail(address);
    setCode("");
    setStep("code");
    setWait(RESEND_SECONDS);
  };

  const verify = async (event: FormEvent) => {
    event.preventDefault();
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return setError("Enter the code from the email.");
    setBusy(true);
    setError(null);
    const { error: e } = await browserSupabase().auth.verifyOtp({ email, token, type: "email" });
    setBusy(false);
    if (e) setError(friendlyError(e.message));
    // On success the account page switches to "My orders" (session listener).
  };

  const withGoogle = async () => {
    setBusy(true);
    setError(null);
    const { error: e } = await browserSupabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/account` },
    });
    if (e) {
      setBusy(false);
      setError(friendlyError(e.message));
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-5 rounded-[22px] border border-[#e8dfcc] bg-white p-6 md:p-8">
      <div className="flex flex-col gap-2">
        <h2 className="m-0 font-display text-[28px] leading-[1.1] font-bold text-[#0f2a1a] uppercase">
          {step === "email" ? "Sign in" : "Check your email"}
        </h2>
        <p className="m-0 text-[16px] leading-[1.55] text-[#4d4a40]">
          {step === "email"
            ? "No password needed. Use the email you gave at checkout to see your orders."
            : `We sent a sign-in code to ${email}. It may take a minute; check your spam folder too.`}
        </p>
      </div>

      {google && step === "email" ? (
        <>
          <button
            type="button"
            onClick={withGoogle}
            disabled={busy}
            className={buttonVariants({
              variant: "outline",
              size: "md",
              fullWidth: true,
              className: "gap-3",
            })}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
              <path
                fill="#FFC107"
                d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
              />
              <path
                fill="#FF3D00"
                d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
              />
              <path
                fill="#4CAF50"
                d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
              />
              <path
                fill="#1976D2"
                d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
              />
            </svg>
            Continue with Google
          </button>
          <div className="flex items-center gap-3 text-[14px] text-[#6a665a]">
            <span className="h-px flex-1 bg-[#e8dfcc]" /> or{" "}
            <span className="h-px flex-1 bg-[#e8dfcc]" />
          </div>
        </>
      ) : null}

      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-3" noValidate>
          <label htmlFor="acc-email" className="text-[15px] font-semibold text-ink">
            Email address
          </label>
          <input
            id="acc-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
          <button
            type="submit"
            disabled={busy}
            className={buttonVariants({
              variant: "primary",
              size: "md",
              fullWidth: true,
              className: "gap-2",
            })}
          >
            <MailIcon size={18} />
            {busy ? "Sending…" : "Email me a code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-3" noValidate>
          <label htmlFor="acc-code" className="text-[15px] font-semibold text-ink">
            Code from the email
          </label>
          <input
            id="acc-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className={cn(input, "text-center text-[22px] tracking-[0.3em]")}
          />
          <button
            type="submit"
            disabled={busy}
            className={buttonVariants({ variant: "primary", size: "md", fullWidth: true })}
          >
            {busy ? "Checking…" : "Sign in"}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setError(null);
              }}
              className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-forest-600 hover:underline"
            >
              Use a different email
            </button>
            <button
              type="button"
              disabled={wait > 0 || busy}
              onClick={() => void sendCode()}
              className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-forest-600 hover:underline disabled:cursor-default disabled:text-[#8a857a] disabled:no-underline"
            >
              {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
            </button>
          </div>
        </form>
      )}

      {error ? (
        <p
          role="alert"
          className="m-0 rounded-[12px] bg-[#fdecea] px-4 py-3 text-[15px] text-[#8f1d14]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
