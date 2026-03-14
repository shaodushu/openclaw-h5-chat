/**
 * Authentication Types
 * JWT and user authentication types
 */

// User
export interface User {
  id: string;
  name?: string;
  email?: string;
  avatar?: string;
}

// JWT Payload
export interface JWTPayload {
  sub: string;
  userId: string;
  sessionKey?: string;
  iat: number;
  exp: number;
  iss?: string;
  aud?: string;
}

// Auth state
export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  sessionKey: string | null;
  isLoading: boolean;
  error: string | null;
}

// Login credentials
export interface LoginCredentials {
  username: string;
  password: string;
}

// Auth response
export interface AuthResponse {
  token: string;
  user: User;
  sessionKey: string;
}
