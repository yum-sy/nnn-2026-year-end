import type { CollectionResponse, StatusResponse, VerifyResponse } from '../../../shared/types.ts';
import type { ApiErrorCode, Collection, ImageMode, Job, Session } from '../../model';
import { toCollection, toJob, toSession, type PlayerStateWire } from './adapt';

export class ApiError extends Error {
  code: ApiErrorCode;
  retryable: boolean;
  constructor(code: ApiErrorCode, retryable = false) {
    super(code);
    this.code = code;
    this.retryable = retryable;
  }
}

/** 전송 계층. 실제 HTTP와 Mock이 같은 경로·같은 응답 형식(docs/API_CONTRACT.md)을 구현한다. */
export interface RequestInitLite { json?: unknown; form?: FormData; token?: string | null }
export type Transport = (method: 'GET' | 'POST', path: string, init?: RequestInitLite) => Promise<unknown>;

/** 계약: 4초마다 조회, 복귀 시 즉시 조회 */
export const POLL_INTERVAL_MS = 4000;
export const USE_MOCK = __MOCK__;

let transportPromise: Promise<Transport> | null = null;
function transport(): Promise<Transport> {
  // __MOCK__ 은 빌드 시점 상수 → 운영 번들에는 Mock 코드가 포함되지 않는다
  transportPromise ??= __MOCK__ ? import('./mock').then((m) => m.mockTransport) : import('./http').then((m) => m.httpTransport);
  return transportPromise;
}
async function call<T>(method: 'GET' | 'POST', path: string, init?: RequestInitLite): Promise<T> {
  return (await (await transport())(method, path, init)) as T;
}

export interface CreateOptions { idempotencyKey: string; replacementConfirmed: boolean; imageMode: ImageMode }

export const api = {
  async login(name: string): Promise<Session> {
    const w = await call<VerifyResponse>('POST', '/player/verify', { json: { name } });
    return toSession(w, w.sessionToken, w.displayName);
  },
  async getSession(token: string, playerName: string): Promise<Session> {
    return toSession(await call<PlayerStateWire>('GET', '/player/card', { token }), token, playerName);
  },
  async createJob(token: string, photo: Blob, o: CreateOptions): Promise<Job> {
    const form = new FormData();
    form.append('photo', photo, 'photo.jpg');
    form.append('idempotencyKey', o.idempotencyKey);
    form.append('imageConsent', 'true');
    form.append('replacementConfirmed', String(o.replacementConfirmed));
    form.append('imageMode', o.imageMode);
    return toJob(await call<StatusResponse>('POST', '/generation/create', { form, token }));
  },
  async getJob(token: string, jobId: string): Promise<Job> {
    return toJob(await call<StatusResponse>('GET', `/generation/status?jobId=${encodeURIComponent(jobId)}`, { token }));
  },
  async setVisibility(token: string, visible: boolean): Promise<boolean> {
    return (await call<{ collectionVisibility: boolean }>('POST', '/player/visibility', { json: { visible }, token })).collectionVisibility;
  },
  async getCollection(): Promise<Collection> {
    return toCollection(await call<CollectionResponse>('GET', '/collection'));
  },
};

export const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  PLAYER_NOT_FOUND: '2026 송년 기념 카드 생성 권한이 없습니다.',
  PLAYER_DISABLED: '2026 송년 기념 카드 생성 권한이 없습니다.',
  INVALID_IMAGE: '사진을 확인할 수 없습니다. 얼굴이 선명한 JPG·PNG 사진으로 다시 시도해 주세요.',
  IMAGE_TOO_LARGE: '사진 용량이 너무 큽니다. 10MB 이하의 사진을 사용해 주세요.',
  UNSUPPORTED_FORMAT: '지원하지 않는 이미지 형식입니다. JPG 또는 PNG 사진을 사용해 주세요.',
  CONSENT_REQUIRED: '사진 사용에 동의해야 카드를 만들 수 있습니다.',
  SESSION_EXPIRED: '세션이 만료되었습니다. 이름을 다시 입력해 주세요.',
  GENERATION_LIMIT_REACHED: '카드 생성 횟수(3회)를 모두 사용했습니다.',
  GENERATION_IN_PROGRESS: '이미 생성 중인 카드가 있습니다. 진행 중인 작업으로 이동합니다.',
  REPLACEMENT_CONFIRMATION_REQUIRED: '현재 카드를 교체하려면 재생성 확인이 필요합니다.',
  RATE_LIMITED: '요청이 많아 잠시 대기 중입니다. 잠시 후 다시 시도해 주세요.',
  SERVICE_PAUSED: '지금은 카드 생성이 잠시 중단되어 있습니다. 운영자에게 문의해 주세요.',
  IMAGE_GENERATION_FAILED: 'AI 이미지 생성에 실패했습니다. 생성 횟수는 차감되지 않았습니다.',
  STORAGE_FAILED: '이미지를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
  INTERNAL_ERROR: '서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  INVALID_REQUEST: '요청을 처리할 수 없습니다. 다시 시도해 주세요.',
  NOT_FOUND: '정보를 찾을 수 없습니다.',
  FORBIDDEN: '이 주소에서는 서비스를 이용할 수 없습니다.',
  NETWORK: '네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
  NOT_CONFIGURED: '서비스 설정이 아직 완료되지 않았습니다. 운영자에게 문의해 주세요.',
  UNKNOWN: '알 수 없는 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
};

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return ERROR_MESSAGES[e.code] ?? ERROR_MESSAGES.UNKNOWN;
  return ERROR_MESSAGES.UNKNOWN;
}
export const isCode = (e: unknown, ...codes: ApiErrorCode[]) => e instanceof ApiError && codes.includes(e.code);
