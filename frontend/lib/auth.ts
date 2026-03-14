/**
 * Authentication utilities
 * JWT signing (server-side only)
 */

import jwt from "jsonwebtoken";
import type { JWTPayload, User } from "@/types";

const JWT_SECRET = process.env.JWT_SECRET || "default-secret-change-in-production";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
const JWT_ISSUER = process.env.JWT_ISSUER || "openclaw-h5-chat";
const JWT_AUDIENCE = process.env.JWT_AUDIENCE || "openclaw-plugin";

// Channel ID for this H5 Chat plugin (must match the channel ID in channel.ts)
const CHANNEL_ID = "h5-chat";

/**
 * Generate JWT token for authenticated user
 */
export function generateToken(user: User): string {
  const payload = {
    sub: user.id,
    userId: user.id,
    // Session key format: {channel}:user:{userId}:{sessionName}
    // This format is required when multiple channels are configured in OpenClaw
    sessionKey: `${CHANNEL_ID}:user:${user.id}_main`,
    iss: JWT_ISSUER,
    aud: JWT_AUDIENCE,
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  } as jwt.SignOptions);
}

/**
 * Verify JWT token
 */
export function verifyToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as JWTPayload;
    
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Decode token without verification (client-side safe)
 */
export function decodeToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.decode(token) as JWTPayload;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Check if token is expired (client-side safe)
 */
export function isTokenExpired(token: string): boolean {
  const decoded = decodeToken(token);
  if (!decoded || !decoded.exp) {
    return true;
  }
  
  return Date.now() >= decoded.exp * 1000;
}

/**
 * Get user ID from token (client-side safe)
 */
export function getUserIdFromToken(token: string): string | null {
  const decoded = decodeToken(token);
  return decoded?.userId || null;
}

/**
 * Validate login credentials
 * In production, this should check against a database
 */
export async function validateCredentials(
  username: string,
  password: string
): Promise<User | null> {
  // TODO: Replace with actual authentication logic
  // For demo purposes, accept any non-empty credentials
  if (!username || !password) {
    return null;
  }
  
  // Mock user - replace with database lookup
  return {
    id: `user_${username}`,
    name: username,
    email: `${username}@example.com`,
  };
}
