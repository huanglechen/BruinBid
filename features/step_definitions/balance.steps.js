const { Given, When, Then } = require("@cucumber/cucumber");
const { expect } = require("@playwright/test");

const USER_KEY = "bruinbid:user";
const TOKEN_KEY = "bruinbid:token";

function setLoggedInUser(page, { username, userId, balance, token = "test-token" }) {
  return page.addInitScript(
    ({ userKey, tokenKey, username, userId, balance, token }) => {
      window.localStorage.setItem(
        userKey,
        JSON.stringify({ user_id: userId, username, balance })
      );
      window.localStorage.setItem(tokenKey, token);
    },
    { userKey: USER_KEY, tokenKey: TOKEN_KEY, username, userId, balance, token }
  );
}

Given("top up API accepts balance updates", async function () {
  await this.page.route("**/api/users/1/topup", async (route) => {
    const body = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user: { user_id: 1, username: "alice", balance: 10 + (body?.amount || 0) } }),
    });
  });
});

When("I select a preset top up amount", async function () {
  await this.page.goto("/topup");
  await this.page.getByRole("button", { name: "$5", exact: true }).click();
  await this.page.getByRole("button", { name: /Top Up/i }).click();
});

Then("my balance top up should succeed", async function () {
  await expect(this.page.getByText(/Added \$5 to your balance/i)).toBeVisible();
});

Given("I am logged in as {string} with user id {int} and balance {int}", async function (username, userId, balance) {
  this.currentBalance = balance;
  this.currentUserId = userId;
  this.currentUsername = username;
  await setLoggedInUser(this.page, { username, userId, balance });
});

Given("withdraw API accepts balance withdrawals", async function () {
  const userId = this.currentUserId || 1;
  await this.page.route(`**/api/users/${userId}/withdraw`, async (route) => {
    const body = route.request().postDataJSON();
    const amount = Number(body?.amount || 0);
    const current = Number(this.currentBalance ?? 0);
    const nextBalance = Math.max(0, current - amount);
    this.currentBalance = nextBalance;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { user_id: userId, username: this.currentUsername || "user", balance: nextBalance },
      }),
    });
  });
});

When("I withdraw a preset amount", async function () {
  await this.page.goto("/profile/withdraw");
  await this.page.getByRole("button", { name: "$5", exact: true }).click();
  await this.page.getByRole("button", { name: /Withdraw/i }).click();
});

Then("my withdrawal should succeed", async function () {
  await expect(this.page.getByText(/Withdrew \$5 from your balance/i)).toBeVisible();
});

When("I try to withdraw more than I have", async function () {
  await this.page.goto("/profile/withdraw");
  await this.page.getByRole("button", { name: "$100", exact: true }).click();
  await this.page.getByRole("button", { name: /Withdraw/i }).click();
});

Then("I should see a withdrawal error message", async function () {
  await expect(this.page.getByText(/You only have \$\d+ available/i)).toBeVisible();
});

When("I visit the withdraw page", async function () {
  await this.page.goto("/profile/withdraw");
});

Then("I should see a zero balance withdrawal message", async function () {
  await expect(this.page.getByText(/Withdrawal unavailable/i)).toBeVisible();
  await expect(this.page.getByText(/Your available balance is \$0/i)).toBeVisible();
});

Given("withdraw API rejects withdrawals", async function () {
  const userId = this.currentUserId || 1;
  await this.page.route(`**/api/users/${userId}/withdraw`, async (route) => {
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: "Withdrawals are temporarily unavailable." }),
    });
  });
});

Then("I should see a withdrawal failure message", async function () {
  await expect(this.page.getByText(/Withdrawals are temporarily unavailable/i)).toBeVisible();
});
