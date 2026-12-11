// Netlify build step: puts the Umami and GA4 IDs into index.html on production builds only.
// Deploy previews and branch deploys keep the placeholders, which fail the ID check, so nothing loads there.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function inject(html, env) {
  const live = env.CONTEXT === "production";
  return html
    .replace("__UMAMI_WEBSITE_ID__", live ? String(env.UMAMI_WEBSITE_ID || "").replace(/[^0-9a-f-]/gi, "") : "")
    .replace("__GA_MEASUREMENT_ID__", live ? String(env.GA_MEASUREMENT_ID || "").replace(/[^0-9A-Z-]/gi, "") : "");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL("../index.html", import.meta.url);
  writeFileSync(file, inject(readFileSync(file, "utf8"), process.env));
  console.log("analytics IDs injected:", process.env.CONTEXT === "production" ? "production" : "none (not production)");
}
