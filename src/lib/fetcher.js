export async function fetchJSON(url, options = {}) {
  // Get JWT token from localStorage
  const token = localStorage.getItem("bruinbid:token");
  
  // Prepare headers
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };
  
  // Add Authorization header if token exists
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  
  const res = await fetch(url, {
    ...options,
    headers,
  });
  
  // Handle 401 (unauthorized) - token expired or invalid
  if (res.status === 401) {
    // Clear token and user data
    localStorage.removeItem("bruinbid:token");
    localStorage.removeItem("bruinbid:user");
    
    // Don't redirect for background/polling calls (notifications, unread counts)
    // These should fail silently and let the component handle the error
    const isBackgroundCall = 
      url.includes('/notifications') || 
      url.includes('/messages/unread-count') ||
      url.includes('/messages/threads');
    
    // Only redirect for user-initiated actions, not background polling
    if (!isBackgroundCall && window.location.pathname !== "/login" && window.location.pathname !== "/signup") {
      window.location.href = "/login";
    }
    
    throw new Error("Session expired. Please log in again.");
  }
  
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    let msg = body || `HTTP ${res.status}`;
    if (body) {
      try {
        const parsed = JSON.parse(body);
        if (parsed && typeof parsed === "object" && parsed.error) {
          msg = parsed.error;
        }
      } catch (_) {}
    }
    throw new Error(msg);
  }
  return res.json();
}
