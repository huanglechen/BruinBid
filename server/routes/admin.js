"use strict";

const express = require("express");
const { requireScope } = require("../security/accessControl");
const { requireAuth, requireRole } = require("../middleware/auth");
const { parsePositiveInt } = require("../lib/util");

function pagination(query) {
  const page = parsePositiveInt(query.page) || 1;
  const size = parsePositiveInt(query.page_size) || 20;
  const pageSize = Math.min(Math.max(size, 1), 100);
  return { page, pageSize, limit: pageSize, offset: (page - 1) * pageSize };
}

function normalizeStatus(raw) {
  if (!raw) return null;
  const value = String(raw).toLowerCase();
  return value === "active" || value === "closed" ? value : null;
}

module.exports = function adminRouter(db) {
  const router = express.Router();

  const auctionSelect = `
    SELECT 
      a.auction_id,
      a.title,
      a.description,
      a.status,
      a.current_bid,
      a.starting_bid,
      a.min_increment,
      a.end_time,
      a.created_at,
      a.seller_id,
      u.username AS seller_username,
      u.email AS seller_email,
      a.winner_id,
      a.category_id,
      (SELECT COUNT(*) FROM bids b WHERE b.auction_id = a.auction_id) AS bid_count,
      (SELECT MAX(b.amount) FROM bids b WHERE b.auction_id = a.auction_id) AS highest_bid_amount
    FROM auctions a
    LEFT JOIN users u ON a.seller_id = u.user_id
  `;

  const getAuctionByIdStmt = db.prepare(`${auctionSelect} WHERE a.auction_id = ?`);

  const bidsByAuctionStmt = db.prepare(`
    SELECT 
      b.bid_id,
      b.auction_id,
      b.bidder_id,
      b.amount,
      b.timestamp,
      b.is_active,
      b.refunded,
      u.username AS bidder_username,
      u.email AS bidder_email
    FROM bids b
    LEFT JOIN users u ON b.bidder_id = u.user_id
    WHERE b.auction_id = @auction_id
    ORDER BY b.amount DESC, b.timestamp ASC
    LIMIT @limit OFFSET @offset
  `);

  const countBidsByAuctionStmt = db.prepare(`
    SELECT COUNT(*) AS count FROM bids WHERE auction_id = @auction_id
  `);

  const userListStmt = db.prepare(`
    SELECT user_id, username, email, role, balance, bio, avatar_url, created_at, last_login
    FROM users
    WHERE (@search IS NULL OR username LIKE @pattern OR email LIKE @pattern)
    ORDER BY created_at DESC
    LIMIT @limit OFFSET @offset
  `);

  const countUsersStmt = db.prepare(`
    SELECT COUNT(*) AS count
    FROM users
    WHERE (@search IS NULL OR username LIKE @pattern OR email LIKE @pattern)
  `);

  const userByIdStmt = db.prepare(`
    SELECT user_id, username, email, role, balance, bio, avatar_url, created_at, last_login
    FROM users
    WHERE user_id = ?
  `);

  const userStatsStmt = db.prepare(`
    SELECT 
      (SELECT COUNT(*) FROM auctions WHERE seller_id = @user_id) AS auctions_count,
      (SELECT COUNT(*) FROM bids WHERE bidder_id = @user_id) AS bids_count
  `);

  const adminGuards = [requireScope("admin:read"), requireAuth, requireRole("admin")];

  router.get("/auctions", ...adminGuards, (req, res) => {
    const status = normalizeStatus(req.query.status);
    if (req.query.status && !status) {
      return res.status(400).json({ error: "status must be 'active' or 'closed' when provided." });
    }
    const sellerId = req.query.seller_id !== undefined ? parsePositiveInt(req.query.seller_id) : null;
    if (req.query.seller_id !== undefined && sellerId === null) {
      return res.status(400).json({ error: "seller_id must be a positive integer when provided." });
    }
    const { page, pageSize, limit, offset } = pagination(req.query);

    const where = [];
    const params = [];
    if (status) {
      where.push("a.status = ?");
      params.push(status);
    }
    if (sellerId !== null) {
      where.push("a.seller_id = ?");
      params.push(sellerId);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const listSql = `${auctionSelect} ${whereSql} ORDER BY a.created_at DESC LIMIT ? OFFSET ?`;
    const totalSql = `SELECT COUNT(*) AS count FROM auctions a ${whereSql}`;
    const rows = db.prepare(listSql).all(...params, limit, offset);
    const total = db.prepare(totalSql).get(...params)?.count || 0;

    res.json({
      page,
      page_size: pageSize,
      total,
      auctions: rows,
    });
  });

  router.get("/auctions/:auctionId", ...adminGuards, (req, res) => {
    const auctionId = parsePositiveInt(req.params.auctionId);
    if (!auctionId) {
      return res.status(400).json({ error: "Invalid auction id." });
    }
    const auction = getAuctionByIdStmt.get(auctionId);
    if (!auction) {
      return res.status(404).json({ error: "Auction not found." });
    }
    res.json(auction);
  });

  router.get("/auctions/:auctionId/bids", ...adminGuards, (req, res) => {
    const auctionId = parsePositiveInt(req.params.auctionId);
    if (!auctionId) {
      return res.status(400).json({ error: "Invalid auction id." });
    }
    const { page, pageSize, limit, offset } = pagination(req.query);
    const total = countBidsByAuctionStmt.get({ auction_id: auctionId })?.count || 0;
    const bids = bidsByAuctionStmt.all({ auction_id: auctionId, limit, offset });
    res.json({
      page,
      page_size: pageSize,
      total,
      bids,
    });
  });

  router.get("/users", ...adminGuards, (req, res) => {
    const { page, pageSize, limit, offset } = pagination(req.query);
    const search = typeof req.query.q === "string" ? req.query.q.trim() : (typeof req.query.query === "string" ? req.query.query.trim() : "");
    const searchTerm = search ? `%${search}%` : null;

    const users = userListStmt.all({
      search: search ? 1 : null,
      pattern: searchTerm,
      limit,
      offset,
    });
    const total = countUsersStmt.get({
      search: search ? 1 : null,
      pattern: searchTerm,
    })?.count || 0;

    res.json({
      page,
      page_size: pageSize,
      total,
      users,
    });
  });

  router.get("/users/:userId", ...adminGuards, (req, res) => {
    const userId = parsePositiveInt(req.params.userId);
    if (!userId) {
      return res.status(400).json({ error: "Invalid user id." });
    }
    const user = userByIdStmt.get(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }
    const stats = userStatsStmt.get({ user_id: userId }) || {};
    res.json({
      ...user,
      auctions_count: stats.auctions_count || 0,
      bids_count: stats.bids_count || 0,
    });
  });

  return router;
};
