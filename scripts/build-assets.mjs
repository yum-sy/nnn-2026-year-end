// NNN 로고 원본(검정 배경 + 흰색 로고)에서 웹용 에셋을 생성한다.
// 사용: node scripts/build-assets.mjs "<원본 PNG 경로>"
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const src = process.argv[2];
if (!src) throw new Error('원본 로고 PNG 경로를 인자로 전달하세요.');
mkdirSync('public', { recursive: true });
mkdirSync('src/assets', { recursive: true });

// 로고 영역만 크롭 (우하단 워터마크 제외). 원본 2816x1504 기준.
const full = { left: 920, top: 250, width: 980, height: 780 };
const ball = { left: 1225, top: 250, width: 370, height: 350 };

async function alphaMask(region, width) {
  // 밝기를 알파로 사용 → 투명 배경 로고
  const { data, info } = await sharp(src).extract(region).resize({ width }).greyscale().raw().toBuffer({ resolveWithObject: true });
  return { data, info };
}
async function tinted(region, width, [r, g, b]) {
  const { data, info } = await alphaMask(region, width);
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const a = data[i] < 24 ? 0 : data[i];
    out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = a;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png();
}

await (await tinted(full, 720, [248, 249, 250])).toFile('src/assets/logo-white.png');
await (await tinted(full, 720, [8, 9, 13])).toFile('src/assets/logo-black.png');
await (await tinted(full, 720, [212, 175, 55])).toFile('src/assets/logo-gold.png');
await (await tinted(ball, 300, [248, 249, 250])).toFile('src/assets/symbol-white.png');
await (await tinted(ball, 300, [212, 175, 55])).toFile('src/assets/symbol-gold.png');

const goldLogo = await (await tinted(full, 720, [246, 230, 180])).toBuffer();

async function icon(size, file) {
  const logo = await sharp(goldLogo).resize({ width: Math.round(size * 0.8) }).toBuffer();
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs><radialGradient id="g" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#2a2110"/><stop offset="1" stop-color="#08090D"/></radialGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  await sharp(bg).composite([{ input: logo, gravity: 'centre' }]).png().toFile(file);
}
await icon(64, 'public/favicon.png');
await icon(180, 'public/apple-touch-icon.png');
await icon(512, 'public/icon-512.png');

// OG 이미지 1200x630: 로고 + 황금빛 카드팩 실루엣
const ogLogo = await sharp(goldLogo).resize({ width: 300 }).toBuffer();
const og = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="bg" cx="72%" cy="50%" r="70%"><stop offset="0" stop-color="#3a2a08"/><stop offset=".45" stop-color="#14100a"/><stop offset="1" stop-color="#08090D"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8A6516"/><stop offset=".3" stop-color="#D4AF37"/><stop offset=".5" stop-color="#FFF3C4"/><stop offset=".7" stop-color="#D4AF37"/><stop offset="1" stop-color="#7A5A12"/></linearGradient>
    <linearGradient id="pack" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1610"/><stop offset=".5" stop-color="#3b2c0c"/><stop offset="1" stop-color="#120e08"/></linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="28"/></filter>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <g opacity=".5" stroke="#D4AF37" stroke-width="1">
    ${Array.from({ length: 18 }, (_, i) => `<line x1="870" y1="315" x2="${870 + 900 * Math.cos((i / 18) * Math.PI * 2)}" y2="${315 + 900 * Math.sin((i / 18) * Math.PI * 2)}" opacity=".18"/>`).join('')}
  </g>
  <ellipse cx="870" cy="315" rx="230" ry="260" fill="#FFD35A" opacity=".35" filter="url(#glow)"/>
  <g transform="rotate(8 870 315)">
    <rect x="725" y="95" width="290" height="440" rx="14" fill="url(#pack)" stroke="url(#gold)" stroke-width="6"/>
    <path d="M725 135 h290 M725 495 h290" stroke="url(#gold)" stroke-width="3"/>
    <path d="M725 109 l14 -14 l14 14 l14 -14 l14 14 l14 -14 l14 14 l14 -14 l14 14 l14 -14 l14 14 l14 -14 l14 14 l14 -14 l14 14 l14 -14 l14 14 l14 -14 l14 14 l14 -14 l10 10" fill="none" stroke="url(#gold)" stroke-width="2" opacity=".7"/>
    <text x="870" y="452" text-anchor="middle" font-family="Impact, 'Arial Narrow', sans-serif" font-size="26" letter-spacing="3" fill="url(#gold)">LEGENDARY PACK</text>
    <text x="870" y="482" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="13" letter-spacing="5" fill="#F6E6B4" opacity=".8">2026 YEAR-END EDITION</text>
  </g>
  <text x="80" y="285" font-family="Impact, 'Arial Narrow', sans-serif" font-size="104" fill="url(#gold)" letter-spacing="2">NNN 2026</text>
  <text x="82" y="345" font-family="Impact, 'Arial Narrow', sans-serif" font-size="46" fill="#F8F9FA" letter-spacing="8">YEAR-END COLLECTION</text>
  <rect x="82" y="378" width="90" height="4" fill="url(#gold)"/>
  <text x="82" y="430" font-family="Helvetica, Arial, sans-serif" font-size="24" fill="#F6E6B4" letter-spacing="7">EVERY PLAYER, A LEGEND.</text>
  <text x="82" y="560" font-family="Helvetica, Arial, sans-serif" font-size="17" fill="#C8D1DC" letter-spacing="5" opacity=".75">LIMITED EDITION PLAYER CARDS</text>
</svg>`);
const packLogo = await sharp(goldLogo).resize({ width: 190 }).rotate(8, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
await sharp(og).composite([{ input: packLogo, left: 770, top: 170 }]).png().toFile('public/og-image.png');
void ogLogo;
console.log('assets built');
