import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { Card } from '../model';
import { CONDITION_LABEL } from '../model';
import { HoloCard } from '../components/HoloCard';
import athleteBody from '../assets/athlete-body.webp';
import { Pack } from '../components/ui';
import { Particles } from '../lib/animations/Particles';
import { useCardFit, useReducedMotion } from '../lib/hooks';

/**
 * 카드팩 개봉 연출.
 * 0 팩 등장(터치 대기) → 1 팩 윗부분 뜯기 → 2 빛 방출·개봉 → 3 실루엣 → 4 포지션 → 5 컨디션 → 6 OVR → 7 이미지·프레임 → 8 완성
 */
const DURATIONS = [0, 1150, 700, 900, 950, 1050, 950, 1100];
const GLOW = { PRIME: '#ffd35a', ALL_STAR: '#cfe6ff', VETERAN: '#e3a562' } as const;

export default function Reveal({ card, onDone, onImageError }: { card: Card; onDone: () => void; onImageError?: () => void }) {
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotion();
  const [stage, size] = useCardFit<HTMLDivElement>();
  const finished = useRef(false);

  useEffect(() => {
    if (step === 0) return;
    if (step >= 8) {
      if (finished.current) return;
      finished.current = true;
      const t = setTimeout(onDone, reduced ? 300 : 1300);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setStep((s) => s + 1), DURATIONS[step]);
    return () => clearTimeout(t);
  }, [step, onDone, reduced]);

  const open = () => { if (ready && step === 0) setStep(reduced ? 8 : 1); };
  const skip = () => setStep(8);
  const cond = card.condition;
  const caption =
    step === 4 ? { k: 'pos', small: 'POSITION', big: card.player.positions.join(' / ') }
    : step === 5 ? { k: 'cond', small: 'CONDITION', big: CONDITION_LABEL[cond] }
    : step === 6 ? { k: 'ovr', small: 'OVERALL', big: String(card.overall) }
    : step >= 8 ? { k: 'fin', small: '2026 YEAR-END EDITION', big: 'LEGENDARY' } : null;

  return (
    <main className={`screen reveal cond-${cond} step-${step}`} style={{ ['--glow' as any]: GLOW[cond] }}>
      <div className={`rays ${step >= 2 ? 'fast' : 'slow'}`} aria-hidden="true" />
      {step >= 2 && <Particles key={`b${step >= 7 ? 2 : 1}`} kind="burst" count={cond === 'PRIME' ? 46 : 32} color={GLOW[cond]} />}
      {step >= 3 && <Particles kind="rise" count={cond === 'VETERAN' ? 14 : 22} color={GLOW[cond]} />}
      <AnimatePresence>
        {(step === 2 || step === 7) && (
          <motion.div key={`flash${step}`} className="flash" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} exit={{ opacity: 0 }} transition={{ duration: step === 2 ? 0.7 : 0.9 }} />
        )}
      </AnimatePresence>

      <div className="reveal-stage" ref={stage}>
        {/* 카드는 개봉 전부터 미리 렌더링해 둔다 (에셋 사전 로딩) */}
        <motion.div
          className="reveal-card"
          initial={false}
          animate={step < 3 ? { opacity: 0, scale: 0.6, y: 40 } : step < 7 ? { opacity: 1, scale: 0.86, y: 0 } : { opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', damping: 18, stiffness: 140 }}
        >
          {size.w > 0 && <HoloCard card={card} flipped={false} width={size.w} interactive={false} onReady={() => setReady(true)} onImageError={onImageError} />}
          <div className="silhouette" aria-hidden="true" style={{ opacity: step >= 7 ? 0 : 1 }}>
            <div className="silhouette-player">
              <img src={athleteBody} alt="" draggable={false} />
              <span className="silhouette-head" />
            </div>
          </div>
        </motion.div>

        <AnimatePresence>
          {step < 3 && (
            <motion.button
              key="pack" className="pack-button" onClick={open} disabled={!ready || step > 0}
              aria-label="카드팩 개봉"
              initial={{ opacity: 0, y: 60, scale: 0.8 }}
              animate={step === 0 ? { opacity: 1, y: [0, -10, 0], scale: 1, rotate: 0 }
                : step === 1 ? { opacity: 1, scale: [1, 0.97, 1.03, 1.06], rotate: [0, -1.5, 1.5, 0], y: 0 }
                : { opacity: 0, scale: 1.7, y: 0 }}
              transition={step === 0 ? { y: { repeat: Infinity, duration: 2.6, ease: 'easeInOut' }, opacity: { duration: 0.6 } } : { duration: step === 1 ? 1.15 : 0.5 }}
              exit={{ opacity: 0 }}
            >
              <Pack torn={step >= 1} />
            </motion.button>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {caption && (
            <motion.div key={caption.k} className={`reveal-caption cap-${caption.k}`}
              initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.28 }}>
              <span>{caption.small}</span><b>{caption.big}</b>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="reveal-foot">
        {step === 0 && <p className="tap-hint" role="status">{ready ? 'TAP TO OPEN' : 'BUILDING YOUR CARD...'}</p>}
        {step > 0 && step < 8 && <button className="btn btn-ghost btn-small" onClick={skip}>건너뛰기</button>}
      </div>
    </main>
  );
}
