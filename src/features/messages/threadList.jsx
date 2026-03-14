function formatTimestamp(ts) {
  const date = new Date(ts);
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function ThreadList({ threads, selectedThreadId, onSelectThread, currentUserId }) {
  if (threads.length === 0) {
    return (
      <div style={{ padding: "20px", textAlign: "center", color: "#666" }}>
        No conversations yet
      </div>
    );
  }

  return (
    <div>
      {threads.map((thread) => {
        const isSelected = thread.thread_id === selectedThreadId;
        const isUnread = thread.unread_count > 0;

        const nameFallback = thread.other_username || String(thread.other_user_id || "?");
        const badgeLetter = nameFallback.trim().charAt(0).toUpperCase() || "?";
        const timeLabel = thread.last_message_time ? formatTimestamp(thread.last_message_time) : "";

        return (
          <div
            key={thread.thread_id}
            onClick={() => onSelectThread(thread)}
            style={{
              padding: "14px 16px",
              borderBottom: "1px solid #e0e5ff",
              cursor: "pointer",
              backgroundColor: isSelected ? "#e8f0ff" : isUnread ? "#f4f8ff" : "#fff",
              transition: "background-color 0.2s",
            }}
            onMouseEnter={(e) => {
              if (!isSelected) e.currentTarget.style.backgroundColor = "#f5f7ff";
            }}
            onMouseLeave={(e) => {
              if (!isSelected) e.currentTarget.style.backgroundColor = isUnread ? "#f0f8ff" : "#fff";
            }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", gap: 12, alignItems: "center" }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  background: isSelected ? "#1a237e" : "#e8eaf6",
                  color: isSelected ? "#fff" : "#1a237e",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  boxShadow: isSelected ? "0 6px 12px rgba(26,35,126,0.25)" : "none",
                }}
              >
                {badgeLetter}
              </div>
              <div style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                  <span
                    style={{
                      fontWeight: isUnread ? 700 : 600,
                      fontSize: 15,
                      color: "#0f172a",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {thread.other_username}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 13,
                    color: "#4b5563",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {thread.last_message || "Tap to open conversation"}
                </div>
                <div style={{ fontSize: 11, color: "#6b7280" }}>{timeLabel}</div>
              </div>
              {isUnread && (
                <div
                  style={{
                    backgroundColor: "#007bff",
                    color: "#fff",
                    borderRadius: "50%",
                    minWidth: "22px",
                    height: "22px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "11px",
                    fontWeight: "700",
                    padding: "0 6px",
                    marginLeft: "6px",
                    boxShadow: "0 6px 12px rgba(0,123,255,0.25)",
                  }}
                >
                  {thread.unread_count > 9 ? "9+" : thread.unread_count}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
