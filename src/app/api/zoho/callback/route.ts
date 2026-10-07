import { NextRequest, NextResponse } from 'next/server';

/**
 * Zoho OAuth callback handler
 * Exchanges authorization code for access + refresh tokens
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  if (error) {
    return NextResponse.redirect(
      new URL(`/settings?zoho_error=${error}`, request.url)
    );
  }

  if (!code) {
    return NextResponse.json({ error: 'No authorization code provided' }, { status: 400 });
  }

  try {
    const clientId = process.env.ZOHO_CLIENT_ID;
    const clientSecret = process.env.ZOHO_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error('ZOHO_CLIENT_ID or ZOHO_CLIENT_SECRET not configured');
    }

    // Determine the redirect URI based on environment
    const redirectUri = process.env.NODE_ENV === 'production'
      ? 'https://lumina.qd.je/api/zoho/callback'
      : 'http://localhost:3001/api/zoho/callback';

    // Exchange authorization code for tokens
    const tokenResponse = await fetch(
      'https://accounts.zoho.com/oauth/v2/token?' +
      new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        code: code,
      }),
      { method: 'POST' }
    );

    const tokenData = await tokenResponse.json();

    if (tokenData.error) {
      console.error('Zoho token exchange error:', tokenData);
      return NextResponse.json(
        { error: tokenData.error, details: tokenData },
        { status: 400 }
      );
    }

    // Return the tokens (in production, store these securely)
    return NextResponse.json({
      success: true,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_in: tokenData.expires_in,
      message: 'Zoho OAuth completed! Copy your refresh_token and add it to .env.local as ZOHO_REFRESH_TOKEN',
    });
  } catch (error: any) {
    console.error('Zoho callback error:', error);
    return NextResponse.json(
      { error: error.message || 'Token exchange failed' },
      { status: 500 }
    );
  }
}
