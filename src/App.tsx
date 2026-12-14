import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { ImageMode, Job, Session } from './model';
import { Spinner } from './components/ui';
import { api, errorMessage, isCode } from './features/api/client';
import { clearJobId, clearSession, isRevealed, markRevealed, storedJobId, storedSession, storeJobId, storeSession } from './features/session';
import { autoOpenOnce, shouldShowGate } from './lib/browser';
import { ensureFonts } from './lib/card-renderer';
import CardPage from './pages/CardPage';
import Collection from './pages/Collection';
import KakaoGate from './pages/KakaoGate';
import Landing from './pages/Landing';
import Photo from './pages/Photo';
import Reveal from './pages/Reveal';
import Waiting from './pages/Waiting';

// 검수용 갤러리는 개발(Mock) 빌드에만 포함된다
const Gallery = __MOCK__ ? lazy(() => import('./pages/Gallery')) : null;
type Screen = 'boot' | 'gate' | 'landing' | 'photo' | 'waiting' | 'reveal' | 'card' | 'collection';

export default function App() {
  const [screen, setScreen] = useState<Screen>('boot');
  const [session, setSession] = useState<Session | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [from, setFrom] = useState<Screen>('landing');
  // 개발 서버에서만: ?original=1 로 AI 호출 없이 원본 사진 경로를 바로 리허설할 수 있다
  const [allowOriginal, setAllowOriginal] = useState(() => import.meta.env.DEV && new URLSearchParams(location.search).has('original'));
  const refreshing = useRef<Promise<Session | null> | null>(null);

  /** 서버 상태 기준으로 화면 결정: 진행 중·미확인 작업 → 대기, 미개봉 카드 → 개봉, 카드 → 결과, 없음 → 사진 */
  const route = useCallback((s: Session) => {
    setSession(s);
    storeSession(s.token, s.playerName);
    const pending = s.activeJobId ?? storedJobId();
    if (pending) { storeJobId(pending); setJob({ id: pending, status: 'QUEUED' }); setScreen('waiting'); }
    else if (s.card) setScreen(isRevealed(s.card.id) ? 'card' : 'reveal');
    else setScreen('photo');
  }, []);

  /** 저장된 세션으로 최신 상태 조회. 세션이 만료됐으면 보관한 이름으로 다시 확인한다. */
  const fetchSession = useCallback((): Promise<Session | null> => {
    refreshing.current ??= (async () => {
      const stored = storedSession();
      if (!stored) return null;
      try { return await api.getSession(stored.token, stored.name); }
      catch (e) {
        if (!isCode(e, 'SESSION_EXPIRED')) throw e;
        const s = await api.login(stored.name);
        storeSession(s.token, s.playerName);
        return s;
      }
    })().finally(() => { refreshing.current = null; });
    return refreshing.current;
  }, []);

  const logout = useCallback(() => { clearSession(); setSession(null); setJob(null); setAllowOriginal(false); setScreen('landing'); }, []);

  const resume = useCallback(async () => {
    try {
      const s = await fetchSession();
      if (s) route(s); else setScreen('landing');
    } catch (e) {
      if (isCode(e, 'PLAYER_NOT_FOUND', 'PLAYER_DISABLED', 'SESSION_EXPIRED')) clearSession();
      setScreen('landing'); // 네트워크 오류 등: 저장된 세션은 유지하고 랜딩에서 다시 시작
    }
  }, [fetchSession, route]);

  useEffect(() => {
    void ensureFonts(); // 카드에 쓰는 폰트를 미리 로드
    if (shouldShowGate()) { autoOpenOnce(); setScreen('gate'); } // 이름·사진 입력 전에 브라우저 전환을 먼저 처리
    else void resume();
  }, [resume]);

  const login = async (name: string) => {
    try { route(await api.login(name)); return null; }
    catch (e) { return errorMessage(e); }
  };

  /** 카드·컬렉션 이미지의 서명 URL이 만료됐을 때 최신 상태를 다시 받는다 */
  const refreshSession = useCallback(async () => {
    try { const s = await fetchSession(); if (s) setSession(s); return s; } catch { return null; /* 다음 조작에서 다시 시도 */ }
  }, [fetchSession]);

  const submitPhoto = async (photo: Blob, idempotencyKey: string, imageMode: ImageMode): Promise<string | null> => {
    if (!session) return errorMessage(null);
    const send = (token: string) => api.createJob(token, photo, { idempotencyKey, replacementConfirmed: !!session.card, imageMode });
    try {
      let j: Job;
      try { j = await send(session.token); }
      catch (e) {
        if (!isCode(e, 'SESSION_EXPIRED')) throw e;
        const s = await fetchSession(); // 이름으로 재확인 후 같은 키로 재전송
        if (!s) throw e;
        setSession(s);
        j = await send(s.token);
      }
      storeJobId(j.id); setJob(j); setScreen('waiting');
      return null;
    } catch (e) {
      // 이미 생성 중인 작업이 있으면 새 요청 없이 그 작업으로 복귀
      if (isCode(e, 'GENERATION_IN_PROGRESS')) { await resume(); return null; }
      if (isCode(e, 'SESSION_EXPIRED', 'PLAYER_NOT_FOUND', 'PLAYER_DISABLED')) { logout(); return null; }
      if (isCode(e, 'IMAGE_GENERATION_FAILED', 'SERVICE_PAUSED', 'RATE_LIMITED')) {
        setAllowOriginal(true);
        await refreshSession();
      }
      return errorMessage(e);
    }
  };

  const jobDone = async () => {
    clearJobId(); setJob(null);
    try {
      const s = await fetchSession();
      if (!s) return logout();
      setSession(s); setAllowOriginal(false);
      setScreen(s.card ? (isRevealed(s.card.id) ? 'card' : 'reveal') : 'photo');
    } catch { setScreen('landing'); }
  };

  if (Gallery && location.hash.startsWith('#gallery')) {
    return <Suspense fallback={null}><Gallery mode={/=(\w+)/.exec(location.hash)?.[1] ?? ''} /></Suspense>;
  }

  switch (screen) {
    case 'boot': return <main className="screen boot"><Spinner /></main>;
    case 'gate': return <KakaoGate onContinue={resume} />;
    case 'landing': return <Landing onLogin={login} onCollection={() => { setFrom('landing'); setScreen('collection'); }} />;
    case 'photo': return session && (
      <Photo session={session} allowOriginal={allowOriginal} onSubmit={submitPhoto} onBack={() => (session.card ? setScreen('card') : logout())} />
    );
    case 'waiting': return session && job && (
      <Waiting
        key={job.id} token={session.token} job={job} hasCard={!!session.card} onDone={jobDone} onExpired={resume}
        onRetry={() => { clearJobId(); setJob(null); setAllowOriginal(true); setScreen('photo'); }}
        onViewCard={() => { clearJobId(); setJob(null); setScreen('card'); }}
      />
    );
    case 'reveal': return session?.card && (
      <Reveal key={session.card.id} card={session.card} onDone={() => { markRevealed(session.card!.id); setScreen('card'); }} onImageError={refreshSession} />
    );
    case 'card': return session?.card && (
      <CardPage
        session={session} onSession={setSession} onRegenerate={() => setScreen('photo')} onReplay={() => setScreen('reveal')}
        onCollection={() => { setFrom('card'); setScreen('collection'); }} onLogout={logout} onImageError={refreshSession}
        onRefreshCard={async () => (await refreshSession())?.card ?? null}
      />
    );
    case 'collection': return <Collection session={session} onSession={setSession} onBack={() => setScreen(from === 'card' && session?.card ? 'card' : 'landing')} />;
  }
}
