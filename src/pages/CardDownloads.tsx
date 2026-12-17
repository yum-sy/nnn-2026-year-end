import { useEffect, useState } from 'react';
import { api } from '../features/api/client';
import { collectionBlob } from '../lib/collectionPoster';
import { withFreshPortrait, type SaveKind } from '../lib/download';
import logo from '../assets/logo-gold.png';

const formats = {front:'앞면', back:'뒷면', both:'앞뒷면 통합'} as const;

export default function CardDownloads() {
  const [kind,setKind] = useState<SaveKind>('front');
  const [attempt,setAttempt] = useState(0);
  const [result,setResult] = useState<{kind:SaveKind; url:string; file:File; count:number} | null>(null);
  const [shareHint,setShareHint] = useState('');
  const [error,setError] = useState('');
  useEffect(() => {
    let active = true, url = '';
    setResult(null); setError(''); setShareHint('');
    async function prepare() {
      const collection = await api.getCollection();
      if (!collection.unlocked) throw Error('EMPTY_COLLECTION');
      let count = collection.unlocked;
      const blob = await withFreshPortrait(collection, c => {
        count = c.unlocked;
        return collectionBlob(c,kind);
      }, () => api.getCollection());
      if (active) {
        url = URL.createObjectURL(blob);
        const file = new File([blob], 'NNN2026_TEAM_'+kind+'.png', {type:'image/png'});
        setResult({kind,url,file,count});
      }
    }
    prepare().catch(e => {if (active) setError(e.message === 'EMPTY_COLLECTION' ? '공개된 카드가 없습니다.' : '이미지를 불러오지 못했습니다.');});
    return () => {active=false; if(url) URL.revokeObjectURL(url);};
  },[kind,attempt]);
  const ready = result?.kind === kind ? result : null;
  const canShare = ready && typeof navigator.share === 'function' && navigator.canShare?.({files:[ready.file]});
  async function shareImage() {
    if (!ready) return;
    try {
      await navigator.share({files:[ready.file]});
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        setShareHint('공유 창을 열 수 없습니다. 원본 이미지를 열어 저장해 주세요.');
      }
    }
  }
  return <main className="poster-page"><section>
    <img className="poster-mark" src={logo} alt="NNN Basketball Club" />
    <h1>팀 컬렉션 다운로드</h1>
    <nav aria-label="이미지 선택">{(Object.keys(formats) as SaveKind[]).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>setKind(k)}>{formats[k]}</button>)}</nav>
    {ready ? <><img className="poster-preview" data-allow-callout src={ready.url} alt={formats[kind]+' 단체 카드 '+ready.count+'장'} />
      {canShare && <button className="btn btn-primary" onClick={shareImage}>사진첩에 저장</button>}
      {canShare && <p>아이폰은 공유 메뉴에서 ‘이미지 저장’을 선택하세요.</p>}
      {shareHint && <p role="status">{shareHint}</p>}
      <a className="btn" href={ready.url} target="_blank" rel="noopener">원본 이미지 열기</a>
      <a className="btn" download={'NNN2026_TEAM_'+kind+'.png'} href={ready.url}>{formats[kind]} PNG 다운로드</a>
      <p>원본 이미지를 열고 길게 눌러 저장할 수도 있습니다.</p></> :
      <div role="status"><p>{error || '컬렉션 이미지를 준비하고 있습니다…'}</p>{error && <button className="btn" onClick={()=>setAttempt(a=>a+1)}>다시 시도</button>}</div>}
  </section></main>;
}
