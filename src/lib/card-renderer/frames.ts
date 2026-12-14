/**
 * 포지션별 카드 프레임 10종.
 * 포지션(패밀리)마다 외곽 형태 자체가 다르고, 같은 포지션의 2종은 장식 문법이 다르다.
 *  PG: 모따기 팔각 + 기하학 라인   SG: 비대칭 사선 블레이드
 *  SF: 흐르는 곡선 리프           PF: 계단식 노치의 중장갑 플레이트
 *  C : 기둥과 키스톤의 건축 구조
 */
import type { ConditionSpec, Family, FrameSpec } from './theme';
import { type Ctx, H, W, linear, poly, radial, rgba, rng } from './util';

/** 패밀리별 내부 윤곽 경로. d: 추가 안쪽 오프셋 */
export function framePath(ctx: Ctx, family: Family, d = 0) {
  ctx.beginPath();
  if (family === 'PG') {
    const m = 34 + d, c = 90;
    poly(ctx, [[m + c, m], [W - m - c, m], [W - m, m + c], [W - m, H - m - c], [W - m - c, H - m], [m + c, H - m], [m, H - m - c], [m, m + c]]);
  } else if (family === 'SG') {
    const m = 34 + d, c = 120, s = 26;
    poly(ctx, [[m + s, m], [W - m - c, m], [W - m, m + c], [W - m, H - m - s], [W - m - s, H - m], [m + c, H - m], [m, H - m - c], [m, m + s]]);
  } else if (family === 'SF') {
    const m = 34 + d, R = 190 - d, r = Math.max(8, 56 - d);
    ctx.moveTo(m + R, m);
    ctx.arcTo(W - m, m, W - m, H - m, r);
    ctx.arcTo(W - m, H - m, m, H - m, R);
    ctx.arcTo(m, H - m, m, m, r);
    ctx.arcTo(m, m, W - m, m, R);
    ctx.closePath();
  } else if (family === 'PF') {
    const m = 44 + d, n = 66;
    poly(ctx, [[m + n, m], [W - m - n, m], [W - m - n, m + n], [W - m, m + n], [W - m, H - m - n], [W - m - n, H - m - n], [W - m - n, H - m],
      [m + n, H - m], [m + n, H - m - n], [m, H - m - n], [m, m + n], [m + n, m + n]]);
  } else {
    const mx = 54 + d, mt = 34 + d, mb = 62 + d, k = 62, cx = W / 2;
    poly(ctx, [[mx, mt], [cx - 240, mt], [cx - 186, mt + k], [cx + 186, mt + k], [cx + 240, mt], [W - mx, mt], [W - mx, H - mb], [mx, H - mb]]);
  }
}

/** 금속 테두리 + 내부 바탕 */
export function drawFrameBase(ctx: Ctx, f: FrameSpec, c: ConditionSpec) {
  // 금속 테두리 전체
  ctx.fillStyle = linear(ctx, 0, 0, W, H, c.metal);
  ctx.fillRect(0, 0, W, H);
  // 브러시드 결
  const r = rng(f.id.length * 31 + c.id.length);
  ctx.save();
  ctx.globalAlpha = 0.1;
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = r() > 0.5 ? '#fff' : '#000';
    ctx.fillRect(0, r() * H, W, 1 + r() * 2);
  }
  ctx.restore();
  // 테두리에 프레임 색 틴트
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = linear(ctx, 0, 0, W, H, [rgba(f.primary, 0.55), rgba(f.dark, 0.2), rgba(f.primary, 0.55)]);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // 바깥 테두리 음영(베벨)
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 10; ctx.strokeRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.strokeRect(13, 13, W - 26, H - 26);

  // 내부 바탕
  framePath(ctx, f.family);
  ctx.fillStyle = f.deep;
  ctx.fill();
  ctx.save();
  framePath(ctx, f.family);
  ctx.clip();
  ctx.fillStyle = radial(ctx, W / 2, H * 0.62, H * 0.75, [[0, rgba(f.dark, 0.95)], [0.6, rgba(f.deep, 0.9)], [1, '#020203']]);
  ctx.fillRect(0, 0, W, H);
  drawPattern(ctx, f);
  ctx.restore();
}

/** 패밀리별 은은한 바탕 패턴 */
function drawPattern(ctx: Ctx, f: FrameSpec) {
  ctx.save();
  ctx.strokeStyle = rgba(f.primary, 0.09);
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (f.family === 'PG') {
    for (let i = -H; i < W + H; i += 64) { ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.moveTo(i + H, 0); ctx.lineTo(i, H); }
  } else if (f.family === 'SG') {
    for (let i = -H; i < W; i += 38) { ctx.moveTo(i, H); ctx.lineTo(i + H * 0.45, 0); }
  } else if (f.family === 'SF') {
    for (let y = -100; y < H + 100; y += 54) {
      ctx.moveTo(0, y);
      for (let x = 0; x <= W; x += 60) ctx.lineTo(x, y + Math.sin(x / 150 + y / 300) * 34);
    }
  } else if (f.family === 'PF') {
    for (let y = 0; y < H; y += 150) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    for (let x = 0; x < W; x += 300) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  } else {
    for (let x = 60; x < W; x += 90) { ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.moveTo(x + 12, 0); ctx.lineTo(x + 12, H); }
  }
  ctx.stroke();
  ctx.restore();
}

function glowStroke(ctx: Ctx, color: string, width: number, blur: number) {
  ctx.save();
  ctx.shadowColor = color; ctx.shadowBlur = blur;
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'miter';
  ctx.stroke();
  ctx.restore();
}

function gem(ctx: Ctx, x: number, y: number, s: number, f: FrameSpec) {
  ctx.save();
  ctx.translate(x, y);
  poly(ctx, [[0, -s], [s * 0.72, 0], [0, s], [-s * 0.72, 0]]);
  ctx.fillStyle = linear(ctx, -s, -s, s, s, [f.secondary, f.primary, f.dark]);
  ctx.shadowColor = f.primary; ctx.shadowBlur = s * 0.8;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
  poly(ctx, [[0, -s], [0, s]], false); ctx.moveTo(-s * 0.72, 0); ctx.lineTo(s * 0.72, 0);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
  ctx.restore();
}

function rivet(ctx: Ctx, x: number, y: number, r: number, c: ConditionSpec) {
  ctx.fillStyle = radial(ctx, x - r * 0.3, y - r * 0.3, r * 1.3, [[0, c.metal[2]], [0.6, c.metal[1]], [1, c.metal[0]]]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 2; ctx.stroke();
}

/** 프레임 위 장식 (사진·정보 위에 그려진다) */
export function drawFrameOrnaments(ctx: Ctx, f: FrameSpec, c: ConditionSpec) {
  // 공통: 내부 윤곽 글로우 라인
  framePath(ctx, f.family);
  ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 10; ctx.stroke();
  framePath(ctx, f.family);
  glowStroke(ctx, f.primary, 5, 26);
  framePath(ctx, f.family, 14);
  ctx.strokeStyle = rgba(f.secondary, 0.55); ctx.lineWidth = 1.5; ctx.stroke();

  const fam = f.family, v = f.variant;
  ctx.save();
  ctx.lineCap = 'square';
  if (fam === 'PG') {
    if (v === 0) {
      // SAPPHIRE: 모따기마다 보석 + 평행 패싯 라인
      const pts = [[79, 79], [W - 79, 79], [W - 79, H - 79], [79, H - 79]];
      pts.forEach(([x, y], i) => {
        const sx = i === 0 || i === 3 ? 1 : -1, sy = i < 2 ? 1 : -1;
        for (let k = 1; k <= 3; k++) {
          const o = 26 + k * 16;
          poly(ctx, [[x + sx * (o + 45), y + sy * (o - 45)], [x + sx * (o - 45), y + sy * (o + 45)]], false);
          ctx.strokeStyle = rgba(f.secondary, 0.75 - k * 0.18); ctx.lineWidth = 3; ctx.stroke();
        }
        gem(ctx, x - sx * 22, y - sy * 22, 26, f);
      });
      [[W / 2, 34], [W / 2, H - 34]].forEach(([x, y]) => gem(ctx, x, y, 18, f));
    } else {
      // ELECTRIC: 회로 트레이스와 노드
      const trace = (pts: number[][]) => {
        poly(ctx, pts, false); glowStroke(ctx, f.primary, 4, 16);
        const [ex, ey] = pts[pts.length - 1];
        ctx.fillStyle = f.secondary; ctx.shadowColor = f.secondary; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(ex, ey, 8, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      };
      for (const sx of [1, -1]) for (const sy of [1, -1]) {
        const X = (x: number) => (sx > 0 ? x : W - x), Y = (y: number) => (sy > 0 ? y : H - y);
        trace([[X(48), Y(150)], [X(48), Y(330)], [X(62), Y(344)], [X(62), Y(430)]]);
        trace([[X(150), Y(48)], [X(300), Y(48)], [X(314), Y(62)], [X(400), Y(62)]]);
        trace([[X(56), Y(560)], [X(56), Y(640)]]);
      }
      ctx.strokeStyle = rgba(f.secondary, 0.9); ctx.lineWidth = 3;
      for (let y = 760; y < 1060; y += 22) { ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(30, y); ctx.moveTo(W - 18, y); ctx.lineTo(W - 30, y); ctx.stroke(); }
    }
  } else if (fam === 'SG') {
    const corners: [number, number, number, number][] = [[W, 0, -1, 1], [0, H, 1, -1]];
    if (v === 0) {
      // RUBY: 잘린 모서리를 채우는 보석 패싯 샤드
      for (const [ox, oy, sx, sy] of corners) {
        const P = (x: number, y: number) => [ox + sx * x, oy + sy * y];
        const tris = [[P(20, 20), P(150, 20), P(20, 150)], [P(150, 20), P(96, 96), P(20, 150)], [P(150, 20), P(190, 20), P(96, 96)], [P(20, 150), P(20, 190), P(96, 96)]];
        tris.forEach((t, i) => {
          poly(ctx, t);
          ctx.fillStyle = i % 2 ? rgba(f.primary, 0.9) : rgba(f.secondary, 0.85);
          ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.stroke();
        });
        // 날카로운 슬래시
        for (let k = 0; k < 3; k++) {
          poly(ctx, [P(210 + k * 46, 60), P(250 + k * 46, 60), P(60, 250 + k * 46), P(60, 210 + k * 46)]);
          ctx.fillStyle = rgba(f.primary, 0.55 - k * 0.15); ctx.fill();
        }
      }
    } else {
      // SOLAR: 모서리에서 뻗는 태양 광선
      for (const [ox, oy, sx, sy] of corners) {
        ctx.save(); ctx.translate(ox, oy); ctx.scale(sx, sy);
        for (let k = 0; k < 9; k++) {
          const a = (Math.PI / 2) * (k / 8), len = k % 2 ? 250 : 330;
          poly(ctx, [[Math.cos(a - 0.035) * 110, Math.sin(a - 0.035) * 110], [Math.cos(a) * len, Math.sin(a) * len], [Math.cos(a + 0.035) * 110, Math.sin(a + 0.035) * 110]]);
          ctx.fillStyle = linear(ctx, 0, 0, Math.cos(a) * len, Math.sin(a) * len, [rgba(f.secondary, 0.7), rgba(f.primary, 0.55), rgba(f.primary, 0)]);
          ctx.fill();
        }
        // 모서리 원판: 흰 중심과 번짐을 줄여 다른 금속 장식과 밝기를 맞춘다
        ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI / 2); ctx.lineTo(0, 0); ctx.closePath();
        ctx.fillStyle = radial(ctx, 0, 0, 92, [[0, f.secondary], [0.55, f.primary], [1, rgba(f.primary, 0.75)]]);
        ctx.shadowColor = f.primary; ctx.shadowBlur = 14; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
        ctx.restore();
      }
    }
    // 공통: 측면 블레이드 틱
    ctx.fillStyle = rgba(f.secondary, 0.9);
    for (let k = 0; k < 5; k++) { poly(ctx, [[10, 700 + k * 44], [28, 690 + k * 44], [28, 712 + k * 44]]); ctx.fill(); poly(ctx, [[W - 10, 1060 - k * 44], [W - 28, 1050 - k * 44], [W - 28, 1072 - k * 44]]); ctx.fill(); }
  } else if (fam === 'SF') {
    if (v === 0) {
      // EMERALD: 큰 곡선 모서리의 동심 스우시 + 리프 젬
      for (const [cx, cy, a0] of [[224, 224, Math.PI], [W - 224, H - 224, 0]] as const) {
        for (let k = 0; k < 4; k++) {
          ctx.beginPath(); ctx.arc(cx, cy, 168 - k * 22, a0 + 0.15 + k * 0.08, a0 + Math.PI / 2 - 0.15 - k * 0.08);
          ctx.strokeStyle = rgba(k % 2 ? f.secondary : f.primary, 0.85 - k * 0.17); ctx.lineWidth = 6 - k; ctx.lineCap = 'round'; ctx.stroke();
        }
        gem(ctx, cx + Math.cos(a0 + Math.PI / 4) * 208, cy + Math.sin(a0 + Math.PI / 4) * 208, 22, f);
      }
    } else {
      // AURORA: 양 측면을 타고 흐르는 2색 리본
      for (const side of [0, 1]) {
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          for (let y = 260; y <= H - 260; y += 20) {
            const x = (side ? W - 48 : 48) + Math.sin(y / 120 + k * 1.3 + side * 2) * (16 + k * 7);
            y === 260 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.strokeStyle = linear(ctx, 0, 260, 0, H - 260, [rgba(f.primary, 0), f.primary, f.secondary, f.primary, rgba(f.secondary, 0)]);
          ctx.lineWidth = 5 - k; ctx.lineCap = 'round';
          ctx.shadowColor = k % 2 ? f.secondary : f.primary; ctx.shadowBlur = 16; ctx.stroke();
        }
      }
      ctx.shadowBlur = 0;
    }
  } else if (fam === 'PF') {
    // 공통: 묵직한 이중 라인
    framePath(ctx, 'PF', 24); ctx.strokeStyle = rgba(f.primary, 0.7); ctx.lineWidth = 6; ctx.stroke();
    if (v === 0) {
      // CRIMSON: 노치마다 발톱 자국
      for (const [ox, oy, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
        for (let k = 0; k < 3; k++) {
          const P = (x: number, y: number) => [ox + sx * x, oy + sy * y];
          poly(ctx, [P(22 + k * 28, 96), P(34 + k * 28, 96), P(96, 30 + k * 28), P(96, 18 + k * 28)]);
          ctx.fillStyle = linear(ctx, ox, oy, ox + sx * 110, oy + sy * 110, [f.secondary, f.primary, '#1a0306']);
          ctx.shadowColor = f.primary; ctx.shadowBlur = 10; ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = f.primary;
      for (const x of [22, W - 22]) for (let y = 320; y < H - 300; y += 260) { poly(ctx, [[x - 9, y], [x + 9, y], [x + 9, y + 90], [x, y + 106], [x - 9, y + 90]]); ctx.fill(); }
    } else {
      // BRONZE: 리벳과 판금 이음새
      for (let x = 150; x < W - 100; x += 112) { rivet(ctx, x, 22, 9, c); rivet(ctx, x, H - 22, 9, c); }
      for (let y = 160; y < H - 100; y += 112) { rivet(ctx, 22, y, 9, c); rivet(ctx, W - 22, y, 9, c); }
      for (const [x, y] of [[77, 77], [W - 77, 77], [77, H - 77], [W - 77, H - 77]]) rivet(ctx, x, y, 16, c);
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 3;
      for (const y of [600, 1200]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(44, y); ctx.moveTo(W - 44, y); ctx.lineTo(W, y); ctx.stroke(); }
    }
  } else {
    // C 공통: 키스톤
    const cx = W / 2;
    poly(ctx, [[cx - 200, 20], [cx + 200, 20], [cx + 160, 82], [cx - 160, 82]]);
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 3; ctx.stroke();
    gem(ctx, cx, 52, 24, f);
    // 하단 주춧돌 단
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(54, H - 34, W - 108, 4); ctx.fillRect(30, H - 20, W - 60, 3);
    const r = rng(77);
    for (const x0 of [8, W - 46]) {
      if (v === 0) {
        // DIAMOND: 기둥의 다이아 격자
        ctx.strokeStyle = rgba(f.secondary, 0.85); ctx.lineWidth = 2;
        for (let y = 130; y < H - 130; y += 76) {
          poly(ctx, [[x0 + 19, y], [x0 + 38, y + 38], [x0 + 19, y + 76], [x0, y + 38]]);
          ctx.fillStyle = rgba(f.primary, 0.28 + (Math.floor(y / 76) % 2) * 0.25); ctx.fill(); ctx.stroke();
        }
      } else {
        // OBSIDIAN: 깨진 흑요석 파편
        for (let y = 120; y < H - 140; y += 58) {
          const a = r() * 30, b = r() * 30;
          poly(ctx, [[x0, y], [x0 + 38, y + a], [x0 + 38 - b * 0.6, y + 58], [x0, y + 44 + b * 0.4]]);
          ctx.fillStyle = linear(ctx, x0, y, x0 + 38, y + 58, ['#16121f', '#050409', rgba(f.primary, 0.75)]);
          ctx.fill(); ctx.strokeStyle = rgba(f.secondary, 0.7); ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}

/** 정적 포일 광택 (다운로드 이미지용. 화면에서는 인터랙티브 홀로그램이 추가된다) */
export function drawStaticFoil(ctx: Ctx, c: ConditionSpec) {
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  const stops = c.id === 'ALL_STAR'
    ? ['rgba(255,255,255,0)', 'rgba(140,200,255,.22)', 'rgba(255,255,255,.3)', 'rgba(255,170,240,.2)', 'rgba(255,255,255,0)', 'rgba(170,255,220,.16)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', rgba(c.glow, 0.2), 'rgba(255,255,255,.3)', rgba(c.glow, 0.18), 'rgba(255,255,255,0)', rgba(c.glow, 0.12), 'rgba(255,255,255,0)'];
  ctx.fillStyle = linear(ctx, 0, H * 0.1, W, H * 0.9, stops);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
