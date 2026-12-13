/**
 * 선수별 특수효과 8종 + 컨디션 효과 3종.
 * 모두 사진 영역(0..PHOTO_H) 위에 가산 합성하며, 얼굴 영역(상단 중앙)은 비워 둔다.
 */
import type { EffectId } from '../../model';
import type { ConditionSpec } from './theme';
import { type Ctx, W, linear, poly, radial, rgba, rng } from './util';

export const PHOTO_H = 1250;
type R = () => number;

/** 가장자리 위주 좌표 (얼굴 영역 회피) */
function edgePoint(r: R): [number, number] {
  for (;;) {
    const x = r() * W, y = 80 + r() * (PHOTO_H - 120);
    const inFace = x > 300 && x < 900 && y > 120 && y < 760;
    if (!inFace) return [x, y];
  }
}
function dot(ctx: Ctx, x: number, y: number, rad: number, color: string) {
  ctx.fillStyle = radial(ctx, x, y, rad, [[0, '#fff'], [0.25, color], [1, rgba(color, 0)]]);
  ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
}
function sparkle(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = color;
  poly(ctx, [[0, -s], [s * 0.12, -s * 0.12], [s, 0], [s * 0.12, s * 0.12], [0, s], [-s * 0.12, s * 0.12], [-s, 0], [-s * 0.12, -s * 0.12]]);
  ctx.shadowColor = color; ctx.shadowBlur = s * 0.6; ctx.fill();
  ctx.restore();
}

const FX: Record<EffectId, (ctx: Ctx, r: R) => void> = {
  FIRE(ctx, r) {
    ctx.fillStyle = linear(ctx, 0, PHOTO_H - 520, 0, PHOTO_H, ['rgba(255,80,0,0)', 'rgba(255,90,10,.28)', 'rgba(255,170,40,.5)']);
    ctx.fillRect(0, PHOTO_H - 520, W, 520);
    for (let i = 0; i < 26; i++) {
      const side = i % 2, x = side ? W - r() * 330 : r() * 330, h = 240 + r() * 420, w = 50 + r() * 70, y = PHOTO_H - 60 + r() * 60, lean = (r() - 0.5) * 120;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.bezierCurveTo(x - w * 1.1, y - h * 0.45, x + lean * 0.4 - w * 0.2, y - h * 0.6, x + lean, y - h);
      ctx.bezierCurveTo(x + lean * 0.4 + w * 0.3, y - h * 0.55, x + w * 1.1, y - h * 0.4, x + w, y);
      ctx.closePath();
      ctx.fillStyle = linear(ctx, 0, y, 0, y - h, ['rgba(255,240,170,.7)', 'rgba(255,150,30,.5)', 'rgba(255,60,0,.25)', 'rgba(255,40,0,0)']);
      ctx.fill();
    }
    for (let i = 0; i < 60; i++) { const [x, y] = edgePoint(r); dot(ctx, x, y, 3 + r() * 9, r() > 0.5 ? '#ff8a1e' : '#ffd060'); }
  },
  LIGHTNING(ctx, r) {
    const bolt = (x0: number, y0: number, x1: number, y1: number, depth: number, w: number) => {
      const pts: number[][] = [[x0, y0]];
      const n = 9;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        pts.push([x0 + (x1 - x0) * t + (r() - 0.5) * 110, y0 + (y1 - y0) * t + (r() - 0.5) * 40]);
        if (depth > 0 && r() > 0.7) { const p = pts[pts.length - 1]; bolt(p[0], p[1], p[0] + (r() - 0.5) * 300, p[1] + 180 + r() * 160, 0, w * 0.5); }
      }
      pts.push([x1, y1]);
      poly(ctx, pts, false);
      ctx.lineJoin = 'miter';
      ctx.shadowColor = '#5fb4ff'; ctx.shadowBlur = 34; ctx.strokeStyle = 'rgba(120,190,255,.8)'; ctx.lineWidth = w * 2.4; ctx.stroke();
      ctx.shadowBlur = 10; ctx.strokeStyle = '#fff'; ctx.lineWidth = w; ctx.stroke();
      ctx.shadowBlur = 0;
    };
    bolt(110, 40, 200, 1180, 1, 6); bolt(W - 90, 60, W - 230, 1120, 1, 6); bolt(40, 500, 300, 1230, 0, 4); bolt(W - 30, 420, W - 110, 1240, 0, 4);
    for (const [x, y] of [[150, 600], [W - 170, 560]]) { ctx.fillStyle = radial(ctx, x, y, 420, [[0, 'rgba(90,160,255,.3)'], [1, 'rgba(90,160,255,0)']]); ctx.fillRect(x - 420, y - 420, 840, 840); }
  },
  ICE(ctx, r) {
    for (const [x, y] of [[0, 0], [W, 0], [0, PHOTO_H], [W, PHOTO_H]]) { ctx.fillStyle = radial(ctx, x, y, 620, [[0, 'rgba(190,235,255,.5)'], [1, 'rgba(160,220,255,0)']]); ctx.fillRect(0, 0, W, PHOTO_H); }
    const crystal = (x: number, y: number, s: number, rot: number) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.strokeStyle = 'rgba(225,246,255,.9)'; ctx.lineWidth = Math.max(2, s / 22); ctx.lineCap = 'round';
      ctx.shadowColor = '#9fe0ff'; ctx.shadowBlur = 14;
      for (let a = 0; a < 6; a++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s);
        for (const t of [0.45, 0.7]) { ctx.moveTo(0, -s * t); ctx.lineTo(s * 0.22, -s * (t + 0.18)); ctx.moveTo(0, -s * t); ctx.lineTo(-s * 0.22, -s * (t + 0.18)); }
        ctx.stroke();
      }
      ctx.restore();
    };
    for (let i = 0; i < 16; i++) { const [x, y] = edgePoint(r); crystal(x, y, 26 + r() * 64, r() * 3); }
    // 가장자리에서 자라는 얼음 결정 샤드
    for (let i = 0; i < 22; i++) {
      const side = i % 2, y = 200 + r() * (PHOTO_H - 240), len = 70 + r() * 190, x = side ? W - 30 : 30, dir = side ? -1 : 1, t = 14 + r() * 26;
      poly(ctx, [[x, y - t], [x + dir * len, y + (r() - 0.5) * 60], [x, y + t]]);
      ctx.fillStyle = linear(ctx, x, y, x + dir * len, y, ['rgba(215,242,255,.75)', 'rgba(150,215,255,.12)']); ctx.fill();
    }
    for (let i = 0; i < 40; i++) { const [x, y] = edgePoint(r); dot(ctx, x, y, 2 + r() * 6, '#bfeaff'); }
  },
  SHIELD(ctx, r) {
    const hex = (x: number, y: number, s: number, a: number) => {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const an = (Math.PI / 3) * k + Math.PI / 6; k ? ctx.lineTo(x + Math.cos(an) * s, y + Math.sin(an) * s) : ctx.moveTo(x + Math.cos(an) * s, y + Math.sin(an) * s); }
      ctx.closePath();
      ctx.strokeStyle = `rgba(150,215,255,${a})`; ctx.lineWidth = 3; ctx.stroke();
      if (r() > 0.6) { ctx.fillStyle = `rgba(120,200,255,${a * 0.3})`; ctx.fill(); }
    };
    const s = 46, dx = s * Math.sqrt(3), dy = s * 1.5;
    for (let row = 0; row * dy < PHOTO_H; row++) for (let col = -1; col * dx < W + dx; col++) {
      const x = col * dx + (row % 2 ? dx / 2 : 0), y = row * dy + 40;
      const d = Math.hypot((x - W / 2) / 520, (y - 520) / 640);
      if (d > 0.82 && d < 1.3) hex(x, y, s - 3, Math.max(0, 0.85 - Math.abs(d - 1.02) * 2.6));
    }
    ctx.shadowColor = '#7fd0ff'; ctx.shadowBlur = 30;
    for (const [k, a] of [[1, 0.9], [1.07, 0.4]]) {
      ctx.beginPath(); ctx.ellipse(W / 2, 560, 500 * k, 640 * k, 0, Math.PI * 0.78, Math.PI * 2.22);
      ctx.strokeStyle = `rgba(200,235,255,${a})`; ctx.lineWidth = 5; ctx.stroke();
    }
    ctx.shadowBlur = 0;
  },
  TITAN(ctx, r) {
    for (let k = 0; k < 5; k++) {
      ctx.beginPath(); ctx.ellipse(W / 2, PHOTO_H - 20, 240 + k * 150, 50 + k * 42, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,215,160,${0.75 - k * 0.13})`; ctx.lineWidth = 9 - k * 1.4;
      ctx.shadowColor = '#ffb060'; ctx.shadowBlur = 24; ctx.stroke();
    }
    ctx.shadowBlur = 0;
    const crack = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
      const pts: number[][] = [[x, y]];
      let a = ang;
      const seg = len / 6;
      for (let i = 0; i < 6; i++) {
        a += (r() - 0.5) * 0.9; x += Math.cos(a) * seg; y += Math.sin(a) * seg; pts.push([x, y]);
        if (depth > 0 && r() > 0.5) crack(x, y, a + (r() > 0.5 ? 0.8 : -0.8), len * 0.45, w * 0.55, depth - 1);
      }
      poly(ctx, pts, false);
      ctx.lineJoin = 'miter';
      ctx.shadowColor = '#ff8a2a'; ctx.shadowBlur = 22; ctx.strokeStyle = 'rgba(255,150,60,.9)'; ctx.lineWidth = w * 2; ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#fff4dc'; ctx.lineWidth = w * 0.7; ctx.stroke();
    };
    crack(40, PHOTO_H - 20, -1.0, 560, 7, 2); crack(W - 40, PHOTO_H - 20, -2.1, 560, 7, 2);
    crack(30, 420, 0.5, 300, 5, 1); crack(W - 30, 380, 2.6, 300, 5, 1);
    for (let i = 0; i < 26; i++) {
      const x = r() * W, y = PHOTO_H - 60 - r() * 380, s = 6 + r() * 20;
      if (x > 320 && x < 880 && y < 900) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r() * 3);
      poly(ctx, [[-s, -s * 0.5], [s * 0.6, -s], [s, s * 0.4], [-s * 0.3, s]]); ctx.fillStyle = `rgba(255,200,140,${0.35 + r() * 0.4})`; ctx.fill(); ctx.restore();
    }
  },
  VISION(ctx, r) {
    ctx.strokeStyle = 'rgba(120,255,225,.6)'; ctx.lineWidth = 3; ctx.shadowColor = '#45f2c4'; ctx.shadowBlur = 14;
    // 원근 코트 라인
    const horizon = 860, base = PHOTO_H + 60, cx = W / 2;
    ctx.beginPath();
    for (let k = -6; k <= 6; k++) { ctx.moveTo(cx + k * 30, horizon); ctx.lineTo(cx + k * 190, base); }
    for (let k = 0; k < 7; k++) { const t = (k / 6) ** 1.9, y = horizon + (base - horizon) * t, hw = 180 + 960 * t; ctx.moveTo(cx - hw, y); ctx.lineTo(cx + hw, y); }
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, base - 60, 430, 150, 0, Math.PI, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(190,255,240,.8)'; ctx.stroke();
    // 전술 노드와 패스 라인
    const nodes: number[][] = [];
    for (let i = 0; i < 12; i++) { const [x, y] = edgePoint(r); if (y < 880) nodes.push([x, y]); }
    nodes.sort((a, b) => a[1] - b[1]);
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(150,255,235,.6)'; ctx.setLineDash([14, 10]);
    for (let i = 0; i < nodes.length - 1; i++) { if (Math.abs(nodes[i][0] - nodes[i + 1][0]) > 620) continue; poly(ctx, [nodes[i], nodes[i + 1]], false); ctx.stroke(); }
    ctx.setLineDash([]);
    nodes.forEach(([x, y], i) => {
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(190,255,240,.9)'; ctx.lineWidth = 3; ctx.stroke();
      if (i % 3 === 0) { poly(ctx, [[x - 9, y - 9], [x + 9, y + 9]], false); ctx.moveTo(x + 9, y - 9); ctx.lineTo(x - 9, y + 9); ctx.stroke(); } else dot(ctx, x, y, 8, '#45f2c4');
    });
    ctx.shadowBlur = 0;
  },
  AURA(ctx, r) {
    const cx = W / 2, cy = 430;
    ctx.fillStyle = radial(ctx, cx, cy, 760, [[0, 'rgba(255,245,200,0)'], [0.42, 'rgba(255,240,190,0)'], [0.6, 'rgba(255,232,160,.16)'], [1, 'rgba(255,220,130,0)']]);
    ctx.fillRect(0, 0, W, PHOTO_H);
    // 후광: 가는 광선이 원 밖으로 퍼지며, 안쪽 끝은 서서히 나타나 얼굴 주변에 딱딱한 원반 경계가 생기지 않게 한다
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * Math.PI * 2 + r() * 0.05, r0 = 380 + r() * 40, r1 = 620 + r() * 460, wd = 0.005 + r() * 0.012;
      poly(ctx, [[cx + Math.cos(a - wd) * r0, cy + Math.sin(a - wd) * r0], [cx + Math.cos(a - wd * 0.3) * r1, cy + Math.sin(a - wd * 0.3) * r1], [cx + Math.cos(a + wd * 0.3) * r1, cy + Math.sin(a + wd * 0.3) * r1], [cx + Math.cos(a + wd) * r0, cy + Math.sin(a + wd) * r0]]);
      ctx.fillStyle = linear(ctx, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, ['rgba(255,244,205,0)', 'rgba(255,244,205,.36)', 'rgba(255,238,190,.2)', 'rgba(255,232,170,.1)', 'rgba(255,228,160,.04)', 'rgba(255,225,150,0)']);
      ctx.fill();
    }
    ctx.shadowColor = '#ffe9a8'; ctx.shadowBlur = 26;
    ctx.beginPath(); ctx.arc(cx, cy, 404, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,240,200,.4)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 436, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,240,200,.16)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.shadowBlur = 0;
    for (let i = 0; i < 26; i++) { const [x, y] = edgePoint(r); sparkle(ctx, x, y, 8 + r() * 18, '#fff3c9'); }
  },
  COSMIC(ctx, r) {
    const cols = ['rgba(150,90,255,', 'rgba(60,160,255,', 'rgba(255,90,200,', 'rgba(70,240,220,'];
    for (let i = 0; i < 8; i++) { const [x, y] = edgePoint(r), rad = 220 + r() * 260, c = cols[i % 4]; ctx.fillStyle = radial(ctx, x, y, rad, [[0, c + '.24)'], [1, c + '0)']]); ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 150; i++) { const [x, y] = edgePoint(r); ctx.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`; ctx.fillRect(x, y, 1.5 + r() * 3, 1.5 + r() * 3); }
    for (let i = 0; i < 14; i++) { const [x, y] = edgePoint(r); sparkle(ctx, x, y, 10 + r() * 24, ['#fff', '#c9b6ff', '#9fe3ff', '#ffb8ec'][i % 4]); }
    ctx.save(); ctx.translate(W / 2, 600); ctx.rotate(-0.42);
    for (const [rx, ry, a] of [[640, 210, 0.55], [720, 250, 0.28]]) { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.strokeStyle = `rgba(205,185,255,${a})`; ctx.lineWidth = 3; ctx.shadowColor = '#b79cff'; ctx.shadowBlur = 18; ctx.stroke(); }
    ctx.restore();
  },
};

export function drawEffect(ctx: Ctx, effect: EffectId, seed: number) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, PHOTO_H); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  (FX[effect] ?? FX.AURA)(ctx, rng(seed));
  ctx.restore();
}

/** 컨디션 효과: 카드 변형의 분위기(조명)를 결정 */
export function drawCondition(ctx: Ctx, c: ConditionSpec, seed: number) {
  const r = rng(seed ^ 0x9e3779b9);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, PHOTO_H); ctx.clip();
  if (c.id === 'PRIME') {
    // 황금빛 에너지: 아래에서 솟는 광선과 금가루
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, W / 2, PHOTO_H + 80, 980, [[0, 'rgba(255,205,80,.55)'], [0.5, 'rgba(255,180,40,.16)'], [1, 'rgba(255,170,30,0)']]);
    ctx.fillRect(0, 0, W, PHOTO_H);
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI / 2 + (i - 8.5) * 0.17 + (r() - 0.5) * 0.05, len = 900 + r() * 500, wd = 0.014 + r() * 0.02, x = W / 2, y = PHOTO_H + 120;
      if (Math.abs(a + Math.PI / 2) < 0.3) continue; // 얼굴 방향 광선 제외
      poly(ctx, [[x, y], [x + Math.cos(a - wd) * len, y + Math.sin(a - wd) * len], [x + Math.cos(a + wd) * len, y + Math.sin(a + wd) * len]]);
      ctx.fillStyle = linear(ctx, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, ['rgba(255,225,130,.5)', 'rgba(255,210,90,0)']); ctx.fill();
    }
    for (let i = 0; i < 70; i++) { const [x, y] = edgePoint(r); dot(ctx, x, y, 2 + r() * 7, '#ffd35a'); }
  } else if (c.id === 'ALL_STAR') {
    // 실버·프리즘: 사선 무지개 밴드와 별빛
    ctx.globalCompositeOperation = 'screen';
    ctx.save(); ctx.translate(W / 2, PHOTO_H / 2); ctx.rotate(-0.5);
    for (const [off, wd, a] of [[-520, 150, 0.3], [-300, 60, 0.22], [360, 190, 0.3], [600, 70, 0.2]]) {
      ctx.fillStyle = linear(ctx, off, 0, off + wd, 0, ['rgba(120,200,255,0)', `rgba(120,200,255,${a})`, `rgba(255,255,255,${a + 0.1})`, `rgba(255,150,235,${a})`, `rgba(180,255,210,${a * 0.8})`, 'rgba(180,255,210,0)']);
      ctx.fillRect(off, -1400, wd, 2800);
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 22; i++) { const [x, y] = edgePoint(r); sparkle(ctx, x, y, 10 + r() * 26, '#ffffff'); }
  } else {
    // 브론즈·클래식 골드: 따뜻한 톤과 깊은 비네트
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(196,128,60,.55)'; ctx.fillRect(0, 0, W, PHOTO_H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = radial(ctx, W / 2, 520, 980, [[0, 'rgba(20,10,2,0)'], [0.6, 'rgba(20,10,2,.12)'], [1, 'rgba(18,9,2,.72)']]);
    ctx.fillRect(0, 0, W, PHOTO_H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(235,200,140,.26)'; ctx.lineWidth = 2;
    for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.arc(W / 2, PHOTO_H + 500, 760 + k * 46, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke(); }
    for (let i = 0; i < 36; i++) { const [x, y] = edgePoint(r); dot(ctx, x, y, 2 + r() * 5, '#e3a562'); }
  }
  ctx.restore();
}
