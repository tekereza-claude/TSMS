import { env } from "../lib/env.js"
import { HttpError } from "../lib/http-error.js"
import { escapeHtml, sendMail } from "../lib/mailer.js"
import type { ContactInput } from "../validators/contact.js"

const ROLE_LABELS: Record<NonNullable<ContactInput["role"]>, string> = {
  SCHOOL_ADMIN: "School administrator",
  TEACHER:      "Teacher",
  PARENT:       "Parent",
  OTHER:        "Other",
}

// Emails a message from the public contact form to CONTACT_INBOX, with the
// sender as reply-to so the team can answer straight from their mail client.
export async function sendContactMessage(input: ContactInput) {
  if (!env.CONTACT_INBOX) throw new HttpError(503, "The contact form is not set up yet. Please email us instead.")

  const rows = [
    ["Name", input.name],
    ["Email", input.email],
    ["School", input.school ?? "-"],
    ["I am a", input.role ? ROLE_LABELS[input.role] : "-"],
  ]
    .map(([label, value]) => `<tr><td style="padding:4px 12px 4px 0;color:#6b7280;">${label}</td><td style="padding:4px 0;">${escapeHtml(value)}</td></tr>`)
    .join("")

  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;">
    <h2 style="margin:0 0 16px;">New message from the TSMS website</h2>
    <table style="border-collapse:collapse;font-size:14px;">${rows}</table>
    <p style="margin:20px 0 6px;color:#6b7280;font-size:13px;">Message</p>
    <div style="white-space:pre-wrap;font-size:14px;line-height:1.5;border-left:3px solid #2563eb;padding-left:12px;">${escapeHtml(input.message)}</div>
  </div>`

  // Keep the subject on one line whatever the name contains.
  const subject = `TSMS contact form: ${input.name.replace(/[\r\n]+/g, " ").slice(0, 80)}`
  await sendMail(env.CONTACT_INBOX, subject, html, { replyTo: input.email })
}
