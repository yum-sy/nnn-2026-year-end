export const W = 1200;
export const H = 1800;
export type Ctx = CanvasRenderingContext2D;

export const FONT_EN = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const FONT_KO = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function linear(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: string[]) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
export function radial(ctx: Ctx, x: number, y: number, r: number, stops: [number, string][]) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 자간이 있는 텍스트. ctx.letterSpacing 미지원 브라우저를 위해 글자 단위로 그린다. */
export function spacedWidth(ctx: Ctx, text: string, spacing: number) {
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + spacing;
  return w - spacing;
}
export function spaced(ctx: Ctx, text: string, x: number, y: number, spacing: number, align: 'left' | 'center' | 'right' = 'left') {
  const total = spacedWidth(ctx, text, spacing);
  let cx = align === 'left' ? x : align === 'center' ? x - total / 2 : x - total;
  const prev = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
  ctx.textAlign = prev;
  return total;
}

/** 최대 폭에 맞게 폰트 크기를 줄여 반환 */
export function fitFont(ctx: Ctx, text: string, font: (size: number) => string, size: number, maxW: number, spacing = 0, min = 14) {
  let s = size;
  for (;;) {
    ctx.font = font(s);
    const w = spacing ? spacedWidth(ctx, text, spacing * (s / size)) : ctx.measureText(text).width;
    if (w <= maxW || s <= min) return s;
    s -= 2;
  }
}

/** 한글 포함 줄바꿈: 단어 단위 우선, 넘치면 글자 단위 */
/** fitFont 후에도 넘치면(최소 크기 도달) 말줄임표로 자른다. 긴 별명·스킬명이 옆 요소를 침범하지 않게 한다. */
export function fitLine(ctx: Ctx, text: string, font: (size: number) => string, size: number, maxW: number, spacing = 0, min = 14): [number, string] {
  const s = fitFont(ctx, text, font, size, maxW, spacing, min);
  const sp = spacing * (s / size);
  const width = (t: string) => (sp ? spacedWidth(ctx, t, sp) : ctx.measureText(t).width);
  let t = text;
  if (width(t) > maxW) {
    while (t.length > 1 && width(t.trimEnd() + '…') > maxW) t = t.slice(0, -1);
    t = t.trimEnd() + '…';
  }
  return [s, t];
}

export function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width <= maxW) { line = test; continue; }
      if (line) lines.push(line);
      line = '';
      let chunk = '';
      for (const ch of word) {
        if (ctx.measureText(chunk + ch).width > maxW) { lines.push(chunk); chunk = ch; } else chunk += ch;
      }
      line = chunk;
    }
    lines.push(line);
  }
  return lines;
}

/** 지정 영역에 들어가도록 크기를 줄여가며 문단을 그린다. 반환: 사용한 높이 */
export function paragraph(ctx: Ctx, text: string, x: number, y: number, maxW: number, maxH: number, font: (s: number) => string, size: number, lh = 1.5, min = 20) {
  let s = size, lines: string[] = [];
  for (;;) {
    ctx.font = font(s);
    lines = wrap(ctx, text, maxW);
    if (lines.length * s * lh <= maxH || s <= min) break;
    s -= 1;
  }
  const max = Math.max(1, Math.floor(maxH / (s * lh)));
  if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = lines[max - 1].replace(/.{2}$/, '…'); }
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * s * lh));
  ctx.textBaseline = 'alphabetic';
  return lines.length * s * lh;
}

export function poly(ctx: Ctx, pts: number[][], close = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
}
