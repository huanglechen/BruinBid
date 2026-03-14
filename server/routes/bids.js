"use strict";

const express = require("express");
const { createNotification } = require("./notifications");
const { requireScope } = require("../security/accessControl");
const { requireAuth, requireOwnership } = require("../middleware/auth");

module.exports = function bidsRouter(db) {
  const router = express.Router();

  const listByAuctionStmt = db.prepare(`
    SELECT 
      b.bid_id,
      b.auction_id,
      b.bidder_id,
      b.amount,
      b.timestamp,
      u.username
    FROM bids b
    LEFT JOIN users u ON b.bidder_id = u.user_id
    WHERE b.auction_id = ?
    ORDER BY b.timestamp DESC
  `);

  const listByUserStmt = db.prepare(`
  SELECT
    b.bid_id,
    b.auction_id,
    b.bidder_id,
    b.amount,
    b.timestamp,
    a.title,
    a.end_time,
    a.status,
    a.winner_id,
    s.username AS seller,
    (
      SELECT u.username
      FROM bids b2
      JOIN users u ON u.user_id = b2.bidder_id
      WHERE b2.auction_id = b.auction_id
      ORDER BY b2.amount DESC, b2.timestamp ASC
      LIMIT 1
    ) AS highest_bidder,
    (
      SELECT b2.bidder_id
      FROM bids b2
      WHERE b2.auction_id = b.auction_id
      ORDER BY b2.amount DESC, b2.timestamp ASC
      LIMIT 1
    ) AS highest_bidder_id,
    (
      SELECT MAX(b2.amount)
      FROM bids b2
      WHERE b2.auction_id = b.auction_id
    ) AS winning_amount
  FROM bids b
  JOIN auctions a ON b.auction_id = a.auction_id
  LEFT JOIN users s ON a.seller_id = s.user_id
  WHERE b.bidder_id = ?
  ORDER BY a.end_time DESC, b.timestamp DESC
  `);


  const getAuctionStmt = db.prepare(`
    SELECT auction_id, status, starting_bid, current_bid, end_time, seller_id, min_increment, title
    FROM auctions WHERE auction_id = ?
  `);
  const ensureUserStmt = db.prepare(`SELECT user_id, balance FROM users WHERE user_id = ?`);
  const insertBidStmt = db.prepare(`
    INSERT INTO bids (auction_id, bidder_id, amount) VALUES (@auction_id, @bidder_id, @amount)
  `);
  const fetchBidStmt = db.prepare(`
    SELECT b.bid_id, b.auction_id, b.bidder_id, b.amount, b.timestamp, u.username
    FROM bids b
    LEFT JOIN users u ON b.bidder_id = u.user_id
    WHERE b.bid_id = ?
  `);
  const updateHighestBidStmt = db.prepare(`
    UPDATE auctions SET current_bid = @amount WHERE auction_id = @auction_id
  `);

  const getHighestBidStmt = db.prepare(`
    SELECT bid_id, bidder_id, amount, timestamp
    FROM bids
    WHERE auction_id = ?
    ORDER BY amount DESC, timestamp ASC
    LIMIT 1
  `);
  const decrementBalanceStmt = db.prepare(`
    UPDATE users SET balance = balance - @amount WHERE user_id = @user_id
  `);
  const incrementBalanceStmt = db.prepare(`
    UPDATE users SET balance = balance + @amount WHERE user_id = @user_id
  `);

  const placeBidTx = db.transaction(({ auction_id, bidder_id, amount }) => {
    const auction = getAuctionStmt.get(auction_id);
    if (!auction) return { error: "Auction not found." };
    if (auction.status !== "active") return { error: "Auction is not accepting bids." };
    const now = new Date();
    const end = auction.end_time ? new Date(auction.end_time) : null;
    if (end && now > end) {
      return { error: "Auction has already ended." };
    }
    if (auction.seller_id && auction.seller_id === bidder_id) {
      return { error: "You cannot bid on your own auction." };
    }

    const user = ensureUserStmt.get(bidder_id);
    if (!user) {
      return { error: "Bidder does not exist." };
    }
    const baseline = auction.current_bid == null ? auction.starting_bid : auction.current_bid;
    const increment = auction.min_increment ?? 1;
    if (amount < baseline + increment) {
      return { error: `Bid must be at least ${increment} higher than ${baseline}.` };
    }

    const currentHighest = getHighestBidStmt.get(auction_id);
    let deduction = amount;
    if (currentHighest && currentHighest.bidder_id === bidder_id) {
      deduction = amount - currentHighest.amount;
      if (deduction <= 0) {
        return { error: "New bid must exceed your current highest bid." };
      }
    }
    if (user.balance == null || user.balance < deduction) {
      return { error: "Insufficient balance for this bid." };
    }

    if (deduction > 0) {
      decrementBalanceStmt.run({ amount: deduction, user_id: bidder_id });
    }

    const auctionTitle = auction?.title || "auction";

    const insertInfo = insertBidStmt.run({ auction_id, bidder_id, amount });
    updateHighestBidStmt.run({ auction_id, amount });
    createNotification(db, bidder_id, `Your bid of ${amount} has been placed on auction "${auctionTitle}"`, auction_id);
    createNotification(db, auction.seller_id, `A new bid of ${amount} has been placed on your auction "${auctionTitle}"`, auction_id);
    
    if (currentHighest && currentHighest.bidder_id !== bidder_id) {
      createNotification(
        db,
        currentHighest.bidder_id,
        `Your bid of ${currentHighest.amount} was outbid by a new bid of ${amount} on auction "${auctionTitle}"`,
        auction_id
      );
      incrementBalanceStmt.run({ amount: currentHighest.amount, user_id: currentHighest.bidder_id });

    }

    const bid = fetchBidStmt.get(insertInfo.lastInsertRowid);
    return { bid };
  });

  router.get("/", requireScope("read:bids"), (req, res) => {
    const auctionId = Number(req.query.auction_id);
    if (!Number.isInteger(auctionId) || auctionId <= 0) {
      return res.status(400).json({ error: "auction_id query parameter is required." });
    }
    const rows = listByAuctionStmt.all(auctionId);
    res.json(rows);
  });

  router.post("/", requireAuth, requireScope("write:bids"), (req, res) => {
    // SECURITY: Use authenticated user's ID, ignore client-provided bidder_id
    const bidderId = req.user.user_id;
    const { auction_id, amount } = req.body || {};
    const auctionId = Number(auction_id);
    const bidAmount = Number(amount);

    if (!Number.isInteger(auctionId) || auctionId <= 0) {
      return res.status(400).json({ error: "auction_id must be a positive integer." });
    }
    if (!Number.isFinite(bidAmount) || bidAmount <= 0) {
      return res.status(400).json({ error: "amount must be a positive number." });
    }

    const result = placeBidTx({ auction_id: auctionId, bidder_id: bidderId, amount: bidAmount });
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    res.status(201).json(result.bid);
  });

  router.get("/user/:userId", requireAuth, requireOwnership('userId'), requireScope("read:bids"), (req, res) => {
    // userId is already verified by requireOwnership middleware
    const userId = req.user.user_id;
    const rows = listByUserStmt.all(userId);
    res.json(rows);
  });
  return router;
};
