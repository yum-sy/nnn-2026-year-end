import { useLandscapePhone } from '../lib/viewport';

/** 폰을 가로로 눕히면 세로로 돌려 달라고 안내한다. 카드가 세로 2:3이라 가로 배치는 지원하지 않는다. */
export function RotateGate() {
  if (!useLandscapePhone()) return null;
  return (
    <div className="rotate-gate" role="alertdialog" aria-modal="true" aria-label="화면을 세로로 돌려 주세요">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.500" width="10" height="19" rx="2.200" fill="none" stroke="currentColor" strokeWidth="1.600" /><circle cx="12" cy="18.600" r="0.900" fill="currentColor" /></svg>
      <b>ROTATE YOUR PHONE</b>
      <p>화면을 세로로 돌려 주세요.</p>
    </div>
  );
}
