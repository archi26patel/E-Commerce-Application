import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { SellerService } from '@/modules/sellers/seller.service';
import { sellerRegisterSchema } from '@/schemas/seller';

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, sellerRegisterSchema);
    const meta = await extractRequestMeta();
    const res = await SellerService.registerSeller(body, meta);
    return created(res);
  } catch (error) {
    return handleApiError(error, 'POST /api/sellers/register');
  }
}
