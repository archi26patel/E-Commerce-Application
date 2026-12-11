import { prisma } from '@/lib/prisma';
import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { NotFoundError } from '@/lib/errors';
import { getUserHasDeliveredProduct } from '@/modules/cart/cart.service';
import { requireAuth } from '@/modules/rbac/guard';
import { createReviewSchema } from '@/schemas/storefront';

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const actor = await requireAuth();
    const { slug } = await context.params;
    const body = await parseJsonBody(request, createReviewSchema);

    const product = await prisma.product.findUnique({ where: { slug } });
    if (!product) throw new NotFoundError('Product not found');

    const isVerifiedPurchase = await getUserHasDeliveredProduct(actor.id, product.id);

    const review = await prisma.$transaction(async (tx) => {
      const saved = await tx.productReview.upsert({
        where: { userId_productId: { userId: actor.id, productId: product.id } },
        update: {
          rating: body.rating,
          title: body.title ?? null,
          comment: body.comment,
          isVerifiedPurchase,
        },
        create: {
          productId: product.id,
          userId: actor.id,
          rating: body.rating,
          title: body.title ?? null,
          comment: body.comment,
          isVerifiedPurchase,
        },
      });

      const stats = await tx.productReview.aggregate({
        where: { productId: product.id },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await tx.product.update({
        where: { id: product.id },
        data: {
          ratingAvg: stats._avg.rating ?? body.rating,
          reviewCount: stats._count.rating,
        },
      });

      return saved;
    });

    return created({ review });
  } catch (error) {
    return handleApiError(error, 'POST /api/products/[slug]/reviews');
  }
}
