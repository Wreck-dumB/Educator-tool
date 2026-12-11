import { test, expect, type Browser } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import path from "path";
import { PRINTABLE_LIBRARY, audienceOf } from "../../src/lib/printables/catalogue";
import { authFile, emailFor, env, type Role } from "./env";

/**
 * SparkPlay at Home, family side:
 *  - "We tried it!": a family posts a note + photo for a play idea, the
 *    educator sees it in From Home and replies, the family sees the reply,
 *    and can remove their post.
 *  - "Play at home": the family printables shelf and its print pages,
 *    including the picture outlines (which used to be staff-only).
 *
 * The idea is made straight in the database as the test Director, then
 * discarded at the end.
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

const NOTE = `Suite test ${Date.now()}: we counted 12 spoons!`;
const REPLY = "Thank you! Suite test reply.";

test.describe.serial("We tried it!", () => {
  let ideaId = "";
  let observationId = "";
  let director: SupabaseClient;

  test.beforeAll(async () => {
    const parent = await signedIn("parent");
    const { data: links } = await parent.from("parent_child_links").select("child_id");
    const childId = links?.[0]?.child_id;
    expect(childId, "test parent has a linked child").toBeTruthy();

    director = await signedIn("director");
    const { data: me } = await director.auth.getUser();
    const { data: child } = await director.from("children").select("owner_user_id").eq("id", childId!).maybeSingle();
    expect(child, "test Director can see the parent's child").toBeTruthy();
    const { data: idea, error } = await director
      .from("home_learning_ideas")
      .insert({
        owner_user_id: child!.owner_user_id,
        child_id: childId!,
        status: "sent",
        title: "Suite test: spoon counting",
        why_this_idea: "Your child has loved counting at the centre.",
        steps: ["Put out some spoons", "Count them together"],
        sent_at: new Date().toISOString(),
        sent_by: me.user!.id,
      })
      .select("id")
      .single();
    expect(error?.message).toBeUndefined();
    ideaId = idea!.id;
  });

  test.afterAll(async () => {
    if (!ideaId) return;
    if (observationId) {
      const { data: obs } = await director.from("observations").select("photo_url").eq("id", observationId).maybeSingle();
      await director.from("observations").delete().eq("id", observationId);
      // The copied photo: only removable with the service key (local runs).
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || (() => { try { return env("SUPABASE_SERVICE_ROLE_KEY"); } catch { return ""; } })();
      if (obs?.photo_url && serviceKey) {
        await createClient(env("NEXT_PUBLIC_SUPABASE_URL"), serviceKey, { auth: { persistSession: false } })
          .storage.from("observation-photos").remove([obs.photo_url]);
      }
    }
    const parent = await signedIn("parent");
    await parent.from("home_learning_tries").delete().eq("idea_id", ideaId);
    await parent
      .from("parent_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("type", "home_learning_reply")
      .is("read_at", null);
    await director.from("home_learning_ideas").update({ status: "discarded" }).eq("id", ideaId);
    await director
      .from("staff_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("type", "home_learning_tried")
      .is("read_at", null);
  });

  test("family posts a note and a photo", async ({ browser }) => {
    const page = await pageAs(browser, "parent");
    await page.goto("/parent");
    await page.locator(`a[href="/parent/ideas/${ideaId}#tried"]`).click();
    await expect(page.getByTestId("we-tried-it")).toBeVisible();
    await page.getByLabel("How did it go?").fill(NOTE);
    await page.locator("#tried-photo").setInputFiles(path.resolve(__dirname, "../../public/icons/icon-512.png"));
    await expect(page.getByAltText("The photo you chose")).toBeVisible();
    await page.getByRole("button", { name: /^Send to .* educators$/ }).click();
    await expect(page.getByText(/Sent! .* educators have been told/)).toBeVisible();
    const box = page.getByTestId("we-tried-it");
    await expect(box.getByText(NOTE)).toBeVisible();
    const img = box.locator("li img").first();
    await expect(img).toBeVisible();
    expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    // Shrunk to a JPEG on the phone before upload.
    expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeLessThanOrEqual(1600);
  });

  test("educator sees it in From Home and replies", async ({ browser }) => {
    const page = await pageAs(browser, "director");
    await page.goto("/home-learning");
    await expect(page.getByTestId("from-home-stats")).toBeVisible();
    const post = page.getByTestId("from-home-post").filter({ hasText: NOTE });
    await expect(post).toBeVisible();
    await page.goto(`/home-learning/${ideaId}`);
    const mine = page.getByTestId("from-home-post").filter({ hasText: NOTE });
    await mine.getByLabel(/Reply to the family/).fill(REPLY);
    await mine.getByRole("button", { name: /reply/i }).click();
    await expect(page.getByText("Saved. The family can see it.")).toBeVisible();
    await expect(page.getByText(REPLY)).toBeVisible();
  });

  test("educator saves it to the learning record, once", async ({ browser }) => {
    const page = await pageAs(browser, "director");
    await page.goto(`/home-learning/${ideaId}`);
    const mine = page.getByTestId("from-home-post").filter({ hasText: NOTE });
    await mine.getByText("📒 Save to learning record").click();
    await mine.getByLabel(/Your reflection/).fill("Suite test reflection: one-to-one counting.");
    await mine.getByRole("button", { name: /^Save to .* learning record$/ }).click();
    await page.waitForURL(/\/observations\/saved\?obs=/);
    observationId = new URL(page.url()).searchParams.get("obs")!;
    expect(observationId).toMatch(/^[0-9a-f-]{36}$/);

    const { data: obs } = await director
      .from("observations")
      .select("child_id, note_text, observation_title, observation_type, photo_url")
      .eq("id", observationId)
      .single();
    expect(obs!.observation_title).toBe("At home: Suite test: spoon counting");
    expect(obs!.observation_type).toBe("learning_story");
    expect(obs!.note_text).toContain(NOTE);
    expect(obs!.note_text).toContain("Suite test reflection");
    // The photo comes across only with the child's current photo consent.
    const { data: consent } = await director.rpc("child_photo_consent", { _child_ids: [obs!.child_id] });
    const given = (consent as { status: string }[] | null)?.[0]?.status === "given";
    if (given) expect(obs!.photo_url).toBeTruthy();
    else {
      expect(obs!.photo_url).toBeNull();
      await expect(page.getByText(/Saved without the photo/)).toBeVisible();
    }

    await page.goto(`/home-learning/${ideaId}`);
    const after = page.getByTestId("from-home-post").filter({ hasText: NOTE });
    await expect(after.getByText(/In .* learning record/)).toBeVisible();
    await expect(after.getByText("📒 Save to learning record")).toHaveCount(0);
  });

  test("family sees the reply, then removes the post", async ({ browser }) => {
    const page = await pageAs(browser, "parent");
    await page.goto(`/parent/ideas/${ideaId}`);
    await expect(page.getByText(REPLY)).toBeVisible();
    await expect(page.getByText(/Added to .* learning record/)).toBeVisible();
    const item = page.getByTestId("we-tried-it").locator("li").filter({ hasText: NOTE });
    await item.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("Removed.")).toBeVisible();
    await expect(page.getByText(NOTE)).toHaveCount(0);
  });

  test("an empty post is refused", async ({ browser }) => {
    const page = await pageAs(browser, "parent");
    await page.goto(`/parent/ideas/${ideaId}`);
    await page.getByRole("button", { name: /^Send to .* educators$/ }).click();
    await expect(page.getByText("Add a photo or a few words about how it went.")).toBeVisible();
  });
});

test.describe("Play at home (family printables)", () => {
  test.use({ storageState: authFile("parent") });

  test("shelf opens, a craft prints with its pictures", async ({ page }) => {
    await page.goto("/parent/play?age=all");
    await expect(page.getByTestId("shelf-together")).toBeVisible();
    await expect(page.getByTestId("shelf-make")).toBeVisible();
    await page.goto("/parent/play?age=all&q=puppets");
    const link = page.locator('a[href="/parent/print/craft-stick-puppets-aussie"]');
    await expect(link).toBeVisible();
    await link.click();
    await expect(page.getByRole("link", { name: "← Play at home" })).toBeVisible();
    await expect(page.locator("svg[aria-label]").first()).toBeVisible();
    const hrefs = await page.locator("svg image").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const h of hrefs) {
      const r = await page.request.get(h!);
      expect(r.status(), h!).toBe(200);
      expect(r.headers()["content-type"]).toContain("image/png");
    }
  });

  test("educator-only cards aren't offered to families", async ({ page }) => {
    const educatorOnly = PRINTABLE_LIBRARY.find((e) => e.source === "sheet" && audienceOf(e) === "educator");
    expect(educatorOnly).toBeTruthy();
    const r = await page.goto(`/parent/print/${educatorOnly!.id}`);
    expect(r?.status()).toBe(404);
  });
});
