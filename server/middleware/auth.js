"use strict";

const { verifyToken, extractTokenFromHeader } = require("../lib/jwt");

/**
 * Middleware to authenticate requests using JWT
 * Extracts token from Authorization header, verifies it, and attaches user to req.user
 * 
 * If token is missing or invalid, req.user will be undefined.
 * Use requireAuth middleware after this to enforce authentication.
 */
function authenticate(req, res, next) {
  // Extract token from Authorization header (case-insensitive)
  const authHeader = req.get("authorization") || req.get("Authorization");
  const token = extractTokenFromHeader(authHeader);

  if (!token) {
    // No token provided - req.user will be undefined
    return next();
  }

  // Verify token
  const decoded = verifyToken(token);

  if (!decoded) {
    // Token is invalid or expired - req.user will be undefined
    return next();
  }

  // Attach user information to request object
  req.user = {
    user_id: decoded.user_id,
    username: decoded.username,
    email: decoded.email,
    role: decoded.role || "user",
  };

  next();
}

/**
 * Middleware to require authentication
 * Must be used after authenticate() middleware
 * Returns 401 if user is not authenticated
 */
function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: "Authentication required. Please log in.",
    });
  }

  next();
}

/**
 * Middleware to require that the authenticated user matches a specific user_id
 * Useful for routes like /users/:userId where user can only access their own data
 * 
 * @param {string} paramName - Name of the route parameter containing user_id (default: 'userId')
 */
function requireOwnership(paramName = "userId") {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: "Authentication required. Please log in.",
      });
    }

    const requestedUserId = Number(req.params[paramName]);

    if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
      return res.status(400).json({
        error: `Invalid ${paramName}.`,
      });
    }

    if (req.user.user_id !== requestedUserId) {
      return res.status(403).json({
        error: "Not authorized to access this resource.",
      });
    }

    next();
  };
}

/**
 * Middleware to require that the authenticated user has one of the allowed roles.
 * Role comparison is case-insensitive; defaults to 'user' when role is missing.
 */
function requireRole(...roles) {
  const allowed = roles.flat().filter(Boolean).map((r) => String(r).toLowerCase());
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: "Authentication required. Please log in.",
      });
    }
    const userRole = String(req.user.role || "user").toLowerCase();
    if (!allowed.includes(userRole)) {
      return res.status(403).json({
        error: "Not authorized to access this resource.",
      });
    }
    next();
  };
}

module.exports = {
  authenticate,
  requireAuth,
  requireOwnership,
  requireRole,
};
