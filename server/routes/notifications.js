"use strict";

const express = require("express");
const { requireScope } = require("../security/accessControl");
const { requireAuth } = require("../middleware/auth");

// Helper function to create notifications 
function createNotification(db, userId, message, auctionId = null) {
  const insertStmt = db.prepare(`
    INSERT INTO notifications (user_id, auction_id, message)
    VALUES (@user_id, @auction_id, @message)
  `);

  const info = insertStmt.run({
    user_id: userId,
    auction_id: auctionId,
    message: message,
  });

  return info.lastInsertRowid;
}

module.exports = function notificationsRouter(db) {
  const router = express.Router();
  // Mirror auctions.js parseDate semantics locally to normalize timestamps
  function normalizeToIsoUtc(value) {
    if (!value) return value;
    const needsUtcSuffix = typeof value === "string" && value.includes(" ") && !value.endsWith("Z");
    const normalized = needsUtcSuffix ? `${value}Z` : value;
    const d = new Date(normalized);
    return Number.isNaN(d.getTime()) ? value : d.toISOString();
  }
  // list notifications by user
  const listByUserStmt = db.prepare(`
    SELECT
      n.notification_id,
      n.user_id,
      n.auction_id,
      n.message,
      n.is_read,
      n.created_at,
      a.title AS auction_title,
      a.status AS auction_status
    FROM notifications n
    LEFT JOIN auctions a ON n.auction_id = a.auction_id
    WHERE n.user_id = ?
    ORDER BY n.created_at DESC
  `);

  // get unread notification count for a user
  const unreadCountStmt = db.prepare(`
    SELECT COUNT(*) as count 
    FROM notifications 
    WHERE user_id = ? AND is_read = 0
  `);

  // mark notification as read (with user verification for security)
  const markReadStmt = db.prepare(`
    UPDATE notifications 
    SET is_read = 1 
    WHERE notification_id = ? AND user_id = ?
  `);
  // mark all notifications as read
  const markAllReadStmt = db.prepare(`
    UPDATE notifications 
    SET is_read = 1 
    WHERE user_id = ? AND is_read = 0
  `);
  // delete notification
  const deleteStmt = db.prepare(`
    DELETE FROM notifications 
    WHERE notification_id = ?
  `);

  // delete all notifications
  const deleteAllStmt = db.prepare(`
    DELETE FROM notifications 
    WHERE user_id = ?
  `);
  


  router.get("/", requireAuth, requireScope("read:notifications"), (req, res) => {
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;
    const notifications = listByUserStmt.all(userId).map(n => ({
      ...n,
      created_at: normalizeToIsoUtc(n.created_at),
    }));
    res.json(notifications);
  });

  router.get("/unread-count", requireAuth, requireScope("read:notifications"), (req, res) => {
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;
    const result = unreadCountStmt.get(userId);
    res.json({ count: result?.count || 0 });
  });

  router.patch("/:notificationId/read", requireAuth, requireScope("write:notifications"), (req, res) => {
    const notificationId = Number(req.params.notificationId);
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({ error: "Invalid notification id." });
    }
    const info = markReadStmt.run(notificationId, userId);
    if (info.changes === 0) {
      return res.status(404).json({ error: "Notification not found or does not belong to user." });
    }
    res.json({ success: true });
  });

  router.patch("/read-all", requireAuth, requireScope("write:notifications"), (req, res) => {
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;
    markAllReadStmt.run(userId);
    res.json({ success: true });
  });

  router.delete("/:notificationId", requireAuth, requireScope("write:notifications"), (req, res) => {
    const notificationId = Number(req.params.notificationId);
    // SECURITY: Verify notification belongs to user before deleting
    const userId = req.user.user_id;
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({ error: "Invalid notification id." });
    }
    
    // Verify ownership by checking if notification exists and belongs to user
    const getNotificationStmt = db.prepare(`SELECT user_id FROM notifications WHERE notification_id = ?`);
    const notification = getNotificationStmt.get(notificationId);
    if (!notification) {
      return res.status(404).json({ error: "Notification not found." });
    }
    if (notification.user_id !== userId) {
      return res.status(403).json({ error: "Not authorized to delete this notification." });
    }
    
    deleteStmt.run(notificationId);
    res.json({ success: true });
  });

  // delete all notifications for a user
  router.delete("/", requireAuth, requireScope("write:notifications"), (req, res) => {
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;
    deleteAllStmt.run(userId);
    res.json({ success: true });
  });

  return router;
};

// Export the helper function
module.exports.createNotification = createNotification;
