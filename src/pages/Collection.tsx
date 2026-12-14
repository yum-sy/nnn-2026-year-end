import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Card, Collection as Col, Session } from '../model';
import { CardCanvas } from '../components/CardCanvas';
import { HoloCard } from '../components/HoloCard';
import { useSaver } from '../components/SaveSheet';
import { Modal, Pack, Spinner, Toast } from '../components/ui';
import { api, errorMessage } from '../features/api/client';
import { Particles } from '../lib/animations/Particles';
import { CARD_H, CARD_W, loadImage, renderCard } from '../lib/card-renderer';
import { assertPortrait, withFreshPortrait } from '../lib/download';
import { useCardFit, useGridFit } from '../lib/hooks';
import logoGold from '../assets/logo-gold.png';

interface Props { session: Session | null; onSession: (s: Session) => void; onBack: () => void }

/** 전체 컬렉션 기념 이미지 (비공개·미생성 슬롯은 잠긴 칸으로만 표시) */
async function collectionBlob(col: Col): Promise<Blob> {
  const s = 0.4, cw = CARD_W * s, ch = CARD_H * s, gap = 28, cols = [5, 6, 7].find((k) => col.slots.length % k === 0) ?? 5 /* 마지막 줄이 비지 않는 열 수(21명이면 7열) */, rows = Math.ceil(col.slots.length / cols), head = 230, pad = 50;
  const out = document.createElement('canvas');
  out.width = pad * 2 + cols * cw + (cols - 1) * gap; out.height = head + rows * ch + (rows - 1) * gap + pad;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#08090D'; ctx.fillRect(0, 0, out.width, out.height);
  const g = ctx.createRadialGradient(out.width / 2, 0, 0, out.width / 2, 0, out.width * 0.7);
  g.addColorStop(0, 'rgba(212,175,55,.28)'); g.addColorStop(1, 'rgba(212,175,55,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, out.width, out.height);
  const logo = await loadImage(logoGold).catch(() => null);
  if (logo) ctx.drawImage(logo, pad, 46, 170, 170 * (logo.naturalHeight / logo.naturalWidth));
  ctx.fillStyle = '#F6E6B4'; ctx.textBaseline = 'alphabetic';
  ctx.font = '800 84px "Barlow Condensed", sans-serif'; ctx.fillText('NNN 2026 YEAR-END COLLECTION', pad + 210, 118);
  ctx.fillStyle = '#C8D1DC'; ctx.font = '600 38px "Barlow Condensed", sans-serif';
  ctx.fillText(col.complete ? 'COLLECTION COMPLETE  ·  EVERY PLAYER, A LEGEND.' : `${col.unlocked} / ${col.total} LEGENDS UNLOCKED  ·  EVERY PLAYER, A LEGEND.`, pad + 212, 174);
  for (const [i, slot] of col.slots.entries()) {
    const x = pad + (i % cols) * (cw + gap), y = head + Math.floor(i / cols) * (ch + gap);
    if (slot.card) {
      const c = await renderCard(slot.card, 'front', s);
      try { assertPortrait(c); } catch (e) { out.width = out.height = 0; throw e; }
      ctx.drawImage(c, x, y); c.width = c.height = 0;
    } else {
      ctx.fillStyle = '#12141B'; ctx.strokeStyle = 'rgba(212,175,55,.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); (ctx as any).roundRect ? (ctx as any).roundRect(x, y, cw, ch, 22) : ctx.rect(x, y, cw, ch); ctx.fill(); ctx.stroke();
      if (logo) { ctx.globalAlpha = 0.25; const lw = cw * 0.5; ctx.drawImage(logo, x + (cw - lw) / 2, y + ch / 2 - lw * 0.4, lw, lw * (logo.naturalHeight / logo.naturalWidth)); ctx.globalAlpha = 1; }
    }
  }
  const blob = await new Promise<Blob>((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('EXPORT'))), 'image/png'));
  out.width = out.height = 0;
  return blob;
}

export default function Collection({ session, onSession, onBack }: Props) {
  const [col, setCol] = useState<Col | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Card | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [stage, size] = useCardFit<HTMLDivElement>();
  const [gridArea, fit] = useGridFit<HTMLDivElement>(col?.slots.length ?? 0);
  const notify = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2600); };
  const { busy, run, previewEl } = useSaver(notify);

  // 실시간 구독 없이, 화면 진입·새로고침 시 최신 데이터 조회
  const load = () => {
    setError(null);
    api.getCollection().then(setCol).catch((e: unknown) => setError(errorMessage(e)));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = session?.card ?? null;
  const minePublic = !!session?.isPublic;
  const toggleMine = async () => {
    if (!session || !mine) return;
    try {
      const now = await api.setVisibility(session.token, !minePublic);
      onSession({ ...session, isPublic: now });
      load();
    } catch (e) { notify(errorMessage(e)); }
  };
  const complete = !!col?.complete;
  // 서명 URL(5분) 만료로 화보를 못 불러오면 목록을 다시 조회한다 (30초에 1회까지)
  const lastReload = useRef(0);
  const imageError = () => { if (Date.now() - lastReload.current > 30000) { lastReload.current = Date.now(); load(); } };

  return (
    <main className={`screen collection ${complete ? 'is-complete' : ''}`}>
      {complete && <Particles kind="confetti" count={60} />}
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="뒤로">‹</button>
        <div className="topbar-title">TEAM COLLECTION</div>
        <button className="icon-btn" onClick={load} aria-label="새로고침">↻</button>
      </header>
      <div className="collection-body">
        <div className="col-head">
          {col ? (complete ? (
            <><div className="col-count is-complete">COLLECTION COMPLETE</div><p className="col-sub">{col.total}명의 레전드가 모두 모였습니다. 2026년, 함께해서 완벽했습니다.</p></>
          ) : (
            <><div className="col-count"><b>{col.unlocked}</b> / {col.total} LEGENDS UNLOCKED</div><p className="col-sub">EVERY PLAYER, A LEGEND.</p></>
          )) : error ? (
            <><p className="field-error" role="alert">{error}</p><button className="btn btn-small" onClick={load}>다시 시도</button></>
          ) : <Spinner />}
        </div>
        {col && (
          <>
            <div className="grid-area" ref={gridArea}><div className="grid" style={{ '--cols': fit.cols, '--slot-w': `${fit.w}px`, '--grid-gap': `${fit.gap}px`, visibility: fit.w ? 'visible' : 'hidden' } as CSSProperties}>
              {col.slots.map((s) => s.card ? (
                <button key={s.slot} className="slot" onClick={() => { setFlipped(false); setDetail(s.card); }} aria-label={`${s.card.player.nameKo} 카드 상세 보기`}>
                  <CardCanvas card={s.card} side="front" scale={0.3} onImageError={imageError} />
                </button>
              ) : (
                <div key={s.slot} className="slot is-locked" role="img" aria-label="잠긴 카드"><Pack locked /></div>
              ))}
            </div></div>
            <div className="col-actions">
              {mine && (
                <button className="btn btn-list" onClick={toggleMine}>
                  <span><b>내 카드 공개</b><small>{minePublic ? '팀 컬렉션에 공개 중' : '비공개 (잠긴 카드로 표시)'}</small></span>
                  <span className={`switch ${minePublic ? 'is-on' : ''}`} role="switch" aria-checked={minePublic} />
                </button>
              )}
              <button className="btn" disabled={!!busy || col.unlocked === 0} onClick={() => run('col', 'NNN2026_TEAM_COLLECTION.png', () => withFreshPortrait(col, collectionBlob, async () => { const fresh = await api.getCollection(); setCol(fresh); return fresh; }))}>
                {busy ? <><Spinner /> 이미지 생성 중…</> : '컬렉션 이미지 저장'}
              </button>
            </div>
          </>
        )}
      </div>
      <Modal open={!!detail} onClose={() => setDetail(null)} label="카드 상세" wide>
        <div className="detail-stage" ref={stage}>
          {detail && size.w > 0 && <HoloCard card={detail} flipped={flipped} onFlip={() => setFlipped((f) => !f)} width={size.w} />}
        </div>
        <div className="row">
          <button className="btn" onClick={() => setFlipped((f) => !f)}>{flipped ? '앞면 보기' : '뒷면 보기'}</button>
          <button className="btn btn-ghost" onClick={() => setDetail(null)}>닫기</button>
        </div>
      </Modal>
      {previewEl}
      <Toast message={toast} />
    </main>
  );
}
