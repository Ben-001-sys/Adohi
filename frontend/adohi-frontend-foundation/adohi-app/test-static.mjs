import fs from "node:fs";
const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const js = fs.readFileSync(new URL("./app.js", import.meta.url), "utf8");

const checks = [
  ["semantic main exists", html.includes('id="main"')],
  ["mobile nav exists", html.includes('id="bottomNav"')],
  ["design tokens exist", css.includes("--brand-primary") && css.includes("--offline")],
  ["reduced motion exists", css.includes("prefers-reduced-motion")],
  ["context spaces exist", /personal:[\s\S]*creator:[\s\S]*business:/.test(js)],
  ["earned discovery is configurable", js.includes("collectionQualifiedViews") && js.includes("CONFIG.discoveryPolicy")],
  ["offline queue exists", js.includes("syncQueue") && js.includes("Saved on this device")],
  ["checkout blocks offline authority", js.includes("SERVER_CONFIRMATION_REQUIRED")],
  ["opaque link pattern exists", js.includes("go.adohi.com/")],
  ["provider names absent from normal HTML shell", !/(Keycloak|Vendure|Payload|Supabase|Revive|Prebid)/i.test(html)]
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failed++;
}
if (failed) process.exit(1);
console.log(`\n${checks.length} static acceptance checks passed.`);
