/**
 * Zoho Mail API helper
 * Handles OAuth token refresh and provides email API methods
 */

const ZOHO_ACCOUNTS_URL = 'https://accounts.zoho.com';
const ZOHO_MAIL_URL = 'https://mail.zoho.com/api';

interface ZohoTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  api_domain?: string;
  error?: string;
}

interface ZohoMailbox {
  mailboxId: string;
  displayName: string;
  emailAddress: string;
  organizationId: string;
}

interface ZohoMessage {
  messageId: string;
  from: string;
  to: string[];
  subject: string;
  content: string;
  receivedTime: string;
  folderId: string;
  isRead: boolean;
}

/**
 * Get a valid access token, refreshing if necessary
 */
export async function getAccessToken(): Promise<string> {
  const refreshToken = process.env.ZOHO_REFRESH_TOKEN;
  const clientId = process.env.ZOHO_CLIENT_ID;
  const clientSecret = process.env.ZOHO_CLIENT_SECRET;

  if (!refreshToken || !clientId || !clientSecret) {
    throw new Error('Zoho OAuth credentials not configured. Set ZOHO_REFRESH_TOKEN, ZOHO_CLIENT_ID, and ZOHO_CLIENT_SECRET in .env.local');
  }

  // Try using the stored access token first
  const storedAccessToken = process.env.ZOHO_ACCESS_TOKEN;
  if (storedAccessToken) {
    return storedAccessToken;
  }

  // Refresh the token
  return refreshAccessToken(refreshToken, clientId, clientSecret);
}

/**
 * Refresh the access token using the refresh token
 */
export async function refreshAccessToken(
  refreshToken: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const response = await fetch(
    `${ZOHO_ACCOUNTS_URL}/oauth/v2/token?` +
    new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
    }),
    { method: 'POST' }
  );

  const data: ZohoTokenResponse = await response.json();

  if (data.error) {
    throw new Error(`Zoho token refresh failed: ${data.error}`);
  }

  // In production, you'd store the new access_token in your database
  // For now, we return it and log a warning if it was expired
  console.log(`[Zoho] Access token refreshed, expires in ${data.expires_in}s`);

  return data.access_token;
}

/**
 * Get all mailboxes for the authenticated account
 */
export async function getMailboxes(): Promise<ZohoMailbox[]> {
  const token = await getAccessToken();

  const response = await fetch(`${ZOHO_MAIL_URL}/accounts/me/mailboxes`, {
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
    },
  });

  const data = await response.json();

  if (!data.data) {
    throw new Error(`Failed to fetch mailboxes: ${JSON.stringify(data)}`);
  }

  return data.data;
}

/**
 * Get messages from a specific folder
 */
export async function getMessages(
  folderId: string = 'inbox',
  limit: number = 50,
  page: number = 1
): Promise<ZohoMessage[]> {
  const token = await getAccessToken();

  const response = await fetch(
    `${ZOHO_MAIL_URL}/accounts/me/messages?folderId=${folderId}&limit=${limit}&page=${page}`,
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!data.data) {
    throw new Error(`Failed to fetch messages: ${JSON.stringify(data)}`);
  }

  return data.data;
}

/**
 * Get a specific message by ID
 */
export async function getMessage(messageId: string): Promise<ZohoMessage> {
  const token = await getAccessToken();

  const response = await fetch(
    `${ZOHO_MAIL_URL}/accounts/me/messages/${messageId}`,
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!data.data) {
    throw new Error(`Failed to fetch message: ${JSON.stringify(data)}`);
  }

  return data.data;
}

/**
 * Send an email via Zoho Mail API
 */
export async function sendEmail(options: {
  fromAddress: string;
  toAddress: string[];
  subject: string;
  content: string;
  mode?: 'draft' | 'send';
}): Promise<{ messageId: string }> {
  const token = await getAccessToken();

  const response = await fetch(`${ZOHO_MAIL_URL}/accounts/me/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fromAddress: options.fromAddress,
      toAddress: options.toAddress,
      subject: options.subject,
      content: options.content,
      mode: options.mode || 'send',
    }),
  });

  const data = await response.json();

  if (!data.data) {
    throw new Error(`Failed to send email: ${JSON.stringify(data)}`);
  }

  return data.data;
}

/**
 * Get unread message count for a folder
 */
export async function getUnreadCount(folderId: string = 'inbox'): Promise<number> {
  const token = await getAccessToken();

  const response = await fetch(
    `${ZOHO_MAIL_URL}/accounts/me/mailboxes/${folderId}/count`,
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
      },
    }
  );

  const data = await response.json();

  if (data.data?.unreadCount !== undefined) {
    return data.data.unreadCount;
  }

  return 0;
}
