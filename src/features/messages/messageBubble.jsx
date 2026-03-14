export default function MessageBubble({ message, currentUserId }) {
  const isSent = message.sender_id === currentUserId;
  const timestamp = new Date(message.sent_at);
  const senderInitial = (message.sender_username || "?").charAt(0).toUpperCase();

  return (
    <div
      style={{
        display: "flex",
        justifyContent: isSent ? "flex-end" : "flex-start",
        marginBottom: "12px",
      }}
    >
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", maxWidth: "82%" }}>
        {!isSent && (
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: "#fff3cd",
              color: "#8b5a00",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              fontSize: 12,
              boxShadow: "0 4px 10px rgba(0,0,0,0.08)",
            }}
          >
            {senderInitial}
          </div>
        )}
        <div
          style={{
            flex: 1,
            padding: "10px 14px",
            borderRadius: isSent ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
            background: isSent ? "linear-gradient(120deg, #0d47a1, #1565c0)" : "linear-gradient(120deg, #fff3cd, #ffe082)",
            color: isSent ? "#fff" : "#2c2000",
            wordWrap: "break-word",
            boxShadow: "0 8px 18px rgba(0,0,0,0.08)",
            border: isSent ? "1px solid rgba(13,71,161,0.3)" : "1px solid #f5d17f",
          }}
        >
          {!isSent && (
            <div
              style={{
                fontSize: "12px",
                fontWeight: "600",
                marginBottom: "4px",
                opacity: 0.85,
              }}
            >
              {message.sender_username}
            </div>
          )}
          <div style={{ fontSize: "15px", lineHeight: "1.5" }}>{message.content}</div>
          <div
            style={{
              fontSize: "11px",
              marginTop: "4px",
              opacity: isSent ? 0.9 : 0.7,
              textAlign: "right",
            }}
          >
            {timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>
      </div>
    </div>
  );
}
