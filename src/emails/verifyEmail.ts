import { emailLayout, button } from "./layout";

export function verifyEmailTemplate(opts: {
  fullName: string;
  verifyUrl: string;
  appUrl: string;
  expiresInHours: number;
}) {
  const subject = "Verify your email address";
  const html = emailLayout({
    title: subject,
    appUrl: opts.appUrl,
    bodyHtml: `
      <p>Hi ${opts.fullName},</p>
      <p>Thanks for creating an account on Dadar Shop. Please verify your email address to activate your account.</p>
      ${button(opts.verifyUrl, "Verify Email")}
      <p style="color:#6b7280;font-size:13px;">This link expires in ${opts.expiresInHours} hours. If you didn't create this account, you can safely ignore this email.</p>
      <p style="color:#6b7280;font-size:13px;">If the button doesn't work, copy and paste this link into your browser:<br/>${opts.verifyUrl}</p>
    `,
  });
  return { subject, html };
}
