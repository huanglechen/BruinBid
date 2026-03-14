"use strict";

const bcrypt = require("bcrypt");
const { db, dbFile } = require("../server/db");

const email = process.env.EMAIL;
const password = process.env.PASSWORD;

if (!email || !password) {
  console.error("EMAIL and PASSWORD must be provided.");
  process.exit(1);
}

const username = email.split("@")[0] || "admin";
const hash = bcrypt.hashSync(password, 10);

const existing = db.prepare("SELECT user_id FROM users WHERE email = ?").get(email);
if (existing) {
  db.prepare(`UPDATE users SET role = 'admin', password_hash = ? WHERE email = ?`).run(hash, email);
  console.log(`Updated existing user ${email} to admin (user_id=${existing.user_id}).`);
} else {
  const info = db
    .prepare(
      `INSERT INTO users (username, email, password_hash, balance, role) VALUES (?, ?, ?, 0, 'admin')`
    )
    .run(username, email, hash);
  console.log(`Created admin user ${email} (user_id=${info.lastInsertRowid}).`);
}
console.log("DB file:", dbFile);
