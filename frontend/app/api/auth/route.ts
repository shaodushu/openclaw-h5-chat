/**
 * Auth API Route
 * POST /api/auth - Generate JWT token for authenticated user
 */

import { NextRequest, NextResponse } from "next/server";
import { generateToken, validateCredentials } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password } = body;

    // Validate credentials
    const user = await validateCredentials(username, password);
    
    if (!user) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // Generate JWT token
    const token = generateToken(user);
    const sessionKey = `user_${user.id}_main`;

    return NextResponse.json({
      token,
      user,
      sessionKey,
    });
  } catch (error) {
    console.error("Auth error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
