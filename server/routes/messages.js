"use strict";

const express = require("express");
const { requireScope } = require("../security/accessControl");
const { requireAuth } = require("../middleware/auth");
const { parsePositiveInt, parseDate } = require("../lib/util");

function generateThreadId(senderId, receiverId, auctionId = null) {
  const minId = Math.min(senderId, receiverId);
  const maxId = Math.max(senderId, receiverId);
  if (auctionId) {
    return `auction-${auctionId}-${minId}-${maxId}`;
  }
  return `user-${minId}-${maxId}`;
}

// Helper to normalize timestamps
function normalizeToIsoUtc(value) {
  const date = parseDate(value);
  if (!date) {
    return null;
  }
  return date.toISOString();
}

module.exports = function messagesRouter(db) {
  const router = express.Router();
  const getThreadsStmt = db.prepare(`
    SELECT 
      m.thread_id,
      m.sender_id,
      m.receiver_id,
      m.content AS last_message,
      m.sent_at AS last_message_time,
      m.is_read,
      m.auction_id,
      CASE 
        WHEN m.sender_id = ? THEN m.receiver_id
        ELSE m.sender_id
      END AS other_user_id,
      CASE 
        WHEN m.sender_id = ? THEN u2.username
        ELSE u1.username
      END AS other_username,
      a.title AS auction_title
    FROM messages m
    LEFT JOIN users u1 ON m.sender_id = u1.user_id
    LEFT JOIN users u2 ON m.receiver_id = u2.user_id
    LEFT JOIN auctions a ON m.auction_id = a.auction_id
    WHERE (
      (m.sender_id = ? AND m.deleted_by_sender = 0) OR
      (m.receiver_id = ? AND m.deleted_by_receiver = 0)
    )
    AND m.message_id IN (
      SELECT MAX(message_id)
      FROM messages
      WHERE thread_id = m.thread_id
      GROUP BY thread_id
    )
    ORDER BY m.sent_at DESC
  `);

    // Get messages in a thread (by normalized thread_id)
    // This query will fetch messages from all thread_ids that match the user pair
  const getMessagesByThreadStmt = db.prepare(`
    SELECT 
      m.message_id,
      m.sender_id,
      m.receiver_id,
      m.content,
      m.sent_at,
      m.is_read,
      m.auction_id,
      u1.username AS sender_username,
      u2.username AS receiver_username,
      a.title AS auction_title
    FROM messages m
    LEFT JOIN users u1 ON m.sender_id = u1.user_id
    LEFT JOIN users u2 ON m.receiver_id = u2.user_id
    LEFT JOIN auctions a ON m.auction_id = a.auction_id
    WHERE m.thread_id = ?
      AND (
        (m.sender_id = ? AND m.deleted_by_sender = 0) OR
        (m.receiver_id = ? AND m.deleted_by_receiver = 0)
      )
    ORDER BY m.sent_at ASC
  `);

  // Get messages by user pair (for normalized thread_id lookup)
  const getMessagesByUserPairStmt = db.prepare(`
    SELECT 
      m.message_id,
      m.sender_id,
      m.receiver_id,
      m.content,
      m.sent_at,
      m.is_read,
      m.auction_id,
      u1.username AS sender_username,
      u2.username AS receiver_username,
      a.title AS auction_title
    FROM messages m
    LEFT JOIN users u1 ON m.sender_id = u1.user_id
    LEFT JOIN users u2 ON m.receiver_id = u2.user_id
    LEFT JOIN auctions a ON m.auction_id = a.auction_id
    WHERE (
      (m.sender_id = ? AND m.receiver_id = ?) OR
      (m.sender_id = ? AND m.receiver_id = ?)
    )
    AND (
      (m.sender_id = ? AND m.deleted_by_sender = 0) OR
      (m.receiver_id = ? AND m.deleted_by_receiver = 0)
    )
    ORDER BY m.sent_at ASC
  `);

  // Get unread count for a user
  const getUnreadCountStmt = db.prepare(`
    SELECT COUNT(*) as count
    FROM messages
    WHERE receiver_id = ? AND is_read = 0 AND deleted_by_receiver = 0
  `);

  // Get unread count for a specific thread
  const getThreadUnreadCountStmt = db.prepare(`
    SELECT COUNT(*) as count
    FROM messages
    WHERE thread_id = ? AND receiver_id = ? AND is_read = 0 AND deleted_by_receiver = 0
  `);

  // Get unread count for a user pair (across all thread_ids)
  const getUserPairUnreadCountStmt = db.prepare(`
    SELECT COUNT(*) as count
    FROM messages
    WHERE (
      (sender_id = ? AND receiver_id = ?) OR
      (sender_id = ? AND receiver_id = ?)
    )
    AND receiver_id = ?
    AND is_read = 0 
    AND deleted_by_receiver = 0
  `);

  // Insert new message
  const insertMessageStmt = db.prepare(`
    INSERT INTO messages (sender_id, receiver_id, content, thread_id, auction_id)
    VALUES (?, ?, ?, ?, ?)
  `);

  // Mark message as read
  const markMessageReadStmt = db.prepare(`
    UPDATE messages
    SET is_read = 1
    WHERE message_id = ? AND receiver_id = ?
  `);

  // Mark all messages in thread as read
  const markThreadReadStmt = db.prepare(`
    UPDATE messages
    SET is_read = 1
    WHERE thread_id = ? AND receiver_id = ? AND is_read = 0
  `);

  // Mark all messages for a user pair as read (across all thread_ids)
  const markUserPairReadStmt = db.prepare(`
    UPDATE messages
    SET is_read = 1
    WHERE (
      (sender_id = ? AND receiver_id = ?) OR
      (sender_id = ? AND receiver_id = ?)
    )
    AND receiver_id = ?
    AND is_read = 0
  `);

  // Soft delete message
  const deleteMessageStmt = db.prepare(`
    UPDATE messages
    SET deleted_by_sender = CASE WHEN sender_id = ? THEN 1 ELSE deleted_by_sender END,
        deleted_by_receiver = CASE WHEN receiver_id = ? THEN 1 ELSE deleted_by_receiver END
    WHERE message_id = ?
  `);

  // Get user by ID
  const getUserStmt = db.prepare(`
    SELECT user_id, username FROM users WHERE user_id = ?
  `);

  // GET /api/messages/threads
  router.get("/threads", requireAuth, requireScope("read:messages"), (req, res) => {
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;

    const threads = getThreadsStmt.all(userId, userId, userId, userId).map(thread => ({
      ...thread,
      last_message_time: normalizeToIsoUtc(thread.last_message_time),
    }));

    // Normalize thread_id to user-based format and deduplicate
    const threadMap = new Map();
    threads.forEach(thread => {
      // Generate normalized thread_id (user-based, ignoring auction)
      const normalizedThreadId = generateThreadId(userId, thread.other_user_id);
      
      // If we already have this thread, keep the one with the latest message
      const existing = threadMap.get(normalizedThreadId);
      if (!existing || new Date(thread.last_message_time) > new Date(existing.last_message_time)) {
        threadMap.set(normalizedThreadId, {
          ...thread,
          thread_id: normalizedThreadId, // Use normalized thread_id
        });
      }
    });

    const normalizedThreads = Array.from(threadMap.values());

    // Get unread counts for each thread (across all thread_ids for the user pair)
    const threadsWithUnread = normalizedThreads.map(thread => {
      const unreadResult = getUserPairUnreadCountStmt.get(
        userId, thread.other_user_id,
        thread.other_user_id, userId,
        userId
      );

      return {
        ...thread,
        unread_count: unreadResult?.count || 0,
      };
    });

    res.json(threadsWithUnread);
  });

  // GET /api/messages?thread_id=X
  router.get("/", requireAuth, requireScope("read:messages"), (req, res) => {
    const threadId = req.query.thread_id;
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;

    if (!threadId || typeof threadId !== "string") {
      return res.status(400).json({ error: "thread_id query parameter is required." });
    }

    // If thread_id is in normalized format (user-X-Y), extract the other user ID
    // and fetch messages from all thread_ids that match this user pair
    let messages = [];
    if (threadId.startsWith("user-")) {
      const parts = threadId.split("-");
      if (parts.length === 3) {
        const minId = Number(parts[1]);
        const maxId = Number(parts[2]);
        // Determine which one is the current user and which is the other
        const otherUserId = minId === userId ? maxId : minId;
        
        // Fetch messages from all thread_ids for this user pair
        messages = getMessagesByUserPairStmt.all(
          userId, otherUserId,
          otherUserId, userId,
          userId, userId
        );
      } else {
        // Fallback to original query
        messages = getMessagesByThreadStmt.all(threadId, userId, userId);
      }
    } else {
      // For auction-based thread_ids, use the original query
      messages = getMessagesByThreadStmt.all(threadId, userId, userId);
    }

    const normalizedMessages = messages.map(msg => ({
      ...msg,
      sent_at: normalizeToIsoUtc(msg.sent_at),
    }));

    res.json(normalizedMessages);
  });

  // POST /api/messages
  router.post("/", requireAuth, requireScope("write:messages"), (req, res) => {
    // SECURITY: Use authenticated user's ID, ignore client-provided sender_id
    const senderId = req.user.user_id;
    const { receiver_id, content, auction_id } = req.body;

    const receiverId = parsePositiveInt(receiver_id);
    const auctionId = auction_id ? Number(auction_id) : null;

    if (!receiverId) {
      return res.status(400).json({ error: "Invalid receiver_id." });
    }
    if (senderId === receiverId) {
      return res.status(400).json({ error: "Cannot send message to yourself." });
    }
    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return res.status(400).json({ error: "Message content is required." });
    }

    // Verify users exist
    const sender = getUserStmt.get(senderId);
    const receiver = getUserStmt.get(receiverId);
    if (!sender || !receiver) {
      return res.status(404).json({ error: "User not found." });
    }

    // Generate thread_id
    const threadId = generateThreadId(senderId, receiverId, auctionId);

    try {
      const info = insertMessageStmt.run(
        senderId,
        receiverId,
        content.trim(),
        threadId,
        auctionId
      );

      // Fetch the created message
      const getMessageStmt = db.prepare(`
        SELECT 
          m.message_id,
          m.sender_id,
          m.receiver_id,
          m.content,
          m.sent_at,
          m.is_read,
          m.thread_id,
          m.auction_id,
          u1.username AS sender_username,
          u2.username AS receiver_username,
          a.title AS auction_title
        FROM messages m
        LEFT JOIN users u1 ON m.sender_id = u1.user_id
        LEFT JOIN users u2 ON m.receiver_id = u2.user_id
        LEFT JOIN auctions a ON m.auction_id = a.auction_id
        WHERE m.message_id = ?
      `);

      const message = getMessageStmt.get(info.lastInsertRowid);
      res.status(201).json({
        ...message,
        sent_at: normalizeToIsoUtc(message.sent_at),
      });
    } catch (err) {
      console.error("Error creating message:", err);
      return res.status(500).json({ error: "Failed to send message." });
    }
  });

  // PATCH /api/messages/:messageId/read
  router.patch("/:messageId/read", requireAuth, requireScope("write:messages"), (req, res) => {
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;

    const messageId = parsePositiveInt(req.params.messageId);
    if (!messageId) {
      return res.status(400).json({ error: "Invalid message id." });
    }

    const info = markMessageReadStmt.run(messageId, userId);
    if (info.changes === 0) {
      return res.status(404).json({ error: "Message not found or does not belong to user." });
    }

    res.json({ success: true });
  });

  // PATCH /api/messages/thread/:threadId/read
  router.patch("/thread/:threadId/read", requireAuth, requireScope("write:messages"), (req, res) => {
    const threadId = req.params.threadId;
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;

    if (!threadId || typeof threadId !== "string") {
      return res.status(400).json({ error: "Invalid thread id." });
    }

    // If thread_id is in normalized format (user-X-Y), mark all messages for the user pair
    if (threadId.startsWith("user-")) {
      const parts = threadId.split("-");
      if (parts.length === 3) {
        const minId = Number(parts[1]);
        const maxId = Number(parts[2]);
        const otherUserId = minId === userId ? maxId : minId;
        
        // Mark all messages for this user pair as read
        markUserPairReadStmt.run(userId, otherUserId, otherUserId, userId, userId);
        res.json({ success: true });
        return;
      }
    }

    // For auction-based thread_ids or fallback, use the original query
    markThreadReadStmt.run(threadId, userId);
    res.json({ success: true });
  });

  // DELETE /api/messages/:messageId
  router.delete("/:messageId", requireAuth, requireScope("write:messages"), (req, res) => {
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;

    const messageId = parsePositiveInt(req.params.messageId);
    if (!messageId) {
      return res.status(400).json({ error: "Invalid message id." });
    }

    // Get message to determine if user is sender or receiver
    const getMessageStmt = db.prepare(`
      SELECT sender_id, receiver_id FROM messages WHERE message_id = ?
    `);
    const message = getMessageStmt.get(messageId);

    if (!message) {
      return res.status(404).json({ error: "Message not found." });
    }

    if (message.sender_id !== userId && message.receiver_id !== userId) {
      return res.status(403).json({ error: "Not authorized to delete this message." });
    }

    deleteMessageStmt.run(userId, userId, messageId);
    res.json({ success: true });
  });

  // GET /api/messages/unread-count
  router.get("/unread-count", requireAuth, requireScope("read:messages"), (req, res) => {
    // SECURITY: Use authenticated user's ID
    const userId = req.user.user_id;

    const result = getUnreadCountStmt.get(userId);
    res.json({ count: result?.count || 0 });
  });


  return router;
};
