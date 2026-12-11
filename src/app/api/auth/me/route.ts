import { handleApiError, ok } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireAuth();
    return ok({ user });
  } catch (error) {
    return handleApiError(error, 'GET /api/auth/me');
  }
}
