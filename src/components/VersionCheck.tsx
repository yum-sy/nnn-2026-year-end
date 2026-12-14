import { useCallback, useEffect, useRef, useState } from 'react';

const current: string = import.meta.env.VITE_BUILD_VERSION;

export function VersionCheck() {
  const [latest, setLatest] = useState('');
  const [status, setStatus] = useState('');
  const pending = useRef(false);
  const showResult = useRef(false);
  const check = useCallback(async (manual = false) => {
    if (manual) { showResult.current = true; setStatus('확인 중…'); }
    if (pending.current) return;
    pending.current = true;
    try {
      const url = new URL(import.meta.env.BASE_URL + 'version.json', location.origin);
      url.searchParams.set('check', String(Date.now()));
      const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw Error();
      const { version } = await response.json();
      if (typeof version !== 'string' || !version) throw Error();
      setLatest(version);
      setStatus(version !== current ? '새 버전이 있습니다.' : showResult.current ? '최신 버전입니다.' : '');
    } catch {
      setStatus('버전을 확인하지 못했습니다. 다시 시도해 주세요.');
    } finally { pending.current = false; showResult.current = false; }
  }, []);
  useEffect(() => {
    const whenVisible = () => { if (!document.hidden) void check(); };
    whenVisible();
    const timer = window.setInterval(whenVisible, 60_000);
    document.addEventListener('visibilitychange', whenVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', whenVisible); };
  }, [check]);
  function update() {
    const url = new URL(location.href);
    url.searchParams.set('release', latest);
    url.searchParams.set('refresh', String(Date.now()));
    location.replace(url.href);
  }
  const available = !!latest && latest !== current;
  return <div className="version-check">
    <span>버전 {current}</span>
    <button type="button" onClick={available ? update : () => void check(true)}>
      {available ? '최신 버전으로 업데이트' : '업데이트 확인'}
    </button>
    <span role="status">{status}</span>
  </div>;
}
