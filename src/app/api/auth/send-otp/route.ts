import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { AuthService } from '@/modules/auth/auth.service';
import { sendOtpSchema } from '@/schemas/auth';

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, sendOtpSchema);
    const result = await AuthService.sendOtp(body);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/auth/send-otp');
  }
}
