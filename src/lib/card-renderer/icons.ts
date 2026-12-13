import type { Ctx } from './util.ts';

// 24x24 뷰박스 기준의 자체 제작 아이콘 패스
const PATHS: Record<string, string> = {
  basketball: 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20zM11.2 2.5h1.6v19h-1.6zM2.5 11.2h19v1.6h-19zM5.2 4.6c3 3.2 3 11.6 0 14.8l1.1 1c3.6-4 3.6-12.8 0-16.8zM18.8 4.6c-3 3.2-3 11.6 0 14.8l-1.1 1c-3.6-4-3.6-12.8 0-16.8z',
  target: 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20zm0 3a7 7 0 1 1 0 14a7 7 0 0 1 0-14zm0 3a4 4 0 1 0 0 8a4 4 0 0 0 0-8zm0 2.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3z',
  flame: 'M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500c0 2 1 3 2 3c1.500-2-.500-5 1-9.500zM12 21.500a2.500 2.500 0 0 0 2.500-2.500c0-1.500-1.500-2-2.500-4c-1 2-2.500 2.500-2.500 4a2.500 2.500 0 0 0 2.500 2.500z',
  bolt: 'M13.500 2L4.500 13.500h5.500L8.500 22l10-12.500h-6z',
  shield: 'M12 2l8 3v6c0 5.500-3.500 9.500-8 11c-4.500-1.500-8-5.500-8-11V5zm0 3.200L7 7v4c0 3.800 2.200 6.600 5 7.800z',
  eye: 'M12 5c5 0 8.500 4 10 7c-1.500 3-5 7-10 7S3.500 15 2 12c1.500-3 5-7 10-7zm0 3a4 4 0 1 0 0 8a4 4 0 0 0 0-8zm0 2a2 2 0 1 1 0 4a2 2 0 0 1 0-4z',
  crown: 'M3 7l4.500 4L12 4l4.500 7L21 7l-2 11H5zM5 19.500h14V21H5z',
  cheers: 'M4 3h7l-.800 8.500a2.700 2.700 0 0 1-2 2.400V19h2v2H5v-2h2v-5.100a2.700 2.700 0 0 1-2.200-2.400zM13 6h7l-.800 7.500a2.700 2.700 0 0 1-2 2.400V19h2v2h-5.400v-2h1.600v-3.100a2.700 2.700 0 0 1-2.200-2.400z',
  clock: 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20zm0 2.500a7.500 7.500 0 1 1 0 15a7.500 7.500 0 0 1 0-15zM11 6.500h2V12l3.500 2.500l-1.200 1.600L11 13z',
  heart: 'M12 21C6 16.500 2.500 13 2.500 8.800A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9.500 2.300C21.500 13 18 16.500 12 21z',
  rocket: 'M12 2c3.500 2.500 5 6 5 10l2.500 3.500V19l-4-1.500h-7L4.500 19v-3.500L7 12c0-4 1.500-7.500 5-10zm0 5.500a2 2 0 1 0 0 4a2 2 0 0 0 0-4zM10 19h4l-2 3z',
  brain: 'M9 3a3.500 3.500 0 0 0-3.500 3.500A3.500 3.500 0 0 0 3 10a3.500 3.500 0 0 0 1.500 2.900A3.500 3.500 0 0 0 7.500 18.500A3 3 0 0 0 11 21V4.500A2.500 2.500 0 0 0 9 3zm6 0a2.500 2.500 0 0 0-2 1.500V21a3 3 0 0 0 3.500-2.500a3.500 3.500 0 0 0 3-5.600A3.500 3.500 0 0 0 21 10a3.500 3.500 0 0 0-2.500-3.500A3.500 3.500 0 0 0 15 3z',
  lock: 'M12 2a5 5 0 0 0-5 5v3H5v11h14V10h-2V7a5 5 0 0 0-5-5zm0 2.500A2.500 2.500 0 0 1 14.500 7v3h-5V7A2.500 2.500 0 0 1 12 4.500zM11 14h2v4h-2z',
  hand: 'M8 11V4.500a1.500 1.500 0 0 1 3 0V10h.500V3.500a1.500 1.500 0 0 1 3 0V10h.500V5a1.500 1.500 0 0 1 3 0v9.500c0 4-2.500 7.500-6.500 7.500c-3 0-4.700-1.500-6-3.800L3 13.500a1.600 1.600 0 0 1 2.700-1.600z',
  star: 'M12 2l3 6.600l7 .800l-5.200 4.800l1.500 7L12 17.600L5.700 21.200l1.500-7L2 9.400l7-.800z',
  mic: 'M12 2a3.500 3.500 0 0 0-3.500 3.500v6a3.500 3.500 0 0 0 7 0v-6A3.500 3.500 0 0 0 12 2zM5.500 11h2a4.500 4.500 0 0 0 9 0h2a6.500 6.500 0 0 1-5.500 6.400V20h3v2H8v-2h3v-2.600A6.500 6.500 0 0 1 5.500 11z',
  wall: 'M2 4h9v4.500H2zm11 0h9v4.500h-9zM2 10h4.500v4.500H2zm6.500 0h7v4.500h-7zm9 0H22v4.500h-4.500zM2 16h9v4.500H2zm11 0h9v4.500h-9z',
};

/** 선수 DB의 iconId로 쓸 수 있는 확정 목록 (Google Sheets 드롭다운용) */
export const ICON_IDS = Object.keys(PATHS);
const ALIAS: Record<string, string> = { humor: 'cheers', party: 'cheers', beer: 'cheers', fire: 'flame', lightning: 'bolt', thunder: 'bolt', defense: 'shield', vision: 'eye', king: 'crown', time: 'clock', love: 'heart', shooter: 'target', shooting: 'target', ball: 'basketball' };

/** iconId는 자유 입력값이므로 대소문자·별칭을 흡수하고, 모르는 값은 스킬 종류별 기본 아이콘으로 대체한다. */
export function resolveIcon(icon: string, kind?: 'BASKETBALL' | 'HUMOR') {
  const id = (icon ?? '').toLowerCase().replace(/[_\s]/g, '-');
  if (PATHS[id]) return id;
  if (ALIAS[id]) return ALIAS[id];
  return kind === 'HUMOR' ? 'cheers' : 'basketball';
}

export function drawIcon(ctx: Ctx, icon: string, cx: number, cy: number, size: number, fill: string | CanvasGradient, kind?: 'BASKETBALL' | 'HUMOR') {
  const p = new Path2D(PATHS[resolveIcon(icon, kind)]);
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = fill;
  ctx.fill(p, 'evenodd');
  ctx.restore();
}
