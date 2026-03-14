"use strict";

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

// Resolve DB path at project root by default, or honor DB_FILE env
const dbFile = process.env.DB_FILE
  ? path.resolve(process.cwd(), process.env.DB_FILE)
  : path.resolve(__dirname, "../../bruinbid.db");

const db = new Database(dbFile);

function ensureSchema() {
  const schemaPath = path.resolve(__dirname, "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  db.exec(sql);
}

module.exports = { db, dbFile, ensureSchema };
