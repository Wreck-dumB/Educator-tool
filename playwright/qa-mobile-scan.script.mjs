/**
 * Phone + tablet layout scan: opens every staff menu page (Director, 2IC,
 * Staff) and every family page (Parent) at iPhone and iPad sizes and reports,
 * per page:
 *  - overflow: the page scrolls sideways (and the widest elements causing it)
 *  - tiny: visible buttons/links/inputs under 24px (WCAG 2.5.8 minimum)
 *  - small: tap targets under 40px tall (hard to hit with a finger)
 *  - zoomInputs: text boxes with font under 16px (iPhone zooms in on tap)
 * Read-only. Uses the suite's saved logins (run `npm run test:suite` first).
 *
 * Usage: node playwright/qa-mobile-scan.script.mjs [phone|tablet|both] [shotsDir]
 * Env: PLAYWRIGHT_BASE_URL (default https://sparkplay-lyart.vercel.app)
 * Prints one RESULT::{json} line per page.
 */
import { chromium, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.PLAYWRIGHT_BASE_URL || "https://sparkplay-lyart.vercel.app";
const which = process.argv[2] || "both";
const shots = process.argv[3];

const navSrc = fs.readFileSync(path.join(here, "..", "src/components/layout/navConfig.ts"), "utf8");
// Parse items: href + manager/director flags.
const items = [...navSrc.matchAll(/\{ href: "([^"]+)"[^}]*\}/g)].map((m) => ({
  href: m[1],
  manager: /manager: true/.test(m[0]),
  director: /director: true/.test(m[0]),
}));
const canSee = (i, role) => role === "director" || (!i.director && (role === "2ic" || !i.manager));
const PARENT = ["/parent", "/parent/our-day", "/parent/my-child", "/parent/observations", "/parent/diary", "/parent/messages", "/parent/requests", "/parent/absences", "/parent/casual-days", "/parent/permission-slips", "/parent/enrolment", "/parent/file", "/parent/wall", "/parent/behaviour-support", "/parent/records"];
const SKIP = new Set(["/signin"]);

const SIZES = {
  phone: { ...devices["iPhone 13"], defaultBrowserType: undefined },
  tablet: { ...devices["iPad (gen 7)"], defaultBrowserType: undefined },
};

async function scan(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const overflowPx = document.documentElement.scrollWidth - vw;
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && r.right > 0 && r.left < vw && s.visibility !== "hidden" && s.display !== "none";
    };
    const desc = (el) => {
      const t = (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40);
      const cls = (el.className && typeof el.className === "string" ? el.className : "").split(" ").slice(0, 4).join(".");
      return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${t ? ` "${t}"` : ""}`;
    };
    // Elements sticking out past the right edge, not inside a scrollable box.
    const offenders = [];
    if (overflowPx > 1) {
      for (const el of document.querySelectorAll("body *")) {
        if (!vis(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.right <= vw + 1) continue;
        let p = el.parentElement, inScroller = false;
        while (p && p !== document.body) {
          const ox = getComputedStyle(p).overflowX;
          if (ox === "auto" || ox === "scroll" || ox === "hidden") { inScroller = true; break; }
          p = p.parentElement;
        }
        if (inScroller) continue;
        // Keep the deepest: skip if a child also overflows.
        if ([...el.children].some((c) => c.getBoundingClientRect().right > vw + 1)) continue;
        offenders.push(`${desc(el)} right=${Math.round(r.right)}`);
        if (offenders.length >= 4) break;
      }
    }
    const targets = [...document.querySelectorAll("a, button, input:not([type=hidden]), select, textarea, summary")].filter(vis).filter((el) => !el.closest("[inert]"));
    const tiny = [], small = [];
    for (const el of targets) {
      if (el.type === "checkbox" || el.type === "radio") continue; // usually inside a bigger label
      const r = el.getBoundingClientRect();
      // Inline text links inside a paragraph are exempt (WCAG "inline").
      if (el.tagName === "A" && getComputedStyle(el).display === "inline" && el.closest("p, li")) continue;
      if (r.height < 24 || r.width < 24) tiny.push(`${desc(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      else if (r.height < 40) small.push(`${desc(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const zoomInputs = [...document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]), textarea, select")]
      .filter(vis)
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).length;
    return { overflowPx, offenders, tiny: tiny.slice(0, 6), tinyCount: tiny.length, small: small.slice(0, 12), smallCount: small.length, zoomInputs };
  });
}

const browser = await chromium.launch();
for (const sizeName of which === "both" ? ["phone", "tablet"] : [which]) {
  for (const role of ["director", "2ic", "staff", "parent"]) {
    const pages = role === "parent" ? PARENT : [...new Set(items.filter((i) => canSee(i, role)).map((i) => i.href))].filter((p) => !SKIP.has(p));
    const ctx = await browser.newContext({ ...SIZES[sizeName], storageState: path.join(here, ".auth", `suite-${role}.json`) });
    const page = await ctx.newPage();
    for (const p of pages) {
      try {
        await page.goto(BASE + p, { waitUntil: "load", timeout: 45000 });
        await page.waitForTimeout(400);
        const r = await scan(page);
        console.log("RESULT::" + JSON.stringify({ size: sizeName, role, page: p, url: new URL(page.url()).pathname, ...r }));
        if (shots) {
          fs.mkdirSync(shots, { recursive: true });
          await page.screenshot({ path: path.join(shots, `${sizeName}-${role}${p.replace(/\//g, "_")}.png`), fullPage: false });
        }
      } catch (e) {
        console.log("RESULT::" + JSON.stringify({ size: sizeName, role, page: p, error: String(e.message).slice(0, 200) }));
      }
    }
    await ctx.close();
  }
}
await browser.close();
