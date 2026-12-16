import { test, expect } from "@playwright/test";

test("3D campus, multi-category legend and HSS bridge levels", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const canvas = page.locator(".canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true", {
    timeout: 15000,
  });
  await expect(canvas).toHaveAttribute("data-view", "3d");
  await expect(canvas).toHaveAttribute("data-models", "illustrated", {
    timeout: 12000,
  });
  await page.screenshot({ path: info.outputPath("3d.png") });
  await button("Switch to 2D").click();
  await expect(canvas).toHaveAttribute("data-view", "2d");
  await button("Switch to 3D").click();
  await button("Legend and filters").click();
  await expect(page.getByRole("list", { name: "Map symbols" })).toBeVisible();
  for (const label of ["Footpath", "Footbridge", "Stairs", "Crossing", "Tree"])
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("276 mapped places");
  await button("Dining").click();
  await button("Libraries").click();
  for (const label of ["Dining", "Libraries"])
    await expect(button(label)).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: info.outputPath("legend.png") });
  await button("Done").click();
  const input = page.getByRole("textbox");
  await input.fill("HSS 103A");
  await expect(page.getByText(/No matches in these categories/)).toBeVisible();
  await button("All").click();
  await input.press("Enter");
  await expect(page.getByText("Room 103A")).toBeVisible();
  const door = page.getByRole("combobox", { name: "Entrance" });
  await expect(page.locator(".door-marker")).toHaveCount(7);
  for (const name of [
    "A, Northwest end",
    "B, McClung Tower side",
    "C, East walkway",
    "D, Southeast end",
    "E, Southwest walkway",
    "F, Bridge level",
    "G, Below the bridge",
  ]) {
    await button("Entrance " + name).click();
    await expect(door).toHaveValue(name[0]);
  }
  await page.screenshot({ path: info.outputPath("hss.png") });
  await button("Walking directions").click();
  await page
    .locator(".row")
    .filter({ hasText: "Haslam Business Building" })
    .click();
  await expect(page.getByText(/Arrive at entrance G/)).toBeVisible();
  await expect(canvas).toHaveAttribute("data-route", "ready", {
    timeout: 10000,
  });
  await page.screenshot({ path: info.outputPath("class-walk.png") });
  expect(errors).toEqual([]);
});

test("switches the HSS departure between the bridge and lower entrances", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const search = page.getByRole("textbox");
  await search.fill("Haslam Business Building");
  await search.press("Enter");
  await page.getByRole("button", { name: "Walking directions" }).click();
  await search.fill("HSS");
  await page
    .locator(".row")
    .filter({ hasText: "Humanities and Social Sciences" })
    .click();

  const departure = page.getByRole("combobox", { name: "Departure entrance" });
  const startDoor = page.getByText(/^Start at entrance /);
  await expect(startDoor).toBeVisible();
  if (info.project.name === "phone") {
    await expect(departure).toBeHidden();
    await page.getByRole("button", { name: "Expand panel" }).click();
  }
  await expect(departure).toHaveValue("");
  const shortestStart = await startDoor.innerText();
  await departure.selectOption("F");
  await expect(startDoor).toHaveText(/Start at entrance F · Bridge level/);
  await departure.selectOption("G");
  await expect(startDoor).toHaveText(/Start at entrance G · Below the bridge/);
  await expect(
    page.getByText("May include stairs. Follow posted signs."),
  ).toBeVisible();
  await departure.selectOption("");
  await expect(startDoor).toHaveText(shortestStart);
});

test("landmarks stay selectable in both views and work without the model file", async ({
  page,
}, info) => {
  test.setTimeout(55000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const canvas = page.locator(".canvas");
  const search = page.getByRole("textbox");
  await expect(canvas).toHaveAttribute("data-models", "illustrated", {
    timeout: 15000,
  });
  for (const [code, name, id] of [
    ["AYR", "Ayres Hall", "ayres-hall"],
    ["SSH", "Neyland Stadium", "osm--21459078"],
  ]) {
    await search.fill(code);
    await search.press("Enter");
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(canvas).toHaveAttribute("data-focused", id, {
      timeout: 10000,
    });
    await page.screenshot({
      path: info.outputPath(code + ".png"),
      animations: "disabled",
    });
  }
  await page.getByRole("button", { name: "Switch to 2D" }).click();
  await expect(canvas).toHaveAttribute("data-view", "2d");
  await expect(
    page.getByRole("heading", { name: "Neyland Stadium", exact: true }),
  ).toBeVisible();
  const fallback = await page
    .context()
    .browser()!
    .newPage({ serviceWorkers: "block", baseURL: info.project.use.baseURL });
  try {
    await fallback.route("**/architecture.bin", (route) => route.abort());
    await fallback.goto("/");
    await expect(fallback.locator(".canvas")).toHaveAttribute(
      "data-ready",
      "true",
      { timeout: 15000 },
    );
    await expect(fallback.locator(".canvas")).toHaveAttribute(
      "data-models",
      "basic",
    );
    await fallback.getByRole("textbox").fill("AYR");
    await fallback.getByRole("textbox").press("Enter");
    await expect(
      fallback.getByRole("heading", { name: "Ayres Hall", exact: true }),
    ).toBeVisible();
  } finally {
    await fallback.close();
  }
});
