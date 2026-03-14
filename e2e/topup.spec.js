import { test, expect, createUserViaApi, loginThroughUi } from "./test-base";

test.describe("Top up flow", () => {
  test("redirects unauthenticated users to login", async ({ page }) => {
    await page.goto("/topup");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("button", { name: /Log In/i })).toBeVisible();
  });

  test("submits a preset amount when authenticated", async ({ page }) => {
    const user = await createUserViaApi({});

    await loginThroughUi(page, { email: user.email, password: user.password });
    await page.goto("/topup");
    await page.getByRole("button", { name: "$5", exact: true }).click();
    await page.getByRole("button", { name: /Top Up/i }).click();

    await expect(page.getByText(/Added \$5 to your balance/i)).toBeVisible();
  });
});
