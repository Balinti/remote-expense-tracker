import { createClient } from '@supabase/supabase-js';

// Shared Supabase instance for validating tokens server-side
const SHARED_SUPABASE_URL = 'https://api.srv936332.hstgr.cloud';
const SHARED_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlhdCI6MTczNjAyNTkyNCwiZXhwIjoxODkzNzA1OTI0fQ.VcT6ar-PPHQrSy_J4WOG0zUhNMgLpXaXOJJJtTfvQK0';

// Server-side client for validating tokens
const sharedSupabaseServer = createClient(SHARED_SUPABASE_URL, SHARED_SUPABASE_ANON_KEY);

export interface AuthUser {
  id: string;
  email: string;
}

/**
 * Validate shared auth token and return user info
 */
export async function validateAuthToken(accessToken: string): Promise<AuthUser | null> {
  try {
    const { data: { user }, error } = await sharedSupabaseServer.auth.getUser(accessToken);

    if (error || !user) {
      console.error('Token validation error:', error);
      return null;
    }

    return {
      id: user.id,
      email: user.email || '',
    };
  } catch (err) {
    console.error('Token validation exception:', err);
    return null;
  }
}

/**
 * Extract token from Authorization header
 */
export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return null;
  }

  return parts[1];
}
