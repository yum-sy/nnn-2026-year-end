import { useMemo, type CSSProperties } from 'react';
import { lowPower } from '../hooks';

/** transform/opacity만 쓰는 가벼운 CSS 파티클. 저사양 기기에서는 수를 줄인다. */
export function Particles({ count = 28, kind = 'rise', color }: { count?: number; kind?: 'rise' | 'burst' | 'confetti'; color?: string }) {
  const items = useMemo(() => {
    const n = lowPower ? Math.ceil(count / 2.5) : count;
    return Array.from({ length: n }, (_, i) => {
      const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 70;
      return {
        key: i,
        style: {
          left: `${Math.random() * 100}%`,
          '--d': `${(kind === 'burst' ? 0.7 : 3) + Math.random() * (kind === 'burst' ? 0.9 : 4)}s`,
          '--delay': `${-Math.random() * (kind === 'burst' ? 0 : 6)}s`,
          '--s': `${3 + Math.random() * 6}px`,
          '--tx': `${Math.cos(a) * d}vmin`, '--ty': `${Math.sin(a) * d}vmin`,
          '--h': `${Math.floor(Math.random() * 360)}`,
        } as CSSProperties,
      };
    });
  }, [count, kind]);
  return (
    <div className={`particles p-${kind}`} style={color ? ({ '--pc': color } as CSSProperties) : undefined} aria-hidden="true">
      {items.map((p) => <i key={p.key} style={p.style} />)}
    </div>
  );
}
