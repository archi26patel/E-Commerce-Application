import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { AuthService } from '@/modules/auth/auth.service';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { registerSchema } from '@/schemas/auth';

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, registerSchema);
    const meta = await extractRequestMeta();
    const result = await AuthService.register(body, meta);
    return created(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/auth/register');
  }
}
