import { test, expect } from "@playwright/test";
test("dashboard, five roster views, manual impact preview and persistence", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Workforce overview" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Monthly Roster", exact: true })
    .click();
  for (const view of ["Company", "Pod", "Brand", "Process", "Employee"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    if (view !== "Company")
      await page.getByLabel("Filter roster").selectOption({ index: 1 });
    await expect(page.locator("table tbody tr").first()).toBeVisible();
  }
  await page.locator("table tbody td button").first().click();
  await expect(page.getByText(/Impact preview/)).toBeVisible();
  await page.getByRole("button", { name: "Apply edit" }).click();
  await expect(page.getByRole("status")).toContainText("Version 2");
  await page.reload();
  await expect(page.locator("footer")).toContainText("Version 2");
});
test("loads shortage scenario and reports unresolved coverage", async ({
  page,
}) => {
  await page.goto("/#Settings");
  await page.getByText("Load demo scenario", { exact: true }).click();
  await page
    .getByLabel("Replace current draft with scenario")
    .selectOption("4");
  await page
    .getByRole("button", { name: "Load scenario", exact: true })
    .click();
  await page.locator('nav button[title="Conflict Center"]').click();
  await page
    .getByRole("button", { name: "Explain", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("Eligible backups");
});

test("mobile navigation, master data, export and approval guard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Workforce overview" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.locator('nav button[title="Processes"]').click();
  await page.getByRole("button", { name: "Add record" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("name", { exact: true })
    .fill("Subscriptions");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByRole("cell", { name: "Subscriptions" })).toBeVisible();
  await page.goto("/#Reports%20and%20Exports");
  const result = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Excel workbook" }).click();
  expect((await result).suggestedFilename()).toMatch(/xlsx$/);
  await page.goto("/#Approvals");
  await page.getByRole("button", { name: "Publish roster" }).click();
  await expect(page.getByRole("status")).toContainText("review");
});

test("unauthenticated clients cannot read or mutate team state", async ({
  request,
}) => {
  const read = await request.get("/api/workspace");
  expect(read.status()).toBe(403);
  const write = await request.post("/api/workspace", {
    data: { revision: 1, command: { type: "publish" } },
  });
  expect(write.ok()).toBe(false);
});

test("generation saves a revision and opens the roster", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Generate roster", exact: true })
    .click();
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Monthly Roster", exact: true }),
  ).toBeVisible();
  await expect(page.locator("footer")).toContainText("Version 2");
});

test("date repair reports reduced and unresolved conflicts", async ({
  page,
}) => {
  for (const [scenario, remaining] of [
    ["1", false],
    ["7", true],
  ] as const) {
    await page.goto("/#Settings");
    await page.getByText("Load demo scenario", { exact: true }).click();
    await page
      .getByLabel("Replace current draft with scenario")
      .selectOption(scenario);
    await page
      .getByRole("button", { name: "Load scenario", exact: true })
      .click();
    await page.locator('nav button[title="Conflict Center"]').click();
    await page
      .getByRole("button", { name: "Repair date", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: "Repaired" }),
    ).toContainText(
      remaining
        ? "Review the remaining conflicts"
        : "Critical conflicts: 4 → 2",
    );
  }
});

test("sidebar logo returns to the dashboard", async ({ page }) => {
  await page.goto("/#Settings");
  await expect(
    page.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "RosterWise home" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Workforce overview" }),
  ).toBeVisible();
});
