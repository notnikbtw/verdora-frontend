import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import type { CarouselApi } from '@components/ui/carousel';

const RESUME_AFTER_DELAYS = 2;

const subscribeMotion = (onChange: () => void) => {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const subscribeVisibility = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
};

export const useCarouselAutoplay = (
  api: CarouselApi,
  rootRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  delay: number,
  advance?: (api: NonNullable<CarouselApi>) => void
) => {
  const advanceRef = useRef(advance);
  useEffect(() => {
    advanceRef.current = advance;
  }, [advance]);
  // Paused after a swipe or arrow key; resumes after RESUME_AFTER_DELAYS
  // rotation delays without interaction.
  const [paused, setPaused] = useState(false);
  const resumeTimerRef = useRef<number | null>(null);
  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }, []);
  const scheduleResume = useCallback(() => {
    clearResumeTimer();
    resumeTimerRef.current = window.setTimeout(() => {
      resumeTimerRef.current = null;
      setPaused(false);
    }, delay * RESUME_AFTER_DELAYS);
  }, [clearResumeTimer, delay]);
  /** Pause for a user interaction, then resume once the user is idle. */
  const pause = useCallback(() => {
    setPaused(true);
    scheduleResume();
  }, [scheduleResume]);
  useEffect(() => clearResumeTimer, [clearResumeTimer]);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );
  const reducedMotion = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => true
  );
  const documentVisible = useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === 'visible',
    () => false
  );

  useEffect(() => {
    if (!rootRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setInView(entry.isIntersecting && entry.intersectionRatio >= 0.25),
      { threshold: 0.25 }
    );
    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, [rootRef]);

  useEffect(() => {
    if (!api) return;
    // Hold still while the finger is down; start the idle timer on release.
    const holdWhileDragging = () => {
      clearResumeTimer();
      setPaused(true);
    };
    api.on('pointerDown', holdWhileDragging);
    api.on('pointerUp', scheduleResume);
    return () => {
      api.off('pointerDown', holdWhileDragging);
      api.off('pointerUp', scheduleResume);
    };
  }, [api, clearResumeTimer, scheduleResume]);

  const rotating =
    enabled &&
    !paused &&
    !hovered &&
    !focused &&
    inView &&
    documentVisible &&
    !reducedMotion;
  useEffect(() => {
    if (!api || !rotating) return;
    const timer = window.setInterval(() => {
      if (advanceRef.current) advanceRef.current(api);
      else if (api.canScrollNext()) api.scrollNext();
      else api.scrollTo(0);
    }, delay);
    return () => window.clearInterval(timer);
  }, [api, rotating, delay]);

  return { paused, pause, setHovered, setFocused, reducedMotion, rotating };
};
