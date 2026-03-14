const { Given, When, Then } = require("@cucumber/cucumber");
const { expect } = require("@playwright/test");

const baseAuction = {
  auction_id: 1,
  title: "Vintage Camera",
  seller: "seller",
  seller_user_id: 1,
  seller_id: 1,
  starting_bid: 100,
  current_bid: 120,
  min_increment: 5,
  highest_bidder: "alice",
  highest_bidder_id: 3,
  status: "active",
  end_time: "2030-01-01T00:00:00Z",
};

Given("an auction with bids exists", async function () {
  const bids = [
    {
      bid_id: 10,
      bidder_id: 3,
      username: "alice",
      amount: 120,
      timestamp: "2030-01-01T00:00:00Z",
    },
  ];

  await this.page.route("**/api/auctions/1", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(baseAuction),
    });
  });

  await this.page.route("**/api/bids?auction_id=1", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(bids),
    });
  });
});

When("I open the auction detail page", async function () {
  await this.page.goto("/auctions/1");
});

Then("I should see the auction title and bid history entries", async function () {
  await expect(this.page.getByRole("heading", { name: /Vintage Camera/i })).toBeVisible();
  await expect(this.page.getByRole("link", { name: "alice" })).toBeVisible();
  await expect(this.page.getByRole("cell", { name: /\$120/ })).toBeVisible();
});

Given("an auction accepts higher bids", async function () {
  let currentBid = baseAuction.current_bid;
  let highestBidder = baseAuction.highest_bidder;
  let highestBidderId = baseAuction.highest_bidder_id;
  let bids = [
    {
      bid_id: 10,
      bidder_id: 3,
      username: "alice",
      amount: currentBid,
      timestamp: "2030-01-01T00:00:00Z",
    },
  ];

  await this.page.route("**/api/auctions/1", async (route, request) => {
    if (request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ...baseAuction,
          current_bid: currentBid,
          highest_bidder: highestBidder,
          highest_bidder_id: highestBidderId,
        }),
      });
    }
  });

  await this.page.route("**/api/bids?auction_id=1", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(bids),
    });
  });

  await this.page.route("**/api/bids", async (route, request) => {
    const body = request.postDataJSON();
    const amount = Number(body?.amount ?? 0);
    const bidderId = Number(body?.bidder_id ?? this.currentUser?.userId ?? 2);
    const bidderName = this.currentUser?.username || "buyer";
    currentBid = amount;
    highestBidder = bidderName;
    highestBidderId = bidderId;
    bids = [
      {
        bid_id: 11,
        bidder_id: bidderId,
        username: bidderName,
        amount,
        timestamp: "2030-01-01T01:00:00Z",
      },
      ...bids,
    ];
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify(bids[0]),
    });
  });
});

When("I place a higher bid", async function () {
  await this.page.goto("/auctions/1");
  await this.page.locator('input[name="customAmount"]').waitFor();
  await this.page.locator('input[name="customAmount"]').fill("200");
  await this.page.getByRole("button", { name: /Submit Bid/i }).click();
});

Then("the highest bid should update on the page", async function () {
  await expect(this.page.getByRole("cell", { name: /\$200/ })).toBeVisible();
});

When("I choose a quick bid option", async function () {
  const nextBid = (baseAuction.current_bid ?? baseAuction.starting_bid ?? 0) + (baseAuction.min_increment ?? 1);
  await this.page.goto("/auctions/1");
  await this.page.getByRole("button", { name: `$${nextBid}` }).click();
  await this.page.getByRole("button", { name: /Submit Bid/i }).click();
});

Then("my quick bid should be submitted at the minimum increment", async function () {
  const nextBid = (baseAuction.current_bid ?? baseAuction.starting_bid ?? 0) + (baseAuction.min_increment ?? 1);
  const expectedBidder = this.currentUser?.username || "buyer";
  const expectedId = this.currentUser?.userId || 2;

  await expect(this.page.getByRole("cell", { name: new RegExp(`\\$${nextBid}`) })).toBeVisible();
  await expect(this.page.getByText(new RegExp(`Highest bidder · ${expectedBidder} · #${expectedId}`))).toBeVisible();
});

Given("an auction rejects low bids", async function () {
  await this.page.route("**/api/auctions/1", async (route, request) => {
    if (request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(baseAuction),
      });
    }
  });

  await this.page.route("**/api/bids?auction_id=1", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    });
  });

  await this.page.route("**/api/bids", async (route) => {
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "Bid must be at least 5 higher than 120." }),
    });
  });
});

Then("I should see a bid error message", async function () {
  await expect(this.page.getByText(/Bid must be at least/i)).toBeVisible();
});

Given("the bid API returns an error", async function () {
  await this.page.route("**/api/bids", async (route) => {
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: "Bid service unavailable" }),
    });
  });
});

Then("I should see a bid failure message", async function () {
  await expect(this.page.getByText(/Bid service unavailable/i)).toBeVisible();
});

Then("I should see a login prompt to bid", async function () {
  await expect(this.page.getByText(/Please log in to place a bid/i)).toBeVisible();
});

When("I submit a bid on my own auction", async function () {
  await this.page.goto("/auctions/1");
  await this.page.locator('input[name="customAmount"]').waitFor();
  await this.page.locator('input[name="customAmount"]').fill("200");
  await this.page.getByRole("button", { name: /Submit Bid/i }).click();
});

Then("I should see a self-bid error message", async function () {
  await expect(this.page.getByText(/You cannot bid on your own auction/i)).toBeVisible();
});
