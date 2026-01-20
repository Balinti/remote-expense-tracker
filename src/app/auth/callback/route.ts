import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Handle OAuth callback
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');

  if (code) {
    // Exchange code for session
    const SHARED_SUPABASE_URL = 'https://api.srv936332.hstgr.cloud';
    const SHARED_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlhdCI6MTczNjAyNTkyNCwiZXhwIjoxODkzNzA1OTI0fQ.VcT6ar-PPHQrSy_J4WOG0zUhNMgLpXaXOJJJtTfvQK0';

    const supabase = createClient(SHARED_SUPABASE_URL, SHARED_SUPABASE_ANON_KEY);

    await supabase.auth.exchangeCodeForSession(code);
  }

  // Redirect to app
  const origin = requestUrl.origin;
  return NextResponse.redirect(`${origin}/app`);
}
