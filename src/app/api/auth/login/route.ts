import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { AuthService } from '@/modules/auth/auth.service';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { loginSchema } from '@/schemas/auth';

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, loginSchema);
    const meta = await extractRequestMeta();
    const result = await AuthService.login(body, meta);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/auth/login');
  }
}
