import type { Card } from '../model';
import { isInApp, isIOS } from './browser';
import { CARD_H, CARD_W, renderCard } from './card-renderer';

export type SaveKind = 'front' | 'back' | 'both';
export type SaveResult = 'shared' | 'downloaded' | 'preview' | 'cancelled';

const toPng = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('EXPORT_FAILED'))), 'image/png'));

export function fileName(card: Card, kind: SaveKind) {
  const tail = card.serial.replace(/[^A-Za-z0-9]/g, '').slice(-6);
  const side = kind === 'front' ? 'FRONT' : kind === 'back' ? 'BACK' : 'FULL';
  return `NNN2026_${card.player.nameKo}_${card.condition}_${side}_${tail}.png`;
}

/** 다운로드용 PNG. 화면과 같은 렌더러를 1200×1800 원본 해상도로 사용한다. */
export async function cardBlob(card: Card, kind: SaveKind): Promise<Blob> {
  if (kind !== 'both') {
    const c = await renderCard(card, kind, 1);
    const b = await toPng(c);
    c.width = c.height = 0;
    return b;
  }
  const gap = 60, pad = 60;
  const out = document.createElement('canvas');
  out.width = CARD_W * 2 + gap + pad * 2; out.height = CARD_H + pad * 2;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#08090D'; ctx.fillRect(0, 0, out.width, out.height);
  for (const [i, side] of (['front', 'back'] as const).entries()) {
    const c = await renderCard(card, side, 1);
    ctx.drawImage(c, pad + i * (CARD_W + gap), pad);
    c.width = c.height = 0;
  }
  const b = await toPng(out);
  out.width = out.height = 0;
  return b;
}

/**
 * 저장 경로: (모바일) 공유 시트 → (일반) 파일 다운로드 → (불가 시) 이미지 미리보기 후 길게 눌러 저장.
 * 'preview'가 반환되면 호출 측에서 이미지를 화면에 띄운다.
 */
export async function saveBlob(blob: Blob, name: string): Promise<SaveResult> {
  const file = new File([blob], name, { type: 'image/png' });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      // 공유 실패 → 아래 경로로 진행
    }
  }
  if (isInApp || isIOS) return 'preview'; // blob 다운로드가 막히거나 불안정한 환경
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return 'downloaded';
  } catch {
    return 'preview';
  }
}
