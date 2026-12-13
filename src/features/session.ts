const KEY = 'nnn26.session';
const JOB = 'nnn26.job';
const REVEALED = 'nnn26.revealed';
const ASKED = 'nnn26.askedPublic';

const ls = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* 사생활 보호 모드 등 */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
};

/**
 * 새로고침·재접속 복구용. 세션 토큰과, 만료 시 재확인에 쓸 본인 이름만 기기에 보관한다.
 * (사진·카드 데이터는 저장하지 않는다)
 */
export function storedSession(): { token: string; name: string } | null {
  try {
    const v = JSON.parse(ls.get(KEY) ?? 'null');
    return v && typeof v.token === 'string' && typeof v.name === 'string' ? v : null;
  } catch { return null; }
}
export const storeSession = (token: string, name: string) => ls.set(KEY, JSON.stringify({ token, name }));
export const clearSession = () => { ls.del(KEY); ls.del(JOB); };

/** 결과를 아직 확인하지 못한 생성 작업 ID (세션 만료·재접속 후에도 같은 작업을 조회) */
export const storedJobId = () => ls.get(JOB);
export const storeJobId = (id: string) => ls.set(JOB, id);
export const clearJobId = () => ls.del(JOB);

/** 이미 개봉 연출을 본 카드인지 */
export const isRevealed = (cardId: string) => ls.get(REVEALED) === cardId;
export const markRevealed = (cardId: string) => ls.set(REVEALED, cardId);

export const wasAskedPublic = (cardId: string) => ls.get(ASKED) === cardId;
export const markAskedPublic = (cardId: string) => ls.set(ASKED, cardId);

export const newRequestKey = () =>
  crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (Math.random() * 16) >> (+c / 4)).toString(16));
