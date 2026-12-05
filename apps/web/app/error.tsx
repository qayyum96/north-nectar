"use client";

import { Container, Eyebrow, buttonVariants } from "@northnectar/ui";
import { useEffect, useState } from "react";
import { reloadForChunkError, shouldReloadForChunkError } from "@/lib/chunk-reload";

/**
 * Error page inside the site's layout (header, footer and cart keep working). A missing script
 * after a new deploy reloads the page once; anything else shows a friendly retry.
 */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  // Decided once, on the first render of this error.
  const [reloading] = useState(() => shouldReloadForChunkError(error));
  useEffect(() => {
    if (reloading) reloadForChunkError();
    else console.error(error);
  }, [error, reloading]);

  return (
    <section aria-labelledby="error-title" className="py-16 lg:py-28">
      <Container className="max-w-3xl text-center">
        <Eyebrow>{reloading ? "Updating" : "Something went wrong"}</Eyebrow>
        <h1 id="error-title" className="heading-display mt-4 text-display-xl">
          {reloading ? "Loading the latest version" : "This page hit a snag"}
        </h1>
        {reloading ? null : (
          <>
            <p className="mx-auto mt-5 max-w-lg text-lg text-body">
              Please try again. If it keeps happening, refresh the page or order on WhatsApp.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => retry()}
                className={buttonVariants({ size: "lg", display: true })}
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className={buttonVariants({ variant: "secondary", size: "lg" })}
              >
                Refresh page
              </button>
            </div>
          </>
        )}
      </Container>
    </section>
  );
}
