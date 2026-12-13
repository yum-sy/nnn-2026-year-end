import { useEffect, useState } from 'react';
import type { Card, Condition, EffectId, FrameId } from '../model';
import { CardCanvas } from '../components/CardCanvas';
import { FRAME_IDS } from '../lib/card-renderer/theme';

const CONDS: Condition[] = ['PRIME', 'ALL_STAR', 'VETERAN'];
const FX: EffectId[] = ['FIRE', 'LIGHTNING', 'ICE', 'SHIELD', 'TITAN', 'VISION', 'AURA', 'COSMIC'];

/** 디자인 검수용 (Mock 모드 전용): #gallery, #gallery=fx, #gallery=back, #gallery=all, #gallery=long(긴 이름·별명·소개) */
export default function Gallery({ mode }: { mode: string }) {
  const [cards, setCards] = useState<{ card: Card; side: 'front' | 'back'; label: string }[]>([]);
  useEffect(() => {
    import('../features/api/mock').then(({ sampleCard }) => {
      const out: typeof cards = [];
      const add = (i: number, f: FrameId, c: Condition, e: EffectId, side: 'front' | 'back' = 'front') =>
        out.push({ card: sampleCard(i, f, c, e), side, label: `${f} · ${c} · ${e}` });
      if (mode === 'fx') FX.forEach((e, i) => add(i, FRAME_IDS[i % 10], CONDS[i % 3], e));
      else if (mode === 'back') FRAME_IDS.forEach((f, i) => add(i + 4, f, CONDS[i % 3], FX[i % 8], 'back'));
      else if (mode === 'long') [13, 14].forEach((i) => (['front', 'back'] as const).forEach((side) => add(i, i === 13 ? 'C_OBSIDIAN' : 'SF_AURORA', 'PRIME', 'COSMIC', side)));
      else if (mode === 'all') FRAME_IDS.forEach((f, i) => CONDS.forEach((c, k) => add((i + k) % 15, f, c, FX[(i + k) % 8])));
      else FRAME_IDS.forEach((f, i) => add(i, f, CONDS[i % 3], FX[i % 8]));
      setCards(out);
    });
  }, [mode]);
  return (
    <div className="gallery">
      {cards.map(({ card, side, label }, i) => (
        <figure key={i}>
          <CardCanvas card={card} side={side} scale={0.5} />
          <figcaption>{label}</figcaption>
        </figure>
      ))}
    </div>
  );
}
