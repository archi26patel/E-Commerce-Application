import { handleApiError, ok } from '@/lib/api-response';
import { SessionService } from '@/modules/auth/session.service';

export async function POST() {
  try {
    await SessionService.revokeCurrentSession();
    return ok({ loggedOut: true });
  } catch (error) {
    return handleApiError(error, 'POST /api/auth/logout');
  }
}
