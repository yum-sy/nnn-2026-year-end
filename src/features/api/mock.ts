import { MAX_GENERATIONS } from '../../../shared/constants';
/**
 * Mock 전송 계층 — 실제 API와 같은 경로·같은 응답 형식(shared/schemas.ts)을 브라우저 안에서 흉내 낸다.
 * 컨디션·프레임·능력치 추첨은 서버와 동일한 shared/draw.ts 를 그대로 사용한다.
 * 상태는 localStorage에 저장해 새로고침·재접속 복구를 재현한다. 선수는 모두 가상의 인물이다.
 * 개발 서버 전용: 운영 빌드에는 포함되지 않는다 (vite.config.ts 의 __MOCK__).
 *
 * 테스트용 쿼리: ?fail=1 (AI 생성 실패), ?complete=1 (컬렉션 21명 공개), ?frame=PG_SAPPHIRE, ?cond=PRIME
 */
import { normalizeName } from '../../../shared/constants.ts';
import { draw } from '../../../shared/draw.ts';
import type { GeneratedCard, PlayerProfile, Position } from '../../../shared/types.ts';
import type { ApiErrorCode, Card, Condition, EffectId, FrameId } from '../../model';
import { MAIN_STATS } from '../../model';
import { toCard } from './adapt';
import { ApiError, type Transport } from './client';

const KEY = 'nnn26.mock.v2';
const T_QUEUE = 2500, T_GEN = 7000, T_ORIGINAL = 1500;
const EFFECTS: EffectId[] = ['FIRE', 'LIGHTNING', 'ICE', 'SHIELD', 'TITAN', 'VISION', 'AURA', 'COSMIC'];

type SkillWire = PlayerProfile['signatureSkills'][number];
const S = (type: SkillWire['type'], name: string, iconId: string, effectLabel: string, effectValue: number | null, description: string): SkillWire =>
  ({ id: type.toLowerCase(), type, name, iconId, effectLabel, effectValue, description });

const SERIOUS: SkillWire[] = [
  S('BASKETBALL', 'LIMITLESS RANGE', 'target', 'Long-range shooting', 15, '장거리에서도 주저하지 않는 타고난 슈터.'),
  S('BASKETBALL', 'FLOOR GENERAL', 'eye', 'Court Vision', 18, '코트 전체를 읽고 한 박자 빠르게 경기를 조율한다.'),
  S('BASKETBALL', 'LOCKDOWN', 'lock', 'Perimeter Defense', 20, '맡은 상대는 그날 경기에서 조용해진다.'),
  S('BASKETBALL', 'PAINT BEAST', 'wall', 'Inside Scoring', 17, '골밑에서는 누구도 쉽게 밀어낼 수 없다.'),
  S('BASKETBALL', 'CLUTCH GENE', 'clock', 'Late-game shooting', 22, '마지막 1분, 공은 결국 이 선수에게 간다.'),
  S('BASKETBALL', 'FAST BREAK', 'bolt', 'Transition Speed', 16, '리바운드와 동시에 이미 반대편 골밑에 있다.'),
];
const HUMOR: SkillWire[] = [
  S('HUMOR', 'AFTER PARTY MVP', 'cheers', 'Team Chemistry', 30, '경기가 끝난 순간부터 진정한 체력이 발휘된다.'),
  S('HUMOR', 'TRASH TALK KING', 'mic', 'Opponent Focus', -25, '입으로 먼저 2점을 넣고 시작한다.'),
  S('HUMOR', 'ALWAYS LATE', 'clock', '4th Quarter Energy', 40, '늦게 도착한 만큼 체력은 가장 많이 남아 있다.'),
  S('HUMOR', 'GROUP CHAT CAPTAIN', 'crown', 'Attendance', 99, '단톡방 공지는 누구보다 빠르고 정확하다.'),
  S('HUMOR', 'SNACK SPONSOR', 'humor', 'Team Morale', null, '간식이 등장하는 순간 팀 분위기가 살아난다.'),
];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SEEDS: [string, string | null, string, string | null, Position[], string][] = [
  ['홍길동', 'GILDONG HONG', 'THE PHANTOM', '7', ['PG'], '동에 번쩍 서에 번쩍, 코트 어디에나 나타나는 포인트가드. 빠른 판단과 정확한 패스로 팀의 공격을 설계하며, 승부처에서는 직접 해결하는 대담함까지 갖췄다.'],
  ['김철수', 'CHEOLSU KIM', 'IRON SHOOTER', '23', ['SG'], '꾸준한 훈련으로 다져진 슈팅 폼이 강점인 슈팅가드. 캐치 앤 슛과 무빙 슛 모두 안정적이며, 2026 시즌 팀에서 가장 믿음직한 외곽 자원으로 활약했다.'],
  ['이영희', 'YOUNGHEE LEE', 'SILK', '11', ['SF'], '부드러운 스텝과 유려한 마무리를 겸비한 스몰포워드. 공수 양면에서 빈틈을 메우는 다재다능함으로 어떤 라인업에서도 제 몫을 해낸다.'],
  ['박민수', 'MINSU PARK', 'BULLDOZER', '34', ['PF'], '몸싸움을 두려워하지 않는 파워포워드. 스크린과 박스아웃 같은 궂은일을 도맡으며 팀의 골밑을 든든하게 지킨다.'],
  ['최강산', 'KANGSAN CHOI', 'THE MOUNTAIN', '55', ['C'], '골밑에 서 있는 것만으로도 상대의 선택지를 지우는 센터. 높이와 힘, 그리고 침착한 마무리로 페인트존을 지배한다.'],
  ['정하늘', 'HANEUL JUNG', 'SKYWALKER', '3', ['PG', 'SG'], '볼 핸들링과 득점력을 모두 갖춘 콤보 가드. 템포 조절과 돌파, 풀업 점퍼를 자유롭게 오가며 수비를 흔든다.'],
  ['강바람', 'BARAM KANG', 'WINDRUNNER', '8', ['SG', 'SF'], '쉬지 않는 오프 더 볼 움직임이 트레이드마크인 윙 플레이어. 속공 상황에서의 마무리와 끈질긴 수비가 돋보인다.'],
  ['윤대지', 'DAEJI YOON', 'BEDROCK', '44', ['SF', 'PF'], '내외곽을 오가며 미스매치를 만들어내는 포워드. 리바운드 가담과 헬프 수비로 팀에 에너지를 불어넣는다.'],
  ['장태산', 'TAESAN JANG', 'TWIN TOWER', '50', ['PF', 'C'], '높이와 기동력을 겸비한 빅맨. 픽앤롤 마무리와 림 프로텍팅 모두에 능하며 골밑 싸움의 중심을 잡는다.'],
  ['임번개', null, 'FLASH', '1', ['PG'], '첫 스텝 하나로 수비를 무너뜨리는 스피드형 가드. 트랜지션 상황에서 가장 위협적인 선수다.'],
  ['한여름', 'YEOREUM HAN', 'HEATWAVE', '24', ['SG'], '한번 불붙으면 멈추지 않는 스코어러. 연속 득점으로 경기의 흐름을 단숨에 가져온다.'],
  ['오로라', 'RORA OH', 'NORTHERN LIGHT', '17', ['SF'], '우아한 플레이로 코트를 물들이는 올라운더. 필요한 순간 필요한 플레이를 정확히 골라낸다.'],
  ['서강철', 'KANGCHEOL SEO', 'STEEL WALL', '42', ['PF'], '단단한 수비와 허슬 플레이의 상징. 루즈볼을 향해 가장 먼저 몸을 던지는 선수다.'],
  // 긴 이름·긴 별명·긴 소개 검증용
  ['남궁빛나라', 'BITNARA NAMGUNG', 'THE ILLUMINATOR SUPREME OF THE PAINT', '99', ['C'], '긴 이름만큼이나 긴 윙스팬을 자랑하는 센터. 블록과 리바운드로 골밑을 환하게 밝히며, 수비 리바운드를 잡는 순간 곧바로 아웃렛 패스를 뿌려 속공의 출발점이 된다. 경기 내내 쉬지 않고 동료에게 말을 걸어 수비 위치를 잡아 주는 코트 위의 사령관이기도 하다. 2026 시즌에는 팀 내 최다 블록과 최다 박스아웃을 동시에 기록했고, 뒤풀이 장소 예약까지 도맡으며 코트 안팎에서 팀의 중심을 지켰다.'],
  ['테스트', 'TEST PLAYER', 'ROOKIE LEGEND', null, ['PG', 'SF'], '기능 확인을 위한 테스트 선수. 어떤 포지션에서도 묵묵히 제 역할을 다한다.'],
];

for(let n=16;n<=21;n++) SEEDS.push(['테스트 선수 '+n,null,'TEAM PLAYER',String(n),['SF'],'전당 명단 테스트 선수.']);

const ROSTER: PlayerProfile[] = SEEDS.map(([name, englishName, nickname, jerseyNumber, positions, biography], i) => {
  const r = rng(i * 131 + 7);
  const baseStats = Object.fromEntries(MAIN_STATS.map((m) => [m.wire, Object.fromEntries(m.details.map((d) => [d.key, 84 + Math.floor(r() * 13)]))]));
  return {
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    playerNumber: i + 1, name, normalizedName: normalizeName(name), englishName, jerseyNumber, positions, nickname,
    overall: 99, rarity: 'LEGENDARY', visualEffect: EFFECTS[i % EFFECTS.length],
    signatureSkills: [SERIOUS[i % SERIOUS.length], HUMOR[i % HUMOR.length]], biography,
    baseStats: baseStats as PlayerProfile['baseStats'],
    portraitDirection: { pose: '-', expression: '-', cameraAngle: '-', lighting: '-', styleNotes: '-', uniformPreference: 'AUTO' },
    enabled: true,
  };
});
const PRESET_PUBLIC = [0, 1, 2, 3, 4, 5, 8, 10, 13];

type Draft = ReturnType<typeof draw>;
interface JobState { id: string; key: string; status: 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED'; createdAt: number; draft: Draft; photo: string; fail: boolean }
interface PlayerState { count: number; card: GeneratedCard | null; visible: boolean; job: JobState | null }
interface Store { players: Record<number, PlayerState> }

const load = (): Store => { try { return JSON.parse(localStorage.getItem(KEY) || '') as Store; } catch { return { players: {} }; } };
const save = (s: Store) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 용량 초과 시 무시 */ } };
const params = () => new URLSearchParams(location.search);
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const uuid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (Math.random() * 16) >> (+c / 4)).toString(16));
const fail = (code: ApiErrorCode, retryable = false): never => { throw new ApiError(code, retryable); };
const stateOf = (store: Store, i: number) => (store.players[i] ??= { count: 0, card: null, visible: false, job: null });

function finalize(p: PlayerProfile, d: Draft, gen: number, portraitUrl: string): GeneratedCard {
  const { path: _path, direction: _direction, ...rest } = d;
  const forcedFrame = params().get('frame'), forcedCond = params().get('cond');
  return {
    ...rest,
    ...(forcedFrame ? { frameId: forcedFrame } : {}), ...(forcedCond ? { condition: forcedCond } : {}),
    generationNumber: gen, portraitUrl,
    cardSerial: `NNN26-${String(p.playerNumber).padStart(2, '0')}-0${gen}`,
  } as GeneratedCard;
}

/** 경과 시간으로 작업을 전진시킨다 → 브라우저를 닫았다 열어도 '서버'는 계속 진행된 것처럼 동작 */
function advance(store: Store, i: number) {
  const st = stateOf(store, i), job = st.job;
  if (!job || job.status === 'SUCCEEDED' || job.status === 'FAILED') return;
  const el = Date.now() - job.createdAt, original = job.draft.imageMode === 'ORIGINAL';
  if (el < (original ? 500 : T_QUEUE)) job.status = 'QUEUED';
  else if (el < (original ? T_ORIGINAL : T_QUEUE + T_GEN)) job.status = 'PROCESSING';
  else if (job.fail && !original) { job.status = 'FAILED'; job.photo = ''; }
  else {
    job.status = 'SUCCEEDED';
    if (!st.card && st.count === 0) st.visible = true;
    st.card = finalize(ROSTER[i], job.draft, st.count + 1, job.photo);
    st.count += 1;
    job.photo = '';
  }
  save(store);
}

const STAGE = { QUEUED: 'WAITING', PROCESSING: 'GENERATING_IMAGE', SUCCEEDED: 'FINALIZED', FAILED: 'FAILED' } as const;
const jobWire = (j: JobState) => ({ jobId: j.id, status: j.status, stage: STAGE[j.status] });
function stateWire(store: Store, i: number) {
  advance(store, i);
  const st = stateOf(store, i);
  const active = st.job && (st.job.status === 'QUEUED' || st.job.status === 'PROCESSING') ? st.job.id : null;
  return { currentCard: st.card, generationCount: st.count, remainingGenerations: MAX_GENERATIONS - st.count, collectionVisibility: st.visible, activeJobId: active };
}
function auth(token?: string | null) {
  const m = /^mock\.(\d+)$/.exec(token ?? '');
  if (!m) fail('SESSION_EXPIRED');
  return Number(m![1]);
}

/** 가상의 선수 화보(실루엣) — 실제 AI 이미지를 대신하는 플레이스홀더 */
const portraitCache = new Map<number, string>();
function placeholderPortrait(i: number): string {
  const hit = portraitCache.get(i);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 768; c.height = 1024;
  const x = c.getContext('2d')!;
  const r = rng(i * 977 + 13), hue = Math.floor(r() * 360);
  const bg = x.createLinearGradient(0, 0, 0, 1024);
  bg.addColorStop(0, `hsl(${hue} 32% 20%)`); bg.addColorStop(0.7, `hsl(${hue} 30% 8%)`); bg.addColorStop(1, '#050608');
  x.fillStyle = bg; x.fillRect(0, 0, 768, 1024);
  for (let k = 0; k < 4; k++) { // 경기장 조명
    const lx = 90 + k * 196, g = x.createRadialGradient(lx, -30, 0, lx, -30, 700);
    g.addColorStop(0, `hsla(${hue + k * 14} 90% 88% / .42)`); g.addColorStop(1, 'transparent');
    x.fillStyle = g; x.fillRect(0, 0, 768, 1024);
  }
  for (let k = 0; k < 120; k++) { x.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.1})`; x.beginPath(); x.arc(r() * 768, 260 + r() * 200, 2 + r() * 5, 0, 7); x.fill(); } // 관중석 보케
  const tone = 44 + (i % 4) * 6;
  const skin = x.createLinearGradient(250, 0, 520, 0);
  skin.addColorStop(0, `hsl(24 38% ${tone - 16}%)`); skin.addColorStop(0.45, `hsl(24 42% ${tone + 8}%)`); skin.addColorStop(1, `hsl(22 36% ${tone - 10}%)`);
  const dark = i % 2 === 0, jersey = dark ? '#111217' : '#f1f1ee', ink = dark ? '#f1f1ee' : '#111217';
  // 팔·어깨
  x.fillStyle = skin;
  x.beginPath(); x.moveTo(70, 1024); x.bezierCurveTo(70, 700, 150, 560, 300, 520); x.lineTo(468, 520); x.bezierCurveTo(618, 560, 698, 700, 698, 1024); x.fill();
  // 유니폼
  const jg = x.createLinearGradient(180, 0, 590, 0);
  jg.addColorStop(0, dark ? '#050507' : '#c9c9c4'); jg.addColorStop(0.5, jersey); jg.addColorStop(1, dark ? '#050507' : '#bdbdb8');
  x.fillStyle = jg;
  x.beginPath(); x.moveTo(170, 1024); x.lineTo(196, 600); x.quadraticCurveTo(262, 540, 300, 520); x.quadraticCurveTo(384, 660, 468, 520); x.quadraticCurveTo(506, 540, 572, 600); x.lineTo(598, 1024); x.fill();
  x.strokeStyle = ink; x.lineWidth = 7; x.beginPath(); x.moveTo(300, 520); x.quadraticCurveTo(384, 660, 468, 520); x.stroke();
  x.fillStyle = ink; x.font = '900 190px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.fillText(ROSTER[i].jerseyNumber ?? '0', 384, 900);
  // 목·얼굴·머리
  x.fillStyle = skin; x.fillRect(334, 420, 100, 130);
  x.beginPath(); x.ellipse(384, 318, 108, 136, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#0c0c0f'; x.beginPath(); x.ellipse(384, 236, 114, 84, 0, Math.PI, 0); x.fill(); x.fillRect(270, 232, 228, 26);
  x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(322, 318, 40, 9); x.fillRect(406, 318, 40, 9);
  x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(352, 392, 64, 7);
  const url = c.toDataURL('image/jpeg', 0.86);
  portraitCache.set(i, url);
  return url;
}

async function shrink(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const s = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82); // localStorage 용량 때문에 mock에서만 축소 저장
  } catch { return fail('INVALID_IMAGE'); } finally { URL.revokeObjectURL(url); }
}

function presetCard(i: number): GeneratedCard {
  const p = ROSTER[i], id = `10000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
  return finalize(p, draw(p, id, 'AI', rng(1000 + i * 37)), 1, placeholderPortrait(i));
}

export const mockTransport: Transport = async (method, path, init = {}) => {
  const [route, query] = path.split('?');
  const key = `${method} ${route}`;
  await delay(key === 'POST /generation/create' ? 700 : 250);
  const store = load();

  if (key === 'GET /collection') {
    const all = params().get('complete') === '1';
    const slots = ROSTER.map((_, i) => {
      const st = store.players[i];
      const card = st?.card ? (st.visible ? st.card : null) : all || PRESET_PUBLIC.includes(i) ? presetCard(i) : null;
      return { playerNumber: i + 1, card };
    });
    const revealedCount = slots.filter((s) => s.card).length;
    return { totalSlots: 21, slots, revealedCount, collectionComplete: revealedCount === 21 };
  }
  if (key === 'POST /player/verify') {
    const name = normalizeName(String((init.json as { name?: string })?.name ?? ''));
    const i = ROSTER.findIndex((p) => p.normalizedName === name);
    if (i < 0) fail('PLAYER_NOT_FOUND');
    return { ...stateWire(store, i), playerId: ROSTER[i].id, displayName: ROSTER[i].name, sessionToken: `mock.${i}` };
  }
  const i = auth(init.token);
  const st = stateOf(store, i);
  if (key === 'GET /player/card') return stateWire(store, i);
  if (key === 'POST /player/visibility') {
    st.visible = !!(init.json as { visible?: boolean })?.visible;
    save(store);
    return { success: true, collectionVisibility: st.visible };
  }
  if (key === 'GET /generation/status') {
    advance(store, i);
    const job = st.job;
    if (!job || job.id !== new URLSearchParams(query).get('jobId')) return fail('NOT_FOUND');
    return {
      ...jobWire(job), generationCount: st.count, remainingGenerations: MAX_GENERATIONS - st.count,
      card: job.status === 'SUCCEEDED' && st.card?.id === job.id ? st.card : null,
      error: job.status === 'FAILED' ? { errorCode: 'IMAGE_GENERATION_FAILED', message: 'IMAGE_GENERATION_FAILED', retryable: false } : null,
    };
  }
  if (key === 'POST /generation/create') {
    const form = init.form;
    if (!form || form.get('imageConsent') !== 'true') return fail('CONSENT_REQUIRED');
    const rkey = String(form.get('idempotencyKey') ?? ''), mode = form.get('imageMode') === 'ORIGINAL' ? 'ORIGINAL' : 'AI';
    advance(store, i);
    if (st.job && st.job.key === rkey) return jobWire(st.job); // 같은 요청의 재전송 → 같은 작업
    if (st.job && (st.job.status === 'QUEUED' || st.job.status === 'PROCESSING')) fail('GENERATION_IN_PROGRESS');
    if (st.count >= MAX_GENERATIONS) fail('GENERATION_LIMIT_REACHED');
    if (st.card && form.get('replacementConfirmed') !== 'true') fail('REPLACEMENT_CONFIRMATION_REQUIRED');
    const photo = form.get('photo');
    if (!(photo instanceof Blob) || !photo.size) return fail('INVALID_IMAGE');
    if (photo.size > 10 * 1024 * 1024) fail('IMAGE_TOO_LARGE');
    const id = uuid();
    st.job = { id, key: rkey, status: 'QUEUED', createdAt: Date.now(), draft: draw(ROSTER[i], id, mode), photo: await shrink(photo), fail: params().get('fail') === '1' };
    save(store);
    return jobWire(st.job);
  }
  return fail('NOT_FOUND');
};

/** 디자인 검수용: 임의 조합의 샘플 카드 (/#gallery) */
export function sampleCard(i: number, frame: FrameId, condition: Condition, effect: EffectId): Card {
  const c = toCard(presetCard(i % ROSTER.length));
  return { ...c, id: `${c.id}-${frame}-${condition}-${effect}`, frame, condition, player: { ...c.player, effect } };
}
export const MOCK_ROSTER_SIZE = ROSTER.length;
