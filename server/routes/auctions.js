"use strict";

const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { createNotification } = require("./notifications");
const { requireScope } = require("../security/accessControl");
const { requireAuth } = require("../middleware/auth");
const { parsePositiveInt, parseDate } = require("../lib/util");

function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) {
    return null;
  }
  return date.toISOString().slice(0, 19).replace("T", " ");
}

// Configure multer for file uploads
const UPLOADS_DIR = path.join(__dirname, "..", "..", "public", "uploads");
// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    // Generate unique filename: timestamp-randomnumber-originalname
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `auction-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max file size
  },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/jpg"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG and PNG images are allowed"), false);
    }
  },
});

module.exports = function auctionsRouter(db) {
  const router = express.Router();

  const baseSelect = `
    SELECT 
      a.auction_id,
      a.seller_id,
      a.title,
      a.description,
      a.status,
      a.current_bid,
      a.starting_bid,
      a.end_time,
      a.created_at,
      u.username AS seller,
      a.min_increment,
      u.user_id AS seller_user_id,
      (
        SELECT b.bidder_id
        FROM bids b
        WHERE b.auction_id = a.auction_id
        ORDER BY b.amount DESC, b.timestamp ASC
        LIMIT 1
      ) AS highest_bidder_id,
      (
        SELECT u2.username
        FROM bids b2
        LEFT JOIN users u2 ON b2.bidder_id = u2.user_id
        WHERE b2.auction_id = a.auction_id
        ORDER BY b2.amount DESC, b2.timestamp ASC
        LIMIT 1
      ) AS highest_bidder
    FROM auctions a
    LEFT JOIN users u ON a.seller_id = u.user_id
  `;

  // Query to get images for auctions
  const getImagesStmt = db.prepare(`
    SELECT image_id, auction_id, image_url, uploaded_at
    FROM images
    WHERE auction_id = ?
    ORDER BY uploaded_at ASC
  `);

  // Helper function to attach images to auction objects
  function attachImagesToAuctions(auctions) {
    return auctions.map((auction) => {
      const images = getImagesStmt.all(auction.auction_id);
      return {
        ...auction,
        images: images.map((img) => ({
          image_id: img.image_id,
          image_url: img.image_url,
          uploaded_at: img.uploaded_at,
        })),
      };
    });
  }

  const listStmt = db.prepare(`${baseSelect} ORDER BY a.auction_id DESC`);
  const listBySellerStmt = db.prepare(`${baseSelect} WHERE a.seller_id = ? ORDER BY a.auction_id DESC`);
  const getByIdStmt = db.prepare(`${baseSelect} WHERE a.auction_id = ?`);
  const MAX_STARTING_BID = 99_999;

  const insertStmt = db.prepare(`
    INSERT INTO auctions (seller_id, title, description, starting_bid, end_time, category_id, min_increment)
    VALUES (@seller_id, @title, @description, @starting_bid, @end_time, @category_id, @min_increment)
  `);

  const insertImageStmt = db.prepare(`
    INSERT INTO images (auction_id, image_url)
    VALUES (@auction_id, @image_url)
  `);

  const closeExpiredStmt = db.prepare(`
    UPDATE auctions
    SET status = 'closed'
    WHERE status = 'active' AND end_time IS NOT NULL AND end_time <= datetime('now')
  `);
  const settlementCandidatesStmt = db.prepare(`
    SELECT a.auction_id, a.seller_id
    FROM auctions a
    WHERE a.status = 'closed'
      AND a.winner_id IS NULL
      AND a.end_time IS NOT NULL
      AND a.end_time <= datetime('now')
      AND EXISTS (
        SELECT 1 FROM bids b WHERE b.auction_id = a.auction_id
      )
  `);
  const highestBidStmt = db.prepare(`
    SELECT b.bidder_id, b.amount
    FROM bids b
    WHERE b.auction_id = ?
    ORDER BY b.amount DESC, b.timestamp ASC
    LIMIT 1
  `);

  const getAuctionTitleStmt = db.prepare(`
    SELECT title FROM auctions WHERE auction_id = ?
  `);

  const markWinnerStmt = db.prepare(`
    UPDATE auctions
    SET winner_id = @winner_id
    WHERE auction_id = @auction_id
  `);
  const creditSellerStmt = db.prepare(`
    UPDATE users
    SET balance = balance + @amount
    WHERE user_id = @seller_id
  `);

  // Use shared notification helper from notifications router
  // Closed auctions with no bids yet and no prior closure notification
  const noBidClosureCandidatesStmt = db.prepare(`
    SELECT a.auction_id, a.seller_id, a.title
    FROM auctions a
    WHERE a.status = 'closed'
      AND a.winner_id IS NULL
      AND a.end_time IS NOT NULL
      AND a.end_time <= datetime('now')
      AND NOT EXISTS (
        SELECT 1 FROM bids b WHERE b.auction_id = a.auction_id
      )
      AND NOT EXISTS (
        SELECT 1
        FROM notifications n
        WHERE n.auction_id = a.auction_id
          AND n.user_id = a.seller_id
          AND n.message LIKE 'Your auction % has closed%'
      )
  `);

  const settleAuctionTx = db.transaction(({ auction_id, seller_id }) => {
    const highest = highestBidStmt.get(auction_id);
    if (!highest) {
      return;
    }
    const auction = getAuctionTitleStmt.get(auction_id);
    const auctionTitle = auction?.title || "auction";
    creditSellerStmt.run({ amount: highest.amount, seller_id });
    markWinnerStmt.run({ winner_id: highest.bidder_id, auction_id });
    // Create notifications for seller and winner
    createNotification(db, seller_id, `Your auction "${auctionTitle}" has closed with a winning bid.`, auction_id);
    createNotification(db, highest.bidder_id, `You won the auction "${auctionTitle}". Congratulations!`, auction_id);
  });

  function closeExpiredAuctions() {
    closeExpiredStmt.run();
    const candidates = settlementCandidatesStmt.all();
    if (!candidates.length) {
      // Still handle no-bid closures (notify seller)
      const noBidCandidatesOnly = noBidClosureCandidatesStmt.all();
      for (const a of noBidCandidatesOnly) {
        try {
          const title = a?.title || 'auction';
          createNotification(db, a.seller_id, `Your auction "${title}" has closed with no bids.`, a.auction_id);
        } catch (err) {
          console.error('Error notifying no-bid closure:', a.auction_id, err.message);
        }
      }
      return;
    }
    for (const auction of candidates) {
      try {
        settleAuctionTx(auction);
      } catch (err) {
        console.error('Error settling auction:', auction.auction_id, err.message);
      }
    }
    // Also notify any remaining closed auctions with no bids
    const noBidCandidates = noBidClosureCandidatesStmt.all();
    for (const a of noBidCandidates) {
      try {
        const title = a?.title || 'auction';
        createNotification(db, a.seller_id, `Your auction "${title}" has closed with no bids.`, a.auction_id);
      } catch (err) {
        console.error('Error notifying no-bid closure:', a.auction_id, err.message);
      }
    }
  }

  router.get("/", requireScope("read:auctions"), (req, res) => {
    closeExpiredAuctions();

    // UPDATE: Check for 'user_id' because that is what the frontend sends.
    // We also keep 'owner_id' just in case legacy code uses it.
    const userIdParam = req.query.user_id || req.query.owner_id;

    let rows;
    if (userIdParam !== undefined) {
      const userId = parsePositiveInt(userIdParam);
      if (!userId) {
        return res.status(400).json({ error: "user_id must be a positive integer." });
      }

      // This executes the SQL: WHERE a.seller_id = ?
      rows = listBySellerStmt.all(userId);
    } else {
      // If no user_id is provided, return ALL auctions
      rows = listStmt.all();
    }
    const rowsWithImages = attachImagesToAuctions(rows);
    res.json(rowsWithImages);
  });

  router.get("/:auctionId", requireScope("read:auctions"), (req, res) => {
    closeExpiredAuctions();
    const auctionId = parsePositiveInt(req.params.auctionId);
    if (!auctionId) {
      return res.status(400).json({ error: "Invalid auction id." });
    }
    const auction = getByIdStmt.get(auctionId);
    if (!auction) {
      return res.status(404).json({ error: "Auction not found." });
    }
    const auctionWithImages = attachImagesToAuctions([auction])[0];
    res.json(auctionWithImages);
  });

  router.post("/", requireAuth, requireScope("write:auctions"), upload.array("images", 5), (req, res) => {
    // SECURITY: Use authenticated user's ID, ignore client-provided seller_id
    const sellerId = req.user.user_id;
    
    // Extract form fields (multer puts them in req.body)
    const {
      title,
      description = "",
      starting_bid,
      end_time,
      category_id = null,
      min_increment = 1,
    } = req.body || {};

    const startingBid = Number(starting_bid);
    const categoryIdProvided = !(category_id === null || category_id === undefined || category_id === "");
    const categoryId = parsePositiveInt(category_id);
    const normalizedTitle = typeof title === "string" ? title.trim() : "";
    const normalizedDescription = typeof description === "string" ? description.trim() : "";
    const normalizedEndTime = formatDateTime(end_time);
    const increment = parsePositiveInt(min_increment);
    if (!normalizedTitle) {
      return res.status(400).json({ error: "title is required." });
    }
    if (!Number.isFinite(startingBid) || startingBid < 0) {
      return res.status(400).json({ error: "starting_bid must be a non-negative number." });
    }
    if (startingBid > MAX_STARTING_BID) {
      return res.status(400).json({ error: `starting_bid cannot exceed ${MAX_STARTING_BID}.` });
    }
    if (!normalizedEndTime) {
      return res.status(400).json({ error: "end_time must be a valid date/time." });
    }
    const endTimeDate = parseDate(normalizedEndTime);
    if (!endTimeDate || endTimeDate <= new Date()) {
      return res.status(400).json({ error: "end_time must be in the future." });
    }
    if (categoryIdProvided && !categoryId) {
      return res.status(400).json({ error: "category_id must be a positive integer when provided." });
    }
    if (!increment) {
      return res.status(400).json({ error: "min_increment must be an integer >= 1." });
    }
    if (increment > startingBid) {
      return res.status(400).json({ error: "min_increment cannot exceed starting_bid." });
    }

    // Validate uploaded files
    const uploadedFiles = req.files || [];
    if (uploadedFiles.length > 5) {
      // Clean up uploaded files if validation fails
      uploadedFiles.forEach((file) => {
        fs.unlink(file.path, () => {});
      });
      return res.status(400).json({ error: "Maximum 5 images allowed." });
    }

    try {
      // Insert auction
      const info = insertStmt.run({
        seller_id: sellerId,
        title: normalizedTitle,
        description: normalizedDescription,
        starting_bid: startingBid,
        end_time: normalizedEndTime,
        category_id: categoryId,
        min_increment: increment,
      });
      const auctionId = info.lastInsertRowid;

      // Insert images
      for (const file of uploadedFiles) {
        const imageUrl = `/uploads/${file.filename}`;
        insertImageStmt.run({
          auction_id: auctionId,
          image_url: imageUrl,
        });
      }

      // Return the created auction with images
      const created = getByIdStmt.get(auctionId);
      const createdWithImages = attachImagesToAuctions([created])[0];
      res.status(201).json(createdWithImages);
    } catch (err) {
      // Clean up uploaded files if auction creation fails
      if (req.files) {
        req.files.forEach((file) => {
          fs.unlink(file.path, () => {});
        });
      }
      if (err.message.includes("FOREIGN KEY constraint failed")) {
        return res.status(400).json({ error: "Invalid seller_id or category_id." });
      }
      console.error("Failed to create auction:", err.message);
      res.status(500).json({ error: "Unable to create auction." });
    }
  });

  // Error handler for multer
  router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "File size too large. Maximum 5MB per image." });
      }
      if (error.code === "LIMIT_FILE_COUNT") {
        return res.status(400).json({ error: "Too many files. Maximum 5 images allowed." });
      }
      return res.status(400).json({ error: error.message });
    }
    if (error) {
      return res.status(400).json({ error: error.message });
    }
    next();
  });

  return router;
};
