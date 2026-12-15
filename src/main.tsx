import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/barlow-condensed/800-italic.css';
import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/500.css';
import '@fontsource/noto-sans-kr/700.css';
import '@fontsource/noto-sans-kr/900.css';
import './styles/global.css';
import { createRoot } from 'react-dom/client';
import App from './App';
import { closesAt, eventPhase, opensAt } from '../shared/eventSchedule';
import { RotateGate } from './components/RotateGate';
import { installGuards } from './lib/guard';
import { installViewport } from './lib/viewport';

installGuards();
installViewport();

const root = createRoot(document.getElementById('root')!);
let timer: ReturnType<typeof setTimeout>;
function refreshEvent() {
  clearTimeout(timer);
  const now = Date.now();
  const phase = eventPhase(now);
  if (phase === 'closed') {
    root.render(<main className="screen landing"><h1>행사가 종료되었습니다.</h1><p>함께해 주셔서 감사합니다.</p></main>);
    return;
  }
  root.render(<><App /><RotateGate /></>);
  const next = phase === 'rehearsal' ? opensAt : closesAt;
  timer = setTimeout(refreshEvent, Math.min(next - now, 2147483647));
}
window.addEventListener('pageshow', refreshEvent);
document.addEventListener('visibilitychange', refreshEvent);
refreshEvent();
