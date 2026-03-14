"use strict";

const jwt = require("jsonwebtoken");

// Get JWT secret from environment variable, with a fallback for development
// WARNING: In production, JWT_SECRET must be set to a strong, random value
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-in-production";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

//Generate a JWT token for a user

function generateToken(user) {
  const payload = {
    user_id: user.user_id,
    username: user.username,
    email: user.email,
    role: user.role || "user",
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}


//Verify and decode a JWT token

function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded;
  } catch (err) {
    // Token is invalid, expired, or malformed
    return null;
  }
}

//Extract token from Authorization header
//Supports both "Bearer <token>" and direct token formats

function extractTokenFromHeader(authHeader) {
  if (!authHeader) return null;

  // Handle "Bearer <token>" format
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  // Handle direct token format
  return authHeader.trim() || null;
}

module.exports = {
  generateToken,
  verifyToken,
  extractTokenFromHeader,
};
