'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CartSummaryDTO } from '@/modules/cart/cart.service';
import { toast } from '@/components/shared/toast';

export const CART_QUERY_KEY = ['cart'] as const;

export function useCart() {
  const queryClient = useQueryClient();

  const cartQuery = useQuery<CartSummaryDTO>({
    queryKey: CART_QUERY_KEY,
    queryFn: async () => {
      const res = await fetch('/api/cart', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? 'Failed to fetch cart');
      }
      return json.data.cart;
    },
  });

  const addMutation = useMutation({
    mutationFn: async (input: { variantId: string; warehouseId: string; quantity?: number }) => {
      const res = await fetch('/api/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...input, quantity: input.quantity ?? 1 }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? 'Could not add item');
      }
      return json.data.cart as CartSummaryDTO;
    },
    onSuccess: (cart) => {
      queryClient.setQueryData(CART_QUERY_KEY, cart);
      toast.success('Added to cart');
    },
    onError: (err: Error) => {
      toast.error('Cannot add item', err.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (input: { itemId: string; quantity: number }) => {
      const res = await fetch(`/api/cart/items/${input.itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: input.quantity }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? 'Could not update quantity');
      }
      return json.data.cart as CartSummaryDTO;
    },
    onSuccess: (cart) => {
      queryClient.setQueryData(CART_QUERY_KEY, cart);
    },
    onError: (err: Error) => {
      toast.error('Quantity limit', err.message);
    },
  });

  const couponMutation = useMutation({
    mutationFn: async (code: string | null) => {
      const res = await fetch('/api/cart/apply-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? 'Invalid coupon');
      }
      return json.data.cart as CartSummaryDTO;
    },
    onSuccess: (cart) => {
      queryClient.setQueryData(CART_QUERY_KEY, cart);
      toast.success(cart.couponCode ? `Applied ${cart.couponCode}` : 'Coupon removed');
    },
    onError: (err: Error) => {
      toast.error('Coupon error', err.message);
    },
  });

  const flatItems = cartQuery.data?.groups.flatMap((g) => g.items) ?? [];

  function findItemByVariant(variantId: string) {
    return flatItems.find((item) => item.variantId === variantId);
  }

  return {
    cart: cartQuery.data,
    isLoading: cartQuery.isLoading,
    flatItems,
    findItemByVariant,
    addItem: addMutation.mutateAsync,
    updateQuantity: updateMutation.mutateAsync,
    applyCoupon: couponMutation.mutateAsync,
    isMutating: addMutation.isPending || updateMutation.isPending || couponMutation.isPending,
  };
}
