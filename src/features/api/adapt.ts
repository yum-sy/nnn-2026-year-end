/** 서버 응답(shared/schemas.ts 기준) → 프런트 뷰 모델 변환 */
import type { CollectionResponse, GeneratedCard, StatusResponse, VerifyResponse } from '../../../shared/types.ts';
import type { ApiErrorCode, Card, Collection, DetailStatKey, Job, Session } from '../../model.ts';
import { MAIN_STATS } from '../../model.ts';

/** GET /player/card 응답 (verified 에서 토큰·이름을 뺀 형태) */
export type PlayerStateWire = Omit<VerifyResponse, 'playerId' | 'displayName' | 'sessionToken'>;

export function toCard(c: GeneratedCard): Card {
  const detail = {} as Record<DetailStatKey, number>;
  for (const m of MAIN_STATS) {
    const group = (c.detailedStats as Record<string, Record<string, number>>)[m.wire] ?? {};
    for (const d of m.details) detail[d.key] = group[d.key];
  }
  return {
    id: c.id,
    overall: c.overall,
    serial: c.cardSerial,
    player: {
      number: c.playerNumber,
      nameKo: c.name,
      nameEn: c.englishName,
      nickname: c.nickname,
      jerseyNumber: c.jerseyNumber,
      positions: c.positions,
      bio: c.biography, scoutingNote: c.scoutingNote,
      effect: c.visualEffect,
      comparisonPlayer: c.comparisonPlayer,
      skills: c.signatureSkills.map((s) => ({
        kind: s.type,
        name: s.name,
        icon: s.iconId,
        // 효과 수치는 표시용 문구일 뿐 능력치에 더하지 않는다
        effect: s.effectValue == null ? s.effectLabel : `${s.effectLabel} ${s.effectValue > 0 ? '+' : ''}${s.effectValue}`,
        description: s.description,
      })),
    },
    frame: c.frameId,
    condition: c.condition,
    frontGrades: c.frontGrades,
    stats: c.summaryStats,
    detail,
    imageUrl: c.portraitUrl,
    imageMode: c.imageMode,
    generationIndex: c.generationNumber,
    createdAt: c.createdAt,
  };
}

export function toSession(w: PlayerStateWire, token: string, playerName: string): Session {
  return {
    token,
    playerName,
    allowedImageModes: w.allowedImageModes ?? ['AI', 'ORIGINAL'],
    generationsUsed: w.generationCount,
    generationsMax: w.generationCount + w.remainingGenerations,
    activeJobId: w.activeJobId,
    card: w.currentCard ? toCard(w.currentCard) : null,
    isPublic: w.collectionVisibility,
  };
}

export function toJob(w: Pick<StatusResponse, 'jobId' | 'status'> & { error?: StatusResponse['error'] }): Job {
  return { id: w.jobId, status: w.status, errorCode: (w.error?.errorCode as ApiErrorCode | undefined) ?? null };
}

export function toCollection(w: CollectionResponse): Collection {
  return {
    total: w.totalSlots,
    unlocked: w.revealedCount,
    complete: w.collectionComplete,
    slots: w.slots.map((s) => ({ slot: s.playerNumber, card: s.card ? toCard(s.card) : null })),
  };
}
