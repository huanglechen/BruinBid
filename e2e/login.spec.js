import { test, expect, createUserViaApi } from "./test-base";

test.describe("Login flow", () => {
  test("logs in with valid credentials", async ({ page }) => {
    const user = await createUserViaApi({});

    await page.goto("/login");
    await page.getByLabel(/Email/i).fill(user.email);
    await page.getByLabel(/Password/i).fill(user.password);
    await page.getByRole("button", { name: /Log In/i }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /All Auctions/i })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("bruinbid:user")))
      .not.toBeNull();
  });

  test("shows error on invalid credentials", async ({ page }) => {
    const user = await createUserViaApi({});

    await page.goto("/login");
    await page.getByLabel(/Email/i).fill(user.email);
    await page.getByLabel(/Password/i).fill("WrongPass1!");
    await page.getByRole("button", { name: /Log In/i }).click();

    await expect(page.getByText(/Invalid email or password/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
