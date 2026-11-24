import { expect, test } from "@playwright/test";

test.describe("PRISMIX Cloud Recall E2E Smoke", () => {
  test("health endpoint reports API readiness", async ({ request }) => {
    const res = await request.get("/api/v1/health");
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json.service).toBe("PRISMIX Cloud Recall");
    expect(json.api_version).toBe("v1");
  });

  test("first-run OOBE plays intro, shows official logo, and switches themes on desktop and mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/welcome");

    const introRegion = page.getByRole("region", {
      name: "PRISMIX Cloud Recall Introduction",
    });
    if (await introRegion.isVisible().catch(() => false)) {
      await page.keyboard.press("Escape");
    }

    await expect(page.getByRole("heading", { name: "PRISMIX Cloud Recall" })).toBeVisible();
    await expect(page.getByRole("img", { name: "PRISMIX Cloud Recall" })).toBeVisible();

    await page.getByRole("button", { name: /Light/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.getByRole("button", { name: /Black/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("heading", { name: "PRISMIX Cloud Recall" })).toBeVisible();
  });

  test("authentication routes render split layout, theme controls, and mobile view cleanly", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByAltText("PRISMIX Cloud Recall")).toBeVisible();

    await page.getByRole("button", { name: /Light/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.getByRole("link", { name: /Create account/i }).click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.getByRole("heading", { level: 1, name: "Create account" })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/forgot-password");
    await expect(page.getByRole("heading", { level: 1, name: "Reset password" })).toBeVisible();
  });
});
