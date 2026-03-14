const { Given, When, Then } = require("@cucumber/cucumber");
const { expect } = require("@playwright/test");

Given("I am on the login page", async function () {
  await this.page.goto("/login");
});

When("I log in with valid credentials", async function () {
  await this.page.route("**/api/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { user_id: 1, username: "alice", balance: 50 },
      }),
    });
  });

  await this.page.getByLabel(/Email/i).fill("alice@example.com");
  await this.page.getByLabel(/Password/i).fill("Password1");
  await this.page.getByRole("button", { name: /Log In/i }).click();
});

Then("I should land on the home page", async function () {
  await expect(this.page).toHaveURL(/\/$/);
  await expect(this.page.getByRole("heading", { name: /All Auctions/i })).toBeVisible();
});

Then("I should see my username in the navigation", async function () {
  await expect(this.page.getByText(/Hi, alice/i)).toBeVisible();
});

When("I log in with invalid credentials", async function () {
  await this.page.route("**/api/login", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "Invalid email or password." }),
    });
  });

  await this.page.getByLabel(/Email/i).fill("wrong@example.com");
  await this.page.getByLabel(/Password/i).fill("badpassword");
  await this.page.getByRole("button", { name: /Log In/i }).click();
});

Then("I should stay on the login page with a login error", async function () {
  await expect(this.page).toHaveURL(/\/login$/);
  await expect(this.page.getByText(/Invalid email or password/i)).toBeVisible();
});
