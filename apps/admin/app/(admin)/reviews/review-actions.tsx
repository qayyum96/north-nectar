"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DangerButton, Dialog } from "@/components/dialog";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/toast";
import { buttonStyles, extraButtonStyles } from "@/components/ui";
import { approveReview, deleteReview, hideReview } from "./actions";

export function ReviewActions({
  id,
  submittedAt,
  status,
  name,
}: {
  id: string;
  submittedAt: string;
  status: "pending" | "approved" | "hidden";
  name: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const run = (action: typeof approveReview) =>
    start(async () => {
      const result = await action({ id, submittedAt });
      setConfirming(false);
      if (!result.ok) return toast.error(result.error);
      toast.show(result.message);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap gap-2">
      {status !== "approved" ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(approveReview)}
          className={buttonStyles.primary}
        >
          <Icon name="check" size={16} />
          Approve<span className="sr-only"> the review by {name}</span>
        </button>
      ) : null}
      {status !== "hidden" ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(hideReview)}
          className={buttonStyles.secondary}
        >
          {status === "pending" ? "Don't publish" : "Hide"}
          <span className="sr-only"> the review by {name}</span>
        </button>
      ) : null}
      <button
        type="button"
        disabled={pending}
        onClick={() => setConfirming(true)}
        className={extraButtonStyles.danger}
      >
        Delete<span className="sr-only"> the review by {name}</span>
      </button>
      {confirming ? (
        <Dialog
          open
          onClose={() => setConfirming(false)}
          title={`Delete the review by ${name}?`}
          footer={
            <>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className={buttonStyles.secondary}
              >
                Keep it
              </button>
              <DangerButton disabled={pending} onClick={() => run(deleteReview)}>
                {pending ? "Deleting…" : "Delete review"}
              </DangerButton>
            </>
          }
        >
          <p className="text-admin-muted m-0 leading-[1.6]">
            This can&apos;t be undone. The customer can still write a new review from their order.
            To take it off the website but keep a record, hide it instead.
          </p>
        </Dialog>
      ) : null}
    </div>
  );
}
