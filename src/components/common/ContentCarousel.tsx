import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type Key,
  type ReactNode,
} from 'react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from '@components/ui/carousel';
import { Button } from '@components/ui/button';
import { useCarouselAutoplay } from '@hooks/useCarouselAutoplay';
import { CAROUSEL_ROTATION_DELAY_MS } from '@/config/home.config';
import { cn } from '@/lib/utils';

type Props<T> = {
  items: T[];
  getKey: (item: T) => Key;
  renderItem: (item: T, active: boolean) => ReactNode;
  label: string;
  totalItems?: number;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  isLoadMoreError?: boolean;
  onLoadMore?: () => void;
};

const ContentCarousel = <T,>({
  items,
  getKey,
  renderItem,
  label,
  totalItems = items.length,
  hasMore = false,
  isLoadingMore = false,
  isLoadMoreError = false,
  onLoadMore,
}: Props<T>) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const pendingAdvance = useRef<{ count: number; index: number } | null>(null);
  const [api, setApi] = useState<CarouselApi>();
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!api) return () => {};
      api.on('select', onChange);
      api.on('reInit', onChange);
      return () => {
        api.off('select', onChange);
        api.off('reInit', onChange);
      };
    },
    [api]
  );
  const selected = useSyncExternalStore(
    subscribe,
    () => api?.selectedScrollSnap() ?? 0,
    () => 0
  );
  const snapCount = useSyncExternalStore(
    subscribe,
    () => api?.scrollSnapList().length ?? 0,
    () => 0
  );
  const canRotate = snapCount > 1;

  const loadMoreNearEnd = useCallback(
    (index: number) => {
      if (
        items.length &&
        index >= items.length - 4 &&
        hasMore &&
        !isLoadingMore &&
        !isLoadMoreError
      )
        onLoadMore?.();
    },
    [items.length, hasMore, isLoadingMore, isLoadMoreError, onLoadMore]
  );

  // At the last loaded slide, fetch the next page and continue there instead
  // of wrapping back to the first slide.
  const advance = (carousel: NonNullable<CarouselApi>) => {
    if (carousel.canScrollNext()) {
      carousel.scrollNext();
    } else if (hasMore && !isLoadMoreError) {
      pendingAdvance.current = {
        count: items.length,
        index: carousel.selectedScrollSnap() + 1,
      };
      if (!isLoadingMore) onLoadMore?.();
    } else {
      carousel.scrollTo(0);
    }
  };

  const autoplay = useCarouselAutoplay(
    api,
    rootRef,
    canRotate && !isLoadingMore,
    CAROUSEL_ROTATION_DELAY_MS,
    advance
  );

  useEffect(() => {
    if (!api) return;
    let dragging = false;
    const loadOnSelect = () => {
      if (!dragging) loadMoreNearEnd(api.selectedScrollSnap());
    };
    const startDrag = () => {
      dragging = true;
      pendingAdvance.current = null;
    };
    const endDrag = () => {
      dragging = false;
      loadMoreNearEnd(api.selectedScrollSnap());
    };
    api.on('select', loadOnSelect);
    api.on('pointerDown', startDrag);
    api.on('pointerUp', endDrag);
    return () => {
      api.off('select', loadOnSelect);
      api.off('pointerDown', startDrag);
      api.off('pointerUp', endDrag);
    };
  }, [api, loadMoreNearEnd]);

  useEffect(() => {
    if (!api) return;
    const advanceAfterLoad = () => {
      const pending = pendingAdvance.current;
      if (
        !pending ||
        items.length <= pending.count ||
        api.slideNodes().length !== items.length
      )
        return;
      pendingAdvance.current = null;
      api.scrollTo(
        Math.min(pending.index, api.scrollSnapList().length - 1),
        autoplay.reducedMotion
      );
    };
    api.on('reInit', advanceAfterLoad);
    advanceAfterLoad();
    return () => {
      api.off('reInit', advanceAfterLoad);
    };
  }, [api, items.length, autoplay.reducedMotion]);

  const scroll = (direction: 'previous' | 'next') => {
    autoplay.pause();
    pendingAdvance.current = null;
    if (!api) return;
    if (direction === 'previous') {
      if (api.canScrollPrev()) api.scrollPrev(autoplay.reducedMotion);
      else if (!hasMore)
        api.scrollTo(api.scrollSnapList().length - 1, autoplay.reducedMotion);
      else return;
    } else if (api.canScrollNext()) {
      api.scrollNext(autoplay.reducedMotion);
    } else if (hasMore) {
      pendingAdvance.current = { count: items.length, index: selected + 1 };
      if (!isLoadingMore) onLoadMore?.();
      return;
    } else {
      api.scrollTo(0, autoplay.reducedMotion);
    }
  };

  return (
    <div ref={rootRef} aria-busy={isLoadingMore} className="w-full min-w-0">
      <div
        onPointerEnter={event => {
          if (event.pointerType === 'mouse') autoplay.setHovered(true);
        }}
        onPointerLeave={() => autoplay.setHovered(false)}
        onFocusCapture={event => {
          // Only keyboard focus pauses. A tap also focuses the tapped card,
          // and on touch screens that focus stays until the next tap elsewhere.
          if (event.target.matches(':focus-visible')) autoplay.setFocused(true);
        }}
        onBlurCapture={event => {
          if (!event.currentTarget.contains(event.relatedTarget))
            autoplay.setFocused(false);
        }}
      >
        <Carousel
          setApi={setApi}
          opts={{ align: 'center', loop: !hasMore, containScroll: 'keepSnaps' }}
          onKeyDownCapture={event => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              scroll(event.key === 'ArrowLeft' ? 'previous' : 'next');
            }
          }}
          aria-label={label}
          tabIndex={0}
          className="w-full min-w-0 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <CarouselContent
            className={cn(
              'ml-0 py-6',
              items.length === 1 && 'justify-center',
              items.length <= 2 && 'sm:justify-center',
              items.length <= 3 && 'lg:justify-center'
            )}
            wrapperClassName="rounded-3xl"
          >
            {items.map((item, index) => (
              <CarouselItem
                key={getKey(item)}
                className="basis-[82%] pl-0 sm:basis-[45%] lg:basis-1/3"
                aria-label={`${index + 1} of ${totalItems}`}
              >
                <div
                  data-current={selected === index}
                  className={cn(
                    'mx-2 h-full min-w-0 motion-safe:transition-[transform,opacity] motion-safe:duration-300',
                    canRotate &&
                      selected !== index &&
                      'scale-95 opacity-80 hover:opacity-100'
                  )}
                >
                  {renderItem(item, !canRotate || selected === index)}
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
      {(canRotate || hasMore) && (
        <div className="flex items-center justify-center gap-3">
          <p
            aria-live={autoplay.rotating ? 'off' : 'polite'}
            aria-atomic="true"
            className="whitespace-nowrap text-sm tabular-nums text-muted-foreground"
          >
            <span className="font-semibold text-foreground">
              {Math.min(selected + 1, items.length)}
            </span>{' '}
            / {totalItems}
          </p>
        </div>
      )}
      {onLoadMore && (
        <div className="mt-3 min-h-6 text-center text-sm text-muted-foreground">
          {hasMore && !isLoadingMore && !isLoadMoreError && (
            <p>Swipe to explore all {totalItems} items.</p>
          )}
          {isLoadingMore && <p role="status">Loading more…</p>}
          {isLoadMoreError && (
            <p role="status">
              More items couldn’t be loaded.{' '}
              <Button
                type="button"
                variant="link"
                disabled={isLoadingMore}
                onClick={onLoadMore}
              >
                Try again
              </Button>
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default ContentCarousel;
