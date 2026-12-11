// Umami and Google Analytics load only with a valid ID and skip the same visits as the self-hosted tracker.
import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldTrack, cleanIds, startThirdPartyAnalytics, CONSENT_REGIONS } from "../analytics/third-party-analytics.mjs";

const UMAMI = "94db1cb1-74f4-4a40-ad6c-962362670409";
const store = (init = {}) => {
  const m = { ...init };
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m };
};
const fakeWindow = ({ search = "", hostname = "resume.itsharsh.com", webdriver = false, storage = store() } = {}) => {
  const added = [];
  const el = () => ({ attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } });
  return {
    added, localStorage: storage, location: { search, hostname }, navigator: { webdriver },
    document: { createElement: el, head: { appendChild: (s) => added.push(s) } },
  };
};

test("IDs are checked before anything loads", () => {
  assert.deepEqual(cleanIds({ umami: UMAMI, ga: " g-abc123xyz " }), { umami: UMAMI, ga: "G-ABC123XYZ" });
  assert.deepEqual(cleanIds({ umami: "nope", ga: "UA-123-1" }), { umami: "", ga: "" });
  assert.deepEqual(cleanIds({}), { umami: "", ga: "" });
});

test("nothing loads when no ID is set", () => {
  const w = fakeWindow();
  assert.deepEqual(startThirdPartyAnalytics({}, w), { umami: false, ga: false });
  assert.equal(w.added.length, 0);
});

test("both load on the live site with their IDs", () => {
  const w = fakeWindow();
  assert.deepEqual(startThirdPartyAnalytics({ umami: UMAMI, ga: "G-TEST1234" }, w), { umami: true, ga: true });
  const [u, g] = w.added;
  assert.equal(u.src, "https://cloud.umami.is/script.js");
  assert.equal(u.attrs["data-website-id"], UMAMI);
  assert.equal(g.src, "https://www.googletagmanager.com/gtag/js?id=G-TEST1234");
});

test("GA starts with ads off everywhere and analytics cookies off in the EEA, UK and Switzerland", () => {
  const w = fakeWindow();
  startThirdPartyAnalytics({ ga: "G-TEST1234" }, w);
  const calls = w.dataLayer.map((a) => Array.from(a));
  const [regional, global] = calls.filter((c) => c[0] === "consent");
  assert.equal(regional[2].analytics_storage, "denied");
  assert.deepEqual(regional[2].region, CONSENT_REGIONS);
  assert.ok(CONSENT_REGIONS.includes("DE") && CONSENT_REGIONS.includes("GB") && !CONSENT_REGIONS.includes("IN"));
  assert.equal(global[2].analytics_storage, "granted");
  for (const c of [regional, global]) for (const k of ["ad_storage", "ad_user_data", "ad_personalization"]) assert.equal(c[2][k], "denied");
  const config = calls.find((c) => c[0] === "config");
  assert.equal(config[2].allow_google_signals, false);
});

test("the owner's ?ignore opt-out, deploy previews and automated browsers are skipped", () => {
  const s = store();
  assert.equal(shouldTrack({ search: "?ignore", storage: s }), false);
  assert.equal(s.m["a-ignore"], "1");
  assert.equal(shouldTrack({ search: "", storage: s }), false, "stays off on later visits");
  assert.equal(shouldTrack({ search: "?ignore=0", storage: s }), true);
  assert.equal(shouldTrack({ hostname: "deploy-preview-4--resumeitsharsh.netlify.app", storage: store() }), false);
  assert.equal(shouldTrack({ webdriver: true, storage: store() }), false);
  const w = fakeWindow({ storage: store({ "a-ignore": "1" }) });
  assert.deepEqual(startThirdPartyAnalytics({ umami: UMAMI, ga: "G-TEST1234" }, w), { umami: false, ga: false });
  assert.equal(w.added.length, 0);
});
