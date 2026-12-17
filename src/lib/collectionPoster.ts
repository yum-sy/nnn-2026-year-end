import type { Collection as Col } from '../model';
import { CARD_H, CARD_W, loadImage, renderCard, type Side } from './card-renderer';
import { assertPortrait, type SaveKind } from './download';
import logoGold from '../assets/logo-gold.png';

export function publicCards(col: Col) {
  return col.slots.flatMap(slot => slot.card ? [slot.card] : []);
}

export async function collectionBlob(col: Col, kind: SaveKind = 'front'): Promise<Blob> {
  const cards = publicCards(col);
  if (!cards.length) throw new Error('EMPTY_COLLECTION');
  const s = kind === 'both' ? 0.36 : 0.5, cw = CARD_W * s, ch = CARD_H * s, gap = 28, head = 230, pad = 50;
  const cols = [5, 6, 7].find(k => cards.length % k === 0) ?? Math.min(5, cards.length);
  const rows = Math.ceil(cards.length / cols);
  const sides: Side[] = kind === 'both' ? ['front', 'back'] : [kind];
  const blockHeight = ch * sides.length + (sides.length - 1) * 8;
  const out = document.createElement('canvas');
  out.width = pad * 2 + cols * cw + (cols - 1) * gap; out.height = head + rows * blockHeight + (rows - 1) * gap + pad;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#08090D'; ctx.fillRect(0, 0, out.width, out.height);
  const g = ctx.createRadialGradient(out.width / 2, 0, 0, out.width / 2, 0, out.width * 0.7);
  g.addColorStop(0, 'rgba(212,175,55,.28)'); g.addColorStop(1, 'rgba(212,175,55,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, out.width, out.height);
  const logo = await loadImage(logoGold).catch(() => null);
  if (logo) ctx.drawImage(logo, pad, 46, 170, 170 * (logo.naturalHeight / logo.naturalWidth));
  ctx.fillStyle = '#F6E6B4'; ctx.textBaseline = 'alphabetic';
  ctx.font = '800 84px "Barlow Condensed", sans-serif'; ctx.fillText('NNN 2026 YEAR-END COLLECTION', pad + 210, 118);
  ctx.fillStyle = '#C8D1DC'; ctx.font = '600 38px "Barlow Condensed", sans-serif';
  ctx.fillText(`${cards.length} PLAYERS  ·  EVERY PLAYER, A LEGEND.`, pad + 212, 174);
  for (const [i, card] of cards.entries()) {
    const row = Math.floor(i / cols);
    const rowCount = Math.min(cols, cards.length - row * cols);
    const x = pad + ((cols - rowCount) / 2 + i % cols) * (cw + gap);
    const y = head + row * (blockHeight + gap);
    for (const [j, side] of sides.entries()) {
      const c = await renderCard(card, side, s);
      try { assertPortrait(c); } catch (e) { out.width = out.height = 0; throw e; }
      ctx.drawImage(c, x, y + j * (ch + 8)); c.width = c.height = 0;
    }
  }
  const blob = await new Promise<Blob>((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('EXPORT'))), 'image/png'));
  out.width = out.height = 0;
  return blob;
}

