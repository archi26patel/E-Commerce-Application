import { handleApiError, ok } from '@/lib/api-response';
import { PaymentService } from '@/modules/payments/payment.service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature');
    const result = await PaymentService.processWebhookEvent(rawBody, signature);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/payments/webhook');
  }
}
