import { emailLayout, button } from "./layout";

export function forgotPasswordTemplate(opts: {
  fullName: string;
  resetUrl: string;
  appUrl: string;
  expiresInMinutes: number;
}) {
  const subject = "Reset your password";
  const html = emailLayout({
    title: subject,
    appUrl: opts.appUrl,
    bodyHtml: `
      <p>Hi ${opts.fullName},</p>
      <p>We received a request to reset your Dadar Shop password. Click below to choose a new one.</p>
      ${button(opts.resetUrl, "Reset Password")}
      <p style="color:#6b7280;font-size:13px;">This link expires in ${opts.expiresInMinutes} minutes. If you didn't request this, you can safely ignore this email — your password will not be changed.</p>
      <p style="color:#6b7280;font-size:13px;">If the button doesn't work, copy and paste this link into your browser:<br/>${opts.resetUrl}</p>
    `,
  });
  return { subject, html };
}

export function passwordResetSuccessTemplate(opts: { fullName: string; appUrl: string }) {
  const subject = "Your password was changed";
  const html = emailLayout({
    title: subject,
    appUrl: opts.appUrl,
    bodyHtml: `
      <p>Hi ${opts.fullName},</p>
      <p>This is a confirmation that your Dadar Shop account password was just changed.</p>
      <p style="color:#6b7280;font-size:13px;">If you didn't make this change, please contact support immediately and secure your email account.</p>
    `,
  });
  return { subject, html };
}
