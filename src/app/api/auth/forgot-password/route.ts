import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { AuthService } from '@/modules/auth/auth.service';
import { forgotPasswordSchema } from '@/schemas/auth';

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, forgotPasswordSchema);
    const result = await AuthService.forgotPassword(body);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/auth/forgot-password');
  }
}
