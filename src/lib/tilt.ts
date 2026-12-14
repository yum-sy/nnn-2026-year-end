import { useSyncExternalStore } from 'react';

/**
 * 기기 기울기 센서 (선택 기능). 지원되지 않거나 권한이 없으면 터치 기반 홀로그램만 동작한다.
 * - Android 등: 별도 권한 없이 사용 가능 → 기본 켜짐
 * - iOS: 사용자 조작 안에서 권한 요청이 필요 → 더보기 메뉴의 스위치로 켠다
 */
type OrientationCtor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
const ctor = (): OrientationCtor | null => (typeof DeviceOrientationEvent === 'undefined' ? null : (DeviceOrientationEvent as OrientationCtor));

/** 터치 기기이면서 센서 이벤트가 있는 경우만 (데스크톱에는 메뉴를 노출하지 않는다) */
export const tiltSupported = () => !!ctor() && navigator.maxTouchPoints > 0;
const needsPermission = () => typeof ctor()?.requestPermission === 'function';

let enabled = tiltSupported() && !needsPermission();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** 반드시 버튼 터치 등 사용자 조작 안에서 호출한다 (iOS 권한 요청 조건). 켜졌는지 반환 */
export async function setTilt(on: boolean): Promise<boolean> {
  if (!on || !tiltSupported()) enabled = false;
  else if (!needsPermission()) enabled = true;
  else {
    try { enabled = (await ctor()!.requestPermission!()) === 'granted'; }
    catch { enabled = false; }
  }
  emit();
  return enabled;
}

export const useTiltEnabled = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => enabled, () => false);

/**
 * 기울기 → 카드 위 좌표(0~1). 처음 읽은 자세를 기준점으로 삼아, 폰을 들고 있는 각도와 무관하게 동작한다.
 * 화면 회전(가로 모드)에서는 축을 바꿔 적용한다.
 */
export function watchTilt(onMove: (px: number, py: number) => void): () => void {
  const RANGE = 22; // 기준 자세에서 ±22° 기울이면 끝까지
  let base: { b: number; g: number } | null = null;
  let frame = 0;
  let last: { px: number; py: number } | null = null;
  const handle = (e: DeviceOrientationEvent) => {
    if (e.beta == null || e.gamma == null) return;
    const angle = (screen.orientation?.angle ?? (window as any).orientation ?? 0) as number;
    let b = e.beta, g = e.gamma;
    if (angle === 90) [b, g] = [-g, b];
    else if (angle === 270 || angle === -90) [b, g] = [g, -b];
    else if (angle === 180) [b, g] = [-b, -g];
    base ??= { b, g };
    // 자세가 크게 바뀌면(폰을 내려놓음·고쳐 잡음) 기준점을 천천히 따라가게 해 한쪽에 고정되지 않게 한다
    base.b += (b - base.b) * 0.02; base.g += (g - base.g) * 0.02;
    const clamp = (v: number) => Math.min(1, Math.max(0, 0.5 + v / (RANGE * 2)));
    last = { px: clamp(g - base.g), py: clamp(b - base.b) };
    frame ||= requestAnimationFrame(() => { frame = 0; if (last) onMove(last.px, last.py); });
  };
  const reset = () => { base = null; };
  window.addEventListener('deviceorientation', handle);
  window.addEventListener('orientationchange', reset);
  return () => {
    window.removeEventListener('deviceorientation', handle);
    window.removeEventListener('orientationchange', reset);
    if (frame) cancelAnimationFrame(frame);
  };
}
