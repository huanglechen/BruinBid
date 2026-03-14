import { test, expect, createUserViaApi, createAuctionViaApi } from "./test-base";

test.describe("Home page smoke", () => {
  test("shows mocked auctions and seller info", async ({ page }) => {
    const seller = await createUserViaApi({});
    const auction = await createAuctionViaApi({
      sellerId: seller.user_id,
      token: seller.token,
      title: `MacBook Live ${Date.now()}`,
      startingBid: 500,
      minIncrement: 10,
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /All Auctions/i })).toBeVisible();
    await expect(page.getByText(auction.title)).toBeVisible();
    await expect(page.getByText(new RegExp(`Seller · ${seller.username}`, "i"))).toBeVisible();
    const card = page.getByText(auction.title).locator("..").locator("..");
    await expect(card.getByRole("link", { name: /View details/i })).toHaveAttribute(
      "href",
      `/auctions/${auction.auction_id}`
    );
  });
});
