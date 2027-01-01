import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const mobileNav = app.match(/<nav className="mobile-nav"[\s\S]*?<\/nav>/)?.[0] ?? "";

test("mobile navigation exposes the localized Sub Checker link accessibly", () => {
  assert.ok(mobileNav, "mobile navigation should exist");
  assert.match(mobileNav, /href=\{SUB_CHECKER\}/);
  assert.match(mobileNav, /aria-label=\{t\.navChecker\}/);
  assert.match(mobileNav, /title=\{t\.navChecker\}/);
  assert.match(mobileNav, /<span>\{t\.navChecker\}<\/span>/);
});

test("mobile header styles the checker link and compacts all controls below 380px", () => {
  assert.match(css, /\.mobile-nav button,\.mobile-nav a\{/);
  assert.match(css, /\.mobile-nav button span,\.mobile-nav a span\{display:none\}/);
  const compact = css.slice(css.lastIndexOf("@media (max-width:380px)"));
  assert.match(compact, /\.header-link\{padding:8px 6px\}/);
  assert.match(compact, /\.lang-switch button\{padding:5px 6px;min-width:30px;min-height:36px\}/);
  assert.match(compact, /\.header-inner\{gap:4px\}/);
  assert.match(compact, /\.mobile-nav button,\.mobile-nav a\{padding:8px 6px\}/);
});

test("index.html ships a bilingual noscript fallback", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const m = html.match(/<noscript>([\s\S]*?)<\/noscript>/);
  assert.ok(m, "expected a noscript block");
  assert.match(m[1], /جاوااسکریپت/);
  assert.match(m[1], /JavaScript/);
});
