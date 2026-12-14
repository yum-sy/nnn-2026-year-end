import { useEffect, useRef, useState } from 'react';
import type { Card } from '../model';
import { renderCard, type Side } from '../lib/card-renderer';

interface Props { card: Card; side: Side; scale?: number; className?: string; onReady?: () => void; onImageError?: () => void }

/** 카드 한 면을 Canvas로 그려 표시한다. 다운로드와 같은 렌더러를 사용. */
export function CardCanvas({ card, side, scale = 1, className, onReady, onImageError }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    setReady(false);
    renderCard(card, side, scale).then((canvas) => {
      if (!alive || !host.current) return;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', side === 'front'
        ? `${card.player.nameKo} 선수 카드 앞면, ${card.player.positions.join(' / ')}, OVR ${card.overall}`
        : `${card.player.nameKo} 선수 카드 뒷면, 선수 소개와 세부 능력치`);
      host.current.replaceChildren(canvas);
      setReady(true);
      if (canvas.dataset.portrait === 'missing') onImageError?.(); // 서명 URL 만료 등 → 상위에서 재조회
      onReady?.();
    }).catch(() => { if (alive) onImageError?.(); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id, card.imageUrl, card.frame, card.condition, card.player.effect, side, scale]);
  return <div ref={host} aria-busy={!ready} className={`card-canvas ${ready ? 'is-ready' : ''} ${className ?? ''}`} />;
}
