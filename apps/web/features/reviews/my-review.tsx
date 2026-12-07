"use client";

import { FormField, Input, Textarea, buttonVariants, cn, fieldA11y } from "@northnectar/ui";
import { StarIcon } from "@northnectar/ui/icons";
import { type FormEvent, useId, useState } from "react";
import { browserSupabase } from "@/lib/supabase/browser";
import { Stars } from "./stars";

/** The customer's own review, as returned by the my_order and submit_review functions. */
export interface OwnReview {
  rating: number;
  name: string;
  body: string;
  status: "pending" | "approved" | "hidden";
}

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
const MAX = 1000;

const STATUS: Record<OwnReview["status"], string> = {
  pending: "Thank you! We check every review before it appears on the product page.",
  approved: "Your review is on the product page.",
  hidden: "This review is not shown on the product page. You can edit it and send it again.",
};

/** "Abdul Qayyum" -> "Abdul Q.", so full names aren't published by default. */
function shortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = (parts[0] ?? "").slice(0, 36);
  const last = parts.length > 1 ? [...parts[parts.length - 1]!][0] : undefined;
  return last ? `${first} ${last.toUpperCase()}.` : first;
}

function friendlyError(message: string): string {
  if (message.includes("SIGN_IN") || /jwt|permission denied/i.test(message))
    return "You have been signed out. Please refresh the page and sign in again.";
  if (message.includes("NOT_DELIVERED")) return "You can review this once your order is delivered.";
  if (message.includes("ORDER_NOT_FOUND") || message.includes("NOT_IN_ORDER"))
    return "This item can't be reviewed any more. Please refresh the page.";
  return "Your review was not sent. Please check your connection and try again.";
}

/** Under an item of a delivered order: "Write a review", the form, or the review already sent. */
export function MyReview({
  orderNumber,
  productId,
  productName,
  customerName,
  city,
  review,
  onSaved,
}: {
  orderNumber: string;
  productId: string;
  productName: string;
  customerName: string;
  city?: string;
  review: OwnReview | null;
  onSaved: (review: OwnReview) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger =
    "cursor-pointer self-start border-0 bg-transparent p-0 text-[15px] font-bold text-forest-600 hover:underline";

  if (open)
    return (
      <ReviewForm
        {...{ orderNumber, productId, productName, city, review }}
        initialName={review?.name ?? shortName(customerName)}
        onCancel={() => setOpen(false)}
        onSaved={(saved) => {
          setOpen(false);
          onSaved(saved);
        }}
      />
    );
  if (!review)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonVariants({ variant: "outline", size: "sm", className: "self-start" })}
      >
        Write a review<span className="sr-only"> of {productName}</span>
      </button>
    );
  return (
    <div className="flex flex-col gap-2 rounded-[14px] bg-[#faf6ec] p-4 text-[15px] leading-[1.6] text-[#4d4a40]">
      <span className="flex flex-wrap items-center gap-3">
        <Stars value={review.rating} />
        <strong className="text-ink">{review.name}</strong>
      </span>
      <p className="m-0 break-words text-ink">{review.body}</p>
      <p role="status" className="m-0 text-[14px]">
        {STATUS[review.status]}
      </p>
      <button type="button" onClick={() => setOpen(true)} className={trigger}>
        Edit<span className="sr-only"> your review of {productName}</span>
      </button>
    </div>
  );
}

function ReviewForm({
  orderNumber,
  productId,
  productName,
  city,
  review,
  initialName,
  onCancel,
  onSaved,
}: {
  orderNumber: string;
  productId: string;
  productName: string;
  city?: string;
  review: OwnReview | null;
  initialName: string;
  onCancel: () => void;
  onSaved: (review: OwnReview) => void;
}) {
  const id = useId();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [name, setName] = useState(initialName);
  const [body, setBody] = useState(review?.body ?? "");
  const [errors, setErrors] = useState<{ rating?: string; name?: string; body?: string }>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const shown = hover || rating;
  const fixed = (field: keyof typeof errors) => setErrors((e) => ({ ...e, [field]: undefined }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    const nameLength = name.trim().replace(/\s+/g, " ").length;
    if (!rating) found.rating = "Please choose 1 to 5 stars";
    if (nameLength < 2 || nameLength > 40) found.name = "Enter a name of 2 to 40 letters";
    if (body.trim().replace(/\s+/g, " ").length < 5) found.body = "Please write a few words";
    setErrors(found);
    setFailed(null);
    if (Object.keys(found).length > 0) return;
    setSending(true);
    const { data, error } = await browserSupabase().rpc("submit_review", {
      p_order: orderNumber,
      p_product: productId,
      p_rating: rating,
      p_name: name,
      p_body: body,
    });
    setSending(false);
    if (error) setFailed(friendlyError(error.message));
    else onSaved(data as OwnReview);
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={`Review ${productName}`}
      className="flex flex-col gap-4 rounded-[14px] border border-[#e8dfcc] bg-[#faf6ec] p-4"
    >
      <fieldset
        className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0"
        aria-describedby={errors.rating ? `${id}-rating-error` : undefined}
      >
        <legend className="p-0 text-[15px] font-semibold text-ink">Your rating</legend>
        <span className="flex flex-wrap items-center gap-x-3">
          <span className="-ml-1 flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                onMouseEnter={() => setHover(n)}
                className={cn(
                  "cursor-pointer rounded-[8px] p-[6px] has-focus-visible:outline-2 has-focus-visible:outline-forest-600",
                  n <= shown ? "text-[#c8771f]" : "text-[#d8cdb4]",
                )}
              >
                <input
                  type="radio"
                  name={`${id}-rating`}
                  value={n}
                  checked={rating === n}
                  onChange={() => {
                    setRating(n);
                    fixed("rating");
                  }}
                  className="sr-only"
                />
                <StarIcon size={30} />
                <span className="sr-only">
                  {n} {n === 1 ? "star" : "stars"}, {WORDS[n]}
                </span>
              </label>
            ))}
          </span>
          <span aria-hidden="true" className="text-[15px] font-semibold text-[#4d4a40]">
            {WORDS[shown]}
          </span>
        </span>
        {errors.rating ? (
          <span id={`${id}-rating-error`} role="alert" className="text-[14px] text-[#8f1d14]">
            {errors.rating}
          </span>
        ) : null}
      </fieldset>
      <FormField id={`${id}-body`} label="Your review" required error={errors.body}>
        <Textarea
          {...fieldA11y(`${id}-body`, { error: errors.body })}
          rows={4}
          maxLength={MAX}
          placeholder="How is the quality, taste or packing?"
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            fixed("body");
          }}
        />
      </FormField>
      <FormField
        id={`${id}-name`}
        label="Name to show"
        required
        hint={`Shown with your review${city ? `, together with your city (${city})` : ""}.`}
        error={errors.name}
      >
        <Input
          {...fieldA11y(`${id}-name`, { error: errors.name, hint: "shown" })}
          maxLength={40}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            fixed("name");
          }}
        />
      </FormField>
      {failed ? (
        <p
          role="alert"
          className="m-0 rounded-[12px] bg-[#fdecea] px-4 py-3 text-[15px] text-[#8f1d14]"
        >
          {failed}
        </p>
      ) : null}
      {review?.status === "approved" ? (
        <p className="m-0 text-[14px] text-[#4d4a40]">
          Your current review comes off the product page until we have checked the new one.
        </p>
      ) : null}
      <span className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={sending}
          className={buttonVariants({ variant: "primary", size: "sm" })}
        >
          {sending ? "Sending…" : "Send review"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={sending}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Cancel
        </button>
      </span>
    </form>
  );
}
