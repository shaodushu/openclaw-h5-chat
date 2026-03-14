import { z } from "zod";

/**
 * H5 Chat Plugin Configuration Schema
 * Defines and validates all configuration options for the plugin
 */

// JWT verification configuration schema
export const JwtConfigSchema = z.object({
  // RSA public key for RS256/RS384/RS512 verification (PEM format)
  publicKey: z.string().optional(),
  // JWKS endpoint URL for fetching public keys
  jwksUrl: z.string().url().optional(),
  // Shared secret for HS256/HS384/HS512 verification
  secret: z.string().optional(),
  // Expected JWT issuer (iss claim)
  issuer: z.string().optional(),
  // Expected JWT audience (aud claim)
  audience: z.string().optional(),
  // Allowed algorithms
  algorithms: z.array(
    z.enum(["RS256", "RS384", "RS512", "HS256", "HS384", "HS512"])
  ).default(["RS256", "HS256"]),
});

// Feature flags schema
export const FeaturesSchema = z.object({
  enableVoice: z.boolean().default(true),
  enableVideo: z.boolean().default(true),
  enableFileUpload: z.boolean().default(true),
  enableMarkdown: z.boolean().default(true),
  enableCodeHighlight: z.boolean().default(true),
  enableToolDisplay: z.boolean().default(true),
});

// File upload configuration schema
export const FileUploadSchema = z.object({
  maxFileSize: z.number().default(10 * 1024 * 1024), // 10MB
  allowedTypes: z.array(z.string()).default([
    "image/*",
    "audio/*",
    "video/*",
    "text/*",
    "application/pdf",
  ]),
  storagePath: z.string().default("./uploads/h5-chat"),
});

// Rate limiting configuration schema
export const RateLimitSchema = z.object({
  messagesPerMinute: z.number().default(60),
  connectionsPerIP: z.number().default(10),
  uploadsPerHour: z.number().default(50),
});

// Session configuration schema
export const SessionSchema = z.object({
  maxHistoryMessages: z.number().default(1000),
  historyExpiryDays: z.number().default(30),
  idleTimeoutMinutes: z.number().default(30),
});

// Main plugin configuration schema
export const H5ChatConfigSchema = z.object({
  // WebSocket server configuration
  wsPort: z.number().default(3456), // Default to 3456 for standalone WebSocket server
  wsPath: z.string().default("/h5-chat/ws"),
  
  // JWT verification configuration
  jwt: JwtConfigSchema.default({
    algorithms: ["RS256", "HS256"],
  }),
  
  // CORS configuration
  allowedOrigins: z.array(z.string()).default(["*"]),
  
  // Feature flags
  features: FeaturesSchema.default({
    enableVoice: true,
    enableVideo: true,
    enableFileUpload: true,
    enableMarkdown: true,
    enableCodeHighlight: true,
    enableToolDisplay: true,
  }),
  
  // File upload configuration
  fileUpload: FileUploadSchema.default({
    maxFileSize: 10 * 1024 * 1024,
    allowedTypes: ["image/*", "audio/*", "video/*", "text/*", "application/pdf"],
    storagePath: "./uploads/h5-chat",
  }),
  
  // Rate limiting configuration
  rateLimit: RateLimitSchema.default({
    messagesPerMinute: 60,
    connectionsPerIP: 10,
    uploadsPerHour: 50,
  }),
  
  // Session configuration
  session: SessionSchema.default({
    maxHistoryMessages: 1000,
    historyExpiryDays: 30,
    idleTimeoutMinutes: 30,
  }),
});

// Export types
export type JwtConfig = z.infer<typeof JwtConfigSchema>;
export type Features = z.infer<typeof FeaturesSchema>;
export type FileUploadConfig = z.infer<typeof FileUploadSchema>;
export type RateLimitConfig = z.infer<typeof RateLimitSchema>;
export type SessionConfig = z.infer<typeof SessionSchema>;
export type H5ChatConfig = z.infer<typeof H5ChatConfigSchema>;

/**
 * Validate and parse configuration from raw input
 */
export function parseConfig(raw: unknown): H5ChatConfig {
  // Inject JWT secret from environment variable if not provided
  const baseConfig = raw && typeof raw === "object" ? raw : {};
  const rawWithEnv = { ...baseConfig } as Record<string, unknown>;
  if (process.env.H5_CHAT_JWT_SECRET) {
    const jwt = (rawWithEnv.jwt as Record<string, unknown>) || {};
    if (!jwt.secret) {
      rawWithEnv.jwt = {
        ...jwt,
        secret: process.env.H5_CHAT_JWT_SECRET,
        algorithms: ["HS256", "HS384", "HS512"]
      };
    }
  } else {
    // Development fallback: use a default secret if none provided
    // This allows the plugin to work out of the box for development
    const jwt = (rawWithEnv.jwt as Record<string, unknown>) || {};
    if (!jwt.secret && !jwt.publicKey && !jwt.jwksUrl) {
      rawWithEnv.jwt = {
        ...jwt,
        secret: "default-secret-change-in-production",
        algorithms: ["HS256", "HS384", "HS512"]
      };
    }
  }
  return H5ChatConfigSchema.parse(rawWithEnv);
}

/**
 * Safely parse configuration with defaults
 */
export function safeParseConfig(raw: unknown): { success: true; data: H5ChatConfig } | { success: false; error: z.ZodError } {
  const result = H5ChatConfigSchema.safeParse(raw);
  return result;
}

/**
 * Get default configuration
 */
export function getDefaultConfig(): H5ChatConfig {
  return H5ChatConfigSchema.parse({});
}

/**
 * Validate JWT configuration
 * At least one of publicKey, jwksUrl, or secret must be provided
 */
export function validateJwtConfig(config: JwtConfig): void {
  const hasPublicKey = config.publicKey && config.publicKey.length > 0;
  const hasJwksUrl = config.jwksUrl && config.jwksUrl.length > 0;
  const hasSecret = config.secret && config.secret.length > 0;
  
  if (!hasPublicKey && !hasJwksUrl && !hasSecret) {
    // For development, use a default secret if none provided
    if (process.env.H5_CHAT_JWT_SECRET) {
      config.secret = process.env.H5_CHAT_JWT_SECRET;
      config.algorithms = ["HS256", "HS384", "HS512"];
      return;
    }
    throw new Error(
      "JWT configuration error: At least one of 'publicKey', 'jwksUrl', or 'secret' must be provided"
    );
  }
  
  // Check algorithm compatibility
  const usesRsa = config.algorithms?.some(alg => alg.startsWith("RS"));
  const usesHmac = config.algorithms?.some(alg => alg.startsWith("HS"));
  
  if (usesRsa && !hasPublicKey && !hasJwksUrl) {
    throw new Error(
      "JWT configuration error: RSA algorithms (RS256/RS384/RS512) require 'publicKey' or 'jwksUrl'"
    );
  }
  
  if (usesHmac && !hasSecret) {
    throw new Error(
      "JWT configuration error: HMAC algorithms (HS256/HS384/HS512) require 'secret'"
    );
  }
}
