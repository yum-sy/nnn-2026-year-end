import { useState, type FormEvent } from 'react';
import { eventPhase } from '../../shared/eventSchedule';
import { Logo, Pack, Spinner } from '../components/ui';
import { Particles } from '../lib/animations/Particles';

interface Props { onLogin: (name: string) => Promise<string | null>; onCollection: () => void }

export default function Landing({ onLogin, onCollection }: Props) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true); setError(null);
    const err = await onLogin(n);
    if (err) { setError(err); setBusy(false); }
  };
  return (
    <main className="screen landing">
      <div className="rays" aria-hidden="true" />
      <Particles count={26} />
      <div className="landing-inner fit">
        <button type="button" className="landing-logo" aria-label="팀 로고 · 최신 화면 열기" onClick={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('release');
          url.searchParams.set('refresh', String(Date.now()));
          window.location.replace(url.href);
        }}>
          <Logo />
        </button>
        <div className="hero-pack"><Pack /></div>
        <h1 className="landing-title">
          <span className="t1">NNN 2026</span>
          <span className="t2">YEAR-END COLLECTION</span>
        </h1>
        <p className="slogan">{eventPhase(Date.now()) === 'rehearsal' ? '리허설 운영 중 · 오늘 18시 공식 오픈' : 'EVERY PLAYER, A LEGEND.'}</p>
        <form className="stack" onSubmit={submit} noValidate>
          <label className="sr-only" htmlFor="player-name">선수 이름</label>
          <input
            id="player-name" className="input" type="text" inputMode="text" placeholder="이름을 입력하세요" value={name}
            onChange={(e) => { setName(e.target.value); setError(null); }}
            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" maxLength={20}
            aria-invalid={!!error} aria-describedby={error ? 'name-error' : undefined}
          />
          {error && <p id="name-error" className="field-error" role="alert">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={!name.trim() || busy}>{busy ? <Spinner /> : '카드 만들기'}</button>
          <button className="btn btn-ghost" type="button" onClick={onCollection}>팀 컬렉션</button>
        </form>
      </div>
    </main>
  );
}
