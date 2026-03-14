import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { fetchThreadsForUser, getUnreadMessageCount } from "./api";
import ThreadList from "./threadList";
import ThreadView from "./threadView";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";
import Layout from "../../components/Layout";
import { fetchUserById } from "../users/api";

// Helper to generate thread ID based solely on participants
function generateThreadId(senderId, receiverId) {
  const minId = Math.min(senderId, receiverId);
  const maxId = Math.max(senderId, receiverId);
  return `user-${minId}-${maxId}`;
}

export default function MessagesPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [threads, setThreads] = useState([]);
  const [selectedThread, setSelectedThread] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasInitializedFromUrl, setHasInitializedFromUrl] = useState(false); // Add this

  const loadThreads = useCallback(async () => {
    if (!user?.user_id) return;
    
    // Remember the currently selected thread ID before reloading
    const currentThreadId = selectedThread?.thread_id;
    
    setLoading(true);
    setError(null);
    try {
      const data = await fetchThreadsForUser();
      const normalized = (data || []).map((t) => ({
        ...t,
        thread_id: generateThreadId(user.user_id, t.other_user_id),
        auction_id: null,
        auction_title: null,
      }));
      
      // Deduplicate threads by thread_id (keep the one with latest message)
      const threadMap = new Map();
      normalized.forEach(thread => {
        const existing = threadMap.get(thread.thread_id);
        if (!existing || 
            (thread.last_message_time && 
             (!existing.last_message_time || 
              new Date(thread.last_message_time) > new Date(existing.last_message_time)))) {
          threadMap.set(thread.thread_id, thread);
        }
      });
      
      const deduplicated = Array.from(threadMap.values());
      setThreads(deduplicated);

      // --- FIX START: Check for 'to' OR 'seller_id' ---
      const targetParam = searchParams.get("to") || searchParams.get("seller_id");
      const targetUserId = Number(targetParam);
      
      // Only run this logic if we haven't already initialized for this URL
      if (targetUserId && user.user_id && !hasInitializedFromUrl) {
        
        // 1. Calculate what the Thread ID *should* be
        const expectedThreadId = generateThreadId(user.user_id, targetUserId);
        
        // 2. Check if we already have an existing conversation
        const existingThread = normalized.find((t) => t.thread_id === expectedThreadId);

        if (existingThread) {
          // CASE A: Conversation exists -> Select it
          setSelectedThread(existingThread);
        } else {
          // CASE B: New Conversation -> Create a "Draft" thread object
          try {
            const userInfo = await fetchUserById(targetUserId);
            if (!userInfo?.user_id) {
              throw new Error("User not found.");
            }
            
            setSelectedThread({
              thread_id: expectedThreadId,     // valid generated ID
              other_user_id: targetUserId,     // ID from URL
              other_username: userInfo.username, // Fetched username
              is_new: true,                    // Flag to help UI know it's new
              messages: []                     // Empty messages
            });
          } catch (err) {
            console.error(err);
            setError("User not found.");
          }
        }
        // Mark as initialized so we don't re-run this logic in a loop
        setHasInitializedFromUrl(true);

      } else if (currentThreadId) {
        // If we are just reloading data (polling), keep the current thread selected
        const updatedThread = normalized.find((t) => t.thread_id === currentThreadId);
        if (updatedThread) {
          setSelectedThread(updatedThread);
        }
      }
      // --- FIX END ---
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user?.user_id, searchParams, selectedThread?.thread_id, hasInitializedFromUrl]); // Add dependencies

  const loadUnreadCount = useCallback(async () => {
    if (!user?.user_id) return;
    try {
      const { count } = await getUnreadMessageCount();
      setUnreadCount(count);
    } catch (err) {
      console.error("Error loading unread count:", err);
    }
  }, [user?.user_id]);

  useEffect(() => {
    if (user?.user_id) {
      loadThreads();
      loadUnreadCount();
    }
  }, [user?.user_id, loadThreads, loadUnreadCount]);

  useEffect(() => {
    if (!user?.user_id) return;

    // Poll for new messages every 30 seconds
    const interval = setInterval(() => {
      loadThreads();
      loadUnreadCount();
    }, 30000);

    return () => clearInterval(interval);
  }, [user?.user_id, loadThreads, loadUnreadCount]);

  useEffect(() => {
    setHasInitializedFromUrl(false);
  }, [searchParams]);

  function handleSelectThread(thread) {
    setSelectedThread(thread);
  }

  function handleMessageSent() {
    // Refresh threads to update last message
    loadThreads();
    loadUnreadCount();
  }

  if (!user) {
    return (
      <Layout title="Messages" subtitle="Please log in to view your messages.">
        <p>You need to be logged in to access messages.</p>
      </Layout>
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#f5f7fb",
        overflow: "hidden",
        zIndex: 1,
        paddingTop: "70px", // Account for nav bar height
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "16px 24px",
          backgroundColor: "#fff",
          borderBottom: "1px solid #e0e5ff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
        }}
      >
        <h2 style={{ margin: 0, fontSize: 20, color: "#1a237e" }}>Inbox</h2>
        {unreadCount > 0 && (
          <span
            style={{
              background: "linear-gradient(120deg, #0d47a1, #1565c0)",
              color: "#fff",
              padding: "6px 12px",
              borderRadius: 999,
              fontWeight: 700,
              fontSize: 13,
              boxShadow: "0 8px 20px rgba(13,71,161,0.25)",
            }}
          >
            {unreadCount} unread
          </span>
        )}
      </div>

      {/* Messages Container */}
      <div
        style={{
          flex: 1,
          display: "flex",
          overflow: "hidden",
          backgroundColor: "#fff",
        }}
      >
          {/* Thread List Sidebar */}
          <div
            style={{
              width: "340px",
              borderRight: "1px solid #e0e5ff",
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#f8f9ff",
            }}
          >
            <div
              style={{
                padding: "14px 16px",
                borderBottom: "1px solid #e0e5ff",
                backgroundColor: "#fff",
                fontWeight: "700",
                fontSize: "16px",
                color: "#1a237e",
              }}
            >
              Conversations
            </div>
            <div style={{ flex: 1, overflowY: "auto" }}>
              {loading ? (
                <Loading text="" />
              ) : error ? (
                <ErrorMessage message={error} />
              ) : (
                <ThreadList
                  threads={threads}
                  selectedThreadId={selectedThread?.thread_id}
                  onSelectThread={handleSelectThread}
                  currentUserId={user.user_id}
                />
              )}
            </div>
          </div>

          {/* Thread View */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <ThreadView
              threadId={selectedThread?.thread_id}
              otherUser={selectedThread}
              onMessageSent={handleMessageSent}
            />
          </div>
        </div>
    </div>
  );
}
