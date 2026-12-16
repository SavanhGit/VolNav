import { test, expect } from "@playwright/test";

test("search suggestions require a choice and preserve coverage and ambiguity", async ({
  page,
}, info) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  const input = page.getByRole("textbox");
  const rows = page.locator(".row");
  await page.locator(".canvas").waitFor({ state: "attached" });
  await input.focus();
  await expect(rows).toHaveCount(30);
  await page.getByRole("button", { name: /Show more places/ }).click();
  await expect(rows).toHaveCount(60);
  await expect(rows.nth(30)).toBeFocused();
  await input.fill("hodgs");
  await input.press("Enter");
  await expect(page.getByText("Did you mean?")).toBeVisible();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Walking preview");
  await input.press("ArrowDown");
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Hodges Library" }),
  ).toBeVisible();
  await expect(page.locator("main")).toHaveClass("night");
  await input.fill("hasalm");
  if (info.project.name === "phone") {
    await page.setViewportSize({ width: 390, height: 430 });
    await expect
      .poll(async () => {
        const rect = await page.locator(".search.panel").boundingBox();
        return rect ? rect.y + rect.height : Infinity;
      })
      .toBeLessThanOrEqual(430);
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("Walking preview");
  await expect(rows.filter({ hasText: "Chiller" })).toContainText("Map only");
  await page.getByRole("button", { name: "Libraries", exact: true }).click();
  await expect(rows).toHaveCount(0);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await input.fill("CMN");
  await expect(rows.first()).toContainText("Directory only");
  await input.fill("HSS 999");
  await expect(rows).toHaveCount(0);
  await input.fill("HSS 103");
  await expect(rows).toHaveCount(2);
  await input.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Room 103B")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".panel")).toHaveCount(0);
  await input.fill("HBB 102");
  await input.press("Enter");
  await expect(page.getByText("Room 102")).toBeVisible();
  await input.fill("hodgs");
  await expect(page.locator(".canvas")).toHaveAttribute("data-ready", "true", {
    timeout: 15000,
  });
  await page.screenshot({ path: info.outputPath("suggestion.png") });
});

test("panel sizes, rotation and GPS denial preserve manual routes", async ({
  page,
  context,
  isMobile,
}, info) => {
  test.skip(!isMobile, "Phone gestures");
  await context.grantPermissions([]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const input = page.getByRole("textbox");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const panel = page.locator(".sheet");
  const grip = page.getByRole("slider", { name: "Panel height" });
  await input.fill("LIB");
  await input.press("Enter");
  await expect(panel).toHaveAttribute("data-size", "half");
  await grip.press("ArrowDown");
  await expect(panel).toHaveAttribute("data-size", "compact");
  await button("Expand panel").click();
  await expect(panel).toHaveAttribute("data-size", "half");
  const handle = await grip.boundingBox();
  if (!handle) throw new Error("Missing grip");
  const x = handle.x + handle.width / 2,
    y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 170, { steps: 6 });
  await page.mouse.up();
  await expect(panel).toHaveAttribute("data-size", "expanded");
  await button("Shrink panel").click();
  await expect(panel).toHaveAttribute("data-size", "half");
  await button("Walking directions").click();
  await button("Use my location").click();
  await expect(page.getByRole("status")).toContainText("Location unavailable");
  await page.locator(".row").filter({ hasText: "Ayres Hall" }).click();
  await expect(panel).toHaveAttribute("data-size", "compact");
  await expect(page.locator(".door-note")).toContainText("Stairs");
  await expect(page.getByText(/Location unavailable/)).toHaveCount(0);
  await expect(page.locator(".canvas")).toHaveAttribute("data-route", "ready", {
    timeout: 15000,
  });
  await grip.press("End");
  await expect(panel).toHaveAttribute("data-size", "expanded");
  await expect(button("Change starting point")).toBeVisible();
  await grip.press("Home");
  await expect(panel).toHaveAttribute("data-size", "compact");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(grip).toBeHidden();
  await expect(button("End route")).toBeVisible();
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(grip).toBeVisible();
  await expect(panel).toHaveAttribute("data-size", "compact");
  await expect(page.locator(".canvas")).toHaveAttribute("data-route", "ready");
  await page.screenshot({ path: info.outputPath("small-route.png") });
  await button("Switch to 2D").click();
  await expect(page.locator(".canvas")).toHaveAttribute("data-view", "2d");
  await expect(page.locator(".door-note")).toContainText("Stairs");
  await expect(page.locator(".canvas")).toHaveAttribute("data-route", "ready");
  await page.screenshot({ path: info.outputPath("flat-route.png") });
  await button("End route").click();
  await expect(panel).toHaveAttribute("data-size", "half");
});
