import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { NotificationService } from '@/modules/notifications/notification.service';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const markReadSchema = z.object({
  notificationId: z.string().optional(),
});

export async function GET() {
  try {
    const actor = await requireAuth();
    const result = await NotificationService.listForUser(actor.id);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'GET /api/notifications');
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, markReadSchema);
    const result = await NotificationService.markRead(actor.id, body.notificationId);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'PATCH /api/notifications');
  }
}
