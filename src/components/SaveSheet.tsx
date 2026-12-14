import { useEffect, useState } from 'react';
import type { Card } from '../model';
import { cardBlob, fileName, isPortraitMissing, saveBlob, withFreshPortrait, type SaveKind } from '../lib/download';
import { Modal, Spinner } from './ui';

/** 저장할 이미지를 만들어 저장/공유하고, 직접 저장이 어려운 환경에서는 미리보기로 대체한다. */
export function useSaver(notify: (m: string) => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  const run = async (key: string, name: string, make: () => Promise<Blob>, forcePreview = false) => {
    if (busy) return;
    setBusy(key);
    try {
      const blob = await make();
      const result = forcePreview ? 'preview' : await saveBlob(blob, name);
      if (result === 'preview') setPreview({ url: URL.createObjectURL(blob), name });
      else if (result === 'downloaded') notify('이미지를 저장했습니다.');
    } catch (e) {
      notify(isPortraitMissing(e) ? '선수 이미지를 불러오지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.' : '이미지 저장에 실패했습니다. 다시 시도해 주세요.');
    } finally { setBusy(null); }
  };
  const previewEl = (
    <Modal open={!!preview} onClose={() => setPreview(null)} label="이미지 저장" wide>
      {preview && (
        <div className="preview">
          <p>이미지를 <b>길게 눌러</b> ‘사진에 저장’ 또는 ‘이미지 저장’을 선택하세요.</p>
          <img src={preview.url} alt="저장할 카드 이미지" data-allow-callout />
          <div className="row">
            <a className="btn" href={preview.url} download={preview.name} data-allow-callout>파일로 저장</a>
            <button className="btn btn-ghost" onClick={() => setPreview(null)}>닫기</button>
          </div>
        </div>
      )}
    </Modal>
  );
  return { busy, run, previewEl };
}

const KINDS: { kind: SaveKind; label: string; sub: string }[] = [
  { kind: 'front', label: '카드 앞면', sub: 'PNG · 1200 × 1800' },
  { kind: 'back', label: '카드 뒷면', sub: 'PNG · 1200 × 1800' },
  { kind: 'both', label: '앞뒷면 통합', sub: 'PNG · 한 장으로 저장' },
];

export function SaveSheet({ card, open, onClose, notify, refresh }: { card: Card; open: boolean; onClose: () => void; notify: (m: string) => void; refresh?: () => Promise<Card | null> }) {
  const { busy, run, previewEl } = useSaver(notify);
  const make = (kind: SaveKind) => () => withFreshPortrait(card, (c) => cardBlob(c, kind), refresh);
  return (
    <>
      <Modal open={open} onClose={onClose} label="카드 이미지 저장">
        <h2 className="modal-title">SAVE CARD</h2>
        <div className="stack">
          {KINDS.map(({ kind, label, sub }) => (
            <button key={kind} className="btn btn-list" disabled={!!busy} onClick={() => run(kind, fileName(card, kind), make(kind))}>
              <span><b>{label}</b><small>{sub}</small></span>
              {busy === kind ? <Spinner /> : <span aria-hidden="true">↓</span>}
            </button>
          ))}
          <button className="btn btn-ghost btn-small" disabled={!!busy} onClick={() => run('open', fileName(card, 'front'), make('front'), true)}>
            저장이 안 되나요? 이미지로 열기
          </button>
          <button className="btn btn-ghost" onClick={onClose}>닫기</button>
        </div>
      </Modal>
      {previewEl}
    </>
  );
}
