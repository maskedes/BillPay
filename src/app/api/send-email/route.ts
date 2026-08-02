/**
 * Email Sending API — Next.js App Router
 *
 * This route is the server-side backend for sending emails via Resend.
 * Unlike the Supabase Edge Function, this runs as part of the Next.js app
 * and can be called from both client and server code.
 *
 * POST /api/send-email
 * Body (JSON): { to, subject, html?, text?, from?, fromName?, template?, ...vars }
 *
 * Requires env var: RESEND_API_KEY
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// ── Templates (same as Edge Function) ────────────────────────────────────

const TEMPLATES: Record<string, (vars: Record<string, any>) => { html: string; subject: string }> = {
  contact: (v) => ({
    subject: `New Contact Form Message from ${v.contactName || 'Anonymous'}`,
    html: buildTemplate(`
      <h1 style="color:#e63461;">📬 New Contact Message</h1>
      <p><strong>From:</strong> ${escHtml(v.contactName || 'Not provided')} (${escHtml(v.contactEmail || 'No email')})</p>
      <div style="background:#252525;padding:16px;border-radius:8px;margin:12px 0;color:#ccc;line-height:1.6;">
        ${escHtml(v.message || 'No message').replace(/\n/g, '<br>')}
      </div>
      <p style="font-size:0.85rem;color:#888;">Sent via Lumina Contact Form</p>
    `),
  }),
  payment: (v) => ({
    subject: `Payment Confirmed — ${v.currency || 'UGX'} ${v.amount || 0}`,
    html: buildTemplate(`
      <h1 style="color:#e63461;">✅ Payment Successful</h1>
      <p>Hi <strong>${escHtml(v.userName || 'Valued Member')}</strong>,</p>
      <p>Your payment has been processed successfully.</p>
      <div style="background:#252525;padding:16px;border-radius:8px;margin:12px 0;">
        <table width="100%">
          <tr><td style="color:#888;">Amount</td><td style="text-align:right;font-weight:bold;">${v.currency || 'UGX'} ${v.amount || 0}</td></tr>
          <tr><td style="color:#888;">Status</td><td style="text-align:right;color:#22c55e;font-weight:bold;">Completed</td></tr>
        </table>
      </div>
      <p style="font-size:0.85rem;color:#888;">Lumina Premium is now active. Enjoy!<br>— Lumina Team</p>
    `),
  }),
  welcome: (v) => ({
    subject: 'Welcome to Lumina!',
    html: buildTemplate(`
      <h1 style="color:#e63461;">🎉 Welcome to Lumina!</h1>
      <p>Hey <strong>${escHtml(v.userName || 'there')}</strong>,</p>
      <p>Thanks for joining! You now have access to premium video streaming and creator content.</p>
      <p>Questions? <a href="mailto:support@lumina.qd.je" style="color:#e63461;">support@lumina.qd.je</a></p>
      <p style="font-size:0.85rem;color:#888;">— Lumina Team</p>
    `),
  }),
};

function buildTemplate(bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0a0a0a;color:#e0e0e0;padding:40px 20px;">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table style="max-width:600px;width:100%;background:#1a1a1a;border-radius:16px;padding:32px;border:1px solid #333;">
      <tr><td align="center" style="padding-bottom:24px;">
        <img src="https://lumina.qd.je/favicon.png" alt="Lumina" width="48" height="48" style="border-radius:10px;display:block;margin:0 auto;" />
        <p style="margin:8px 0 0;font-size:1.1rem;font-weight:700;color:#e63461;letter-spacing:1px;">LUMINA</p>
      </td></tr>
      <tr><td style="border-top:1px solid #333;padding-top:24px;">${bodyHtml}</td></tr>
      <tr><td style="border-top:1px solid #333;padding-top:16px;margin-top:16px;">
        <p style="font-size:0.75rem;color:#555;text-align:center;margin:0;">
          © ${new Date().getFullYear()} Lumina · <a href="https://lumina.qd.je" style="color:#e63461;text-decoration:none;">lumina.qd.je</a><br/>
          <a href="mailto:support@lumina.qd.je" style="color:#666;text-decoration:none;">support@lumina.qd.je</a>
        </p>
      </td></tr>
    </table>
  </td></tr></table>
</body>
</html>`;
}

function escHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Route Handler ────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const RESEND_API_KEY = process.env.RESEND_API_KEY;
    if (!RESEND_API_KEY) {
      return NextResponse.json({ error: 'RESEND_API_KEY not configured' }, { status: 500 });
    }

    // ── Auth check (optional — allows admin usage) ──────────────────────
    const authHeader = req.headers.get('authorization');
    let userId: string | null = null;

    if (authHeader?.startsWith('Bearer ')) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (supabaseUrl && supabaseServiceKey) {
        const supabase = createClient(supabaseUrl, supabaseServiceKey);
        const token = authHeader.replace('Bearer ', '');
        const { data: { user } } = await supabase.auth.getUser(token);
        userId = user?.id || null;
      }
    }

    // ── Parse payload ────────────────────────────────────────────────────
    const body = await req.json();
    const { to, subject: rawSubject, html, text, from, fromName, replyTo, template, ...templateVars } = body;

    if (!to || (!rawSubject && !template)) {
      return NextResponse.json({ error: 'Missing required fields: to, subject (or template)' }, { status: 400 });
    }

    // ── Build content ────────────────────────────────────────────────────
    let finalHtml = html || '';
    let finalSubject = rawSubject || '';

    if (template && TEMPLATES[template]) {
      const tpl = TEMPLATES[template](templateVars);
      finalHtml = tpl.html;
      finalSubject = tpl.subject;
    }

    const fromNameFinal = fromName || process.env.RESEND_FROM_NAME || 'Lumina';
    const fromEmail = from || process.env.RESEND_FROM_EMAIL || 'support@lumina.qd.je';

    // ── Send via Resend ──────────────────────────────────────────────────
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${fromNameFinal} <${fromEmail}>`,
        to: Array.isArray(to) ? to : [to],
        subject: finalSubject,
        html: finalHtml,
        text: text || undefined,
        reply_to: replyTo || undefined,
      }),
    });

    const resendData = await resendRes.json();

    if (!resendRes.ok) {
      console.error('Resend API error:', resendData);
      return NextResponse.json({ error: 'Failed to send email', details: resendData }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: resendData.id });
  } catch (err: any) {
    console.error('send-email API error:', err);
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
  }
}
