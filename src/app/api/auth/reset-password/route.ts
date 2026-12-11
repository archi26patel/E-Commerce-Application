import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { AuthService } from '@/modules/auth/auth.service';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { resetPasswordSchema } from '@/schemas/auth';

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, resetPasswordSchema);
    const meta = await extractRequestMeta();
    const result = await AuthService.resetPassword(body, meta);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/auth/reset-password');
  }
}
