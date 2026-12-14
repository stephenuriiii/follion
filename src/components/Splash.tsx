import { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface SplashProps {
  ready: boolean;
}

export function Splash({ ready }: SplashProps) {
  const dismissedRef = useRef(false);

  useEffect(() => {
    if (!ready || dismissedRef.current) return;
    dismissedRef.current = true;

    const splashEl = document.getElementById('boot-splash');
    if (!splashEl) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) {
      splashEl.remove();
      return;
    }

    const tween = gsap.to(splashEl, {
      opacity: 0,
      duration: 0.45,
      ease: 'power2.out',
      onComplete: () => {
        splashEl.remove();
      },
    });

    return () => {
      tween.kill();
    };
  }, [ready]);

  return null;
}
