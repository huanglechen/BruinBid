"use strict";

const express = require('express');
const bcrypt = require('bcrypt'); // Import bcrypt for hashing
const { requireScope } = require("../security/accessControl");
const { requireAuth, requireOwnership } = require("../middleware/auth");
const { generateToken } = require("../lib/jwt");
const { parsePositiveInt } = require("../lib/util");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BALANCE = 9_999_999;
const MAX_BIO_LENGTH = 120;
const AVATAR_DIR = path.join(__dirname, "..", "..", "public", "uploads", "avatars");

if (!fs.existsSync(AVATAR_DIR)) {
  fs.mkdirSync(AVATAR_DIR, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, AVATAR_DIR);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, `avatar-${uniqueSuffix}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/jpg"];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    cb(new Error("Only JPEG/PNG avatars are allowed"));
  },
});

function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include lowercase, uppercase, and a number.";
  }
  return "";
}

// ---------------------------------------------------
// We export a function that accepts the db connection
// ---------------------------------------------------
module.exports = function usersRouter(db) {
  const getUserByNameStmt = db.prepare(`SELECT user_id FROM users WHERE username = ?`);
  const getUserByEmailStmt = db.prepare(`SELECT * FROM users WHERE email = ? COLLATE BINARY`);
  const getUserByIdStmt = db.prepare(`SELECT user_id, username, email, balance, bio, avatar_url, role FROM users WHERE user_id = ?`);
  const getPublicUserByIdStmt = db.prepare(`SELECT user_id, username, bio, avatar_url FROM users WHERE user_id = ?`);
  const addUserStmt = db.prepare(`INSERT INTO users (username, email, password_hash, balance, role) VALUES (?, ?, ?, 0, 'user')`);
  const incrementBalanceStmt = db.prepare(`UPDATE users SET balance = balance + @amount WHERE user_id = @user_id`);
  const decrementBalanceStmt = db.prepare(`UPDATE users SET balance = balance - @amount WHERE user_id = @user_id`);
  const updateBioStmt = db.prepare(`UPDATE users SET bio = @bio WHERE user_id = @user_id`);
  const updateAvatarStmt = db.prepare(`UPDATE users SET avatar_url = @avatar_url WHERE user_id = @user_id`);
  const reservedFundsStmt = db.prepare(`
    SELECT IFNULL(SUM(a.current_bid), 0) AS reserved
    FROM auctions a
    WHERE a.status = 'active'
      AND a.current_bid IS NOT NULL
      AND (
        SELECT b.bidder_id
        FROM bids b
        WHERE b.auction_id = a.auction_id
        ORDER BY b.amount DESC, b.timestamp ASC
        LIMIT 1
      ) = ?
  `);

  const getUser = (userId) => getUserByIdStmt.get(userId);

  const router = express.Router();

  // ---------------------------------------------------
  // API 1: Register (Create User)
  // Route: POST /api/users
  // ---------------------------------------------------
  router.post('/users', requireScope("write:users"), (req, res) => {
    const { username, email, password } = req.body;

    const trimmedUsername = typeof username === "string" ? username.trim() : "";
    const rawEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    // 1. Basic validation
    if (!trimmedUsername || !rawEmail || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required.' });
    }

    if (!EMAIL_REGEX.test(rawEmail)) {
      return res.status(400).json({ error: 'Invalid email format.' });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    // 2. Hash the password (using bcrypt)
    const saltRounds = 10;
    const password_hash = bcrypt.hashSync(password, saltRounds);

    // Check uniqueness early
    if (getUserByNameStmt.get(trimmedUsername)) {
      return res.status(409).json({ error: 'Username already exists.' });
    }
    if (getUserByEmailStmt.get(rawEmail)) {
      return res.status(409).json({ error: 'Email already exists.' });
    }

    // 3. Insert into database
    const info = addUserStmt.run(trimmedUsername, rawEmail, password_hash);

    // Registration successful
    res.status(201).json({
      message: 'User created successfully!',
      userId: info.lastInsertRowid,
      username: trimmedUsername,
      email: rawEmail,
      role: "user",
    });
  });

  // ---------------------------------------------------
  // API 2: Login (Check User)
  // Route: POST /api/login
  // ---------------------------------------------------
  router.post('/login', requireScope("read:users"), (req, res) => {
    const { email, password } = req.body;

    const rawEmail = typeof email === "string" ? email.trim() : "";

    // 1. Basic validation
    if (!rawEmail || !password) {
      return res.status(400).json({ error: 'Please provide email and password.' });
    }

    // 2. Find user by Email
    const user = getUserByEmailStmt.get(rawEmail);

    // 3. Check if user exists
    if (!user) {
      // Secure: Don't say "user not found", just "invalid"
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // 4. Validate password (Core!)
    const isMatch = bcrypt.compareSync(password, user.password_hash);

    if (isMatch) {
      // 5. Login successful - generate JWT token
      const token = generateToken({
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        role: user.role || "user",
      });

      res.status(200).json({
        message: 'Login successful!',
        token,
        user: {
          user_id: user.user_id,
          username: user.username,
          email: user.email,
          balance: user.balance,
          bio: user.bio || "",
          avatar_url: user.avatar_url || "",
          role: user.role || "user",
        }
      });
    } else {
      // 5. Password does not match
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
  });

  router.get('/users/check', requireScope("read:users"), (req, res) => {
    const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    if (!username) {
      return res.status(400).json({ error: 'username query parameter is required.' });
    }
    res.json({ available: !getUserByNameStmt.get(username) });
  });

  router.post('/users/:userId/topup', requireAuth, requireOwnership('userId'), requireScope("write:users"), (req, res) => {
    // userId is already verified by requireOwnership middleware
    const userId = req.user.user_id;
    const amount = parsePositiveInt(req.body?.amount);
    if (!amount) {
      return res.status(400).json({ error: 'Top up amount must be a positive integer.' });
    }

    const user = getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const nextBalance = Number(user.balance ?? 0) + amount;
    if (nextBalance > MAX_BALANCE) {
      return res.status(400).json({ error: `Balance cannot exceed ${MAX_BALANCE}.` });
    }

    incrementBalanceStmt.run({ amount, user_id: userId });
    res.json({ user: getUser(userId) });
  });

  router.post('/users/:userId/withdraw', requireAuth, requireOwnership('userId'), requireScope("write:users"), (req, res) => {
    // userId is already verified by requireOwnership middleware
    const userId = req.user.user_id;
    const amount = parsePositiveInt(req.body?.amount);
    if (!amount) {
      return res.status(400).json({ error: 'Withdrawal amount must be a positive integer.' });
    }

    const user = getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (Number(user.balance ?? 0) < amount) {
      return res.status(400).json({ error: 'Insufficient available balance.' });
    }

    decrementBalanceStmt.run({ amount, user_id: userId });
    res.json({ user: getUser(userId) });
  });

  router.get('/users/:userId/balance', requireAuth, requireOwnership('userId'), requireScope("read:users"), (req, res) => {
    // userId is already verified by requireOwnership middleware
    const userId = req.user.user_id;
    const user = getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const reservedRow = reservedFundsStmt.get(userId) || {};
    const reserved = Number(reservedRow.reserved ?? 0);
    const available = Number(user.balance ?? 0);
    res.json({
      user_id: user.user_id,
      available,
      reserved,
      total: available + reserved,
    });
  });
  
  router.get('/users/:userId', requireAuth, requireOwnership('userId'), requireScope("read:users"), (req, res) => {
    // userId is already verified by requireOwnership middleware
    const userId = req.user.user_id;
    const user = getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({
      user_id: user.user_id,
      username: user.username,
      email: user.email,
      bio: user.bio || "",
      avatar_url: user.avatar_url || "",
      role: user.role || "user",
    });
  });

  // Public (authenticated) profile view - limited fields
  router.get('/users/:userId/public', requireAuth, requireScope("read:users"), (req, res) => {
    const userId = parsePositiveInt(req.params.userId);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid userId.' });
    }
    const user = getPublicUserByIdStmt.get(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({
      user_id: user.user_id,
      username: user.username,
      bio: user.bio || "",
      avatar_url: user.avatar_url || "",
    });
  });

  router.patch('/users/:userId/bio', requireAuth, requireOwnership('userId'), requireScope("write:users"), (req, res) => {
    // userId is already verified by requireOwnership middleware
    const userId = req.user.user_id;
    const bio = typeof req.body?.bio === "string" ? req.body.bio.trim() : "";
    if (bio.length > MAX_BIO_LENGTH) {
      return res.status(400).json({ error: `Bio cannot exceed ${MAX_BIO_LENGTH} characters.` });
    }
    if (!getUser(userId)) {
      return res.status(404).json({ error: 'User not found.' });
    }
    updateBioStmt.run({ bio, user_id: userId });
    const updated = getUser(userId);
    res.json({
      user: {
        user_id: updated.user_id,
        username: updated.username,
        email: updated.email,
        bio: updated.bio || "",
        avatar_url: updated.avatar_url || "",
        role: updated.role || "user",
      },
    });
  });

  router.post('/users/:userId/avatar', requireAuth, requireOwnership('userId'), requireScope("write:users"), avatarUpload.single("avatar"), (req, res) => {
    // userId is already verified by requireOwnership middleware
    const userId = req.user.user_id;
    if (!getUser(userId)) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Avatar file is required." });
    }
    const avatar_url = `/uploads/avatars/${req.file.filename}`;
    try {
      updateAvatarStmt.run({ avatar_url, user_id: userId });
      const updated = getUser(userId);
      res.json({
        user: {
          user_id: updated.user_id,
          username: updated.username,
          email: updated.email,
          bio: updated.bio || "",
          avatar_url: updated.avatar_url || "",
          role: updated.role || "user",
        },
      });
    } catch (err) {
      console.error("Failed to update avatar:", err);
      return res.status(500).json({ error: "Failed to update avatar." });
    }
  });

  router.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError || err.message?.includes("avatar")) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: "Upload failed." });
  });

  // Return the router at the end of the function
  return router;
};
