import type { ApiErrorCode } from '../../model';
import { ApiError, ERROR_MESSAGES, type Transport } from './client';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '');
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
const BASE = `${SUPABASE_URL}/functions/v1/api`;

/** 실제 API (Supabase Edge Function). 계약: docs/API_CONTRACT.md */
export const httpTransport: Transport = async (method, path, init = {}) => {
  if (!SUPABASE_URL || !KEY) throw new ApiError('NOT_CONFIGURED');
  const headers: Record<string, string> = { apikey: KEY };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  let body: BodyInit | undefined;
  if (init.form) body = init.form; // multipart 경계는 브라우저가 설정
  else if (init.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(init.json); }
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers, body, cache: 'no-store' });
  } catch {
    throw new ApiError('NETWORK', true);
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* 본문 없음 */ }
  if (!res.ok) {
    const raw: string | undefined = data?.errorCode;
    const code = (raw && raw in ERROR_MESSAGES ? raw : res.status === 401 ? 'SESSION_EXPIRED' : res.status === 429 ? 'RATE_LIMITED' : 'UNKNOWN') as ApiErrorCode;
    throw new ApiError(code, !!data?.retryable);
  }
  return data;
};
