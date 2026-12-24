import { useEffect, useRef, useState } from 'react';

export type CountUpProps = {
  to: number;
  duration?: number;
  className?: string;
};

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function shouldStartAnimation(entries: IntersectionObserverEntry[], started: boolean): boolean {
  return (entries[0]?.isIntersecting ?? false) && !started;
}

export function CountUp({ to, duration = 1400, className }: CountUpProps) {
  const [animatedValue, setAnimatedValue] = useState<number | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (shouldStartAnimation(entries, started.current)) {
          started.current = true;
          observer.disconnect();
          const start = performance.now();

          function tick(now: number) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            setAnimatedValue(Math.round(easeOutCubic(progress) * to));
            if (progress < 1) requestAnimationFrame(tick);
          }

          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.5 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [to, duration]);

  return (
    <span ref={ref} className={className}>
      {animatedValue ?? to}
    </span>
  );
}
