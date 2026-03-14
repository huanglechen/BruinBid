"use strict";

// Very small, component-based access control layer.
// Routes declare the scopes they need; components are identified by a token.
// Strict mode is opt-in via ACCESS_CONTROL_MODE=strict so existing tests/dev
// remain open by default while still enabling tighter security when desired.

const ACCESS_CONTROL_MODE = (process.env.ACCESS_CONTROL_MODE || "permissive").toLowerCase();
const STRICT_MODE = ACCESS_CONTROL_MODE === "strict";

// Default component registry; override tokens via env for real deployments.
const REGISTRY = [
  {
    name: "public",
    token: process.env.PUBLIC_COMPONENT_TOKEN || "public-token",
    scopes: ["read:health", "read:auctions", "read:bids"],
  },
  {
    name: "web-client",
    token: process.env.WEB_COMPONENT_TOKEN || "web-dev-token",
    scopes: [
      "read:health",
      "read:auctions",
      "write:auctions",
      "read:bids",
      "write:bids",
      "read:users",
      "write:users",
      "read:notifications",
      "write:notifications",
      "read:messages",
      "write:messages",
    ],
  },
  {
    name: "admin",
    token: process.env.ADMIN_COMPONENT_TOKEN || "admin-dev-token",
    scopes: ["*"],
  },
];

function resolveComponent(req) {
  const token = req.get("x-access-token");
  if (!token) return null;
  const match = REGISTRY.find((c) => c.token === token);
  return match ? { name: match.name, scopes: match.scopes } : null;
}

function hasScopes(component, requiredScopes) {
  if (!requiredScopes.length) return true;
  if (component.scopes.includes("*")) return true;
  return requiredScopes.every((scope) => component.scopes.includes(scope));
}

function requireScope(required) {
  const requiredScopes = Array.isArray(required) ? required : [required];

  return (req, res, next) => {
    const component = req.component;

    if (!component) {
      if (requiredScopes.length > 0) {
        return res.status(401).json({ error: "Missing or invalid component token." });
      }
      return next();
    }

    if (!hasScopes(component, requiredScopes)) {
      return res.status(403).json({
        error: `Component '${component.name}' lacks required scope(s): ${requiredScopes.join(", ")}`,
      });
    }

    return next();
  };
}

function attachComponent(req, res, next) {
  if (!req.component) {
    req.component = resolveComponent(req);
  }
  if (!req.component && !STRICT_MODE) {
    // Permissive mode: treat anonymous as allow-all so existing flows keep working.
    req.component = { name: "anonymous", scopes: ["*"] };
  }
  next();
}

module.exports = {
  requireScope,
  attachComponent,
  resolveComponent,
  accessControlMode: ACCESS_CONTROL_MODE,
};
