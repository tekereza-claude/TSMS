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
export async function sendMail(to: string, subject: string, html: string, options: { replyTo?: string } = {}) {
  if (!transporter) {
    console.info(`[mailer] SMTP not configured; would send "${subject}" to ${to}:\n${html}`)
    return
  }
  await transporter.sendMail({
    from: env.SMTP_FROM ?? `"TSMS Platform" <${env.SMTP_USER}>`,
    to,
    subject,
    html,
    replyTo: options.replyTo,
  })
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

const card = (inner: string) =>
  `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;border:1px solid #e5e7eb;border-radius:8px;">${inner}</div>`

const button = (href: string, label: string, color = "#16a34a") =>
  `<a href="${escapeHtml(href)}" style="display:inline-block;margin-top:16px;background:${color};color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;">${label}</a>`

// Sent when a super admin approves a school that had no admin account yet.
export function credentialsEmail(p: { schoolName: string; adminName: string; email: string; password: string; loginUrl: string }) {
  return card(`
    <h2 style="color:#16a34a;margin-bottom:4px;">Welcome to TSMS 🎉</h2>
    <p style="color:#6b7280;margin-top:0;">Your school has been approved on the Teleparenting School Management System.</p>
    <p style="margin:24px 0 4px;"><strong>School:</strong> ${escapeHtml(p.schoolName)}</p>
    <p style="margin:0 0 20px;"><strong>Admin Name:</strong> ${escapeHtml(p.adminName)}</p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:16px 20px;">
      <p style="margin:0 0 8px;font-size:13px;color:#15803d;font-weight:600;text-transform:uppercase;">Your Login Credentials</p>
      <p style="margin:0 0 4px;"><strong>Email:</strong> <code>${escapeHtml(p.email)}</code></p>
      <p style="margin:0;"><strong>Password:</strong> <code>${escapeHtml(p.password)}</code></p>
    </div>
    ${button(p.loginUrl, "Sign In to Your Portal")}
    <p style="margin-top:24px;font-size:13px;color:#9ca3af;">For security, please change your password after your first login.</p>
  `)
}

export function approvedEmail({ title, loginUrl }: { title: string; loginUrl: string }) {
  return card(`
    <h2 style="color:#16a34a;margin-bottom:4px;">You're approved 🎉</h2>
    <p style="color:#6b7280;margin-top:0;">${escapeHtml(title)}</p>
    ${button(loginUrl, "Sign In")}
  `)
}

export function rejectedEmail({ title }: { title: string }) {
  return card(`
    <h2 style="color:#dc2626;margin-bottom:4px;">Application Update</h2>
    <p style="color:#6b7280;margin-top:0;">${escapeHtml(title)}</p>
  `)
}

// Sends without letting an SMTP failure fail the request that triggered it.
export async function sendMailSafely(to: string, subject: string, html: string) {
  try {
    await sendMail(to, subject, html)
  } catch (err) {
    console.error(`[mailer] Failed to send "${subject}" to ${to}:`, err)
  }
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
