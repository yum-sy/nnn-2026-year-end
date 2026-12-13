import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import logoGold from '../assets/logo-gold.png';
import logoWhite from '../assets/logo-white.png';

export function Logo({ variant = 'white', className = '' }: { variant?: 'white' | 'gold'; className?: string }) {
  return <img className={`logo ${className}`} src={variant === 'gold' ? logoGold : logoWhite} alt="NNN BASKETBALL CLUB" draggable={false} />;
}

/** NNN 레전더리 카드팩 (CSS로 제작) */
export function Pack({ locked = false, className = '' }: { locked?: boolean; className?: string }) {
  return (
    <div className={`pack ${locked ? 'is-locked' : ''} ${className}`} aria-hidden="true">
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
