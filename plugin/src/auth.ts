/**
 * JWT Authentication Module
 * Handles JWT token verification (not issuance - that's done by Next.js frontend)
 * Supports RSA (RS256/RS384/RS512) via public key or JWKS, and HMAC (HS256/HS384/HS512) via shared secret
 */

import * as jose from "jose";
import type { JwtConfig } from "./config.js";
import type { JWTPayload } from "./types.js";

export type TokenVerificationResult = 
  | { valid: true; payload: JWTPayload }
  | { valid: false; error: string; code: string };

// In-memory JWKS cache
const jwksCache = new Map<string, ReturnType<typeof jose.createRemoteJWKSet>>();

/**
 * Create or retrieve cached JWKS client
 */
async function getJWKSClient(jwksUrl: string): Promise<ReturnType<typeof jose.createRemoteJWKSet>> {
  const cached = jwksCache.get(jwksUrl);
  if (cached) {
    return cached;
  }

  const jwks = jose.createRemoteJWKSet(new URL(jwksUrl));
  jwksCache.set(jwksUrl, jwks);
  return jwks;
}

/**
 * Verify JWT token using the configured method
 */
export async function verifyToken(
  token: string,
  config: JwtConfig
): Promise<TokenVerificationResult> {
  try {
    // Determine verification method based on available credentials
    const hasPublicKey = config.publicKey && config.publicKey.length > 0;
    const hasJwksUrl = config.jwksUrl && config.jwksUrl.length > 0;
    const hasSecret = config.secret && config.secret.length > 0;

    let payload: JWTPayload;

    if (hasJwksUrl) {
      // Use JWKS for verification (recommended for production)
      payload = await verifyWithJWKS(token, config);
    } else if (hasPublicKey) {
      // Use public key for RSA verification
      payload = await verifyWithPublicKey(token, config);
    } else if (hasSecret) {
      // Use shared secret for HMAC verification
      payload = await verifyWithSecret(token, config);
    } else {
      return {
        valid: false,
        error: "No verification method configured (need publicKey, jwksUrl, or secret)",
        code: "AUTH_CONFIG_ERROR",
      };
    }

    // Validate required claims
    if (!payload.sub && !payload.userId) {
      return {
        valid: false,
        error: "Token missing required claim: sub or userId",
        code: "AUTH_MISSING_CLAIM",
      };
    }

    return {
      valid: true,
      payload,
    };
  } catch (error) {
    const err = error as Error;
    
    // Handle specific JWT errors
    if (err.message.includes("expired")) {
      return {
        valid: false,
        error: "Token has expired",
        code: "AUTH_TOKEN_EXPIRED",
      };
    }
    
    if (err.message.includes("invalid signature")) {
      return {
        valid: false,
        error: "Invalid token signature",
        code: "AUTH_INVALID_SIGNATURE",
      };
    }

    if (err.message.includes("issuer")) {
      return {
        valid: false,
        error: "Invalid token issuer",
        code: "AUTH_INVALID_ISSUER",
      };
    }

    if (err.message.includes("audience")) {
      return {
        valid: false,
        error: "Invalid token audience",
        code: "AUTH_INVALID_AUDIENCE",
      };
    }

    return {
      valid: false,
      error: `Token verification failed: ${err.message}`,
      code: "AUTH_VERIFICATION_FAILED",
    };
  }
}

/**
 * Verify token using JWKS
 */
async function verifyWithJWKS(
  token: string,
  config: JwtConfig
): Promise<JWTPayload> {
  if (!config.jwksUrl) {
    throw new Error("JWKS URL not configured");
  }

  const jwks = await getJWKSClient(config.jwksUrl);
  
  const options: jose.JWTVerifyOptions = {
    algorithms: config.algorithms as string[],
  };

  if (config.issuer) {
    options.issuer = config.issuer;
  }

  if (config.audience) {
    options.audience = config.audience;
  }

  const { payload } = await jose.jwtVerify(token, jwks, options);
  
  return normalizePayload(payload as unknown as Record<string, unknown>);
}

/**
 * Verify token using RSA public key
 */
async function verifyWithPublicKey(
  token: string,
  config: JwtConfig
): Promise<JWTPayload> {
  if (!config.publicKey) {
    throw new Error("Public key not configured");
  }

  // Import the public key
  const publicKey = await jose.importSPKI(
    config.publicKey,
    config.algorithms?.find(a => a.startsWith("RS")) || "RS256"
  );

  const options: jose.JWTVerifyOptions = {
    algorithms: config.algorithms as string[],
  };

  if (config.issuer) {
    options.issuer = config.issuer;
  }

  if (config.audience) {
    options.audience = config.audience;
  }

  const { payload } = await jose.jwtVerify(token, publicKey, options);
  
  return normalizePayload(payload as unknown as Record<string, unknown>);
}

/**
 * Verify token using shared secret (HMAC)
 */
async function verifyWithSecret(
  token: string,
  config: JwtConfig
): Promise<JWTPayload> {
  if (!config.secret) {
    throw new Error("Shared secret not configured");
  }

  // Import the secret
  const secret = new TextEncoder().encode(config.secret);
  const secretKey = await jose.importJWK(
    { kty: "oct", k: base64UrlEncode(secret) },
    config.algorithms?.find(a => a.startsWith("HS")) || "HS256"
  );

  const options: jose.JWTVerifyOptions = {
    algorithms: config.algorithms as string[],
  };

  if (config.issuer) {
    options.issuer = config.issuer;
  }

  if (config.audience) {
    options.audience = config.audience;
  }

  const { payload } = await jose.jwtVerify(token, secretKey, options);
  
  return normalizePayload(payload as unknown as Record<string, unknown>);
}

/**
 * Normalize JWT payload to our expected format
 */
function normalizePayload(raw: Record<string, unknown>): JWTPayload {
  const userId = (raw.sub as string) || (raw.userId as string);
  
  if (!userId) {
    throw new Error("Token missing required claim: sub or userId");
  }

  return {
    sub: userId,
    userId,
    sessionKey: (raw.sessionKey as string) || userId,
    iat: raw.iat as number,
    exp: raw.exp as number,
    iss: raw.iss as string | undefined,
    aud: raw.aud as string | undefined,
  };
}

/**
 * Base64URL encode a Uint8Array
 */
function base64UrlEncode(arr: Uint8Array): string {
  const base64 = btoa(String.fromCharCode(...arr));
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/**
 * Check if a token is expired (without verifying signature)
 * Useful for client-side pre-checks
 */
export function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
    );
    
    if (!payload.exp) {
      return false;
    }
    
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

/**
 * Extract user ID from token (without verifying)
 */
export function extractUserId(token: string): string | null {
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
    );
    
    return payload.sub || payload.userId || null;
  } catch {
    return null;
  }
}
