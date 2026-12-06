import type { MouseEvent } from 'react';
import { Check, ShoppingBasket } from 'lucide-react';
import { Spinner } from '@components/ui/spinner';
import { cn } from '@/lib/utils';
import type { AddToCartAction } from '@hooks/useAddToCartAction';

type Props = {
  action: AddToCartAction;
  variant?: 'icon' | 'full';
  disabled?: boolean;
  className?: string;
};

const colors = ({ isInCart, justAdded }: AddToCartAction) =>
  isInCart || justAdded
    ? 'border-transparent bg-[#3E8D35] text-white hover:bg-[#34782c]'
    : 'border-[#D9DEDB] bg-white text-[#0C0C0C] hover:border-zinc-400 hover:text-[#3E8D35]';

const AddToCartButton = ({
  action,
  variant = 'icon',
  disabled = false,
  className,
}: Props) => {
  const { add, isAdding, justAdded, isInCart } = action;
  const label = isAdding
    ? 'Adding to cart…'
    : justAdded
      ? 'Added to cart'
      : isInCart
        ? 'In cart, add more'
        : 'Add to cart';

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    void add();
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || isAdding}
        aria-busy={isAdding}
        aria-label={label}
        title={label}
        className={cn(
          'size-9 rounded-full border flex items-center justify-center cursor-pointer transition-all shadow-xs disabled:cursor-wait',
          colors(action),
          justAdded && 'scale-105',
          className
        )}
      >
        {isAdding ? (
          <Spinner className={cn('size-4', !isInCart && 'text-zinc-500')} />
        ) : justAdded ? (
          <Check aria-hidden="true" className="size-4 stroke-[2.5]" />
        ) : (
          <ShoppingBasket aria-hidden="true" className="size-4.5" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || isAdding}
      aria-busy={isAdding}
      className={cn(
        'inline-flex items-center justify-center gap-2.5 border font-medium tracking-tight transition-all shadow-xs cursor-pointer active:scale-[0.98] disabled:cursor-wait disabled:opacity-70',
        colors(action),
        className
      )}
    >
      {isAdding ? (
        <Spinner className={cn('size-5', !isInCart && 'text-zinc-500')} />
      ) : justAdded ? (
        <Check aria-hidden="true" className="size-5 stroke-[2.5]" />
      ) : (
        <ShoppingBasket aria-hidden="true" className="size-5" />
      )}
      <span>{label}</span>
    </button>
  );
};

export default AddToCartButton;
