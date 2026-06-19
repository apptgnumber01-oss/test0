import { Resend } from "resend";
import type { Database } from "../db/client";
import { emailLogs } from "../db/schema/email";

interface SendEmailParams {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  emailType: string;
  userId?: string;
  db: Database;
}

/**
 * Sends a transactional email via Resend and writes an audit row to
 * email_logs regardless of success/failure, so delivery issues are
 * debuggable and abuse patterns are visible.
 */
export async function sendTransactionalEmail(params: SendEmailParams): Promise<void> {
  const { apiKey, from, to, subject, html, emailType, userId, db } = params;
  const resend = new Resend(apiKey);

  try {
    const result = await resend.emails.send({ from, to, subject, html });

    if (result.error) {
      await db.insert(emailLogs).values({
        userId: userId ?? null,
        toEmail: to,
        emailType,
        subject,
        status: "failed",
        errorMessage: result.error.message,
      });
      throw new Error(`Resend error: ${result.error.message}`);
    }

    await db.insert(emailLogs).values({
      userId: userId ?? null,
      toEmail: to,
      emailType,
      subject,
      status: "sent",
      providerMessageId: result.data?.id ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email send error";
    await db.insert(emailLogs).values({
      userId: userId ?? null,
      toEmail: to,
      emailType,
      subject,
      status: "failed",
      errorMessage: message,
    });
    throw err;
  }
}
