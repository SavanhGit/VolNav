import { test, expect } from "@playwright/test";
test("search, bookmark, draw a route, and reload offline", async ({
  page,
  context,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text() + m.location().url);
  });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const search = page.getByRole("textbox");
  await expect(page.locator(".maplibregl-ctrl-scale")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator(".canvas")).toHaveAttribute("data-ready", "true", {
    timeout: 15000,
  });
  await page.screenshot({ path: info.outputPath("campus.png") });
  await search.fill("hbb");
  await search.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Haslam Business Building" }),
  ).toBeVisible();
  await button("Close").click();
  await search.fill("FSB");
  await expect(page.locator(".row")).toHaveCount(2);
  await search.fill("HSS 103");
  await expect(page.locator(".row")).toHaveCount(2);
  await page.locator(".row").first().click();
  await expect(page.getByText("Room 103A")).toBeVisible();
  await button("Save place").click();
  await button("Close").click();
  await page.locator(".right .saved").click();
  await expect(page.locator(".row")).toHaveCount(1);
  await search.fill("Ayres G003");
  await search.press("Enter");
  await button("Walking directions").click();
  await page.locator(".row").filter({ hasText: "Student Union" }).click();
  await expect(button("End route")).toBeVisible();
  await expect(page.locator(".canvas")).toHaveAttribute("data-route", "ready", {
    timeout: 10000,
  });
  await page.screenshot({ path: info.outputPath("route.png") });
  await button("End route").click();
  await button("Close").click();
  await button("Menu").click();
  await expect(page.getByText("Available offline")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".maplibregl-ctrl-scale")).toBeVisible({
    timeout: 12000,
  });
  await search.fill("Haslam102");
  await expect(page.locator(".row")).toHaveCount(1);
  expect(errors).toEqual([]);
});
