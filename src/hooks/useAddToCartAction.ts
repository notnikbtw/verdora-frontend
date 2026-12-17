import { useCallback, useEffect, useRef, useState } from 'react';
import { useGetCart } from '@api/cart/cart.hooks';
import { useAddProductToCart } from '@hooks/useAddProductToCart';

export type AddToCartHandler = (
  productId: number,
  quantity: number
) => void | Promise<unknown>;

type Options = {
  quantity?: number;
  onAdd?: AddToCartHandler;
  feedbackMs?: number;
};

export const useAddToCartAction = (
  productId: number,
  { quantity = 1, onAdd, feedbackMs = 1500 }: Options = {}
) => {
  const { data: cart } = useGetCart();
  const { addToCart } = useAddProductToCart();
  const [isAdding, setIsAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const addingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const isInCart =
    cart?.items.some(item => item.productId === productId) ?? false;

  const add = useCallback(async () => {
    if (addingRef.current) return;
    addingRef.current = true;
    setIsAdding(true);
    setJustAdded(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      await (onAdd
        ? onAdd(productId, quantity)
        : addToCart(productId, quantity));
      setJustAdded(true);
      timerRef.current = setTimeout(() => {
        setJustAdded(false);
        timerRef.current = null;
      }, feedbackMs);
    } catch {
      // MutationCache.onError displays the error toast.
    } finally {
      addingRef.current = false;
      setIsAdding(false);
    }
  }, [onAdd, addToCart, productId, quantity, feedbackMs]);

  return { add, isAdding, justAdded, isInCart };
};

export type AddToCartAction = ReturnType<typeof useAddToCartAction>;
