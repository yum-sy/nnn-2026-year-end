// 프런트엔드(Claude Code 담당): 서버 응답 → 화면 모델 변환과 스킬 아이콘 해석 검증
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { draw } from '../shared/draw.ts'
import { card as generatedCard, collection as collectionResponse, playerState, status as statusResponse } from '../shared/schemas.ts'
import { toCard, toCollection, toJob, toSession } from '../src/features/api/adapt.ts'
import { MAIN_STATS } from '../src/model.ts'
import { ICON_IDS, resolveIcon } from '../src/lib/card-renderer/icons.ts'

const players = JSON.parse(readFileSync('data/examples/players.json', 'utf8'))
const wire = (i = 0, gen = 1) => {
  const { path: _p, direction: _d, ...card } = draw(players[i], `10000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, 'AI')
  return generatedCard.parse({ ...card, generationNumber: gen, portraitUrl: 'https://example.test/p.jpg', cardSerial: `NNN26-${String(players[i].playerNumber).padStart(2, '0')}-0${gen}` })
}

test('every contract card maps to a complete view model', () => {
  for (let i = 0; i < players.length; i++) {
    const w = wire(i), c = toCard(w)
    assert.equal(c.serial, w.cardSerial)
    assert.equal(c.frame, w.frameId)
    assert.equal(c.imageUrl, w.portraitUrl)
    assert.equal(c.player.nameKo, w.name)
    assert.deepEqual(c.stats, w.summaryStats)
    // 세부 능력치 18개가 빠짐없이 숫자로 채워져야 뒷면이 비지 않는다
    const keys = MAIN_STATS.flatMap((m) => m.details.map((d) => d.key))
    assert.equal(keys.length, 18)
    for (const k of keys) assert.equal(typeof c.detail[k], 'number', k)
    assert.equal(c.player.skills.length, w.signatureSkills.length)
  }
})

test('skill effect text shows the value only when one exists', () => {
  const w = wire()
  w.signatureSkills[0] = { ...w.signatureSkills[0], effectLabel: 'Late-game shooting', effectValue: 15 }
  w.signatureSkills[1] = { ...w.signatureSkills[1], effectLabel: 'Team Chemistry', effectValue: null }
  const [a, b] = toCard(w).player.skills
  assert.equal(a.effect, 'Late-game shooting +15')
  assert.equal(b.effect, 'Team Chemistry')
  w.signatureSkills[0].effectValue = -25
  assert.equal(toCard(w).player.skills[0].effect, 'Late-game shooting -25')
})

test('session, job and collection responses', () => {
  const s = toSession(playerState.parse({ currentCard: wire(0, 2), generationCount: 2, remainingGenerations: 1, collectionVisibility: true, activeJobId: null }), 'tok', '이름')
  assert.deepEqual([s.generationsUsed, s.generationsMax, s.isPublic, s.card?.generationIndex], [2, 3, true, 2])
  const empty = toSession({ currentCard: null, generationCount: 0, remainingGenerations: 3, collectionVisibility: false, activeJobId: '10000000-0000-4000-8000-000000000001' }, 'tok', '이름')
  assert.deepEqual(empty.allowedImageModes, ['AI', 'ORIGINAL'])
  for (const allowedImageModes of [[], ['ORIGINAL'], ['AI'], ['AI','ORIGINAL']] as const) {
    const state = {currentCard:null, generationCount:0, remainingGenerations:3, collectionVisibility:false, activeJobId:null, allowedImageModes:[...allowedImageModes]}
    assert.deepEqual(toSession(state, 'token', '선수').allowedImageModes, allowedImageModes)
  }
  assert.equal(empty.card, null)
  assert.equal(empty.activeJobId, '10000000-0000-4000-8000-000000000001')

  const failed = statusResponse.parse({ jobId: '10000000-0000-4000-8000-000000000001', status: 'FAILED', stage: 'FAILED', card: null, generationCount: 0, remainingGenerations: 3, error: { errorCode: 'IMAGE_GENERATION_FAILED', message: 'x', retryable: false } })
  assert.deepEqual(toJob(failed), { id: failed.jobId, status: 'FAILED', errorCode: 'IMAGE_GENERATION_FAILED' })

  const slots = players.map((p: { playerNumber: number }, i: number) => ({ playerNumber: p.playerNumber, card: i < 2 ? wire(i) : null }))
  const col = toCollection(collectionResponse.parse({ totalSlots: 15, revealedCount: 2, collectionComplete: false, slots }))
  assert.deepEqual([col.total, col.unlocked, col.complete, col.slots.filter((x) => x.card).length], [15, 2, false, 2])
  assert.equal(col.slots[14].card, null) // 비공개·미생성 슬롯은 잠긴 카드
})

test('icon ids are free text: known ids, aliases, and safe fallbacks', () => {
  assert.ok(ICON_IDS.includes('basketball') && ICON_IDS.includes('target'))
  assert.equal(resolveIcon('target'), 'target')
  assert.equal(resolveIcon('TARGET'), 'target')
  assert.equal(resolveIcon('humor'), 'cheers')
  assert.equal(resolveIcon('unknown-icon', 'HUMOR'), 'cheers')
  assert.equal(resolveIcon('unknown-icon', 'BASKETBALL'), 'basketball')
  assert.equal(resolveIcon('', undefined), 'basketball')
})
