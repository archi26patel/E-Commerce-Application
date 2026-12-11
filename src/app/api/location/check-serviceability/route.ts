import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { LocationService } from '@/modules/location/location.service';
import { checkServiceabilitySchema } from '@/schemas/storefront';

export async function GET() {
  try {
    const location = await LocationService.getLocationFromCookieOrDefault();
    return ok({ location });
  } catch (error) {
    return handleApiError(error, 'GET /api/location/check-serviceability');
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, checkServiceabilitySchema);
    const result = await LocationService.checkServiceability(body);
    if (result.location) {
      await LocationService.persistLocationCookie(result.location);
    }
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/location/check-serviceability');
  }
}
