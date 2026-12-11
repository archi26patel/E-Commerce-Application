import { NextResponse } from 'next/server';
import { created, handleApiError } from '@/lib/api-response';
import { ValidationError } from '@/lib/errors';
import { requireAuth } from '@/modules/rbac/guard';
import { storeUploadedFile } from '@/services/integrations/storage.adapter';

export async function POST(request: Request) {
  try {
    await requireAuth();
    const formData = await request.formData();
    const file = formData.get('file');
    const visibility = (formData.get('visibility') as string) === 'public' ? 'public' : 'private';
    const folder = (formData.get('folder') as string) || 'general';

    if (!(file instanceof File)) {
      throw new ValidationError('Missing file upload payload');
    }

    const arrayBuffer = await file.arrayBuffer();
    const result = await storeUploadedFile({
      fileName: file.name,
      mimeType: file.type,
      buffer: Buffer.from(arrayBuffer),
      visibility,
      folder,
    });

    return created({ upload: result });
  } catch (error) {
    return handleApiError(error, 'POST /api/uploads');
  }
}

export async function GET() {
  return NextResponse.json(
    { success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST' } },
    { status: 405 }
  );
}
