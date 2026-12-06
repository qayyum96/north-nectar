"use client";

import { FormField, Input, fieldA11y } from "@northnectar/ui";
import { useState, type FormEvent } from "react";
import { formatMobile, normalisePakistanMobile } from "@/lib/commerce/phone";
import { AccountCard, AccountHeading, useAccount } from "./account-shell";
import { saveProfile } from "./data";

/** Name and mobile number. The email is how the customer signs in, so it isn't editable here. */
export function ProfileView() {
  const { profileReady } = useAccount();
  if (!profileReady)
    return (
      <>
        <AccountHeading
          title="Profile"
          text="Your name and number for orders and delivery updates."
        />
        <div
          aria-busy="true"
          className="h-[380px] max-w-[640px] animate-pulse rounded-[18px] bg-[#efe7d6]"
        />
      </>
    );
  return <ProfileForm />;
}

function ProfileForm() {
  const { user, profile, setProfile } = useAccount();
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
  const [fullName, setFullName] = useState(
    profile?.fullName || meta?.full_name || meta?.name || "",
  );
  const [phone, setPhone] = useState(profile?.phone ? formatMobile(profile.phone) : "");
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({});
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    const name = fullName.trim();
    const mobile = phone.trim() ? normalisePakistanMobile(phone) : null;
    if (!name) found.fullName = "Please enter your name";
    else if (name.length > 100) found.fullName = "Please shorten your name";
    if (phone.trim() && !mobile) found.phone = "Enter an 11-digit mobile number, like 0321 1234567";
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const next = { fullName: name, phone: mobile };
      await saveProfile(next);
      setProfile(next);
      setStatus({ ok: true, text: "Your details are saved." });
    } catch {
      setStatus({ ok: false, text: "We couldn't save your details. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <AccountHeading
        title="Profile"
        text="Your name and number for orders and delivery updates."
      />
      <AccountCard className="max-w-[640px]">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <FormField id="profile-name" label="Full name" required error={errors.fullName}>
            <Input
              {...fieldA11y("profile-name", { error: errors.fullName })}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </FormField>
          <FormField
            id="profile-phone"
            label="Mobile number"
            optional
            hint="Used at checkout and for WhatsApp delivery updates."
            error={errors.phone}
          >
            <Input
              {...fieldA11y("profile-phone", {
                error: errors.phone,
                hint: "Used at checkout and for WhatsApp delivery updates.",
              })}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0321 1234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </FormField>
          <FormField
            id="profile-email"
            label="Email"
            hint="You sign in with this email. Orders placed with it appear in your account."
          >
            <Input
              {...fieldA11y("profile-email", {
                hint: "You sign in with this email. Orders placed with it appear in your account.",
              })}
              type="email"
              value={user.email ?? ""}
              readOnly
              disabled
            />
          </FormField>
          {status ? (
            <p
              role="status"
              className={
                status.ok
                  ? "m-0 rounded-[12px] bg-[#eef6ea] px-4 py-3 text-[15px] font-bold text-forest-700"
                  : "m-0 rounded-[12px] bg-[#fdecea] px-4 py-3 text-[15px] text-[#8f1d14]"
              }
            >
              {status.text}
            </p>
          ) : null}
          <div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-12 cursor-pointer items-center rounded-full bg-forest-600 px-6 text-[15px] font-bold text-white hover:bg-forest-700 disabled:cursor-wait disabled:opacity-70"
            >
              {saving ? "Saving…" : "Save details"}
            </button>
          </div>
        </form>
      </AccountCard>
    </>
  );
}
