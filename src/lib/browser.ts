/** 인앱 브라우저 감지와 외부 브라우저 연결. 설치 여부는 확실히 알 수 없으므로 항상 대체 경로를 남긴다. */
const ua = navigator.userAgent;
export const isKakao = /KAKAOTALK/i.test(ua);
export const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/i.test(ua);
export const isInApp = isKakao || /NAVER\(inapp|FBAN|FBAV|Instagram|Line\//i.test(ua);

const TRIED = 'nnn26.ext.tried';
const DISMISSED = 'nnn26.ext.dismissed';
const ss = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string) => { try { sessionStorage.setItem(k, '1'); } catch { /* 무시 */ } },
};

/** 외부 브라우저로 넘길 URL. ext=1 표식으로 반복 실행을 막는다. */
function targetUrl() {
  const u = new URL(location.href);
  u.searchParams.set('ext', '1');
  return u.toString();
}
const cameFromRedirect = () => new URLSearchParams(location.search).has('ext');

export function shouldShowGate() {
  return isInApp && !ss.get(DISMISSED);
}
export function dismissGate() { ss.set(DISMISSED); }

/** Android 카카오톡에서만, 세션당 1회 자동으로 Chrome 실행을 시도한다. */
export function autoOpenOnce() {
  if (!isKakao || !isAndroid || cameFromRedirect() || ss.get(TRIED)) return false;
  ss.set(TRIED);
  openInChrome();
  return true;
}

export function openInChrome() {
  const url = targetUrl();
  ss.set(TRIED);
  if (isAndroid) {
    const u = new URL(url);
    // Chrome이 없으면 browser_fallback_url(같은 주소, ext=1)로 돌아와 현재 브라우저에서 계속 이용
    location.href = `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  } else if (isIOS) {
    location.href = url.replace(/^https:\/\//, 'googlechromes://').replace(/^http:\/\//, 'googlechrome://');
  }
}

/** 기기의 기본 외부 브라우저로 열기 (카카오톡 전용 스킴) */
export function openInDefaultBrowser() {
  ss.set(TRIED);
  if (isKakao) location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(targetUrl())}`;
}
export const canOpenDefault = isKakao;
export const canOpenChrome = isAndroid || isIOS;
