/**
 * Send Email Edge Function — Resend Integration
 *
 * Invoke: supabase functions invoke send-email \
 *   --data '{"to":["user@example.com"],"subject":"Hello","html":"<p>Hi!</p>","from":"support@lumina.qd.je"}'
 *
 * Required env vars:
 *   RESEND_API_KEY       — Resend API key (re_...)
 *   RESEND_DOMAIN        — Verified domain in Resend (lumina.qd.je)
 *   RESEND_FROM_EMAIL    — Default sender (e.g. support@lumina.qd.je)
 *   RESEND_FROM_NAME     — Default sender name (e.g. "Lumina Support")
 *
 * Templates (set `template` instead of `html`):
 *   "contact"   — For contact form submissions (needs contactName, contactEmail, message)
 *   "payment"   — Payment confirmation (needs userName, amount, currency)
 *   "welcome"   — Welcome email (needs userName)
 */

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

interface EmailPayload {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  from?: string;
  fromName?: string;
  template?: "contact" | "payment" | "welcome";
  /** Template variables */
  contactName?: string;
  contactEmail?: string;
  message?: string;
  userName?: string;
  amount?: number;
  currency?: string;
}

// ── Template Builder ──────────────────────────────────────────────────────

const TEMPLATES: Record<string, (vars: Record<string, any>) => { html: string; subject: string }> = {
  contact: (v) => ({
    subject: `New Contact Form Message from ${v.contactName || "Anonymous"}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0a0a0a; color: #e0e0e0; padding: 40px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
          <table style="max-width: 600px; width: 100%; background: #1a1a1a; border-radius: 16px; padding: 32px; border: 1px solid #333;">
            <tr><td style="text-align: center; padding-bottom: 24px;">
              <h1 style="color: #ff4d00; margin: 0; font-size: 1.5rem;">📬 New Contact Message</h1>
            </td></tr>
            <tr><td style="padding: 8px 0;"><strong style="color: #ff4d00;">From:</strong> ${v.contactName || "Not provided"} (${v.contactEmail || "No email"})</td></tr>
            <tr><td style="padding: 16px; background: #252525; border-radius: 8px; margin: 12px 0; color: #ccc; line-height: 1.6;">
              ${(v.message || "No message").replace(/\n/g, "<br>")}
            </td></tr>
            <tr><td style="padding-top: 16px; font-size: 0.85rem; color: #888;">
              Sent via Lumina Contact Form — lumina.qd.je
            </td></tr>
          </table>
        </td></tr></table>
      </body>
      </html>
    `,
  }),

  payment: (v) => ({
    subject: `Payment Confirmed — ${v.currency || "UGX"} ${v.amount || 0}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0a0a0a; color: #e0e0e0; padding: 40px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
          <table style="max-width: 600px; width: 100%; background: #1a1a1a; border-radius: 16px; padding: 32px; border: 1px solid #333;">
            <tr><td style="text-align: center; padding-bottom: 24px;">
              <h1 style="color: #ff4d00; margin: 0; font-size: 1.5rem;">✅ Payment Successful</h1>
            </td></tr>
            <tr><td style="padding: 8px 0;">Hi <strong>${v.userName || "Valued Member"}</strong>,</td></tr>
            <tr><td style="padding: 8px 0; color: #ccc;">Your payment has been processed successfully.</td></tr>
            <tr><td style="padding: 16px; background: #252525; border-radius: 8px; margin: 12px 0;">
              <table width="100%">
                <tr><td style="padding: 4px 0; color: #888;">Amount</td><td style="text-align: right; font-weight: bold;">${v.currency || "UGX"} ${v.amount || 0}</td></tr>
                <tr><td style="padding: 4px 0; color: #888;">Status</td><td style="text-align: right; color: #22c55e; font-weight: bold;">Completed</td></tr>
              </table>
            </td></tr>
            <tr><td style="padding-top: 16px; font-size: 0.85rem; color: #888;">
              Lumina Premium is now active. Enjoy!<br>— Lumina Team
            </td></tr>
          </table>
        </td></tr></table>
      </body>
      </html>
    `,
  }),

  welcome: (v) => ({
    subject: "Welcome to Lumina!",
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0a0a0a; color: #e0e0e0; padding: 40px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
          <table style="max-width: 600px; width: 100%; background: #1a1a1a; border-radius: 16px; padding: 32px; border: 1px solid #333;">
            <tr><td style="text-align: center; padding-bottom: 24px;">
              <h1 style="color: #ff4d00; margin: 0; font-size: 1.5rem;">🎉 Welcome to Lumina!</h1>
            </td></tr>
            <tr><td style="padding: 8px 0;">Hey <strong>${v.userName || "there"}</strong>,</td></tr>
            <tr><td style="padding: 8px 0; color: #ccc; line-height: 1.6;">
              Thanks for joining Lumina! You now have access to premium video streaming, creator content, and more.
            </td></tr>
            <tr><td style="padding: 16px 0; color: #888; font-size: 0.9rem;">
              Questions? Contact us at <a href="mailto:support@lumina.qd.je" style="color: #ff4d00;">support@lumina.qd.je</a>
            </td></tr>
            <tr><td style="padding-top: 16px; font-size: 0.85rem; color: #888;">— Lumina Team</td></tr>
          </table>
        </td></tr></table>
      </body>
      </html>
    `,
  }),
};

// ── Main Handler ──────────────────────────────────────────────────────────

serve(async (req: Request) => {
  try {
    // ── Auth check ───────────────────────────────────────────────────────
    const authHeader = req.headers.get("authorization") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(JSON.stringify({ error: "Server config error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Verify the caller has a valid session
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (!user || authError) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ── Parse payload ────────────────────────────────────────────────────
    const payload: EmailPayload = await req.json();

    if (!payload.to || !payload.subject) {
      return new Response(JSON.stringify({ error: "Missing required fields: to, subject" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ── Build email content ──────────────────────────────────────────────
    let html = payload.html || "";
    let subject = payload.subject;

    if (payload.template && TEMPLATES[payload.template]) {
      const tpl = TEMPLATES[payload.template](payload);
      html = tpl.html;
      subject = tpl.subject;
    }

    const fromName = payload.fromName || Deno.env.get("RESEND_FROM_NAME") || "Lumina";
    const fromEmail = payload.from || Deno.env.get("RESEND_FROM_EMAIL") || "support@lumina.qd.je";

    // ── Send via Resend API ──────────────────────────────────────────────
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: Array.isArray(payload.to) ? payload.to : [payload.to],
        subject,
        html,
        text: payload.text || undefined,
      }),
    });

    const resendData = await resendRes.json();

    if (!resendRes.ok) {
      console.error("Resend API error:", resendData);
      return new Response(JSON.stringify({ error: "Failed to send email", details: resendData }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, id: resendData.id }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("send-email error:", err);
    return new Response(JSON.stringify({ error: err.message || "Internal error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
