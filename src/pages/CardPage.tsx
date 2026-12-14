import { useEffect, useRef, useState } from 'react';
import type { Session } from '../model';
import { HoloCard } from '../components/HoloCard';
import { SaveSheet } from '../components/SaveSheet';
import { Logo, Modal, Toast } from '../components/ui';
import { api, errorMessage } from '../features/api/client';
import { markAskedPublic, wasAskedPublic } from '../features/session';
import { useCardFit } from '../lib/hooks';
import { setTilt, tiltSupported, useTiltEnabled } from '../lib/tilt';

interface Props {
  session: Session;
  onSession: (s: Session) => void;
  onRegenerate: () => void;
  onReplay: () => void;
  onCollection: () => void;
  onLogout: () => void;
  onImageError: () => void;
}

export default function CardPage({ session, onSession, onRegenerate, onReplay, onCollection, onLogout, onImageError }: Props) {
  const card = session.card!;
  const [flipped, setFlipped] = useState(false);
  const [focus, setFocus] = useState(false);
  const [sheet, setSheet] = useState<'save' | 'more' | 'regen' | 'public' | 'leave' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [stage, size] = useCardFit<HTMLDivElement>();
  const left = session.generationsMax - session.generationsUsed;
  const isPublic = session.isPublic;
  const tiltOn = useTiltEnabled();
  const toggleTilt = async () => {
    const on = await setTilt(!tiltOn);
    if (!tiltOn && !on) notify('이 기기에서는 기울기 효과를 사용할 수 없습니다. 터치로 카드를 기울여 보세요.');
  };
  // 화보 로드 실패 시 최신 서명 URL을 다시 받는다 (무한 반복 방지: 카드당 2회)
  const retries = useRef({ id: '', n: 0 });
  const imageError = () => {
    if (retries.current.id !== card.id) retries.current = { id: card.id, n: 0 };
    if (retries.current.n++ < 2) onImageError();
  };

  const notify = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2600); };

  // 새 카드 확인 후 1회: 팀 컬렉션 공개 여부를 별도로 묻는다
  useEffect(() => {
    if (!isPublic && !wasAskedPublic(card.id)) {
      const t = setTimeout(() => setSheet((s) => s ?? 'public'), 900);
      return () => clearTimeout(t);
    }
  }, [card.id, isPublic]);

  const setPublic = async (visible: boolean) => {
    markAskedPublic(card.id);
    try {
      const now = await api.setVisibility(session.token, visible);
      onSession({ ...session, isPublic: now });
      notify(now ? '팀 컬렉션에 공개했습니다.' : '팀 컬렉션에서 비공개로 전환했습니다.');
    } catch (e) { notify(errorMessage(e)); }
  };

  const refreshPortrait = async () => {
    const fresh = await api.getSession(session.token, session.playerName);
    return fresh.card?.id === card.id ? fresh.card : null;
  };

  const toggleFocus = () => {
    const next = !focus;
    setFocus(next);
    // 전체 화면 API는 지원될 때만 덤으로 사용 (필수 아님)
    try {
      if (next) document.documentElement.requestFullscreen?.().catch(() => undefined);
      else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined);
    } catch { /* 미지원 */ }
  };
  useEffect(() => {
    const on = () => { if (!document.fullscreenElement) setFocus((f) => (f ? false : f)); };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  return (
    <main className={`screen cardpage ${focus ? 'is-focus' : ''}`}>
      {!focus && (
        <header className="topbar">
          <button type="button" className="topbar-home" aria-label="팀 로고 · 처음 화면으로 나가기" onClick={() => setSheet('leave')}>
            <Logo className="topbar-logo" />
          </button>
          <div className="chances" aria-label={`생성 ${session.generationsUsed}회, 남은 기회 ${left}회`}>
            {session.generationsUsed} / {session.generationsMax} CREATED · {left} CHANCE{left === 1 ? '' : 'S'} LEFT
          </div>
        </header>
      )}
      <div className="card-stage" ref={stage}>
        {size.w > 0 && <HoloCard card={card} flipped={flipped} onFlip={() => setFlipped((f) => !f)} width={size.w} onImageError={imageError} />}
      </div>
      <nav className="actions" aria-label="카드 조작">
        <button className="act" onClick={() => setFlipped((f) => !f)}><i aria-hidden="true">⟲</i><span>{flipped ? '앞면' : '뒷면'}</span></button>
        {!focus && <button className="act" onClick={() => setSheet('save')}><i aria-hidden="true">↓</i><span>저장</span></button>}
        <button className="act" onClick={toggleFocus}><i aria-hidden="true">{focus ? '✕' : '⛶'}</i><span>{focus ? '닫기' : '집중 보기'}</span></button>
        {!focus && <button className="act" onClick={onCollection}><i aria-hidden="true">▦</i><span>컬렉션</span></button>}
        {!focus && <button className="act" onClick={() => setSheet('more')}><i aria-hidden="true">⋯</i><span>더보기</span></button>}
      </nav>

      <SaveSheet card={card} refresh={refreshPortrait} open={sheet === 'save'} onClose={() => setSheet(null)} notify={notify} />

      <Modal open={sheet === 'more'} onClose={() => setSheet(null)} label="더보기">
        <h2 className="modal-title">{card.player.nameKo}</h2>
        <div className="stack">
          <button className="btn btn-list" disabled={left <= 0} onClick={() => setSheet('regen')}>
            <span><b>새 카드 생성</b><small>{left > 0 ? `${left} CHANCE${left === 1 ? '' : 'S'} LEFT` : '생성 횟수를 모두 사용했습니다'}</small></span>
          </button>
          <button className="btn btn-list" onClick={() => { setSheet(null); onReplay(); }}><span><b>개봉 연출 다시 보기</b></span></button>
          <button className="btn btn-list" onClick={() => setPublic(!isPublic)}>
            <span><b>팀 컬렉션 공개</b><small>{isPublic ? '현재 공개 중' : '현재 비공개'}</small></span>
            <span className={`switch ${isPublic ? 'is-on' : ''}`} role="switch" aria-checked={isPublic} />
          </button>
          {tiltSupported() && (
            <button className="btn btn-list" onClick={toggleTilt}>
              <span><b>기울기 효과</b><small>기기를 기울이면 홀로그램이 움직입니다</small></span>
              <span className={`switch ${tiltOn ? 'is-on' : ''}`} role="switch" aria-checked={tiltOn} />
            </button>
          )}
          <button className="btn btn-list" onClick={onLogout}><span><b>다른 이름으로 접속</b></span></button>
          <button className="btn btn-ghost" onClick={() => setSheet(null)}>닫기</button>
        </div>
      </Modal>

      <Modal open={sheet === 'regen'} onClose={() => setSheet(null)} label="재생성 확인">
        <h2 className="modal-title">NEW CARD</h2>
        <p className="modal-text">
          새로운 카드를 생성하면 현재 카드는 사라집니다.<br />이전 카드로 돌아갈 수 없습니다.<br />현재 카드를 먼저 저장하시겠습니까?
        </p>
        <p className="fine center">{session.generationsUsed} / {session.generationsMax} CREATED · {left} CHANCE{left === 1 ? '' : 'S'} LEFT</p>
        <div className="stack">
          <button className="btn btn-primary" onClick={() => setSheet('save')}>현재 카드 저장</button>
          <button className="btn btn-danger" disabled={left <= 0} onClick={onRegenerate}>재생성</button>
          <button className="btn btn-ghost" onClick={() => setSheet(null)}>취소</button>
        </div>
      </Modal>

      <Modal open={sheet === 'leave'} onClose={() => setSheet(null)} label="처음 화면으로 나가기">
        <h2 className="modal-title">처음 화면으로</h2>
        <p className="modal-text">
          나가도 카드와 생성 횟수는 유지됩니다.<br />같은 이름을 입력하면 다시 돌아옵니다.
        </p>
        <div className="stack">
          <button className="btn btn-primary" onClick={onLogout}>나가기</button>
          <button className="btn btn-ghost" onClick={() => setSheet(null)}>취소</button>
        </div>
      </Modal>

      <Modal open={sheet === 'public'} label="팀 컬렉션 공개">
        <h2 className="modal-title">TEAM COLLECTION</h2>
        <p className="modal-text">완성된 카드를 팀 컬렉션에 공개할까요?<br />공개 여부는 언제든지 바꿀 수 있습니다.</p>
        <div className="stack">
          <button className="btn btn-primary" onClick={() => { setSheet(null); setPublic(true); }}>공개하기</button>
          <button className="btn btn-ghost" onClick={() => { markAskedPublic(card.id); setSheet(null); }}>나중에</button>
        </div>
      </Modal>
      <Toast message={toast} />
    </main>
  );
}
