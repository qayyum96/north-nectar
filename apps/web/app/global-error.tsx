"use client";

import { useEffect, useState } from "react";
import { reloadForChunkError, shouldReloadForChunkError } from "@/lib/chunk-reload";

/**
 * Last-resort error page, used when the root layout itself fails (it replaces the whole page, so
 * it carries its own minimal styling). A missing script after a new deploy reloads once.
 */
export default function GlobalError({ error }: { error: unknown }) {
  // Decided once, on the first render of this error.
  const [reloading] = useState(() => shouldReloadForChunkError(error));
  useEffect(() => {
    if (reloading) reloadForChunkError();
    else console.error(error);
  }, [error, reloading]);

  return (
    <html lang="en-PK">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#faf6ee",
          color: "#1d2a21",
          fontFamily: "Arial, Helvetica, sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <title>North Nectar</title>
        <div>
          <p style={{ letterSpacing: 3, color: "#2f6b3f", fontSize: 13, margin: 0 }}>
            NORTH NECTAR
          </p>
          <h1 style={{ fontSize: 28, margin: "12px 0" }}>
            {reloading ? "Loading the latest version…" : "Something went wrong"}
          </h1>
          {reloading ? null : (
            <>
              <p style={{ fontSize: 16, margin: "0 0 20px" }}>
                Please refresh the page. If it keeps happening, order on WhatsApp 0316 4354407.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  background: "#1f4a2c",
                  color: "#fff",
                  border: 0,
                  borderRadius: 999,
                  padding: "14px 28px",
                  fontSize: 16,
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                Refresh page
              </button>
            </>
          )}
        </div>
      </body>
    </html>
  );
}
