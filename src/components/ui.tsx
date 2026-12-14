import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import logoGold from '../assets/logo-gold.png';
import logoWhite from '../assets/logo-white.png';

export function Logo({ variant = 'white', className = '' }: { variant?: 'white' | 'gold'; className?: string }) {
  return <img className={`logo ${className}`} src={variant === 'gold' ? logoGold : logoWhite} alt="NNN BASKETBALL CLUB" draggable={false} />;
}

/** NNN 레전더리 카드팩 (CSS로 제작) */
function PackFace({ locked, part }: { locked: boolean; part: 'rest' | 'strip' }) {
  return (
    <div className={`pack-${part}`}>
      <div className="pack-crimp top" />
      <div className="pack-body">
        <div className="pack-sheen" />
        <img src={logoGold} alt="" draggable={false} />
        <div className="pack-title">LEGENDARY PACK</div>
        <div className="pack-sub">2026 YEAR-END EDITION</div>
        {locked && <div className="pack-lock"><svg viewBox="0 0 24 24" width="28%" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H5v11h14V10h-2V7a5 5 0 0 0-5-5zm0 2.500A2.500 2.500 0 0 1 14.500 7v3h-5V7A2.500 2.500 0 0 1 12 4.500z" /></svg></div>}
      </div>
      <div className="pack-crimp bottom" />
    </div>
  );
}

/**
 * 카드팩. torn 이면 윗부분이 톱니 모양 선을 따라 왼쪽부터 뜯겨 나간다:
 * 같은 그림을 두 번 그려 한쪽은 뜯기는 띠(pack-strip), 한쪽은 남는 몸통(pack-rest)으로 잘라 쓴다.
 */
export function Pack({ locked = false, torn = false, className = '' }: { locked?: boolean; torn?: boolean; className?: string }) {
  return (
    <div className={`pack ${locked ? 'is-locked' : ''} ${torn ? 'is-torn' : ''} ${className}`} aria-hidden="true">
      {torn && <div className="pack-glow" />}
      <PackFace locked={locked} part="rest" />
      {torn && <PackFace locked={locked} part="strip" />}
    </div>
  );
}

export function Modal({ open, onClose, children, label, wide }: { open: boolean; onClose?: () => void; children: ReactNode; label: string; wide?: boolean }) {
  useEffect(() => {
    if (!open || !onClose) return;
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className={`modal ${wide ? 'is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={label}
            initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }} onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Spinner() { return <span className="spinner" aria-hidden="true" />; }

export function Toast({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div className="toast" role="status" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
