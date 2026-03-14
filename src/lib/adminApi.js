const ADMIN_COMPONENT_TOKEN_KEY = "bruinbid:adminComponentToken";
const DEFAULT_ADMIN_COMPONENT_TOKEN = process.env.REACT_APP_ADMIN_COMPONENT_TOKEN || "admin-dev-token";

function getJwt() {
  try {
    return localStorage.getItem("bruinbid:token");
  } catch (_) {
    return null;
  }
}

function getComponentToken() {
  try {
    return localStorage.getItem(ADMIN_COMPONENT_TOKEN_KEY) || DEFAULT_ADMIN_COMPONENT_TOKEN;
  } catch (_) {
    return DEFAULT_ADMIN_COMPONENT_TOKEN;
  }
}

export async function adminFetchJSON(path, options = {}) {
  const token = getJwt();
  const componentToken = getComponentToken();
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (componentToken) headers["X-Access-Token"] = componentToken;

  const res = await fetch(path.startsWith("http") ? path : `/api/admin${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 || res.status === 403) {
    // force logout/redirect for admin pages
    localStorage.removeItem("bruinbid:token");
    localStorage.removeItem("bruinbid:user");
    window.location.href = "/admin/login";
    throw new Error("Not authorized. Please log in as an admin.");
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
