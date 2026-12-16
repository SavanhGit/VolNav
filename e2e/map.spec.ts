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
  await expect(page.locator(".canvas")).toHaveAttribute(
    "data-models",
    "illustrated",
    { timeout: 15000 },
  );
  await search.fill("Haslam102");
  await expect(page.locator(".row")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("Hodges entrance choice, stairs and offline directions", async ({
  page,
  context,
}, info) => {
  await page.goto("/");
  const search = page.getByRole("textbox");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const entrance = page.getByRole("combobox", { name: "Entrance" });
  const find = async (code: string) => {
    await search.fill(code);
    await search.press("Enter");
  };
  const walkFrom = async (building: string) => {
    await button("Walking directions").click();
    await page.locator(".row").filter({ hasText: building }).click();
    await expect(button("End route")).toBeVisible();
  };

  await button("Menu").click();
  await expect(page.getByText("Available offline")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await find("LIB");
  await expect(entrance).toHaveValue("");
  await expect(page.getByText("Stairs at B")).toBeVisible();
  await expect(page.locator(".canvas")).toHaveAttribute("data-ready", "true", {
    timeout: 15000,
  });
  for (const name of [
    "Entrance A, Melrose Avenue",
    "Entrance B, Volunteer Boulevard, stairs",
    "Entrance C, West side",
  ]) {
    await button(name).click({ trial: true });
  }
  await page.screenshot({ path: info.outputPath("hodges.png") });
  await walkFrom("Ayres Hall");
  await expect(page.locator(".door-note")).toHaveText(
    "Arrive at entrance B · Volunteer Boulevard · Stairs",
  );
  await expect(page.locator(".canvas")).toHaveAttribute("data-route", "ready", {
    timeout: 10000,
  });
  await page.screenshot({ path: info.outputPath("stairs.png") });
  await button("End route").click();

  for (const label of ["A", "C"]) {
    if (label === "A") {
      const marker = button("Entrance A, Melrose Avenue");
      await marker.click();
      await expect(marker).toHaveAttribute("aria-pressed", "true");
      await expect(entrance).toHaveValue("A");
    } else {
      await entrance.selectOption(label);
    }
    await walkFrom("Ayres Hall");
    await expect(page.locator(".door-note")).toContainText(
      "Arrive at entrance " + label,
    );
    await expect(page.locator(".door-note")).not.toContainText("Stairs");
    await button("End route").click();
  }
  await button("Close").click();
  await find("AYR");
  await walkFrom("Hodges Library");
  await expect(page.locator(".door-note")).toHaveText(
    "Start at entrance B · Volunteer Boulevard · Stairs",
  );
});

test("Haslam has four selectable entrances and directional stairs at A", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const input = page.getByRole("textbox");
  const entrance = page.getByRole("combobox", { name: "Entrance" });
  const find = async (q: string) => {
    await input.fill(q);
    await input.press("Enter");
  };
  const from = async (name: string) => {
    await button("Walking directions").click();
    await page.locator(".row").filter({ hasText: name }).click();
    await expect(button("End route")).toBeVisible();
  };
  await find("HBB");
  await expect(page.getByText("Stairs down at A")).toBeVisible();
  await expect(page.locator(".canvas")).toHaveAttribute("data-ready", "true", {
    timeout: 15000,
  });
  await expect(page.locator(".door-marker")).toHaveCount(4);
  for (const [label, side] of [
    ["B", "Volunteer Boulevard"],
    ["C", "Stokely side"],
    ["D", "Circular plaza"],
    ["A", "Bridge side, stairs down"],
  ]) {
    await button("Entrance " + label + ", " + side).click();
    await expect(entrance).toHaveValue(label);
  }
  await page.screenshot({ path: info.outputPath("haslam.png") });
  await from("Student Union");
  await expect(page.locator(".door-note")).toHaveText(
    "Arrive at entrance A · Bridge side · Stairs down",
  );
  await expect(page.locator(".canvas")).toHaveAttribute("data-route", "ready");
  await page.screenshot({ path: info.outputPath("haslam-stairs.png") });
  await button("End route").click();
  await button("Close").click();
  await find("AYR");
  await from("Haslam Business Building");
  await expect(page.locator(".door-note")).toHaveText(
    "Start at entrance A · Bridge side · Stairs up",
  );
});
