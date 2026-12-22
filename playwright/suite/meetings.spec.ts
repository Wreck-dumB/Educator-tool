import { test, expect, type Browser } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { authFile, emailFor, env, type Role } from "./env";

/**
 * Staff meetings (migration 0110):
 *  - a family sends feedback and an educator adds input (name hidden);
 *  - the Director plans a meeting and the agenda drafts itself with both;
 *  - minutes are typed in, an action is given to the educator, minutes sent;
 *  - the educator reads the minutes (no editing) and sees their action;
 *  - the next meeting's agenda carries the open action forward;
 *  - the Director replies to the family, who sees it.
 * Everything made here is removed afterwards.
 */

const db = () =>
  createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
async function signedIn(role: Role): Promise<SupabaseClient> {
  const c = db();
  const { error } = await c.auth.signInWithPassword({ email: emailFor(role), password: env("TEST_LOGIN_PASSWORD") });
  if (error) throw new Error(`sign-in ${role}: ${error.message}`);
  return c;
}
const pageAs = async (browser: Browser, role: Role) => (await browser.newContext({ storageState: authFile(role) })).newPage();

const stamp = Date.now();
const FAMILY = `Suite test ${stamp}: could pick-up notes include sleep times?`;
const STAFF = `Suite test ${stamp}: we need more sun hats in the yard.`;
const ACTION = `Suite test ${stamp}: order 10 sun hats`;
const REPLY = `Suite test ${stamp}: great idea, starting next week.`;
const isoIn = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

test.describe.serial("Staff meetings", () => {
  const meetingIds: string[] = [];
  let director: SupabaseClient;
  let staffId = "";

  test.beforeAll(async () => {
    director = await signedIn("director");
    const staff = await signedIn("staff");
    staffId = (await staff.auth.getUser()).data.user!.id;
  });

  test.afterAll(async () => {
    for (const id of meetingIds) await director.from("staff_meetings").delete().eq("id", id);
    await director.from("meeting_suggestions").delete().like("body", `Suite test ${stamp}%`);
    for (const role of ["director", "staff"] as Role[]) {
      const c = await signedIn(role);
      await c.from("staff_notifications").update({ read_at: new Date().toISOString() })
        .in("type", ["meeting_action", "meeting_minutes", "family_feedback"]).is("read_at", null);
    }
    const parent = await signedIn("parent");
    await parent.from("parent_notifications").update({ read_at: new Date().toISOString() }).eq("type", "feedback_reply").is("read_at", null);
  });

  test("a family sends feedback", async ({ browser }) => {
    const page = await pageAs(browser, "parent");
    await page.goto("/parent/feedback");
    const form = page.getByTestId("family-feedback-form");
    await form.getByLabel("Idea").check();
    await form.getByLabel("Your feedback").fill(FAMILY);
    await form.getByRole("button", { name: "Send to the centre" }).click();
    await expect(page.getByText("Thank you. The centre has your feedback.")).toBeVisible();
    await expect(page.getByTestId("my-feedback").filter({ hasText: FAMILY })).toContainText("Sent");
  });

  test("an educator adds input with their name hidden", async ({ browser }) => {
    const page = await pageAs(browser, "staff");
    await page.goto("/meetings");
    await expect(page.getByTestId("plan-meeting")).toHaveCount(0);
    await page.getByLabel("Concern").check();
    await page.getByLabel("What would you like to raise?").fill(STAFF);
    await page.getByLabel("Don't show my name on the agenda").check();
    await page.getByRole("button", { name: "Add to next meeting" }).click();
    await expect(page.getByText(/It will be on the next meeting/)).toBeVisible();
  });

  test("Director plans a meeting: the agenda drafts itself", async ({ browser }) => {
    const page = await pageAs(browser, "director");
    await page.goto("/meetings");
    const plan = page.getByTestId("plan-meeting");
    await plan.getByLabel("Title").fill(`Suite test meeting ${stamp}`);
    await plan.getByLabel("Date").fill(isoIn(2));
    await plan.getByRole("button", { name: /Plan & draft agenda/ }).click();
    await page.waitForURL(/\/meetings\/[0-9a-f-]{36}\?planned=1/);
    meetingIds.push(page.url().match(/meetings\/([0-9a-f-]{36})/)![1]);
    await expect(page.getByText(/Agenda drafted with \d+ items?/)).toBeVisible();
    const fam = page.getByTestId("agenda-item").filter({ hasText: FAMILY });
    await expect(fam).toContainText("Idea from a family");
    const stf = page.getByTestId("agenda-item").filter({ hasText: STAFF });
    await expect(stf).toContainText("Concern from a team member");
    // Refreshing adds nothing twice
    await page.getByRole("button", { name: /Refresh agenda/ }).click();
    await expect(page.getByText(/Nothing new since the agenda was drafted|new items? added/)).toBeVisible();
    await expect(page.getByTestId("agenda-item").filter({ hasText: STAFF })).toHaveCount(1);
  });

  test("minutes typed in, an action given, minutes sent", async ({ browser }) => {
    const page = await pageAs(browser, "director");
    await page.goto(`/meetings/${meetingIds[0]}`);
    const stf = page.getByTestId("agenda-item").filter({ hasText: STAFF });
    await stf.getByLabel("Discussed").fill("Agreed the yard needs more shade and hats.");
    await stf.getByLabel("Decided").fill("Buy hats this month.");
    await stf.getByText("+ Add an action").click();
    await stf.getByLabel("What needs doing").fill(ACTION);
    await stf.getByLabel("Who").selectOption(staffId);
    await stf.getByLabel("By").fill(isoIn(14));
    await page.getByRole("button", { name: /Finish & send minutes/ }).click();
    await expect(page.getByText(/Minutes finished and sent to the team/)).toBeVisible();
    await expect(page.getByText(/Minutes sent/)).toBeVisible();

    await page.goto(`/meetings/${meetingIds[0]}/print`);
    await expect(page.getByRole("heading", { name: /minutes/ })).toBeVisible();
    await expect(page.getByText("Buy hats this month.")).toBeVisible();
    await expect(page.getByRole("cell", { name: ACTION })).toBeVisible();
  });

  test("the educator reads the minutes and sees their action", async ({ browser }) => {
    const page = await pageAs(browser, "staff");
    await page.goto(`/meetings/${meetingIds[0]}`);
    await expect(page.getByTestId("minutes-view")).toContainText("Buy hats this month.");
    await expect(page.getByTestId("minutes-form")).toHaveCount(0);
    await page.goto("/meetings");
    await expect(page.getByTestId("meeting-action").filter({ hasText: ACTION })).toBeVisible();
  });

  test("the next agenda carries the open action forward; the educator ticks it off", async ({ browser }) => {
    const page = await pageAs(browser, "director");
    await page.goto("/meetings");
    const plan = page.getByTestId("plan-meeting");
    await plan.getByLabel("Title").fill(`Suite test meeting ${stamp} (2)`);
    await plan.getByLabel("Date").fill(isoIn(9));
    await plan.getByRole("button", { name: /Plan & draft agenda/ }).click();
    await page.waitForURL(/\/meetings\/[0-9a-f-]{36}\?planned=1/);
    meetingIds.push(page.url().match(/meetings\/([0-9a-f-]{36})/)![1]);
    const carried = page.locator("#actions").getByTestId("agenda-item").filter({ hasText: ACTION });
    await expect(carried).toBeVisible();
    // Already discussed input doesn't come back
    await expect(page.getByTestId("agenda-item").filter({ hasText: STAFF })).toHaveCount(0);

    const staffPage = await pageAs(browser, "staff");
    await staffPage.goto("/meetings");
    await staffPage.getByTestId("meeting-action").filter({ hasText: ACTION }).getByRole("button", { name: /Done/ }).click();
    await expect(staffPage.getByText("Action updated.")).toBeVisible();
    await expect(staffPage.getByTestId("meeting-action").filter({ hasText: ACTION })).toHaveCount(0);
  });

  test("Director replies to the family, who sees it", async ({ browser }) => {
    const page = await pageAs(browser, "director");
    await page.goto("/meetings#input");
    const item = page.getByTestId("meeting-input").filter({ hasText: FAMILY });
    await item.getByLabel("Reply to the family").fill(REPLY);
    await item.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    const parent = await pageAs(browser, "parent");
    await parent.goto("/parent/feedback");
    const mine = parent.getByTestId("my-feedback").filter({ hasText: FAMILY });
    await expect(mine).toContainText(REPLY);
    await expect(mine).toContainText("Discussed at a staff meeting");
  });
});
