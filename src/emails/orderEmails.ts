import { emailLayout, button } from "./layout";

export interface OrderEmailItem {
  name: string;
  quantity: number;
  unitPrice: number;
}

export function orderConfirmationTemplate(opts: {
  fullName: string;
  orderNumber: string;
  items: OrderEmailItem[];
  grandTotal: number;
  appUrl: string;
  orderUrl: string;
}) {
  const subject = `Order confirmed — ${opts.orderNumber}`;
  const rows = opts.items
    .map(
      (i) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #f0f0f0;">${i.name} × ${i.quantity}</td>
        <td style="padding:8px 0;border-bottom:1px solid #f0f0f0;text-align:right;">৳${(i.unitPrice * i.quantity).toFixed(2)}</td>
      </tr>`,
    )
    .join("");

  const html = emailLayout({
    title: subject,
    appUrl: opts.appUrl,
    bodyHtml: `
      <p>Hi ${opts.fullName},</p>
      <p>Thanks for your order! We've received <strong>${opts.orderNumber}</strong> and it's being processed.</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;font-size:14px;">
        ${rows}
        <tr>
          <td style="padding:12px 0 0;font-weight:700;">Total</td>
          <td style="padding:12px 0 0;font-weight:700;text-align:right;">৳${opts.grandTotal.toFixed(2)}</td>
        </tr>
      </table>
      ${button(opts.orderUrl, "View Order")}
    `,
  });
  return { subject, html };
}

export function orderStatusUpdateTemplate(opts: {
  fullName: string;
  orderNumber: string;
  status: string;
  trackingNumber?: string | null;
  courierName?: string | null;
  appUrl: string;
  orderUrl: string;
}) {
  const statusLabel = opts.status.replace(/_/g, " ");
  const subject = `Order ${opts.orderNumber} — ${statusLabel}`;
  const trackingLine =
    opts.trackingNumber && opts.courierName
      ? `<p style="color:#6b7280;font-size:13px;">Courier: ${opts.courierName} &middot; Tracking: ${opts.trackingNumber}</p>`
      : "";

  const html = emailLayout({
    title: subject,
    appUrl: opts.appUrl,
    bodyHtml: `
      <p>Hi ${opts.fullName},</p>
      <p>Your order <strong>${opts.orderNumber}</strong> status has been updated to: <strong>${statusLabel}</strong>.</p>
      ${trackingLine}
      ${button(opts.orderUrl, "Track Order")}
    `,
  });
  return { subject, html };
}
