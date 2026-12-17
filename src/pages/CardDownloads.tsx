import { useEffect, useState } from 'react';
import { api } from '../features/api/client';
import { collectionBlob } from '../lib/collectionPoster';
import { withFreshPortrait, type SaveKind } from '../lib/download';
import logo from '../assets/logo-gold.png';

const formats = {front:'앞면', back:'뒷면', both:'앞뒷면 통합'} as const;

export default function CardDownloads() {
  const [kind,setKind] = useState<SaveKind>('front');
  const [attempt,setAttempt] = useState(0);
  const [result,setResult] = useState<{kind:SaveKind; url:string; count:number} | null>(null);
  const [error,setError] = useState('');
  useEffect(() => {
    let active = true, url = '';
    setResult(null); setError('');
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
        setResult({kind,url,count});
      }
    }
    prepare().catch(e => {if (active) setError(e.message === 'EMPTY_COLLECTION' ? '공개된 카드가 없습니다.' : '이미지를 불러오지 못했습니다.');});
    return () => {active=false; if(url) URL.revokeObjectURL(url);};
  },[kind,attempt]);
  const ready = result?.kind === kind ? result : null;
  return <main className="poster-page"><section>
    <img className="poster-mark" src={logo} alt="NNN Basketball Club" />
    <h1>팀 컬렉션 다운로드</h1>
    <nav aria-label="이미지 선택">{(Object.keys(formats) as SaveKind[]).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>setKind(k)}>{formats[k]}</button>)}</nav>
    {ready ? <><img className="poster-preview" data-allow-callout src={ready.url} alt={formats[kind]+' 단체 카드 '+ready.count+'장'} />
      <a className="btn btn-primary" download={'NNN2026_TEAM_'+kind+'.png'} href={ready.url}>{formats[kind]} PNG 다운로드</a>
      <p>휴대폰에서는 이미지를 길게 눌러 사진첩에 저장할 수도 있습니다.</p></> :
      <div role="status"><p>{error || '컬렉션 이미지를 준비하고 있습니다…'}</p>{error && <button className="btn" onClick={()=>setAttempt(a=>a+1)}>다시 시도</button>}</div>}
  </section></main>;
}
