import { useSyncExternalStore } from 'react';

/**
 * 화면 높이와 방향에 관한 브라우저별 차이를 한곳에서 처리한다.
 * - dvh를 모르는 브라우저: 실제로 보이는 높이를 --app-h에 px로 넣는다 (CSS는 dvh를 알면 dvh를 쓴다).
 * - iOS: 키보드가 닫힌 뒤 화면이 위로 밀린 채 남는 경우가 있어 원위치로 되돌린다.
 */
export function installViewport() {
  const root = document.documentElement;
  if (!(typeof CSS !== 'undefined' && CSS.supports?.('height', '100dvh'))) {
    const set = () => root.style.setProperty('--app-h', `${window.innerHeight}px`);
    set();
    window.addEventListener('resize', set);
    window.addEventListener('orientationchange', () => setTimeout(set, 250));
    window.addEventListener('pageshow', set);
  }
  document.addEventListener('focusout', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    setTimeout(() => { if (!(document.activeElement instanceof HTMLInputElement)) window.scrollTo(0, 0); }, 80);
  });
}

/**
 * 폰을 가로로 눕혔는지. 화면 비율이 아니라 기기 방향으로 판단한다
 * (세로 상태에서 키보드가 올라와 화면이 납작해진 경우를 가로로 오인하지 않기 위해).
 * 태블릿·데스크톱은 가로여도 높이가 충분하므로 대상이 아니다.
 */
function landscapePhone(): boolean {
  if (!(navigator.maxTouchPoints > 0)) return false;
  if (Math.min(screen.width, screen.height) >= 600) return false; // 태블릿 이상
  const type = screen.orientation?.type;
  if (type) return type.startsWith('landscape');
  const angle = (window as { orientation?: number }).orientation; // 구형 iOS
  return typeof angle === 'number' ? Math.abs(angle) === 90 : false;
}

const subscribe = (f: () => void) => {
  const later = () => setTimeout(f, 120); // 회전 직후에는 값이 아직 바뀌지 않은 브라우저가 있다
  screen.orientation?.addEventListener?.('change', f);
  window.addEventListener('orientationchange', later);
  window.addEventListener('resize', f);
  return () => {
    screen.orientation?.removeEventListener?.('change', f);
    window.removeEventListener('orientationchange', later);
    window.removeEventListener('resize', f);
  };
};
export const useLandscapePhone = () => useSyncExternalStore(subscribe, landscapePhone, () => false);
