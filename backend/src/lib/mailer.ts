import nodemailer from "nodemailer"
import { env } from "./env.js"

const transporter = env.SMTP_HOST
  ? nodemailer.createTransport({
      host:   env.SMTP_HOST,
      port:   env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth:   env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null

// Sends an email. Without SMTP settings (typical in local development) the
// message is logged instead, so flows like password reset can still be tested.
export async function sendMail(to: string, subject: string, html: string) {
  if (!transporter) {
    console.info(`[mailer] SMTP not configured; would send "${subject}" to ${to}:\n${html}`)
    return
  }
  await transporter.sendMail({
    from: env.SMTP_FROM ?? `"TSMS Platform" <${env.SMTP_USER}>`,
    to,
    subject,
    html,
  })
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

export function passwordResetEmail({ name, resetUrl }: { name: string; resetUrl: string }) {
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;border:1px solid #e5e7eb;border-radius:8px;">
      <h2 style="color:#2563eb;margin-bottom:4px;">Reset your password</h2>
      <p style="color:#6b7280;margin-top:0;">Hi ${escapeHtml(name)}, we received a request to reset your TSMS password. This link expires in 1 hour.</p>

      <a href="${escapeHtml(resetUrl)}" style="display:inline-block;margin-top:16px;background:#2563eb;color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;">
        Reset Password
      </a>

      <p style="margin-top:24px;font-size:13px;color:#9ca3af;">
        If you did not request this, you can safely ignore this email — your password will not change.
      </p>
    </div>
  `
}
