const { Given, When, Then } = require("@cucumber/cucumber");
const { expect } = require("@playwright/test");

function futureDateTime() {
  const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  const y = dt.getFullYear();
  const m = pad(dt.getMonth() + 1);
  const d = pad(dt.getDate());
  const h = pad(dt.getHours());
  const min = pad(dt.getMinutes());
  return `${y}-${m}-${d}T${h}:${min}`;
}

Given("I am logged in as {string} with user id {int}", async function (username, userId) {
  this.currentUser = { username, userId };
  await this.page.addInitScript(({ username, userId }) => {
    window.localStorage.setItem(
      "bruinbid:user",
      JSON.stringify({ user_id: userId, username, balance: 10 })
    );
    window.localStorage.setItem("bruinbid:token", "test-token");
  }, { username, userId });
});

Given("auction create APIs accept new listings", async function () {
  await this.page.route("**/api/auctions", async (route, request) => {
    if (request.method() === "POST") {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ auction_id: 42 }),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            auction_id: 42,
            title: "Vintage Camera",
            seller: "seller",
            seller_user_id: 1,
            starting_bid: 100,
            current_bid: 120,
            highest_bidder: "bob",
            highest_bidder_id: 5,
            status: "active",
            end_time: "2030-01-01T00:00:00Z",
          },
        ]),
      });
    }
  });
});

When("I submit a valid auction form", async function () {
  await this.page.goto("/auctions/new");
  await this.page.getByLabel(/Title/i).fill("Vintage Camera");
  await this.page.getByLabel(/Description/i).fill("Old but gold.");
  await this.page.getByLabel(/Starting Bid/i).fill("100");
  await this.page.getByLabel(/Minimum Bid Increment/i).fill("1");
  await this.page.getByLabel(/End Time/i).fill(futureDateTime());
  await this.page.getByRole("button", { name: /Create Auction/i }).click();
});

Then("I should land on the home page and see the new auction in the list", async function () {
  await expect(this.page).toHaveURL(/\/$/);
  await expect(this.page.getByText(/Vintage Camera/i)).toBeVisible();
});

When("I submit an auction form without a title", async function () {
  await this.page.goto("/auctions/new");
  await this.page.locator('input[name="title"]').evaluate((el) => el.removeAttribute("required"));
  await this.page.getByLabel(/Description/i).fill("Missing title");
  await this.page.getByLabel(/Starting Bid/i).fill("50");
  await this.page.getByLabel(/Minimum Bid Increment/i).fill("1");
  await this.page.getByLabel(/End Time/i).fill(futureDateTime());
  await this.page.getByRole("button", { name: /Create Auction/i }).click();
});

Then("I should see an auction creation error message", async function () {
  await expect(this.page.getByText(/Title is required/i)).toBeVisible({ timeout: 10000 });
});

Given("active auctions exist on the server", async function () {
  await this.page.route("**/api/auctions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          auction_id: 1,
          title: "MacBook",
          seller: "alice",
          seller_user_id: 5,
          starting_bid: 1000,
          current_bid: 1200,
          highest_bidder: "bob",
          highest_bidder_id: 7,
          status: "active",
          end_time: "2025-01-01T10:00:00Z",
        },
      ]),
    });
  });
});

When("I visit the homepage", async function () {
  await this.page.goto("/");
});

Then("I should see active auction cards", async function () {
  await expect(this.page.getByText(/MacBook/i)).toBeVisible();
});
