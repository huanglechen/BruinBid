import { test, expect, createUserViaApi, topUpUser, createAuctionViaApi, loginThroughUi } from "./test-base";

test.describe("Auction detail quick bids", () => {
  test("submits the next increment when using quick bid buttons", async ({ page }) => {
    const seller = await createUserViaApi({});
    const bidder = await createUserViaApi({});
    await topUpUser(bidder, 500);

    const auction = await createAuctionViaApi({
      sellerId: seller.user_id,
      token: seller.token,
      title: `Trail Bike ${Date.now()}`,
      startingBid: 120,
      minIncrement: 5,
    });

    await loginThroughUi(page, { email: bidder.email, password: bidder.password });

    await page.goto(`/auctions/${auction.auction_id}`);
    await page.getByRole("heading", { name: new RegExp(auction.title, "i") }).waitFor();

    const nextBid = Number(auction.starting_bid || 0) + Number(auction.min_increment || 1);
    await page.getByRole("button", { name: `$${nextBid}` }).click();
    await page.getByRole("button", { name: /Submit Bid/i }).click();

    await expect(page.getByRole("cell", { name: new RegExp(`\\$${nextBid}`) })).toBeVisible();
    await expect(page.getByText(new RegExp(`Highest bidder · ${bidder.username} · #${bidder.user_id}`))).toBeVisible();
  });

  test("surfaces bid API failures to the user", async ({ page }) => {
    const seller = await createUserViaApi({});
    const bidder = await createUserViaApi({});
    // Intentionally keep balance low to trigger insufficiency
    await topUpUser(bidder, 10);

    const auction = await createAuctionViaApi({
      sellerId: seller.user_id,
      token: seller.token,
      title: `Road Bike ${Date.now()}`,
      startingBid: 100,
      minIncrement: 5,
    });

    await loginThroughUi(page, { email: bidder.email, password: bidder.password });

    await page.goto(`/auctions/${auction.auction_id}`);
    await page.getByRole("heading", { name: new RegExp(auction.title, "i") }).waitFor();

    const bidAmount = Number(auction.starting_bid || 0) + Number(auction.min_increment || 1);
    await page.getByPlaceholder(/≥/i).fill(String(bidAmount));
    await page.getByRole("button", { name: /Submit Bid/i }).click();

    await expect(page.getByText(/Insufficient balance/i)).toBeVisible();
  });
});
