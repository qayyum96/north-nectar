"use server";

import type { ContactMessage } from "@northnectar/types";
import { after } from "next/server";
import { supabaseService } from "@/lib/supabase/server";
import { sendContactEmails } from "./emails";
import {
  contactDefaults,
  contactSchema,
  errorSummary,
  type ContactField,
  type ContactInput,
  type ContactState,
} from "./schema";

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

/**
 * Contact form Server Action. Validates with the same Zod schema as the browser, drops bot
 * submissions (honeypot) silently, saves the message for the admin (Messages), then emails it to the
 * shop and thanks the sender.
 */
export async function sendContactMessage(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const values: ContactInput = {
    name: text(formData, "name"),
    email: text(formData, "email"),
    phone: text(formData, "phone"),
    subject: (text(formData, "subject") || contactDefaults.subject) as ContactInput["subject"],
    message: text(formData, "message"),
  };

  // Honeypot: hidden from people, often filled in by bots. Bots get a fake success.
  if (text(formData, "company").trim() !== "") {
    return { status: "success", id: crypto.randomUUID(), firstName: "there", email: values.email };
  }

  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<ContactField, string>> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as ContactField | undefined;
      if (field && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    const count = Object.keys(fieldErrors).length;
    return { status: "error", message: errorSummary(count), fieldErrors, values };
  }

  const data = parsed.data;
  const message: ContactMessage = {
    id: crypto.randomUUID(),
    name: data.name,
    email: data.email,
    ...(data.phone ? { phone: data.phone } : {}),
    subject: data.subject,
    message: data.message,
    createdAt: new Date().toISOString(),
    source: text(formData, "source").slice(0, 200) || "/contact",
  };

  const { error } = await supabaseService()
    .from("contact_messages")
    .insert({
      id: message.id,
      name: message.name,
      email: message.email,
      phone: message.phone ?? null,
      subject: message.subject,
      message: message.message,
      source: message.source,
    });
  if (error) {
    console.error("[contact] could not save message", error.message);
    return {
      status: "error",
      message: "Sorry, your message could not be sent. Please try again or WhatsApp us.",
      fieldErrors: {},
      values,
    };
  }
  // After the response, so a slow email never holds up the visitor.
  after(() => sendContactEmails(message));

  return {
    status: "success",
    id: message.id,
    firstName: data.name.split(/\s+/)[0] ?? data.name,
    email: data.email,
  };
}
