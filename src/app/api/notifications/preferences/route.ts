import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { NotificationService } from '@/modules/notifications/notification.service';
import { notificationPrefsSchema } from '@/schemas/support';

export const dynamic = 'force-dynamic';

export async function PUT(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, notificationPrefsSchema);
    const preferences = await NotificationService.updatePreferences(actor.id, body);
    return ok({ preferences });
  } catch (error) {
    return handleApiError(error, 'PUT /api/notifications/preferences');
  }
}
