import { useEffect, useRef } from 'react';
import { motionAllowed, useMediaQuery } from './useMediaQuery';

export function useViewportReveal<T extends HTMLElement>() {
  const root = useRef<T>(null);
  const canAnimate = useMediaQuery(motionAllowed);

  useEffect(() => {
    const container = root.current;
    if (!canAnimate || !container || !('IntersectionObserver' in window)) return;

    const running = new Map<Element, Animation>();
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (target.contains(document.activeElement) || typeof target.animate !== 'function') continue;

        const frames = [
          { opacity: 0.74, translate: '0 14px' },
          { opacity: 1, translate: '0 0' },
        ];
        const delay = Number((target as HTMLElement).dataset.revealDelay ?? 0);
        const animation = target.animate(frames, { duration: 390, delay, fill: 'backwards', easing: 'cubic-bezier(.2,.75,.25,1)' });
        running.set(target, animation);
        animation.onfinish = () => { running.delete(target); };
      }
    }, { threshold: 0.08 });

    function handleFocus(event: FocusEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const reveal = target.closest('[data-reveal]');
      if (!reveal) return;
      observer.unobserve(reveal);
      running.get(reveal)?.cancel();
      running.delete(reveal);
    }

    container.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element));
    container.addEventListener('focusin', handleFocus);
    return () => {
      container.removeEventListener('focusin', handleFocus);
      observer.disconnect();
      running.forEach((animation) => animation.cancel());
    };
  }, [canAnimate]);

  return root;
}
