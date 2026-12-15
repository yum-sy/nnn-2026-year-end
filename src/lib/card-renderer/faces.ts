import type { Card } from '../../model';
import { CONDITION_LABEL, MAIN_STATS } from '../../model';
import { drawCondition, drawEffect, PHOTO_H } from './effects';
import { drawFrameBase, drawFrameOrnaments, drawStaticFoil, framePath } from './frames';
import { drawIcon } from './icons';
import { CONDITIONS, FRAMES, type ConditionSpec } from './theme';
import { type Ctx, FONT_EN, FONT_KO, H, W, fitFont, fitLine, hash, linear, paragraph, poly, radial, rgba, rr, spaced, spacedWidth } from './util';

const en = (w: number | string) => (s: number) => `${w} ${s}px ${FONT_EN}`;
const ko = (w: number) => (s: number) => `${w} ${s}px ${FONT_KO}`;
const metalV = (ctx: Ctx, c: ConditionSpec, y0: number, y1: number) => linear(ctx, 0, y0, 0, y1, [c.metal[2], c.metal[1], c.metal[2], c.metal[1], c.metal[0]]);
const metalH = (ctx: Ctx, c: ConditionSpec, x0: number, x1: number) => linear(ctx, x0, 0, x1, 0, [c.metal[0], c.metal[1], c.metal[2], c.metal[1], c.metal[0]]);

const comparisonNames: Record<string, string> = {
  '스코티 피펜': 'Scottie Pippen', '에런 고든': 'Aaron Gordon', '드웨인 웨이드': 'Dwyane Wade',
  '조엘 엠비드': 'Joel Embiid', '폴 조지': 'Paul George', '토니 앨런': 'Tony Allen',
  '카일 라우리': 'Kyle Lowry', '카일 코버': 'Kyle Korver', '트리스탄 톰슨': 'Tristan Thompson',
  'CJ 맥컬럼': 'CJ McCollum', '마크 가솔': 'Marc Gasol', '숀 매리언': 'Shawn Marion',
  '루카 돈치치': 'Luka Dončić', '클라이드 드렉슬러': 'Clyde Drexler', '앤서니 에드워즈': 'Anthony Edwards',
  '션 리빙스턴': 'Shaun Livingston', '더마 드로잔': 'DeMar DeRozan', '마누 지노빌리': 'Manu Ginóbili',
  '찰스 바클리': 'Charles Barkley', '마이크 밀러': 'Mike Miller', '고든 헤이워드': 'Gordon Hayward',
};

function drawComparisonNames(ctx: Ctx, name: string, x: number, centerY: number, width: number, size: number) {
  const english = comparisonNames[name.trim()];
  const [fontSize, label] = fitLine(ctx, name, ko(700), size, width, 0, 20);
  ctx.font = ko(700)(fontSize); ctx.fillStyle = '#fff';
  ctx.fillText(label, x, centerY + (english ? 0 : fontSize * 0.34));
  if (english) {
    const [subSize, sub] = fitLine(ctx, english, en(500), Math.round(size * 0.74), width);
    ctx.font = en(500)(subSize); ctx.fillStyle = 'rgba(255,255,255,.82)';
    ctx.fillText(sub, x, centerY + subSize + 5);
  }
}

function shadow(ctx: Ctx, blur = 12, color = 'rgba(0,0,0,.85)', oy = 3) { ctx.shadowColor = color; ctx.shadowBlur = blur; ctx.shadowOffsetY = oy; }
function noShadow(ctx: Ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }

function cover(ctx: Ctx, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number, focusY = 0.12) {
  const iw = (img as HTMLImageElement).naturalWidth || img.width, ih = (img as HTMLImageElement).naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) * focusY, sw, sh, x, y, w, h);
}

function pill(ctx: Ctx, c: ConditionSpec, label: string, x: number, y: number, h: number, align: 'left' | 'right' = 'left') {
  const size = Math.round(h * 0.6), sp = h * 0.1;
  ctx.font = en(800)(size);
  const tw = spacedWidth(ctx, label, sp), w = tw + h * 0.9, x0 = align === 'left' ? x : x - w;
  rr(ctx, x0, y, w, h, 8);
  shadow(ctx, 10); ctx.fillStyle = metalH(ctx, c, x0, x0 + w); ctx.fill(); noShadow(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = c.ink; spaced(ctx, label, x0 + w / 2, y + h * 0.71, sp, 'center');
  return w;
}

export function drawFront(ctx: Ctx, card: Card, img: HTMLImageElement | ImageBitmap | null, logo: HTMLImageElement | null, scale: number) {
  const f = FRAMES[card.frame] ?? FRAMES.PG_SAPPHIRE, c = CONDITIONS[card.condition] ?? CONDITIONS.PRIME, p = card.player;
  const seed = hash(card.serial + card.id);
  drawFrameBase(ctx, f, c);
  drawStaticFoil(ctx, c);

  // ── 선수 이미지 레이어 (컨디션·특수효과 포함, 아래로 페이드)
  const layer = document.createElement('canvas');
  layer.width = Math.round(W * scale); layer.height = Math.round(PHOTO_H * scale);
  const lx = layer.getContext('2d')!;
  lx.scale(scale, scale);
  if (img && !(typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap)) {
    cover(lx, img, 0, 0, W, PHOTO_H);
  }
  else { lx.fillStyle = radial(lx, W / 2, 500, 900, [[0, f.dark], [1, f.deep]]); lx.fillRect(0, 0, W, PHOTO_H); }
  lx.fillStyle = radial(lx, 130, 240, 460, [[0, 'rgba(0,0,0,.62)'], [1, 'rgba(0,0,0,0)']]); lx.fillRect(0, 0, W, PHOTO_H);
  lx.fillStyle = radial(lx, W - 150, 180, 340, [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]); lx.fillRect(0, 0, W, PHOTO_H);
  drawCondition(lx, c, seed);
  drawEffect(lx, p.effect, seed);
  const cutout = typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap ? img : null;
  if (cutout && card.imageMode !== 'AI') cover(lx, cutout, 0, 0, W, PHOTO_H);
  lx.globalCompositeOperation = 'destination-in';
  lx.fillStyle = linear(lx, 0, 1040, 0, PHOTO_H, ['rgba(0,0,0,1)', 'rgba(0,0,0,.84)', 'rgba(0,0,0,.36)', 'rgba(0,0,0,0)']);
  lx.fillRect(0, 0, W, PHOTO_H);
  ctx.save();
  framePath(ctx, f.family); ctx.clip();
  ctx.drawImage(layer, 0, 0, W, PHOTO_H);
  ctx.fillStyle = linear(ctx, 0, 1000, 0, 1300, [rgba(f.primary, 0), rgba(f.primary, 0.16), rgba(f.primary, 0)]);
  ctx.fillRect(0, 1000, W, 300);
  // Fade the backdrop, keeping hands and forearms opaque down to the portrait boundary.
  if (cutout && card.imageMode === 'AI') cover(ctx, cutout, 0, 0, W, PHOTO_H);
  ctx.restore();
  layer.width = layer.height = 0; // 모바일 메모리 즉시 반환

  // ── 하단 정보 패널
  const L = 84, R = W - 84, cx = W / 2;
  ctx.fillStyle = metalH(ctx, c, L, R);
  ctx.fillRect(L, 1195, cx - 236 - L, 2); ctx.fillRect(cx + 236, 1195, R - cx - 236, 2);
  poly(ctx, [[cx - 214, 1168], [cx + 214, 1168], [cx + 188, 1224], [cx - 188, 1224]]);
  shadow(ctx, 16, rgba(c.glow, 0.6), 0); ctx.fillStyle = metalH(ctx, c, cx - 214, cx + 214); ctx.fill(); noShadow(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.font = en(800)(36); ctx.fillStyle = c.ink; spaced(ctx, 'LEGENDARY', cx, 1209, 12, 'center');

  const num = p.jerseyNumber ? `#${p.jerseyNumber}` : '';
  let numW = 0;
  if (num) {
    ctx.font = `italic 800 116px ${FONT_EN}`; ctx.textAlign = 'right';
    numW = ctx.measureText(num).width + 30;
    shadow(ctx); ctx.fillStyle = metalV(ctx, c, 1276, 1366); ctx.fillText(num, R + 4, 1366); noShadow(ctx);
    ctx.textAlign = 'left';
  }
  const ns = fitFont(ctx, p.nameKo, ko(900), 102, R - L - numW, 0, 40);
  ctx.font = ko(900)(ns);
  shadow(ctx); ctx.fillStyle = linear(ctx, 0, 1276, 0, 1366, ['#ffffff', '#ffffff', c.soft]); ctx.fillText(p.nameKo, L - 4, 1360); noShadow(ctx); // 별명은 카드에 표시하지 않는다(팀장 결정)

  // 대표 능력치 6개
  ctx.fillStyle = metalH(ctx, c, L, R); ctx.fillRect(L, 1416, R - L, 2); ctx.fillRect(L, 1562, R - L, 2);
  const cw = (R - L) / 6;
  MAIN_STATS.forEach((m, i) => {
    const x = L + cw * (i + 0.5);
    if (i) { ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(L + cw * i, 1434, 1.5, 112); }
    ctx.textAlign = 'center';
    ctx.font = en(800)(88); ctx.fillStyle = '#fff'; shadow(ctx, 8); ctx.fillText((['B+', 'A', 'A+', 'S', 'S+'][[83,89,92,98].filter(cut => card.stats[m.key] >= cut).length]), x, 1504); noShadow(ctx);
    ctx.font = en(600)(30); ctx.fillStyle = c.soft; spaced(ctx, m.key, x + 2, 1543, 5, 'center');
    ctx.textAlign = 'left';
  });

  // 시그니처 스킬 2개
  p.skills.filter(skill => skill.kind === 'BASKETBALL').slice(0, 1).forEach((sk, i) => {
    // 컴패리즌이 없으면 스킬 칸이 한 줄을 다 쓴다 (반쪽만 차고 옆이 비어 보이지 않게)
    const x = i ? cx + 10 : L, w = p.comparisonPlayer ? cx - 10 - L : R - L, y = 1582, h = 74;
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fill();
    ctx.strokeStyle = rgba(f.primary, 0.65); ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 39, y + h / 2, 27, 0, Math.PI * 2);
    ctx.fillStyle = linear(ctx, x + 12, y, x + 66, y + h, [c.metal[2], c.metal[1], c.metal[0]]); ctx.fill();
    drawIcon(ctx, sk.icon, x + 39, y + h / 2, 34, c.ink, sk.kind);
    const [s, skName] = fitLine(ctx, sk.name, en(700), 36, w - 96, 2, 22);
    ctx.font = en(700)(s); ctx.fillStyle = '#fff'; spaced(ctx, skName, x + 80, y + h / 2 + s * 0.34, 2 * (s / 36));
  });

  if (p.comparisonPlayer) { // 왼쪽 스킬 칸과 같은 모양의 칸
    const alone = !p.skills.some(skill => skill.kind === 'BASKETBALL'); // 스킬이 없으면 이 칸이 한 줄을 다 쓴다
    const x = alone ? L : cx + 10, w = R - x, y = 1582, h = 74;
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fill();
    ctx.strokeStyle = rgba(f.primary, 0.65); ctx.lineWidth = 2; ctx.stroke();
    const [size, label] = fitLine(ctx, `컴페리즌: ${p.comparisonPlayer}`, ko(700), 32, w - 40, 0, 20);
    ctx.font = ko(700)(size); ctx.fillStyle = '#fff';
    ctx.fillText(label, x + 20, y + h / 2 + size * 0.34);
  }

  // 시즌·한정판·고유번호
  const foot = `2026 YEAR-END EDITION  •  LIMITED EDITION  •  ${card.serial}`;
  const fs = fitFont(ctx, foot, en(600), 23, 880, 4, 14);
  ctx.font = en(600)(fs); ctx.fillStyle = rgba(c.metal[2], 0.85); spaced(ctx, foot, cx, 1702, 4 * (fs / 23), 'center');

  drawFrameOrnaments(ctx, f, c);

  // ── 상단: OVR / 포지션 / 컨디션 / 로고
  ctx.font = `italic 800 190px ${FONT_EN}`;
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = 10;
  shadow(ctx, 22, rgba(c.glow, 0.7), 0); ctx.strokeText(String(card.overall), 84, 266); noShadow(ctx);
  ctx.fillStyle = metalV(ctx, c, 130, 270); ctx.fillText(String(card.overall), 84, 266);
  ctx.font = en(700)(38); ctx.fillStyle = c.soft; shadow(ctx, 8); spaced(ctx, 'OVR', 96, 310, 12);
  ctx.fillStyle = metalH(ctx, c, 94, 264); ctx.fillRect(94, 326, 170, 3);
  ctx.font = en(700)(62); ctx.fillStyle = '#fff'; ctx.fillText(p.positions.join(' / '), 94, 390); noShadow(ctx);
  pill(ctx, c, CONDITION_LABEL[card.condition], 94, 412, 54);
  if (logo) { shadow(ctx, 14, 'rgba(0,0,0,.9)', 2); ctx.drawImage(logo, W - 96 - 188, 116, 188, 188 * (logo.naturalHeight / logo.naturalWidth)); noShadow(ctx); }

}

export function drawBack(ctx: Ctx, card: Card, logo: HTMLImageElement | null) {
  const f = FRAMES[card.frame] ?? FRAMES.PG_SAPPHIRE, c = CONDITIONS[card.condition] ?? CONDITIONS.PRIME, p = card.player;
  drawFrameBase(ctx, f, c);
  const L = 100, R = W - 100, cx = W / 2;
  const rule = (y: number) => { ctx.fillStyle = metalH(ctx, c, L, R); ctx.globalAlpha = 0.7; ctx.fillRect(L, y, R - L, 2); ctx.globalAlpha = 1; };
  const title = (t: string, x: number, y: number) => { ctx.font = en(700)(26); ctx.fillStyle = c.metal[2]; spaced(ctx, t, x, y, 8); };

  // 헤더
  if (logo) ctx.drawImage(logo, L, 118, 150, 150 * (logo.naturalHeight / logo.naturalWidth));
  ctx.font = `italic 800 104px ${FONT_EN}`; ctx.textAlign = 'right';
  ctx.fillStyle = metalV(ctx, c, 120, 204); ctx.fillText(String(card.overall), R + 6, 204);
  ctx.textAlign = 'left';
  ctx.font = en(700)(22); ctx.fillStyle = c.soft; spaced(ctx, 'OVR · LEGENDARY', R, 236, 4, 'right');
  const sideW = spacedWidth(ctx, 'OVR · LEGENDARY', 4) + 28; // 오른쪽 OVR 블록 폭: 별명·메타 줄이 침범하지 않게 한다
  pill(ctx, c, CONDITION_LABEL[card.condition], R, 250, 38, 'right');
  const hx = L + 176, hw = R - 190 - hx;
  const ns = fitFont(ctx, p.nameKo, ko(900), 70, hw, 0, 34);
  ctx.font = ko(900)(ns); ctx.fillStyle = '#fff'; ctx.fillText(p.nameKo, hx, 200);
  const subW = R - sideW - hx;
  const meta = [p.positions.join(' / '), p.nameEn, p.jerseyNumber ? `#${p.jerseyNumber}` : null].filter(Boolean).join('  •  ');
  const [ms, metaText] = fitLine(ctx, meta, en(600), 28, subW, 2, 20);
  ctx.font = en(600)(ms); ctx.fillStyle = 'rgba(255,255,255,.78)'; spaced(ctx, metaText, hx, 256, 2 * (ms / 28));
  rule(306);

  // 선수 소개
  title('SCOUTING REPORT', L, 350);
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  const bioH = paragraph(ctx, p.bio, L, 372, R - L, p.scoutingNote ? 145 : 214, ko(400), 33, 1.55, 22);
  if (p.scoutingNote) { // 소개 글 바로 아래에 강조색 한 줄 인용으로 붙인다
    const ny = 372 + bioH + 14;
    ctx.fillStyle = f.secondary;
    const noteH = paragraph(ctx, p.scoutingNote, L + 20, ny, R - L - 20, Math.max(34, 594 - ny), ko(500), 27, 1.3, 18);
    ctx.fillRect(L, ny + 3, 5, noteH - 8);
  }
  rule(606);

  // 레이더 차트
  title('ATTRIBUTES', L, 650);
  const rx = L + 232, ry = 852, rad = 138;
  const pt = (i: number, k: number) => { const a = -Math.PI / 2 + (i * Math.PI) / 3; return [rx + Math.cos(a) * rad * k, ry + Math.sin(a) * rad * k]; };
  for (const k of [1, 0.75, 0.5, 0.25]) { poly(ctx, MAIN_STATS.map((_, i) => pt(i, k))); ctx.strokeStyle = `rgba(255,255,255,${k === 1 ? 0.4 : 0.14})`; ctx.lineWidth = k === 1 ? 2 : 1.5; ctx.stroke(); }
  MAIN_STATS.forEach((_, i) => { poly(ctx, [[rx, ry], pt(i, 1)], false); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.stroke(); });
  const vals = MAIN_STATS.map((m) => Math.max(0.22, Math.min(1, ((card.stats[m.key] ?? 90) - 68) / 31)) /* 68~99 구간을 펼쳐 선수별 차이가 보이게 한다 */);
  poly(ctx, vals.map((v, i) => pt(i, v)));
  ctx.fillStyle = rgba(f.primary, 0.42); ctx.fill();
  ctx.shadowColor = f.primary; ctx.shadowBlur = 18; ctx.strokeStyle = f.secondary; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke(); ctx.shadowBlur = 0;
  MAIN_STATS.forEach((m, i) => {
    const [x, y] = pt(i, vals[i]); ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    const [lx, ly] = pt(i, 1.33);
    ctx.textAlign = 'center';
    ctx.font = en(600)(24); ctx.fillStyle = c.soft; ctx.fillText(m.key, lx, ly - 4);
    ctx.font = en(800)(34); ctx.fillStyle = '#fff'; ctx.fillText(String(card.stats[m.key]), lx, ly + 28);
    ctx.textAlign = 'left';
  });

  // 시그니처 스킬 상세
  const sx = L + 490;
  title('SIGNATURE PLAY', sx, 650);
  let skillH = 0;
  p.skills.filter(skill => skill.kind === 'BASKETBALL').slice(0, 1).forEach((sk, i) => {
    const y = 678 + i * 196, w = R - sx;
    const textX = sx + 88, textW = w - 110;
    const descriptionY = y + 70;
    ctx.save(); ctx.globalAlpha = 0;
    const descH = paragraph(ctx, sk.description, textX, descriptionY, textW, 92, ko(500), 30, 1.35, 20);
    ctx.restore();
    skillH = 70 + descH + 18;
    rr(ctx, sx, y, w, skillH, 14); ctx.fillStyle = 'rgba(255,255,255,.055)'; ctx.fill(); ctx.strokeStyle = rgba(f.primary, 0.5); ctx.lineWidth = 1.5; ctx.stroke();
    const iconX = sx + 44, iconY = y + skillH / 2;
    ctx.beginPath(); ctx.arc(iconX, iconY, 26, 0, Math.PI * 2);
    ctx.fillStyle = linear(ctx, iconX - 26, iconY - 26, iconX + 26, iconY + 26, [c.metal[2], c.metal[1], c.metal[0]]); ctx.fill();
    drawIcon(ctx, sk.icon, iconX, iconY, 34, c.ink, sk.kind);
    const [size, name] = fitLine(ctx, sk.name, en(700), 38, textW, 0, 23);
    ctx.font = en(700)(size); ctx.fillStyle = '#fff'; ctx.fillText(name, textX, y + 50);
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    paragraph(ctx, sk.description, textX, descriptionY, textW, 92, ko(500), 30, 1.35, 20);
  });
  if (p.comparisonPlayer) {
    const headingY = 678 + skillH + 42;
    title('COMPARISON', sx, headingY);
    const y = headingY + 16, w = R - sx, h = Math.min(144, 1052 - y);
    rr(ctx, sx, y, w, h, 14); ctx.fillStyle = 'rgba(255,255,255,.055)'; ctx.fill(); ctx.strokeStyle = rgba(f.primary, 0.5); ctx.lineWidth = 1.5; ctx.stroke();
    drawComparisonNames(ctx, p.comparisonPlayer, sx + 22, y + h / 2, w - 44, 40);
  }
  rule(1076);

  // 세부 능력치 18개
  title('DETAILED ATTRIBUTES', L, 1118);
  const gw = (R - L - 2 * 28) / 3;
  MAIN_STATS.forEach((m, i) => {
    const x = L + (i % 3) * (gw + 28), y = 1140 + Math.floor(i / 3) * 226;
    ctx.font = en(700)(30); ctx.fillStyle = f.secondary; spaced(ctx, m.group, x, y + 32, 3);
    ctx.font = en(800)(40); ctx.textAlign = 'right'; ctx.fillStyle = metalV(ctx, c, y, y + 36); ctx.fillText(String(card.stats[m.key]), x + gw, y + 34); ctx.textAlign = 'left';
    ctx.fillStyle = rgba(f.primary, 0.7); ctx.fillRect(x, y + 44, gw, 2);
    m.details.forEach((d, k) => {
      const yy = y + 80 + k * 52, v = card.detail[d.key] ?? 90;
      ctx.font = en(500)(26); ctx.fillStyle = 'rgba(255,255,255,.82)'; spaced(ctx, d.label, x, yy, 1);
      ctx.font = en(700)(28); ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(String(v), x + gw, yy + 1); ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x, yy + 10, gw, 5);
      ctx.fillStyle = linear(ctx, x, 0, x + gw, 0, [f.primary, f.secondary]); ctx.fillRect(x, yy + 10, gw * Math.max(0.1, Math.min(1, (v - 60) / 39)), 5);
    });
  });
  rule(1594);

  // 기념 문구·시즌 정보
  ctx.font = en(700)(34); ctx.fillStyle = metalH(ctx, c, cx - 300, cx + 300); spaced(ctx, 'EVERY PLAYER, A LEGEND.', cx, 1642, 8, 'center');
  ctx.font = ko(500)(23); ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.textAlign = 'center';
  ctx.fillText('함께한 한 해에 감사드립니다. 내년에도 건강히 같은 코트에서 뵙겠습니다.', cx, 1678, R - L); ctx.textAlign = 'left';
  const foot = `NNN BASKETBALL CLUB  •  2026 YEAR-END EDITION  •  ${card.serial}`;
  const fs = fitFont(ctx, foot, en(600), 20, 860, 3.5, 13);
  ctx.font = en(600)(fs); ctx.fillStyle = rgba(c.metal[2], 0.8); spaced(ctx, foot, cx, 1708, 3.5 * (fs / 20), 'center');

  drawFrameOrnaments(ctx, f, c);
  drawStaticFoil(ctx, c);
}
export { H, W };
