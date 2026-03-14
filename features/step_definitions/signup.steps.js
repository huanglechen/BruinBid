const { Given, When, Then } = require("@cucumber/cucumber");
const { expect } = require("@playwright/test");

Given("I am on the signup page", async function () {
  await this.page.goto("/signup");
  await expect(this.page.getByRole("heading", { name: /Create an account/i })).toBeVisible();
});

When("I complete the signup form with a unique user", async function () {
  const suffix = Date.now();
  const username = `acc-${suffix}`;
  const email = `acc-${suffix}@example.com`;
  const password = "Password1!";

  await this.page.getByLabel(/^Username$/i).fill(username);
  await this.page.getByLabel(/^Email$/i).fill(email);
  await this.page.getByRole("textbox", { name: /^Password\b/i }).fill(password);
  await this.page.getByRole("textbox", { name: /^Confirm Password/i }).fill(password);
  await this.page.getByRole("button", { name: /Create Account/i }).click();
});

Then("I should be redirected to the login page", async function () {
  await expect(this.page).toHaveURL(/\/login/);
  await expect(this.page.getByLabel(/Email/i)).toBeVisible();
});

When("I enter an invalid email during signup", async function () {
  await this.page.getByLabel(/^Username$/i).fill("bademailuser");
  await this.page.getByLabel(/^Email$/i).fill("invalid-email");
  await this.page.getByRole("textbox", { name: /^Password\b/i }).fill("Password1!");
  await this.page.getByRole("textbox", { name: /^Confirm Password/i }).fill("Password1!");
  await this.page.getByRole("button", { name: /Create Account/i }).click();
});

Then("I should see an email validation error", async function () {
  const message = await this.page.locator('input[name="email"]').evaluate((el) => el.validationMessage);
  expect(message && message.toLowerCase()).toContain("valid");
});
