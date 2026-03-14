"use strict";

const express = require("express");
const cors = require("cors");
const path = require("path");
const { db, ensureSchema } = require("./db");
const { attachComponent } = require("./security/accessControl");
const { authenticate } = require("./middleware/auth");

// Ensure schema is present before preparing statements/routes
ensureSchema();

const app = express();
app.use(cors());
app.use(express.json());
app.use(attachComponent);
app.use(authenticate); // Extract and verify JWT, attach req.user if valid

// Serve static files from public/uploads directory
app.use("/uploads", express.static(path.join(__dirname, "..", "public", "uploads")));

// Routes
app.use("/api/health", require("./routes/health")());
app.use("/api/auctions", require("./routes/auctions")(db));
app.use("/api/bids", require("./routes/bids")(db));
app.use("/api/notifications", require("./routes/notifications")(db));
app.use("/api/messages", require("./routes/messages")(db));
app.use("/api/admin", require("./routes/admin")(db));
app.use("/api", require("./routes/users")(db));

module.exports = { app, db };
