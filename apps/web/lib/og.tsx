import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { ReactNode } from "react";

/**
 * Shared helpers for next/og images (site default, apple icon, products).
 * On Cloudflare there is no file system and no sharp: files in /public are read through the
 * static-assets binding, and product photos (WebP, which the renderer cannot read) are converted
 * to PNG by the Cloudflare Images binding. Locally (next dev / next start) the disk and sharp are
 * used. Fonts are WOFF copies in /public/fonts/og (the renderer does not read WOFF2).
 */

export const OG_SIZE = { width: 1200, height: 630 };

type Bindings = {
  ASSETS?: { fetch(input: string): Promise<Response> };
  IMAGES?: { input(stream: ReadableStream): ImageTransformer };
};
type ImageTransformer = {
  transform(options: { width: number; height: number; fit: "scale-down" }): ImageTransformer;
  output(options: {
    format: "image/png" | "image/jpeg";
    quality?: number;
  }): Promise<{ response(): Response }>;
};

/** The Worker's bindings, or null when not running on Cloudflare. */
function cloudflare(): Bindings | null {
  try {
    return getCloudflareContext().env as unknown as Bindings;
  } catch {
    return null;
  }
}

/** Reads a file from /public (path like "/fonts/og/oswald-700.woff"), as a Response. */
async function publicFile(path: string): Promise<Response> {
  const assets = cloudflare()?.ASSETS;
  if (assets) return assets.fetch(`https://assets.local${path}`);
  const [{ readFile }, { join }] = await Promise.all([
    import("node:fs/promises"),
    import("node:path"),
  ]);
  return new Response(await readFile(join(process.cwd(), "public", path.replace(/^\//, ""))));
}

async function readPublic(path: string): Promise<ArrayBuffer> {
  const res = await publicFile(path);
  if (!res.ok) throw new Error(`Static file ${path}: ${res.status}`);
  return res.arrayBuffer();
}

const toDataUri = (data: ArrayBuffer | Uint8Array, mime: string) =>
  `data:${mime};base64,${Buffer.from(data as ArrayBuffer).toString("base64")}`;

export async function loadOgFonts() {
  const [oswald, figtree] = await Promise.all([
    readPublic("/fonts/og/oswald-700.woff"),
    readPublic("/fonts/og/figtree-600.woff"),
  ]);
  return [
    { name: "Oswald", data: oswald, weight: 700 as const, style: "normal" as const },
    { name: "Figtree", data: figtree, weight: 600 as const, style: "normal" as const },
  ];
}

/** Reads a file from /public and returns a data URI usable in <img src>. */
export async function publicAsDataUri(path: string, mime: string) {
  return toDataUri(await readPublic(path), mime);
}

/**
 * A product photo (remote URL or /public path) as a PNG data URI at most `max` px square, or null
 * if it cannot be loaded, so a share image never fails because of its photo.
 */
export async function photoAsPngDataUri(src: string, max: number): Promise<string | null> {
  try {
    const source = /^https?:\/\//.test(src) ? await fetch(src) : await publicFile(src);
    if (!source.ok || !source.body) return null;
    const images = cloudflare()?.IMAGES;
    if (images) {
      const result = await images
        .input(source.body)
        .transform({ width: max, height: max, fit: "scale-down" })
        .output({ format: "image/png" });
      return toDataUri(await result.response().arrayBuffer(), "image/png");
    }
    const { default: sharp } = await import("sharp");
    const png = await sharp(Buffer.from(await source.arrayBuffer()))
      .resize(max, max, { fit: "inside" })
      .png()
      .toBuffer();
    return toDataUri(png, "image/png");
  } catch (error) {
    console.error("Share image photo failed:", src, error);
    return null;
  }
}

/**
 * On Cloudflare, re-encodes a rendered share image (PNG) as JPEG: a photo makes the PNG ~500 KB,
 * and WhatsApp skips link previews much over 300 KB. Locally, or if conversion fails, the PNG is
 * returned unchanged.
 */
export async function asJpeg(rendered: Response): Promise<Response> {
  const images = cloudflare()?.IMAGES;
  if (!images) return rendered;
  const png = await rendered.arrayBuffer();
  const headers = { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" };
  try {
    const result = await images
      .input(new Response(png).body!)
      .output({ format: "image/jpeg", quality: 85 });
    return new Response(result.response().body, {
      headers: { ...headers, "Content-Type": "image/jpeg" },
    });
  } catch (error) {
    console.error("Share image JPEG conversion failed:", error);
    return new Response(png, { headers: { ...headers, "Content-Type": "image/png" } });
  }
}

/** Branded frame: forest gradient, cream emblem, footer strip. */
export function OgFrame({ emblem, children }: { emblem: string; children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "56px 64px",
        background: "radial-gradient(ellipse at 78% 18%, #22573a 0%, #12321f 45%, #0b2114 100%)",
        color: "#ffffff",
        fontFamily: "Figtree",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- Satori renders plain <img> */}
      <img src={emblem} width={180} height={80} style={{ objectFit: "contain" }} />
      {children}
      <div
        style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 26, color: "#efe2c4" }}
      >
        <span>northnectar.com</span>
        <span style={{ width: 8, height: 8, background: "#d1ae6c", transform: "rotate(45deg)" }} />
        <span>Cash on delivery across Pakistan</span>
      </div>
    </div>
  );
}
