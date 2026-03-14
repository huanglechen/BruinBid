import { test, expect } from "./test-base";

test.describe("Signup flow", () => {
  test("validates email and completes signup when username is available", async ({ page }) => {
    const suffix = Date.now();

    await page.goto("/signup");
    await page.getByRole("heading", { name: /Create an account/i }).waitFor();
    await page.getByLabel(/^Username$/i).fill(`alice-${suffix}`);
    await page.getByLabel(/^Email$/i).fill(`alice-${suffix}@example.com`);
    await page.getByRole("textbox", { name: /^Password\b/i }).fill("Password1");
    await page.getByRole("textbox", { name: /^Confirm Password/i }).fill("Password1");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(page).toHaveURL(/login/);
  });

  test("shows validation when email is invalid", async ({ page }) => {
    await page.goto("/signup");
    await page.getByRole("heading", { name: /Create an account/i }).waitFor();
    await page.getByLabel(/^Username$/i).fill("bob");
    await page.getByLabel(/^Email$/i).fill("bob@example");
    await page.getByRole("textbox", { name: /^Password\b/i }).fill("Password1");
    await page.getByRole("textbox", { name: /^Confirm Password/i }).fill("Password1");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(page.getByText(/valid email address/i)).toBeVisible();
  });
});
