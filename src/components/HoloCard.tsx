import { useRef, type PointerEvent } from 'react';
import type { Card } from '../model';
import { CardCanvas } from './CardCanvas';

interface Props {
  card: Card;
  flipped: boolean;
  onFlip?: () => void;
  width: number;
  scale?: number;
  interactive?: boolean;
  onReady?: () => void;
  onImageError?: () => void;
}

/** 기울기 + 홀로그램 반사 + 3D 플립. 포인터(마우스·터치) 위치 기반, CSS 변수만 갱신해 리렌더 없음. */
export function HoloCard({ card, flipped, onFlip, width, scale = 1, interactive = true, onReady, onImageError }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const down = useRef<{ x: number; y: number; t: number } | null>(null);

  const move = (e: PointerEvent) => {
    const node = el.current;
    if (!node || !interactive) return;
    const r = node.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    node.style.setProperty('--mx', `${px * 100}%`);
    node.style.setProperty('--my', `${py * 100}%`);
    node.style.setProperty('--rx', `${(0.5 - py) * 18}deg`);
    node.style.setProperty('--ry', `${(px - 0.5) * 22}deg`);
    node.classList.add('is-active');
  };
  const reset = () => {
    const node = el.current;
    if (!node) return;
    node.classList.remove('is-active');
    node.style.setProperty('--rx', '0deg');
    node.style.setProperty('--ry', '0deg');
  };

  return (
    <div
      ref={el}
      className={`holo cond-${card.condition} ${flipped ? 'is-flipped' : ''}`}
      style={{ width, height: width * 1.5 }}
      onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY, t: Date.now() }; move(e); }}
      onPointerMove={(e) => { if (e.pointerType === 'mouse' || down.current) move(e); }}
      onPointerUp={(e) => {
        const d = down.current; down.current = null;
        if (e.pointerType !== 'mouse') reset();
        // 거의 움직이지 않은 짧은 터치만 플립으로 처리 (기울이기 조작과 구분)
        if (d && onFlip && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10 && Date.now() - d.t < 500) onFlip();
      }}
      onPointerLeave={() => { down.current = null; reset(); }}
      onPointerCancel={() => { down.current = null; reset(); }}
      role={onFlip ? 'button' : undefined}
      tabIndex={onFlip ? 0 : undefined}
      aria-label={onFlip ? `${card.player.nameKo} 카드. 누르면 ${flipped ? '앞면' : '뒷면'}으로 뒤집습니다.` : undefined}
      onKeyDown={(e) => { if (onFlip && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onFlip(); } }}
    >
      <div className="holo-tilt">
        <div className="holo-flip">
          <div className="holo-face holo-front">
            <CardCanvas card={card} side="front" scale={scale} onReady={onReady} onImageError={onImageError} />
            <div className="holo-shine" /><div className="holo-glare" />
          </div>
          <div className="holo-face holo-back">
            <CardCanvas card={card} side="back" scale={scale} />
            <div className="holo-glare" />
          </div>
        </div>
      </div>
    </div>
  );
}
