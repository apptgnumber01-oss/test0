import type { Database } from "../db/client";
import type { Env } from "../types";
import { sendTransactionalEmail } from "../lib/resend";
import { verifyEmailTemplate } from "../emails/verifyEmail";
import { welcomeEmailTemplate } from "../emails/welcome";
import { forgotPasswordTemplate, passwordResetSuccessTemplate } from "../emails/passwordReset";
import {
  orderConfirmationTemplate,
  orderStatusUpdateTemplate,
  type OrderEmailItem,
} from "../emails/orderEmails";

export class EmailService {
  constructor(
    private db: Database,
    private env: Pick<Env, "RESEND_API_KEY" | "EMAIL_FROM" | "APP_URL">,
  ) {}

  private async send(opts: {
    to: string;
    subject: string;
    html: string;
    emailType: string;
    userId?: string;
  }) {
    await sendTransactionalEmail({
      apiKey: this.env.RESEND_API_KEY,
      from: this.env.EMAIL_FROM,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      emailType: opts.emailType,
      userId: opts.userId,
      db: this.db,
    });
  }

  async sendVerificationEmail(opts: {
    userId: string;
    toEmail: string;
    fullName: string;
    rawToken: string;
    expiresInHours: number;
  }) {
    const verifyUrl = `${this.env.APP_URL}/auth/verify-email?token=${opts.rawToken}`;
    const { subject, html } = verifyEmailTemplate({
      fullName: opts.fullName,
      verifyUrl,
      appUrl: this.env.APP_URL,
      expiresInHours: opts.expiresInHours,
    });
    await this.send({
      to: opts.toEmail,
      subject,
      html,
      emailType: "verify_email",
      userId: opts.userId,
    });
  }

  async sendWelcomeEmail(opts: { userId: string; toEmail: string; fullName: string }) {
    const { subject, html } = welcomeEmailTemplate({
      fullName: opts.fullName,
      appUrl: this.env.APP_URL,
    });
    await this.send({
      to: opts.toEmail,
      subject,
      html,
      emailType: "welcome",
      userId: opts.userId,
    });
  }

  async sendForgotPasswordEmail(opts: {
    userId: string;
    toEmail: string;
    fullName: string;
    rawToken: string;
    expiresInMinutes: number;
  }) {
    const resetUrl = `${this.env.APP_URL}/auth/reset-password?token=${opts.rawToken}`;
    const { subject, html } = forgotPasswordTemplate({
      fullName: opts.fullName,
      resetUrl,
      appUrl: this.env.APP_URL,
      expiresInMinutes: opts.expiresInMinutes,
    });
    await this.send({
      to: opts.toEmail,
      subject,
      html,
      emailType: "password_reset",
      userId: opts.userId,
    });
  }

  async sendPasswordChangedEmail(opts: { userId: string; toEmail: string; fullName: string }) {
    const { subject, html } = passwordResetSuccessTemplate({
      fullName: opts.fullName,
      appUrl: this.env.APP_URL,
    });
    await this.send({
      to: opts.toEmail,
      subject,
      html,
      emailType: "password_reset_success",
      userId: opts.userId,
    });
  }

  async sendOrderConfirmationEmail(opts: {
    userId: string;
    toEmail: string;
    fullName: string;
    orderId: string;
    orderNumber: string;
    items: OrderEmailItem[];
    grandTotal: number;
  }) {
    const orderUrl = `${this.env.APP_URL}/account/orders/${opts.orderId}`;
    const { subject, html } = orderConfirmationTemplate({
      fullName: opts.fullName,
      orderNumber: opts.orderNumber,
      items: opts.items,
      grandTotal: opts.grandTotal,
      appUrl: this.env.APP_URL,
      orderUrl,
    });
    await this.send({
      to: opts.toEmail,
      subject,
      html,
      emailType: "order_confirmation",
      userId: opts.userId,
    });
  }

  async sendOrderStatusUpdateEmail(opts: {
    userId: string;
    toEmail: string;
    fullName: string;
    orderId: string;
    orderNumber: string;
    status: string;
    trackingNumber?: string | null;
    courierName?: string | null;
  }) {
    const orderUrl = `${this.env.APP_URL}/account/orders/${opts.orderId}`;
    const { subject, html } = orderStatusUpdateTemplate({
      fullName: opts.fullName,
      orderNumber: opts.orderNumber,
      status: opts.status,
      trackingNumber: opts.trackingNumber,
      courierName: opts.courierName,
      appUrl: this.env.APP_URL,
      orderUrl,
    });
    await this.send({
      to: opts.toEmail,
      subject,
      html,
      emailType: "order_status_update",
      userId: opts.userId,
    });
  }
}
