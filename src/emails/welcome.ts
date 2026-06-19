import { emailLayout, button } from "./layout";

export function welcomeEmailTemplate(opts: { fullName: string; appUrl: string }) {
  const subject = "Welcome to Dadar Shop!";
  const html = emailLayout({
    title: subject,
    appUrl: opts.appUrl,
    bodyHtml: `
      <p>Hi ${opts.fullName},</p>
      <p>Your email is verified and your account is ready. Welcome to Dadar Shop — explore thousands of products from trusted local sellers.</p>
      ${button(opts.appUrl, "Start Shopping")}
      <p style="color:#6b7280;font-size:13px;">Need help? Reply to this email or visit our support center anytime.</p>
    `,
  });
  return { subject, html };
}
