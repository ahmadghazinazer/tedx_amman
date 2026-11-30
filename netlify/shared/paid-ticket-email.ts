import type { SupabaseClient } from '@supabase/supabase-js';
import type { EmailDeliveryJob, EmailJobPayload } from './email-jobs';
import type { SendEmailOptions } from './email-utils';
import { generateBrandedTicketQr } from './branded-ticket-qr';
import { escapeHtml } from './public-request';

export async function paidTicketEmail(db: SupabaseClient, job: EmailDeliveryJob): Promise<{
  payload: EmailJobPayload;
  attachments: SendEmailOptions['attachments'];
} | null> {
  const { ticketId, orderId, kind } = job.context ?? {};
  if (kind !== 'BAE_PAID_TICKET' || typeof ticketId !== 'string' || typeof orderId !== 'string') {
    throw new Error('Payment ticket delivery is missing its order or ticket.');
  }
  const { data: ticket, error } = await db.from('tickets')
    .select('id,order_id,email,full_name,ticket_type,ticket_number,final_amount,orders!inner(id)')
    .eq('id', ticketId).eq('order_id', orderId).eq('issue_type', 'purchased')
    .eq('status', 'VALID').eq('payment_status', 'PAID')
    .eq('orders.payment_status', 'PAID').in('orders.payment_method', ['credit_card', 'apple_pay']).maybeSingle();
  if (error) throw new Error('Unable to verify the paid ticket for delivery.');
  if (!ticket || ticket.email.trim().toLowerCase() !== job.recipient.trim().toLowerCase()) return null;

  const { generateReceiptPDF } = await import('../functions/admin-issue-ticket');
  const qr = await generateBrandedTicketQr(ticket.id);
  const buyer = { fullName: ticket.full_name, email: ticket.email };
  const pdf = await generateReceiptPDF(buyer, [buyer], ticket.ticket_type, Number(ticket.final_amount), orderId,
    [{ dbTicket: ticket, base64Data: qr.base64 }], false, null, {requireQr: true});
  return {
    payload: {
      subject: 'Your TEDxAmman 2027 ticket',
      html: `<p>Hello ${escapeHtml(ticket.full_name)},</p><p>Your payment for order <strong>${escapeHtml(orderId)}</strong> is confirmed. Your <strong>${escapeHtml(ticket.ticket_type)}</strong> ticket is attached. Please have the QR code ready at the entrance.</p><p>TEDxAmman</p>`,
      audience: 'ATTENDEE',
    },
    attachments: [{ filename: 'TEDxAmman-2027-Ticket.pdf', content: pdf, contentType: 'application/pdf' }],
  };
}
