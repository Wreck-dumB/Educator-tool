/**
 * Phone notifications end to end, on the live site: the test parent turns
 * notifications on in a real (headed) Chromium, a parent_notifications row
 * is saved through the database (as the app would), and we wait for the
 * service worker to show it. Then checks the lock-screen text has no names,
 * that logging out unsubscribes, and that the dispatch endpoint refuses
 * callers without the secret. Cleans up its rows.
 * Uses installed Google Chrome: plain Chromium (no Google keys) drops push
 * subscriptions at random (410 "unsubscribed") — a test-browser problem only.
 * Usage: PLAYWRIGHT_BASE_URL=https://sparkplay-lyart.vercel.app node playwright/qa-push.script.js
 */
const { chromium } = require("@playwright/test");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs"); const path = require("path"); const os = require("os");
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL;
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
let pass = 0, fail = 0; const ok = (c, m) => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + m); };
(async () => {
  const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const parent = users.users.find((u) => u.email === "krondor2024+parent@gmail.com");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sp-push-"));
  const ctx = await chromium.launchPersistentContext(dir, { headless: false, channel: process.env.PUSH_BROWSER ?? "chrome", baseURL: BASE_URL, permissions: ["notifications"], args: ["--window-position=-2000,0"] });
  const page = ctx.pages()[0] ?? await ctx.newPage();
  // Outside caller without the secret
  const noSecret = await page.request.post("/api/push/dispatch", { data: { table: "parent_notifications", id: "00000000-0000-0000-0000-000000000000" } });
  ok(noSecret.status() === 401, `dispatch refuses callers without the secret (${noSecret.status()})`);

  await page.goto("/login"); await page.locator("#email").fill("krondor2024+parent@gmail.com"); await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click(); await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.goto("/parent");
  const prompt = page.getByTestId("phone-notifications");
  ok(await prompt.isVisible({ timeout: 15000 }).catch(() => false), "parent home shows the notifications prompt while off");
  await page.getByRole("button", { name: "Turn on notifications" }).click();
  const t0 = Date.now();
  const onMsg = await page.getByText("Notifications are on for this device.").waitFor({ timeout: 90000 }).then(() => true, () => false);
  const errText = onMsg ? "" : await prompt.innerText().catch(() => "");
  console.log(`  (switching on took ${Math.round((Date.now() - t0) / 1000)} s)`);
  ok(onMsg, "turning on works" + (onMsg ? "" : ` (${errText.replace(/\n/g, " ").slice(0, 160)})`));
  const { data: subs } = await admin.from("push_subscriptions").select("id, device_label").eq("user_id", parent.id);
  ok((subs ?? []).length === 1, `one device saved (${(subs ?? []).length}, ${subs?.[0]?.device_label})`);

  const browserEp = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.endpoint ?? null);
  const { data: dbSubs } = await admin.from("push_subscriptions").select("endpoint, created_at").eq("user_id", parent.id);
  console.log("  browser:", browserEp && browserEp.slice(-24), " saved:", (dbSubs ?? []).map((x) => x.endpoint.slice(-24) + " " + x.created_at).join(", "));
  ok(browserEp && (dbSubs ?? []).some((x) => x.endpoint === browserEp), "saved subscription is this browser's current one");
  // A notification saved the way the app saves one
  const { data: n, error } = await admin.from("parent_notifications").insert({ recipient_user_id: parent.id, type: "new_message", title: "QA-AUTO message about Kai", body: "QA-AUTO Kai had a great day", href: "/parent/messages" }).select("id").single();
  ok(!error, "notification row saved");
  let shown = [];
  for (let i = 0; i < 20 && !shown.length; i++) {
    await page.waitForTimeout(1500);
    shown = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((x) => ({ title: x.title, body: x.body, url: x.data?.url })));
  }
  ok(shown.length > 0, `phone notification arrived (${JSON.stringify(shown[0] ?? null)})`);
  ok(shown.length > 0 && !/kai|QA-AUTO/i.test(shown[0].title + shown[0].body), "lock-screen text has no child name or message wording");
  ok(shown.length > 0 && shown[0].url === "/parent/messages", "tapping opens the messages page");

  // Test button
  await page.goto("/security#notifications");
  await page.getByRole("button", { name: "Send a test" }).click();
  const status = page.getByRole("status");
  await status.waitFor({ timeout: 20000 }).catch(() => {});
  const said = await status.innerText().catch(() => "");
  // The test button is limited to 10 an hour per person; repeated QA runs hit it.
  ok(/Sent\. It should appear|enough tests for now/.test(said), `Security page test push answers (${said})`);

  // Log out → this browser stops getting notifications
  await page.context().clearCookies(); await page.goto("/login"); await page.waitForTimeout(3000);
  const stillSub = await page.evaluate(async () => !!(await (await navigator.serviceWorker.ready).pushManager.getSubscription()));
  ok(!stillSub, "login page switches this browser's notifications off");

  await admin.from("parent_notifications").delete().like("title", "QA-AUTO%");
  await admin.from("push_subscriptions").delete().eq("user_id", parent.id);
  await ctx.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${pass} passed, ${fail} failed`);
})().catch(async (e) => { console.error(e); await admin.from("parent_notifications").delete().like("title", "QA-AUTO%"); process.exit(1); });
