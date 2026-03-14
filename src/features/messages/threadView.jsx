import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { fetchMessagesByThread, sendMessage, markThreadAsRead } from "./api";
import MessageBubble from "./messageBubble";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function ThreadView({ threadId, otherUser, onMessageSent }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [messageText, setMessageText] = useState("");
  const messagesEndRef = useRef(null);
  const messageCacheRef = useRef({});

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const loadMessages = useCallback(async () => {
    if (!threadId || !user?.user_id) return;
    const cachedMessages = messageCacheRef.current[threadId];
    if (cachedMessages) {
      setMessages(cachedMessages);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await fetchMessagesByThread(threadId);
      setMessages(data);
      messageCacheRef.current[threadId] = data;
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [threadId, user?.user_id]);

  useEffect(() => {
    if (threadId && user?.user_id) {
      loadMessages();
    }
  }, [threadId, user?.user_id, loadMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (threadId && user?.user_id && messages.length > 0) {
      markThreadAsRead(threadId).catch(console.error);
    }
  }, [threadId, user?.user_id, messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    if (!messageText.trim() || !otherUser || sending) return;

    setSending(true);
    try {
      const newMessage = await sendMessage(otherUser.other_user_id, messageText);
      setMessages((prev) => {
        const nextMessages = [...prev, newMessage];
        messageCacheRef.current[threadId] = nextMessages;
        return nextMessages;
      });
      setMessageText("");
      if (onMessageSent) onMessageSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  if (!threadId) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          color: "#666",
        }}
      >
        Select a conversation to start messaging
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "#f5f7fb",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "14px 18px",
          borderBottom: "1px solid #e0e5ff",
          background: "linear-gradient(120deg, #0d47a1, #1976d2)",
          color: "#fff",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: "50%",
            background: "#fff",
            color: "#0d47a1",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 800,
            boxShadow: "0 8px 16px rgba(0,0,0,0.18)",
          }}
        >
          {(otherUser?.other_username || String(otherUser?.other_user_id || "?")).trim().charAt(0).toUpperCase()}
        </div>
        <div style={{ display: "grid", gap: 2 }}>
          <div style={{ fontWeight: "700", fontSize: "16px" }}>
            {otherUser?.other_username || "Unknown User"}
          </div>
          {otherUser?.other_user_id ? (
            <Link
              to={`/profile/${otherUser.other_user_id}`}
              className="nav-pill"
              style={{
                padding: "6px 12px",
                height: "auto",
                lineHeight: 1.2,
                fontSize: 12,
                alignSelf: "flex-start",
                background: "rgba(255,255,255,0.12)",
                borderColor: "rgba(255,255,255,0.5)",
                color: "#fff",
              }}
            >
              View profile
            </Link>
          ) : null}
        </div>
      </div>

      {/* Messages */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "16px",
          backgroundColor: "#f5f7fb",
          backgroundImage:
            "radial-gradient(circle at 20px 20px, rgba(13,71,161,0.04) 2px, transparent 0), radial-gradient(circle at 60px 60px, rgba(13,71,161,0.03) 2px, transparent 0)",
          backgroundSize: "80px 80px",
        }}
      >
        {loading ? (
          <Loading text="" />
        ) : error ? (
          <ErrorMessage message={error} />
        ) : messages.length === 0 ? (
          <div style={{ textAlign: "center", color: "#666", marginTop: "20px" }}>
            No messages yet. Start the conversation!
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <MessageBubble key={message.message_id} message={message} currentUserId={user.user_id} />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSend}
        style={{
          padding: "14px 16px",
          borderTop: "1px solid #e0e5ff",
          backgroundColor: "#fff",
          boxShadow: "0 -6px 18px rgba(0,0,0,0.05)",
        }}
      >
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <input
            type="text"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Type a message..."
            style={{
              flex: 1,
              padding: "10px 14px",
              border: "1px solid #dfe3f5",
              borderRadius: "14px",
              fontSize: "14px",
              outline: "none",
              background: "#f8f9ff",
              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.05)",
            }}
            disabled={sending}
          />
          <button
            type="submit"
            disabled={!messageText.trim() || sending}
            style={{
              padding: "10px 16px",
              background: "linear-gradient(120deg, #0d47a1, #1565c0)",
              color: "#fff",
              border: "none",
              borderRadius: "12px",
              cursor: sending ? "not-allowed" : "pointer",
              fontWeight: "700",
              boxShadow: "0 10px 24px rgba(13,71,161,0.25)",
              opacity: !messageText.trim() || sending ? 0.5 : 1,
              minWidth: 96,
            }}
          >
            {sending ? "Sending..." : "Send"}
          </button>
        </div>
      </form>
    </div>
  );
}
