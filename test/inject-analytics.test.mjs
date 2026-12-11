import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inject } from "../scripts/inject-analytics.mjs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const ids = { UMAMI_WEBSITE_ID: "94db1cb1-74f4-4a40-ad6c-962362670409", GA_MEASUREMENT_ID: "G-TEST1234" };

test("production builds get both IDs", () => {
  const out = inject(html, { ...ids, CONTEXT: "production" });
  assert.match(out, /umami: "94db1cb1-74f4-4a40-ad6c-962362670409"/);
  assert.match(out, /ga: "G-TEST1234"/);
  assert.doesNotMatch(out, /__[A-Z_]+__/);
});

test("deploy previews and branch deploys get no IDs", () => {
  for (const CONTEXT of ["deploy-preview", "branch-deploy", undefined]) {
    const out = inject(html, { ...ids, CONTEXT });
    assert.doesNotMatch(out, /94db1cb1|G-TEST1234/);
  }
});

test("an ID can't break out of the script tag", () => {
  const out = inject(html, { CONTEXT: "production", GA_MEASUREMENT_ID: 'G-1"</script><b>' });
  assert.doesNotMatch(out, /<b>/);
});
