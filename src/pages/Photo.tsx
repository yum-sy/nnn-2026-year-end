import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { ImageMode, Session } from '../model';
import { Spinner } from '../components/ui';
import { errorMessage } from '../features/api/client';
import { newRequestKey } from '../features/session';
import { preparePhoto } from '../lib/photo';

interface Props {
  session: Session;
  /** AI 생성 실패 이후에만 원본 사진 대체 경로를 노출한다 */
  allowOriginal: boolean;
  onSubmit: (photo: Blob, idempotencyKey: string, mode: ImageMode) => Promise<string | null>;
  onBack: () => void;
}

export default function Photo({ session, allowOriginal, onSubmit, onBack }: Props) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [consentedMode, setConsentedMode] = useState<ImageMode | null>(null);
  const [original, setOriginal] = useState(false);
  // 동작 하나에 요청 키 하나: 같은 사진·같은 방식의 재전송에는 같은 키를 유지한다 (서버가 중복 생성을 병합)
  const request = useRef<{ mode: ImageMode; key: string } | null>(null);
  const canAI = session.allowedImageModes.includes('AI');
  const canOriginal = session.allowedImageModes.includes('ORIGINAL');
  const mode: ImageMode | null = canOriginal && (!canAI || (allowOriginal && original))
    ? 'ORIGINAL' : canAI ? 'AI' : null;
  const consent = mode !== null && consentedMode === mode;
  const [state, setState] = useState<'idle' | 'processing' | 'uploading'>('idle');
  const [error, setError] = useState<string | null>(null);
  const cam = useRef<HTMLInputElement>(null);
  const lib = useRef<HTMLInputElement>(null);
  const touch = matchMedia('(pointer: coarse)').matches;
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!cameraOpen) return;
    let closed = false;
    let stream: MediaStream | undefined;
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (closed) { stream.getTracks().forEach(track => track.stop()); return; }
        if (video.current) video.current.srcObject = stream;
      } catch {
        if (!closed) {
          setCameraOpen(false);
          setError('카메라 연결과 접근 권한을 확인하거나 사진첩에서 선택해 주세요.');
        }
      }
    }
    void open();
    return () => { closed = true; stream?.getTracks().forEach(track => track.stop()); };
  }, [cameraOpen]);
  const left = session.generationsMax - session.generationsUsed;

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // 같은 파일 재선택 허용
    if (file) await loadFile(file);
  };
  const loadFile = async (file: File) => {
    setError(null); setState('processing');
    try {
      const blob = await preparePhoto(file);
      request.current = null;
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch (err) {
      setError(errorMessage(err));
    } finally { setState('idle'); }
  };
  const capture = () => {
    const player = video.current;
    if (!player?.videoWidth) return;
    const frame = document.createElement('canvas');
    frame.width = player.videoWidth; frame.height = player.videoHeight;
    frame.getContext('2d')!.drawImage(player, 0, 0);
    setCameraOpen(false);
    frame.toBlob(blob => {
      if (blob) void loadFile(new File([blob], 'profile.jpg', { type: 'image/jpeg' }));
      else setError('사진을 저장하지 못했습니다. 다시 촬영해 주세요.');
    }, 'image/jpeg', 0.95);
  };
  const submit = async () => {
    if (!photo || !consent || state !== 'idle') return; // 중복 터치 방지
    setState('uploading'); setError(null);
    if (!mode) return;
    if (request.current?.mode !== mode) request.current = { mode, key: newRequestKey() };
    const err = await onSubmit(photo.blob, request.current.key, mode);
    if (err) { setError(err); setState('idle'); }
  };

  return (
    <main className="screen photo">
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="뒤로">‹</button>
        <div className="topbar-title">PLAYER PHOTO</div>
        <div className="chances">{session.generationsUsed} / {session.generationsMax} CREATED</div>
      </header>
      {!mode ? <p className="photo-body fit" role="status">현재 카드 생성이 중지되어 있습니다.</p> : <div className="photo-body fit">
        <p className="hello"><b>{session.playerName}</b> 선수, 사진을 등록해 주세요.</p>
        <div className={`photo-frame ${photo ? 'has-photo' : ''}`}>
          {cameraOpen ? <video ref={video} autoPlay muted playsInline onLoadedData={() => setCameraReady(true)} aria-label="카메라 미리보기" /> : photo ? <img src={photo.url} alt="선택한 사진 미리보기" draggable={false} /> : (
            <div className="photo-empty">
              <svg viewBox="0 0 64 64" width="72" aria-hidden="true"><circle cx="32" cy="24" r="12" fill="none" stroke="currentColor" strokeWidth="2.5" /><path d="M10 58c2-13 11-19 22-19s20 6 22 19" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
              <ul>
                <li>얼굴이 선명하게 나온 사진</li>
                <li>한 사람만 나온 사진 권장</li>
                <li>상반신 또는 정면 사진 권장</li>
              </ul>
            </div>
          )}
          {state === 'processing' && <div className="photo-busy"><Spinner /> 사진 준비 중…</div>}
        </div>
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
        <input ref={lib} type="file" accept="image/*" hidden onChange={pick} />
        <div className="row">
          {cameraOpen ? <>
            <button className="btn" onClick={capture} disabled={!cameraReady}>촬영</button>
            <button className="btn btn-ghost" onClick={() => setCameraOpen(false)}>취소</button>
          </> : <>
            <button className="btn" onClick={() => {
              if (touch) cam.current?.click();
              else { setError(null); setCameraReady(false); setCameraOpen(true); }
            }} disabled={state !== 'idle'}>{photo ? '다시 촬영하기' : '선수 프로필 촬영하기'}</button>
            <button className="btn" onClick={() => lib.current?.click()} disabled={state !== 'idle'}>사진첩에서 선택</button>
            {photo && <button className="btn btn-ghost" onClick={() => setPhoto(null)} disabled={state !== 'idle'}>삭제</button>}
          </>}
        </div>
        {allowOriginal && canAI && canOriginal && (
          <label className="consent is-alt">
            <input type="checkbox" checked={original} disabled={state !== 'idle'} onChange={e => { setOriginal(e.target.checked); setConsentedMode(null); request.current = null; }} />
            <span>AI 보정 없이 이 사진 그대로 만들기</span>
          </label>
        )}
        <label className="consent">
          <input type="checkbox" checked={consent} disabled={state !== 'idle'} onChange={e => setConsentedMode(e.target.checked ? mode : null)} />
          <span>{mode === 'ORIGINAL' ? '첨부한 사진을 카드에 사용하는 데 동의합니다.' : '첨부한 사진이 AI 선수 이미지 생성에 사용되는 것에 동의합니다.'}</span>
        </label>
        {session.generationsUsed === 0 && <p className="fine">첫 카드는 팀 컬렉션에 공개됩니다. 카드 옵션에서 비공개로 바꿀 수 있어요.</p>}
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn-primary" onClick={submit} disabled={cameraOpen || !photo || !consent || state !== 'idle' || left <= 0}>
          {state === 'uploading' ? <><Spinner /> 업로드 중…</> : '위 사진으로 생성하기'}
        </button>
        <p className="fine">{left > 0 ? `${left} CHANCE${left > 1 ? 'S' : ''} LEFT · 사진은 10MB 이하로 자동 최적화됩니다.` : '카드 생성 횟수를 모두 사용했습니다.'}</p>
      </div>}
    </main>
  );
}
