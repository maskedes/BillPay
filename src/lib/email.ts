/**
 * Lumina Email Service
 *
 * Provides typed functions to send emails via the Supabase Edge Function.
 * All calls require an active auth session.
 *
 * Usage:
 *   import { sendContactEmail, sendPaymentEmail, sendWelcomeEmail } from '@/lib/email';
 *
 *   await sendContactEmail({ contactName: "John", contactEmail: "john@test.com", message: "Hello!" });
 *   await sendPaymentEmail({ userName: "John", amount: 19000, currency: "UGX" });
 *   await sendWelcomeEmail({ userName: "John" });
 */

import { supabase } from './supabase';

// ── Types ────────────────────────────────────────────────────────────────

export interface SendEmailOptions {
  /** Recipient email address(es) */
  to: string | string[];
  /** Email subject line */
  subject: string;
  /** HTML body (mutually exclusive with `template`) */
  html?: string;
  /** Plain text fallback */
  text?: string;
  /** Override sender (must be a verified domain in Resend) */
  from?: string;
  /** Override sender display name */
  fromName?: string;
}

export interface ContactEmailData {
  contactName: string;
  contactEmail: string;
  message: string;
}

export interface PaymentEmailData {
  userName: string;
  amount: number;
  currency?: string;
}

export interface WelcomeEmailData {
  userName: string;
}

// ── Generic send function ────────────────────────────────────────────────

async function sendRaw(payload: Record<string, any>): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      return { success: false, error: 'No active session. User must be logged in.' };
    }

    const { data, error } = await supabase.functions.invoke('send-email', {
      headers: { Authorization: `Bearer ${session.access_token}` },
      body: payload,
    });

    if (error) return { success: false, error: error.message || 'Function invocation failed' };
    return { success: true, id: data?.id };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error' };
  }
}

// ── Public API ───────────────────────────────────────────────────────────

/**
 * Send a custom email.
 * Use this for transactional or manual email dispatches.
 */
export async function sendEmail(opts: SendEmailOptions) {
  return sendRaw({
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
    from: opts.from,
    fromName: opts.fromName,
  });
}

/**
 * Send a contact-form notification to the support team.
 * Uses the "contact" template internally.
 */
export async function sendContactEmail(data: ContactEmailData) {
  return sendRaw({
    to: 'support@lumina.qd.je',
    subject: 'New Contact Form Message',
    template: 'contact',
    contactName: data.contactName,
    contactEmail: data.contactEmail,
    message: data.message,
  });
}

/**
 * Send a payment-confirmation receipt to the user.
 * Uses the "payment" template.
 */
export async function sendPaymentEmail(data: PaymentEmailData, recipientEmail: string) {
  return sendRaw({
    to: recipientEmail,
    subject: `Payment Confirmed — ${data.currency || 'UGX'} ${data.amount}`,
    template: 'payment',
    userName: data.userName,
    amount: data.amount,
    currency: data.currency || 'UGX',
  });
}

/**
 * Send a welcome email to a new user.
 * Uses the "welcome" template.
 */
export async function sendWelcomeEmail(data: WelcomeEmailData, recipientEmail: string) {
  return sendRaw({
    to: recipientEmail,
    subject: 'Welcome to Lumina!',
    template: 'welcome',
    userName: data.userName,
  });
}

/**
 * Admin: Send email on behalf of the system (requires service-role access).
 * This is called from the backend / server-side only.
 */
export async function sendAdminEmail(payload: SendEmailOptions & { template?: string }) {
  return sendRaw(payload);
}

// ── Helper: Extract email from template response ─────────────────────────

export function getEmailError(result: Awaited<ReturnType<typeof sendEmail>>): string | null {
  if (!result.success) return result.error || 'Unknown error';
  return null;
}
