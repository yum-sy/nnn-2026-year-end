import { useEffect, useLayoutEffect, useState } from 'react';

/** 컨테이너 안에서 2:3 비율을 유지하는 최대 카드 크기 */
export function useCardFit<T extends HTMLElement>() {
  // 콜백 ref: 모달처럼 나중에 나타나는 컨테이너도 붙는 순간 측정한다
  const [el, ref] = useState<T | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!el) return;
    const measure = () => {
      const cw = el.clientWidth, ch = el.clientHeight;
      const w = Math.floor(Math.max(0, Math.min(cw, (ch * 2) / 3)));
      setSize((p) => (p.w === w ? p : { w, h: Math.floor(w * 1.5) }));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    // 주소창 수축·회전·폴더블 전환 대응
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [el]);
  return [ref, size] as const;
}

export function useReducedMotion() {
  const [reduced, set] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => set(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

/** 저사양 기기 추정 → 파티클 수 축소 */
export const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as any).deviceMemory ?? 8) <= 3;
