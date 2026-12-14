import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Card } from '../model';
import { useReducedMotion } from '../lib/hooks';
import { useTiltEnabled, watchTilt } from '../lib/tilt';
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

/**
 * 기울기 + 홀로그램 반사 + 3D 플립. CSS 변수만 갱신해 리렌더 없음.
 * 입력: 포인터(마우스·터치) 위치, 그리고 켜져 있으면 기기 기울기 센서. 터치 중에는 터치가 우선한다.
 */
export function HoloCard({ card, flipped, onFlip, width, scale, interactive = true, onReady, onImageError }: Props) {
  const previewScale = scale ?? Math.min(1, Math.max(0.3, width * Math.min(window.devicePixelRatio || 1, 2) / 1200));
  const [backSeen, setBackSeen] = useState(flipped);
  useEffect(() => { if (flipped) setBackSeen(true); }, [flipped]);
  const el = useRef<HTMLDivElement>(null);
  const down = useRef<{ x: number; y: number; t: number } | null>(null);

  const tilt = useTiltEnabled();
  const reduced = useReducedMotion();
  const sensing = useRef(false);

  const apply = (px: number, py: number, strength = 1) => {
    const node = el.current;
    if (!node) return;
    node.style.setProperty('--mx', `${px * 100}%`);
    node.style.setProperty('--my', `${py * 100}%`);
    node.style.setProperty('--rx', `${(0.5 - py) * 18 * strength}deg`);
    node.style.setProperty('--ry', `${(px - 0.5) * 22 * strength}deg`);
    node.classList.add('is-active');
  };
  const move = (e: PointerEvent) => {
    const node = el.current;
    if (!node || !interactive) return;
    const r = node.getBoundingClientRect();
    apply(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
  };
  const reset = () => {
    const node = el.current;
    if (!node || sensing.current) return; // 센서가 켜져 있으면 다음 센서 값이 이어받는다
    node.classList.remove('is-active');
    node.style.setProperty('--rx', '0deg');
    node.style.setProperty('--ry', '0deg');
  };

  // 기기 기울기: 손가락이 카드 위에 없을 때만 반영. 센서 값은 터치보다 약하게 기울여 글자 가독성을 지킨다.
  useEffect(() => {
    if (!tilt || !interactive || reduced) return;
    sensing.current = true;
    const stop = watchTilt((px, py) => { if (!down.current) apply(px, py, 0.7); });
    return () => {
      stop();
      sensing.current = false;
      reset();
    };
  }, [tilt, interactive, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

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
            <CardCanvas card={card} side="front" scale={previewScale} onReady={onReady} onImageError={onImageError} />
            <div className="holo-shine" /><div className="holo-glare" />
          </div>
          <div className="holo-face holo-back">
            {(flipped || backSeen) && <CardCanvas card={card} side="back" scale={previewScale} />}
            <div className="holo-glare" />
          </div>
        </div>
      </div>
    </div>
  );
}
