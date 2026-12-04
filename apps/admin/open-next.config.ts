import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Cloudflare Workers (OpenNext). No incremental cache yet: every page renders fresh, so admin
// saves show on the shop at once. Add the R2 cache + D1 tag cache once builds run on Linux CI.
export default defineCloudflareConfig({});
