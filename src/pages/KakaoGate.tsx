import { useEffect, useState } from 'react';
import { Logo } from '../components/ui';
import { canOpenChrome, canOpenDefault, dismissGate, isAndroid, openInChrome, openInDefaultBrowser } from '../lib/browser';

/** 인앱 브라우저 접속 시: 외부 브라우저 연결 시도 + 실패해도 계속 이용할 수 있는 경로 제공 */
export default function KakaoGate({ onContinue }: { onContinue: () => void }) {
  const [tried, setTried] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!tried) return;
    // 일정 시간 뒤에도 이 화면이 보이면 열리지 않은 것으로 보고 안내를 띄운다
    const t = setTimeout(() => { if (document.visibilityState === 'visible') setHint(true); }, 2500);
    return () => clearTimeout(t);
  }, [tried]);
  const go = (fn: () => void) => () => { setHint(false); setTried(true); fn(); };
  const stay = () => { dismissGate(); onContinue(); };
  return (
    <main className="screen gate">
      <Logo variant="gold" className="gate-logo" />
      <h1 className="en-title">NNN 2026</h1>
      <p className="gate-desc">카드 저장과 사진 첨부가 더 안정적인<br />외부 브라우저에서 여는 것을 권장합니다.</p>
      <div className="stack">
        {canOpenChrome && <button className="btn btn-primary" onClick={go(openInChrome)}>Chrome에서 열기</button>}
        {canOpenDefault && <button className="btn" onClick={go(openInDefaultBrowser)}>외부 브라우저에서 열기</button>}
        <button className="btn btn-ghost" onClick={stay}>현재 브라우저에서 계속하기</button>
      </div>
      {hint && (
        <p className="gate-hint" role="status">
          브라우저가 열리지 않았나요? 화면 {isAndroid ? '우측 상단 ⋮' : '우측 하단 공유'} 메뉴에서
          ‘다른 브라우저로 열기’를 선택하거나, 현재 브라우저에서 그대로 이용하실 수 있습니다.
        </p>
      )}
    </main>
  );
}
