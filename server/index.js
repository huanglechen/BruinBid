"use strict";

// Load environment variables from .env file
require("dotenv").config();

const { app, db } = require("./app");
const { dbFile } = require("./db");

const PORT = process.env.PORT || 4000;
const quiet = Boolean(process.env.QUIET_LOGS);
const server = app.listen(PORT, () => {
  if (!quiet) {
    console.log(`API listening on http://localhost:${PORT}`);
    console.log("DB file:", dbFile);
  }
});

// Graceful shutdown
const shutdown = () => {
  try {
    db.close();
  } catch (_) {}
  server.close(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
