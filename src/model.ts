/**
 * 프런트엔드 내부 뷰 모델.
 * 서버와 주고받는 형식(계약)은 shared/schemas.ts(Codex 관리)가 기준이고,
 * src/features/api/adapt.ts 에서 이 뷰 모델로 변환한다.
 */
import type { GeneratedCard } from '../shared/types.ts';

export type Position = GeneratedCard['positions'][number];
export type FrameId = GeneratedCard['frameId'];
export type Condition = GeneratedCard['condition'];
export type EffectId = GeneratedCard['visualEffect'];
export type ImageMode = GeneratedCard['imageMode'];
export type MainStatKey = 'SHO' | 'FIN' | 'PLY' | 'DEF' | 'REB' | 'PHY';

export type DetailStatKey =
  | 'threePoint' | 'midRange' | 'freeThrow'
  | 'layup' | 'insideScoring' | 'driving'
  | 'passing' | 'ballHandling' | 'courtVision'
  | 'perimeterDefense' | 'steal' | 'block'
  | 'offensiveRebound' | 'defensiveRebound' | 'boxOut'
  | 'speed' | 'stamina' | 'strength';

export interface Skill {
  kind: 'BASKETBALL' | 'HUMOR';
  name: string;        // 영문 스킬명
  icon: string;        // iconId (선수 DB 자유 입력값 → icons.ts 에서 해석)
  effect: string;      // 예: "Long-range shooting +15"
  description: string; // 한글 설명
}

export interface CardPlayer {
  number: number;              // 선수 고유번호 1..15
  nameKo: string;
  nameEn?: string | null;
  nickname: string;
  jerseyNumber?: string | null;
  positions: Position[];
  bio: string;
  effect: EffectId;
  skills: Skill[];
  scoutingNote?: string;
  comparisonPlayer?: string | null;
}

export interface Card {
  overall: number;
  id: string;
  serial: string;
  player: CardPlayer;
  frame: FrameId;              // 서버가 선택. 프런트에서 재추첨하지 않는다.
  condition: Condition;
  frontGrades?: GeneratedCard['frontGrades'];
  stats: Record<MainStatKey, number>;
  detail: Record<DetailStatKey, number>;
  imageUrl: string;            // 서명 URL(5분 유효). 캐시는 card.id 기준.
  imageMode: ImageMode;
  generationIndex: number;
  createdAt: string;
}

export type JobStatus = 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED';
export interface Job {
  id: string;
  status: JobStatus;
  errorCode?: ApiErrorCode | null;
}

export interface Session {
  allowedImageModes: ImageMode[];
  token: string;
  playerName: string;
  generationsUsed: number;
  generationsMax: number;
  activeJobId: string | null;
  card: Card | null;
  isPublic: boolean;           // 팀 컬렉션 공개 여부(선수 단위)
}

export interface CollectionSlot { slot: number; card: Card | null }
export interface Collection { total: number; unlocked: number; complete: boolean; slots: CollectionSlot[] }

/** 서버 errorCode + 클라이언트 전용 코드 */
export type ApiErrorCode =
  | 'INVALID_REQUEST' | 'PLAYER_NOT_FOUND' | 'PLAYER_DISABLED' | 'INVALID_IMAGE' | 'IMAGE_TOO_LARGE' | 'CONSENT_REQUIRED'
  | 'SESSION_EXPIRED' | 'GENERATION_LIMIT_REACHED' | 'GENERATION_IN_PROGRESS' | 'REPLACEMENT_CONFIRMATION_REQUIRED'
  | 'RATE_LIMITED' | 'SERVICE_PAUSED' | 'IMAGE_GENERATION_FAILED' | 'STORAGE_FAILED' | 'INTERNAL_ERROR' | 'NOT_FOUND' | 'FORBIDDEN'
  | 'NETWORK' | 'UNSUPPORTED_FORMAT' | 'NOT_CONFIGURED' | 'UNKNOWN';

export const MAIN_STATS: { key: MainStatKey; label: string; group: string; wire: string; details: { key: DetailStatKey; label: string }[] }[] = [
  { key: 'SHO', label: 'Shooting', group: 'SHOOTING', wire: 'shooting', details: [
    { key: 'threePoint', label: '3PT' }, { key: 'midRange', label: 'MID-RANGE' }, { key: 'freeThrow', label: 'FREE THROW' }] },
  { key: 'FIN', label: 'Finishing', group: 'FINISHING', wire: 'finishing', details: [
    { key: 'layup', label: 'LAYUP' }, { key: 'insideScoring', label: 'INSIDE SCORING' }, { key: 'driving', label: 'DRIVING' }] },
  { key: 'PLY', label: 'Playmaking', group: 'PLAYMAKING', wire: 'playmaking', details: [
    { key: 'passing', label: 'PASSING' }, { key: 'ballHandling', label: 'BALL HANDLING' }, { key: 'courtVision', label: 'COURT VISION' }] },
  { key: 'DEF', label: 'Defense', group: 'DEFENSE', wire: 'defense', details: [
    { key: 'perimeterDefense', label: 'PERIMETER DEFENSE' }, { key: 'steal', label: 'STEAL' }, { key: 'block', label: 'BLOCK' }] },
  { key: 'REB', label: 'Rebounding', group: 'REBOUNDING', wire: 'rebounding', details: [
    { key: 'offensiveRebound', label: 'OFFENSIVE REBOUND' }, { key: 'defensiveRebound', label: 'DEFENSIVE REBOUND' }, { key: 'boxOut', label: 'BOX OUT' }] },
  { key: 'PHY', label: 'Physical', group: 'PHYSICAL', wire: 'physical', details: [
    { key: 'speed', label: 'SPEED' }, { key: 'stamina', label: 'STAMINA' }, { key: 'strength', label: 'STRENGTH' }] },
];

export const CONDITION_LABEL: Record<Condition, string> = { PRIME: 'PRIME', ALL_STAR: 'ALL-STAR', VETERAN: 'VETERAN' };
