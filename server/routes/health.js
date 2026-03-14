"use strict";

const express = require("express");
const { requireScope } = require("../security/accessControl");

module.exports = function healthRouter() {
  const router = express.Router();
  router.get("/", requireScope("read:health"), (req, res) => {
    res.json({ ok: true });
  });
  return router;
};
