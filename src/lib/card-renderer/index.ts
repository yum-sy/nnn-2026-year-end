/**
 * 카드 렌더러 — 화면 표시와 다운로드가 같은 Canvas 결과물을 쓴다.
 * AI는 선수 화보만 생성하고 프레임·텍스트·능력치는 모두 여기서 합성한다.
 */
import type { Card } from '../../model';
import logoUrl from '../../assets/logo-white.png';
import { drawBack, drawFront } from './faces';
import { FONT_EN, FONT_KO, H, W, hash, rr } from './util';

export { W as CARD_W, H as CARD_H };
export type Side = 'front' | 'back';

const imgCache = new Map<string, Promise<HTMLImageElement>>();
const CACHE_MAX = 5; // 디코딩된 화보는 메모리가 크므로 최근 몇 장만 유지 (모바일 메모리)

/**
 * 이미지 로드. key가 있으면 URL 대신 key로 캐시한다.
 * 선수 화보의 서명 URL은 5분 뒤 만료되고 조회할 때마다 바뀌므로 card.id 를 key로 쓴다.
 */
export function loadImage(url: string, key = url): Promise<HTMLImageElement> {
  let p = imgCache.get(key);
  if (p) { imgCache.delete(key); imgCache.set(key, p); return p; }
  p = new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) img.crossOrigin = 'anonymous'; // src 지정 전에 설정 (Canvas 오염 방지)
    img.decoding = 'async';
    img.onload = () => res(img);
    img.onerror = () => { imgCache.delete(key); rej(new Error('IMAGE_LOAD_FAILED')); };
    img.src = url;
  });
  imgCache.set(key, p);
  if (key !== url) for (const k of imgCache.keys()) { if (imgCache.size <= CACHE_MAX + 4) break; if (k.startsWith('card:')) imgCache.delete(k); }
  return p;
}

let baseFonts: Promise<unknown> | null = null;
/** Canvas는 폰트가 로드되기 전에 그리면 대체 폰트로 굳어버리므로 사용 글자를 미리 로드한다. */
export async function ensureFonts(text = '') {
  if (!document.fonts?.load) return;
  const sample = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 /#•·,.-';
  baseFonts ??= Promise.all([
    ...[500, 600, 700, 800].map((w) => document.fonts.load(`${w} 40px ${FONT_EN}`, sample)),
    document.fonts.load(`italic 800 40px ${FONT_EN}`, '0123456789#'),
  ]);
  const ko = text + '년같은코트에서함께해주셔서감사합니다';
  const timeout = new Promise((r) => setTimeout(r, 5000));
  await Promise.race([
    Promise.all([baseFonts, ...[400, 500, 900].map((w) => document.fonts.load(`${w} 40px ${FONT_KO}`, ko))]).catch(() => undefined),
    timeout,
  ]);
}

export function cardText(card: Card) {
  const p = card.player;
  return [p.nameKo, p.bio, p.scoutingNote ?? '', p.comparisonPlayer ?? '', '컴페리즌', ...p.skills.map((s) => s.description)].join('');
}

export async function renderCard(card: Card, side: Side, scale = 1): Promise<HTMLCanvasElement> {
  const [logo, img] = await Promise.all([
    loadImage(logoUrl).catch(() => null),
    side === 'front' ? loadImage(card.imageUrl, `card:${card.id}`).catch(() => null) : Promise.resolve(null),
    ensureFonts(cardText(card)),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  rr(ctx, 0, 0, W, H, 54);
  ctx.clip();
  // 화보를 못 불러왔으면(서명 URL 만료 등) 표시해 두고 호출 측이 재조회하게 한다
  canvas.dataset.portrait = side === 'front' && !img ? 'missing' : 'ok';
  if (side === 'front') {
    // 두 방식 모두 인물을 오려 카드 배경·이펙트 위에 올린다 (AI 화보는 유니폼을 그대로 두고 오리기만 한다)
    const portrait = img ? await import('./portrait') : null;
    const subject = !img || !portrait ? null : card.imageMode === 'ORIGINAL'
      ? await portrait.uniformPortrait(card.id, img, card.player.jerseyNumber ?? '', (hash(card.id) & 1) === 1)
      : await portrait.cutoutPortrait(card.id, img);
    drawFront(ctx, card, subject ?? img, logo, scale);
  }
  else drawBack(ctx, card, logo);
  return canvas;
}
