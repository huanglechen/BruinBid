"use strict";

const bcrypt = require("bcrypt");
const { db, dbFile, ensureSchema } = require("./db");

// Helpers
const args = new Set(process.argv.slice(2));
const now = new Date();
const fmt = (d) => new Date(d).toISOString().slice(0, 19).replace("T", " ");

// Generate thread_id (matches logic in server/routes/messages.js)
function generateThreadId(senderId, receiverId, auctionId = null) {
  const minId = Math.min(senderId, receiverId);
  const maxId = Math.max(senderId, receiverId);
  if (auctionId) {
    return `auction-${auctionId}-${minId}-${maxId}`;
  }
  return `user-${minId}-${maxId}`;
}

// Pragmas are applied by schema.sql; db is already open

// Optional: initialize schema if requested so seeding can run standalone
if (args.has("--init-schema")) {
  ensureSchema();
  console.log("Schema ensured (via --init-schema).");
}

// Optional: reset data
if (args.has("--reset")) {
  const reset = db.transaction(() => {
    db.exec(`
      DELETE FROM messages;
      DELETE FROM images;
      DELETE FROM notifications;
      DELETE FROM bids;
      DELETE FROM auctions;
      DELETE FROM categories;
      DELETE FROM users;
    `);
    try {
      db.prepare(
        "DELETE FROM sqlite_sequence WHERE name IN ('users','categories','auctions','bids','messages','images','notifications')"
      ).run();
    } catch (_) {}
  });
  reset();
  console.log("Existing data cleared (--reset).");
}

// Prepared statements
const insertUser = db.prepare(
  `INSERT INTO users (username, email, password_hash, balance, role) VALUES (@username, @email, @password_hash, @balance, @role)`
);
const insertCategory = db.prepare(
  `INSERT INTO categories (name) VALUES (?)`
);
const insertAuction = db.prepare(
  `INSERT INTO auctions (seller_id, title, description, starting_bid, current_bid, end_time, status, winner_id, category_id) 
   VALUES (@seller_id, @title, @description, @starting_bid, @current_bid, @end_time, @status, @winner_id, @category_id)`
);
const insertBid = db.prepare(
  `INSERT INTO bids (auction_id, bidder_id, amount, is_active, refunded) VALUES (@auction_id, @bidder_id, @amount, @is_active, @refunded)`
);
const insertMessage = db.prepare(
  `INSERT INTO messages (sender_id, receiver_id, auction_id, content, is_read, thread_id) VALUES (@sender_id, @receiver_id, @auction_id, @content, @is_read, @thread_id)`
);
const insertImage = db.prepare(
  `INSERT INTO images (auction_id, image_url) VALUES (@auction_id, @image_url)`
);
const insertNotification = db.prepare(
  `INSERT INTO notifications (user_id, auction_id, message, is_read) VALUES (@user_id, @auction_id, @message, @is_read)`
);

const seed = db.transaction(() => {
  // Categories
  const categoryNames = [
    "Electronics",
    "Books",
    "Apparel",
    "Home & Kitchen",
  ];
  const categoryIds = {};
  for (const name of categoryNames) {
    const info = insertCategory.run(name);
    categoryIds[name] = Number(info.lastInsertRowid);
  }

  // Users (all share a standard test password)
  const TEST_PASSWORD = "Password1!";
  const PASSWORD_HASH = bcrypt.hashSync(TEST_PASSWORD, 10);
  const users = [
    { username: "admin", email: "admin@example.com", password_hash: PASSWORD_HASH, balance: 0, role: "admin" },
    { username: "alice", email: "alice@example.com", password_hash: PASSWORD_HASH, balance: 1000, role: "user" },
    { username: "bob", email: "bob@example.com", password_hash: PASSWORD_HASH, balance: 700, role: "user" },
    { username: "charlie", email: "charlie@example.com", password_hash: PASSWORD_HASH, balance: 500, role: "user" },
    { username: "diana", email: "diana@example.com", password_hash: PASSWORD_HASH, balance: 300, role: "user" },
  ];
  const userIds = {};
  for (const u of users) {
    const info = insertUser.run(u);
    userIds[u.username] = Number(info.lastInsertRowid);
  }

  // Auctions
  const auctions = [
    {
      seller_id: userIds["alice"],
      title: "MacBook Pro 14-inch (M1 Pro)",
      description: "Excellent condition, 16GB RAM, 512GB SSD.",
      starting_bid: 1000,
      current_bid: null,
      end_time: fmt(new Date(now.getTime() + 3 * 24 * 3600 * 1000)),
      status: "active",
      winner_id: null,
      category_id: categoryIds["Electronics"],
    },
    {
      seller_id: userIds["bob"],
      title: "First Edition Dune Hardcover",
      description: "1965, dust jacket fair condition.",
      starting_bid: 50,
      current_bid: 150,
      end_time: fmt(new Date(now.getTime() - 1 * 24 * 3600 * 1000)),
      status: "closed",
      winner_id: null, // set after bids
      category_id: categoryIds["Books"],
    },
    {
      seller_id: userIds["charlie"],
      title: "Vintage Leather Jacket",
      description: "Men's size M, great patina.",
      starting_bid: 80,
      current_bid: null,
      end_time: fmt(new Date(now.getTime() + 1 * 24 * 3600 * 1000)),
      status: "active",
      winner_id: null,
      category_id: categoryIds["Apparel"],
    },
    {
      seller_id: userIds["diana"],
      title: "Le Creuset Dutch Oven 5.5qt",
      description: "Classic blue, lightly used.",
      starting_bid: 120,
      current_bid: null,
      end_time: fmt(new Date(now.getTime() + 5 * 24 * 3600 * 1000)),
      status: "active",
      winner_id: null,
      category_id: categoryIds["Home & Kitchen"],
    },
  ];
  const auctionIds = [];
  for (const a of auctions) {
    const info = insertAuction.run(a);
    auctionIds.push(Number(info.lastInsertRowid));
  }

  // Bids
  const bids = [
    // Auction 1 (MacBook)
    { auction_id: auctionIds[0], bidder_id: userIds["bob"], amount: 1100, is_active: 1, refunded: 0 },
    { auction_id: auctionIds[0], bidder_id: userIds["charlie"], amount: 1200, is_active: 1, refunded: 0 },
    { auction_id: auctionIds[0], bidder_id: userIds["bob"], amount: 1300, is_active: 1, refunded: 0 },
    // Auction 2 (Dune - closed)
    { auction_id: auctionIds[1], bidder_id: userIds["alice"], amount: 120, is_active: 0, refunded: 0 },
    { auction_id: auctionIds[1], bidder_id: userIds["charlie"], amount: 150, is_active: 0, refunded: 0 },
    // Auction 3 (Jacket)
    { auction_id: auctionIds[2], bidder_id: userIds["alice"], amount: 100, is_active: 1, refunded: 0 },
  ];
  for (const b of bids) insertBid.run(b);

  // Update current_bid and winner for auctions based on bids we inserted
  const getMaxBid = db.prepare(
    `SELECT auction_id, MAX(amount) AS max_amount FROM bids GROUP BY auction_id`
  );
  const maxByAuction = getMaxBid.all();
  const updateCurrent = db.prepare(
    `UPDATE auctions SET current_bid = @amount WHERE auction_id = @auction_id`
  );
  for (const row of maxByAuction) {
    if (row.max_amount != null) {
      updateCurrent.run({ auction_id: row.auction_id, amount: row.max_amount });
    }
  }
  // Determine winner for closed auction (auction 2)
  const getWinningBidder = db.prepare(
    `SELECT bidder_id FROM bids WHERE auction_id = ? ORDER BY amount DESC, timestamp ASC LIMIT 1`
  );
  const winnerRow = getWinningBidder.get(auctionIds[1]);
  if (winnerRow) {
    db.prepare(`UPDATE auctions SET winner_id = ? WHERE auction_id = ?`).run(
      winnerRow.bidder_id,
      auctionIds[1]
    );
  }

  // Images
  const images = [
    { auction_id: auctionIds[0], image_url: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&h=600&fit=crop" },
    { auction_id: auctionIds[0], image_url: "https://images.unsplash.com/photo-1541807084-5c52b6b3adef?w=800&h=600&fit=crop" },
    { auction_id: auctionIds[1], image_url: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=800&h=600&fit=crop" },
    { auction_id: auctionIds[2], image_url: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&h=600&fit=crop" },
    { auction_id: auctionIds[3], image_url: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=800&h=600&fit=crop" },
  ];
  for (const img of images) insertImage.run(img);

  // Messages
  const messages = [
    {
      sender_id: userIds["charlie"],
      receiver_id: userIds["alice"],
      auction_id: auctionIds[0],
      content: "Is the battery cycle count under 200?",
      is_read: 0,
      thread_id: generateThreadId(userIds["charlie"], userIds["alice"], auctionIds[0]),
    },
    {
      sender_id: userIds["alice"],
      receiver_id: userIds["charlie"],
      auction_id: auctionIds[0],
      content: "Yes, around 150 cycles and holds charge well.",
      is_read: 0,
      thread_id: generateThreadId(userIds["alice"], userIds["charlie"], auctionIds[0]),
    },
    {
      sender_id: userIds["alice"],
      receiver_id: userIds["bob"],
      auction_id: auctionIds[1],
      content: "Congrats on the sale!",
      is_read: 0,
      thread_id: generateThreadId(userIds["alice"], userIds["bob"], auctionIds[1]),
    },
  ];
  for (const m of messages) insertMessage.run(m);

  // Notifications
  const notifications = [
    {
      user_id: userIds["charlie"],
      auction_id: auctionIds[1],
      message: "You won the auction: First Edition Dune Hardcover",
      is_read: 0,
    },
    {
      user_id: userIds["alice"],
      auction_id: auctionIds[2],
      message: "Your bid is currently the highest on Vintage Leather Jacket",
      is_read: 0,
    },
    {
      user_id: userIds["bob"],
      auction_id: auctionIds[0],
      message: "You were outbid on MacBook Pro 14-inch (M1 Pro)",
      is_read: 0,
    },
  ];
  for (const n of notifications) insertNotification.run(n);

  return {
    users: Object.values(userIds).length,
    categories: Object.values(categoryIds).length,
    auctions: auctionIds.length,
    bids: bids.length,
    messages: messages.length,
    images: images.length,
    notifications: notifications.length,
  };
});

try {
  const result = seed();
  console.log("Seeded:", result);
  console.log("DB:", dbFile);
} catch (err) {
  console.error("Seeding failed:", err.message);
  process.exitCode = 1;
} finally {
  try { db.close(); } catch (_) {}
}
