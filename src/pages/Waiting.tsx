import { useEffect, useRef, useState } from 'react';
import type { Job, JobStatus } from '../model';
import { Logo } from '../components/ui';
import { api, ApiError, errorMessage, isCode, POLL_INTERVAL_MS } from '../features/api/client';
import { Particles } from '../lib/animations/Particles';

interface Props {
  token: string; job: Job; hasCard: boolean;
  onDone: () => void; onRetry: () => void; onViewCard: () => void; onExpired: () => void;
}

// 문구는 실제 작업 상태에만 대응한다 (허위 진행률·남은 시간·대기 순번 없음: 서버가 제공하지 않음)
const TEXT: Record<JobStatus, [string, string]> = {
  QUEUED: ['SCOUTING PLAYER...', '생성을 시작했습니다. 순서를 기다리고 있습니다.'],
  PROCESSING: ['PREPARING LEGENDARY PORTRAIT...', '프로필 사진을 다듬고 있습니다.'],
  SUCCEEDED: ['FINALIZING YOUR LEGACY...', '생성이 완료되었습니다.'],
  FAILED: ['GENERATION FAILED', ''],
};
const STEPS: JobStatus[] = ['QUEUED', 'PROCESSING', 'SUCCEEDED'];
const STEP_LABEL = ['생성 시작', '프로필 사진 다듬는 중', '완료'];

export default function Waiting({ token, job: initial, hasCard, onDone, onRetry, onViewCard, onExpired }: Props) {
  const [job, setJob] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [slow, setSlow] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true, inFlight = false, fails = 0;
    const tick = async () => {
      clearTimeout(timer);
      if (!alive || done.current || inFlight) return;
      if (document.visibilityState !== 'visible') return; // 백그라운드에서는 조회 중단 (서버 작업은 계속 진행)
      inFlight = true;
      try {
        const next = await api.getJob(token, initial.id);
        if (!alive) return;
        fails = 0; setOffline(false); setJob(next);
        if (next.status === 'SUCCEEDED') { done.current = true; onDone(); return; }
        if (next.status === 'FAILED') { done.current = true; return; }
      } catch (e) {
        if (!alive) return;
        if (isCode(e, 'SESSION_EXPIRED')) { done.current = true; onExpired(); return; } // 이름으로 재확인 후 같은 작업을 다시 조회
        if (isCode(e, 'NOT_FOUND')) { done.current = true; onDone(); return; } // 작업이 이미 정리됨 → 세션 재조회로 판단
        fails++; setOffline(true);
      } finally { inFlight = false; }
      timer = setTimeout(tick, Math.min(POLL_INTERVAL_MS * (1 + fails), 15000));
    };
    const wake = () => { if (document.visibilityState === 'visible') tick(); }; // 복귀 즉시 상태 확인
    tick();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener('online', wake);
    const slowTimer = setTimeout(() => setSlow(true), 60000);
    return () => {
      alive = false; clearTimeout(timer); clearTimeout(slowTimer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pageshow', wake);
      window.removeEventListener('online', wake);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, initial.id]);

  if (job.status === 'FAILED') {
    return (
      <main className="screen waiting">
        <div className="wait-core fit">
          <div className="en-title danger">GENERATION FAILED</div>
          <p className="wait-ko">{errorMessage(new ApiError(job.errorCode ?? 'IMAGE_GENERATION_FAILED'))}</p>
          <p className="fine">{hasCard ? '기존 카드는 그대로 유지됩니다. ' : ''}다시 시도하면 AI 보정 없이 사진 그대로 만드는 방법도 선택할 수 있습니다.</p>
          <div className="stack">
            <button className="btn btn-primary" onClick={onRetry}>다시 시도</button>
            {hasCard && <button className="btn" onClick={onViewCard}>내 카드 보기</button>}
          </div>
        </div>
      </main>
    );
  }
  const idx = STEPS.indexOf(job.status);
  const [en, kr] = TEXT[job.status];
  return (
    <main className="screen waiting">
      <div className="rays slow" aria-hidden="true" />
      <Particles count={18} />
      <div className="wait-core fit">
        <div className="scanner" aria-hidden="true">
          <div className="scanner-ring" /><div className="scanner-ring r2" />
          <Logo variant="gold" />
        </div>
        <div className="en-title" role="status" aria-live="polite">{en}</div>
        <p className="wait-ko">{kr}</p>
        <ol className="steps" aria-label="생성 단계">
          {STEP_LABEL.map((l, i) => <li key={l} className={i < idx ? 'is-done' : i === idx ? 'is-now' : ''}>{l}</li>)}
        </ol>
        {offline && <p className="field-error" role="status">연결이 불안정합니다. 자동으로 다시 확인하는 중입니다.</p>}
        {slow && !offline && <p className="fine">여러 명이 동시에 생성하면 순서대로 처리되어 시간이 더 걸릴 수 있습니다.</p>}
        <p className="fine">화면을 잠그거나 다른 앱으로 이동해도 생성은 계속됩니다.<br />돌아오면 이어서 진행됩니다.</p>
      </div>
    </main>
  );
}
