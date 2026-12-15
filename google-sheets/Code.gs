const TABS=['선수 기본 정보','선수 특장점','능력치','시그니처','카드 연출'];
const POS=['PG','SG','SF','PF','C'], REVIEW=['DRAFT','REVIEW','APPROVED'];
const FX=['FIRE','LIGHTNING','ICE','SHIELD','TITAN','VISION','AURA','COSMIC'], KIT=['AUTO','BLACK','WHITE'];
const GROUPS={shooting:['threePoint','midRange','freeThrow'],finishing:['layup','insideScoring','driving'],playmaking:['passing','ballHandling','courtVision'],defense:['perimeterDefense','steal','block'],rebounding:['offensiveRebound','defensiveRebound','boxOut'],physical:['speed','stamina','strength']};
const ICON_IDS=['basketball','target','flame','bolt','shield','eye','crown','cheers','clock','heart','rocket','brain','lock','hand','star','mic','wall'];
const ICON_ALIASES=['humor','party','beer','fire','lightning','thunder','defense','vision','king','time','love','shooter','shooting','ball'];
const SIG=['영문 스킬명','아이콘 ID','영문 효과명','효과 수치','한글 설명'];
const HEAD=[
 ['선수 고유번호','이름','영문 이름','등번호','주 포지션','부 포지션','영문 별명','활성화 여부','검수 상태','마지막 수정 일시'],
 ['선수 고유번호','이름','농구 플레이 스타일','주요 장점','보완할 점','공격 특징','수비 특징','팀 내 역할','성격','재미있는 개인 특징','기억에 남는 에피소드','기타 참고 사항'],
 ['선수 고유번호','이름',...'3PT|MID-RANGE|FREE THROW|LAYUP|INSIDE SCORING|DRIVING|PASSING|BALL HANDLING|COURT VISION|PERIMETER DEFENSE|STEAL|BLOCK|OFFENSIVE REBOUND|DEFENSIVE REBOUND|BOX OUT|SPEED|STAMINA|STRENGTH|SHO|FIN|PLY|DEF|REB|PHY'.split('|')],
 ['선수 고유번호','이름',...SIG.map(x=>'농구 '+x),...SIG.map(x=>'유머 '+x)],
 ['선수 고유번호','이름','선수 소개','특수효과','포즈','표정','카메라 앵글','조명','이미지 연출 참고 사항','유니폼 색상']
];
function onOpen(){
 SpreadsheetApp.getUi().createMenu('NNN 관리').addItem('선수 데이터 유효성 검사','validateRoster').addItem('검수 완료 선수 동기화','syncRoster').addItem('마지막 동기화 결과 확인','lastSync').addSeparator().addItem('선수 DB JSON 내보내기','exportRoster').addItem('초기 템플릿 설정','setupTemplate').addToUi();
}
function refreshIconChoices(){
 const sheet=SpreadsheetApp.getActive().getSheetByName('시그니처');
 if(!sheet||JSON.stringify(sheet.getRange(1,1,1,HEAD[3].length).getValues()[0])!==JSON.stringify(HEAD[3]))throw Error('시그니처 헤더 확인');
 const rule=SpreadsheetApp.newDataValidation().requireValueInList(ICON_IDS.concat(ICON_ALIASES),true).setAllowInvalid(false).build();
 for(const column of [4,9])sheet.getRange(2,column,21,1).setDataValidation(rule);
}
function setupTemplate(){
 const book=SpreadsheetApp.getActive();
 // Check every existing header before making any changes.
 TABS.forEach((name,i)=>{
  const s=book.getSheetByName(name);
  if(s&&s.getLastRow()&&JSON.stringify(s.getRange(1,1,1,HEAD[i].length).getValues()[0])!==JSON.stringify(HEAD[i]))throw Error(name+' 헤더가 다릅니다. 기존 데이터를 확인하세요.');
 });
 book.rename('NNN 2026 - PLAYER DATABASE');
 TABS.forEach((name,i)=>{
  const s=book.getSheetByName(name)||book.insertSheet(name), fresh=!s.getLastRow(), cols=HEAD[i].length;
  const range=(col,width=1)=>s.getRange(2,col,21,width);
  if(fresh){
   s.getRange(1,1,1,cols).setValues([HEAD[i]]);
   range(1).setValues(Array.from({length:21},(_,k)=>[k+1]));
   if(i===0){range(8).insertCheckboxes().setValue(true);range(9).setValue('DRAFT');range(4).setNumberFormat('@');}
  }
  range(1).setNumberFormat('00');
  s.setFrozenRows(1);s.setFrozenColumns(2);
  s.getRange(1,1,1,cols).setBackground('#18324a').setFontColor('#ffffff').setFontWeight('bold').setWrap(true);
  s.setRowHeight(1,48);s.setColumnWidths(1,cols,i===1||i===4?170:105);s.setColumnWidth(1,95);
  s.getRange(2,1,21,cols).setWrap(true).setVerticalAlignment('middle');s.setRowHeights(2,21,44);
  if(!s.getFilter())s.getRange(1,1,22,cols).createFilter();
  function list(c,values){range(c).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(values,true).setAllowInvalid(false).build());}
  function protect(r){
   r.setBackground('#e8eef1');
   const tag='NNN '+r.getA1Notation();
   if(!s.getProtections(SpreadsheetApp.ProtectionType.RANGE).some(p=>p.getDescription()===tag))r.protect().setDescription(tag).setWarningOnly(true);
  }
  protect(range(1));
  if(i>0){range(2).setFormulaR1C1('=IFERROR(VLOOKUP(RC1,\'선수 기본 정보\'!R2C1:R22C2,2,FALSE)&"","")');protect(range(2));}
  if(i===0){list(5,POS);list(6,POS);list(9,REVIEW);range(10).setNumberFormat('yyyy-mm-dd hh:mm');protect(range(10));s.setColumnWidth(10,160);}
  if(i===2){
   range(3,18).setDataValidation(SpreadsheetApp.newDataValidation().requireFormulaSatisfied('=AND(ISNUMBER(C2),C2=INT(C2),C2>=1,C2<=99)').setAllowInvalid(false).build());
   for(let g=0;g<6;g++){const ref='RC'+(3+g*3)+':RC'+(5+g*3);range(21+g).setFormulaR1C1('=IF(COUNT('+ref+')=3,ROUND(AVERAGE('+ref+'),0),"")');}
   protect(range(21,6));
   if(fresh)s.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule().setGradientMinpoint('#f3f7f5').setGradientMaxpoint('#63b8a1').setRanges([range(3,18)]).build()]);
  }
  if(i===4){list(4,FX);list(10,KIT);s.setColumnWidth(3,320);}
  const optional=[[2,3,5,9],[],[],[5,10],[]][i];
  s.getRange(1,1,1,cols).setNotes([HEAD[i].map((h,c)=>c===0?'01~21 고정 연결 번호':i>0&&c===1||i===2&&c>=20||i===0&&c===9?'자동 계산 또는 기록':i===1?'팀장 작성용 비공개 메모':optional.includes(c)?'선택 입력':'검수 완료 전 필수 입력')]);
 });
 refreshIconChoices();
 onOpen();
}
function onEdit(e){
 if(!e||!e.range)return;
 const s=e.range.getSheet(),i=TABS.indexOf(s.getName());if(i<0||e.range.getLastRow()<2)return;
 const start=Math.max(2,e.range.getRow()),end=Math.min(22,e.range.getLastRow());if(end<start)return;
 const ids=s.getRange(start,1,end-start+1,1).getValues().flat().map(Number);
 const base=e.source.getSheetByName(TABS[0]);if(!base)return;
 base.getRange(2,1,21,1).getValues().forEach(([n],k)=>{if(ids.includes(Number(n)))base.getRange(k+2,10).setValue(new Date());});
}
function assemble(tables,all,comparisons){
 const errors=[],players=[],names=new Set();
 const maps=tables.map((rows,i)=>{
  const map=new Map();
  rows.forEach((row,k)=>{
   if(!row.some(v=>v!==''&&v!==null))return;
   const id=Number(row[0]);
   if(!Number.isInteger(id)||id<1||id>21||map.has(id))errors.push(TABS[i]+' '+(k+2)+'행 선수 고유번호 중복 또는 범위 오류');
   else map.set(id,{row,k:k+2});
  });return map;
 });
 for(const [i,map] of maps.entries())for(const n of map.keys())if(!maps[0].has(n))errors.push(TABS[i]+' '+map.get(n).k+'행 '+n+'번 기본 정보 누락');
 let skippedCount=0;
 for(const [n,{row:b,k}] of maps[0]){
  const str=v=>String(v==null?'':v).trim().normalize('NFC');
  const name=str(b[1]),review=b[8];
  function err(i,c,reason){errors.push(n+'번 '+name+' · '+TABS[i]+' '+(maps[i].get(n)?.k||'누락')+'행 · '+HEAD[i][c]+' · '+reason);}
  if(name&&names.has(name))err(0,1,'이름 중복');names.add(name);
  if(!REVIEW.includes(review))err(0,8,'검수 상태 확인');
  if(review!=='APPROVED'){skippedCount++;if(!all)continue;}
  const rows=maps.map((m,i)=>{if(!m.has(n))err(i,0,'연결 행 없음');return m.get(n)?.row||[];});
  function txt(i,c){const v=str(rows[i][c]);if(!v||v.length>1000)err(i,c,'1~1000자 입력');return v;}
  function choice(i,c,options){const v=txt(i,c);if(!options.includes(v))err(i,c,'목록에서 선택');return v;}
  const primary=choice(0,4,POS),secondary=str(b[5]);
  if(secondary&&(!POS.includes(secondary)||secondary===primary))err(0,5,'유효한 다른 포지션 선택');
  if(typeof b[7]!=='boolean')err(0,7,'체크박스 확인');
  const baseStats={};let col=2;
  Object.entries(GROUPS).forEach(([group,keys])=>{baseStats[group]={};keys.forEach(key=>{
   const v=rows[2][col];if(!Number.isInteger(v)||v<1||v>99)err(2,col,'1~99 정수 입력');baseStats[group][key]=v;col++;
  });});
  const signatureSkills=(comparisons?['BASKETBALL']:['BASKETBALL','HUMOR']).map((type,j)=>{
   const c=2+5*j,iconId=txt(3,c+1),effect=rows[3][c+3];
   if(!/^[A-Za-z0-9_-]+$/.test(iconId))err(3,c+1,'영숫자, 밑줄, 하이픈 사용');
   if(effect!==''&&!Number.isFinite(effect))err(3,c+3,'숫자 또는 빈칸 입력');
   return {id:type.toLowerCase(),type,name:txt(3,c),iconId,effectLabel:txt(3,c+2),effectValue:effect===''?null:effect,description:txt(3,c+4)};
  });
  const p={id:'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),playerNumber:n,name:txt(0,1),normalizedName:name,englishName:str(b[2])||null,jerseyNumber:str(b[3])||null,positions:secondary?[primary,secondary]:[primary],nickname:txt(0,6),enabled:b[7],reviewStatus:review,overall:99,rarity:'LEGENDARY',signatureSkills,baseStats,biography:txt(4,2),visualEffect:choice(4,3,FX),portraitDirection:{pose:txt(4,4),expression:txt(4,5),cameraAngle:txt(4,6),lighting:txt(4,7),styleNotes:txt(4,8),uniformPreference:choice(4,9,KIT)}};
  if(comparisons){
   p.comparisonPlayer=str(comparisons.get(n))||null;
   if(p.comparisonPlayer?.length>80)errors.push(n+'번 컴페리즌은 80자 이내로 입력하세요.');
  }
  if(review==='APPROVED')players.push(p);
 }
 return {players,errors,skippedCount};
}
function readRoster(all){
 const book=SpreadsheetApp.getActive();
 if(book.getSheetByName('선수 입력'))return simpleRoster(book);
 return assemble(TABS.map((name,i)=>{
  const s=book.getSheetByName(name);
  if(!s||JSON.stringify(s.getRange(1,1,1,HEAD[i].length).getValues()[0])!==JSON.stringify(HEAD[i]))throw Error(name+' 시트 또는 헤더 확인');
  return s.getRange(2,1,Math.max(1,s.getLastRow()-1),HEAD[i].length).getValues();
 }),all);
}
function validateRoster(){const r=readRoster(true);SpreadsheetApp.getUi().alert(r.errors.join('\n')||'선수 데이터 검사 통과');}
function payload(r){return {schemaVersion:1,syncId:Utilities.getUuid(),syncedAt:new Date().toISOString(),players:r.players,skippedCount:r.skippedCount};}
function exportRoster(){
 const r=readRoster(false);if(r.errors.length){SpreadsheetApp.getUi().alert(r.errors.join('\n'));return;}
 const json=JSON.stringify(payload(r),null,2);
 const html=HtmlService.createHtmlOutput('<textarea readonly style="width:98%;height:92%">'+json.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</textarea>').setWidth(700).setHeight(500);
 SpreadsheetApp.getUi().showModalDialog(html,'JSON 복사 후 비공개 파일에 저장');
}
function syncRoster(){
 const result=syncRosterRecord();
 SpreadsheetApp.getUi().alert(syncSummary(result));
}
function syncRosterRecord(){
 const lock=LockService.getDocumentLock();if(!lock.tryLock(1000))throw Error('동기화 진행 중');
 let result,request;
 try{
  const r=readRoster(false);request=payload(r);
  if(r.errors.length)throw Error(r.errors.join('\n'));
  const cfg=PropertiesService.getScriptProperties(),url=cfg.getProperty('SUPABASE_SYNC_URL'),secret=cfg.getProperty('NNN_SYNC_SECRET');
  if(!/^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/sync-players$/.test(url||'')||!secret)throw Error('Script Properties의 URL과 동기화 키 확인');
  const options={method:'post',headers:{Authorization:'Bearer '+secret},contentType:'application/json',payload:JSON.stringify(request),muteHttpExceptions:true,followRedirects:false};
  let resp;
  try{resp=UrlFetchApp.fetch(url,options);}catch(e){resp=UrlFetchApp.fetch(url,options);}
  result=JSON.parse(resp.getContentText());
  const status=resp.getResponseCode();
  if(status!==200||!result.success)throw Error((result.errors||['HTTP '+status]).join('\n'));
  const counts=[result.insertedCount,result.updatedCount,result.unchangedCount];
  if(result.syncId!==request.syncId||result.skippedCount!==request.skippedCount||
     result.totalPlayers!==request.players.length+request.skippedCount||
     !counts.every(n=>Number.isInteger(n)&&n>=0)||
     counts.reduce((a,b)=>a+b,0)!==request.players.length||!Array.isArray(result.errors)||result.errors.length){
   throw Error('동기화 응답의 요청 ID 또는 선수 집계가 일치하지 않습니다. 재조회가 필요합니다.');
  }
 }catch(e){
  result={success:false,syncId:request?.syncId||Utilities.getUuid(),syncedAt:new Date().toISOString(),totalPlayers:request?request.players.length+request.skippedCount:0,insertedCount:0,updatedCount:0,unchangedCount:0,skippedCount:request?.skippedCount||0,errors:[String(e.message)]};
 }
 try{
 const book=SpreadsheetApp.getActive(),log=book.getSheetByName('동기화 기록')||book.insertSheet('동기화 기록');
 if(!log.getLastRow())log.appendRow(['동기화 ID','일시','성공','전체','신규','수정','동일','제외','오류']);
 log.appendRow([result.syncId,result.syncedAt,result.success,result.totalPlayers,result.insertedCount,result.updatedCount,result.unchangedCount,result.skippedCount,result.errors.join('\n')]);
 SpreadsheetApp.flush();
 return result;
 }finally{lock.releaseLock();}
}
function syncSummary(r){
 return (r.success?'동기화 완료':'동기화 실패')+'\n'+r.syncedAt+'\n전체 '+r.totalPlayers+'명 · 신규 '+r.insertedCount+' · 수정 '+r.updatedCount+' · 동일 '+r.unchangedCount+' · 제외 '+r.skippedCount+'\n'+(r.errors.join('\n')||r.syncId);
}
function lastSync(){
 const s=SpreadsheetApp.getActive().getSheetByName('동기화 기록');
 if(!s||s.getLastRow()<2){SpreadsheetApp.getUi().alert('동기화 기록이 없습니다.');return;}
 const [id,date,ok,total,added,updated,same,skipped,error]=s.getRange(s.getLastRow(),1,1,9).getValues()[0];
 SpreadsheetApp.getUi().alert(syncSummary({success:ok,syncedAt:date,totalPlayers:total,insertedCount:added,updatedCount:updated,unchangedCount:same,skippedCount:skipped,errors:error?[error]:[],syncId:id}));
}

const SIMPLE=['선수 입력','능력치 계산','최종 데이터'];
const GRADES=['B-','B','B+','A-','A','A+','S-','S','S+'];
const POINTS=[70,74,78,82,86,90,93,96,98];
const AREAS=['슈팅','골밑 득점','플레이메이킹','수비','리바운드','피지컬'];
function setupSimpleRoster(){
 const book=SpreadsheetApp.getActive();
 if(SIMPLE.some(n=>book.getSheetByName(n)))throw Error('간편 시트가 이미 있습니다. 기존 입력을 보존합니다.');
 const old=TABS.map(n=>book.getSheetByName(n).getDataRange().getValues().slice(1));
 const [input,calc,final]=SIMPLE.map(n=>book.insertSheet(n));
 const heads=[['번호','이름','포지션','농구 시그니처','재미 시그니처','선수 설명',...AREAS,'승인'],['번호','선수 이름',...HEAD[2].slice(2,20)],['번호','이름','포지션','농구 시그니처','재미 시그니처','선수 설명',...AREAS,'상태']];
 const rows=Array.from({length:21},(_,i)=>{
  const [b,,a,k,e]=old.map(t=>t.find(r=>Number(r[0])===i+1)||[]);
  return [i+1,b[1]||'',b[4]||'',k[6]||k[2]||'',k[11]||k[7]||'',e[2]||'',...AREAS.map((_,g)=>{
   const v=a.slice(2+3*g,5+3*g);if(v.length!==3||!v.every(Number.isFinite))return '';
   const avg=v.reduce((x,y)=>x+y,0)/3;return GRADES[POINTS.reduce((j,x,k)=>Math.abs(x-avg)<Math.abs(POINTS[j]-avg)?k:j,0)];
  }),false];
 });
 [input,calc,final].forEach((s,i)=>{
  s.getRange(1,1,1,heads[i].length).setValues([heads[i]]).setBackground('#17364a').setFontColor('#ffffff').setFontWeight('bold');
  s.setFrozenRows(1);s.setFrozenColumns(1);s.getRange('A2:A22').setNumberFormat('00');
  s.setColumnWidth(1,56);s.setRowHeights(2,21,42);
 });
 input.getRange('M2:M22').insertCheckboxes();input.getRange('A2:M22').setValues(rows);
 input.getRange('C2:C22').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(POS,true).setAllowInvalid(false).build());
 input.getRange('G2:L22').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(GRADES,true).setAllowInvalid(false).build());
 input.getRange('D1:F1').setNotes([['예: 속공 때 빈 동료를 찾아 정확히 패스한다.','예: 타임아웃마다 간식을 챙긴다.','예: 코트 전체를 보며 공격 속도를 조절하는 가드.']]);
 [input,final].forEach(s=>{s.setColumnWidths(4,3,245);s.getRange('D2:F22').setWrap(true)});
 const lookup=GRADES.map((g,i)=>'"'+g+'",'+POINTS[i]).join(',');
 const builds=[],outputs=[];
 for(let r=2;r<=22;r++){
  const ref=c=>"'선수 입력'!"+c+r;
  builds.push(['='+ref('A'),'='+ref('B'),...Array.from({length:18},(_,k)=>{
   const c=ref(String.fromCharCode(71+Math.floor(k/3)));
   return '=IF('+c+'="","",SWITCH('+c+','+lookup+')'+['-1','+0','+1'][k%3]+')';
  })]);
  outputs.push([...Array.from({length:12},(_,k)=>'=IF('+ref(String.fromCharCode(65+k))+'="","",'+ref(String.fromCharCode(65+k))+')'),'=IF(COUNTA(\'선수 입력\'!B'+r+':L'+r+')<11,"입력 중",IF('+ref('M')+',"승인 완료","승인 대기"))']);
 }
 calc.setFrozenColumns(2);calc.getRange('A2:T22').setFormulas(builds);final.getRange('A2:M22').setFormulas(outputs);
 for(const s of [calc,final])s.protect().setDescription('자동 계산').setWarningOnly(true);
 for(const n of [...TABS,'동기화 기록'])book.getSheetByName(n)?.hideSheet();
 book.setActiveSheet(input);splitRosterPositions();updateStatHeaderNotes();addJerseyColumn();setupComparisonColumn();
}
function splitRosterPositions(){
 const book=SpreadsheetApp.getActive(),input=book.getSheetByName(SIMPLE[0]),final=book.getSheetByName(SIMPLE[2]);
 for(const sheet of [input,final]){
  if(sheet.getRange('C1').getValue()==='등번호')return;
  const [primary,secondary]=sheet.getRange('C1:D1').getValues()[0];
  if(primary==='포지션' && secondary==='농구 시그니처')sheet.insertColumnAfter(3);
  else if(!(['포지션','주 포지션'].includes(primary) && ['', '부 포지션'].includes(secondary)))throw Error(sheet.getName()+' 포지션 열 확인');
  sheet.getRange('C1:D1').setValues([['주 포지션','부 포지션']]).setNotes([['필수 · 주로 뛰는 포지션','선택 · 주 포지션과 다른 포지션']]);
 }
 input.getRange('C2:D22').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(POS,true).setAllowInvalid(false).build());
 for(let r=2;r<=22;r++){
  const ref=c=>"'선수 입력'!"+c+r;
  final.getRange(r,4).setFormula('=IF('+ref('D')+'="","",'+ref('D')+')');
  final.getRange(r,14).setFormula('=IF(COUNTA('+ref('B')+':C'+r+','+ref('E')+':M'+r+')<11,"입력 중",IF('+ref('C')+'='+ref('D')+',"포지션 중복",IF('+ref('N')+',"승인 완료","승인 대기")))');
 }
 SpreadsheetApp.flush();
 if(input.getRange('D1').getValue()!=='부 포지션'||final.getRange('N2').getDisplayValue().startsWith('#'))throw Error('포지션 열 확인 실패');
}
function simpleRoster(book){
 const sheet=book.getSheetByName(SIMPLE[0]);
 const headers=comparisonHeaders(sheet);
 const labels=[headers[0],'이름','등번호','주 포지션','부 포지션','농구 시그니처','컴페리즌','선수 설명',...AREAS,'승인'];
 const indices=labels.map(label=>columnIndex(headers,label));
 const count=Math.max(1,sheet.getLastRow()-1);
 const rows=sheet.getRange(2,1,count,headers.length).getValues();
 const input=rows.map(row=>indices.map(i=>row[i]));
 const frontGrades=new Map();
 const statSheet=book.getSheetByName(SIMPLE[1]);
 const firstStat=statSheet.getRange('B1').getValue()==='선수 이름'?3:2;
 const calc=statSheet.getRange(2,firstStat,count,18).getValues();
 const tables=TABS.map(()=>[]);
 const comparisons=new Map();
 const final=book.getSheetByName(SIMPLE[2]), fh=comparisonHeaders(final);
 const editorial=new Map(final.getRange(2,1,count,fh.length).getValues().map(r=>[Number(r[0]),r]));
 const noteById=new Map();
 input.forEach(([teamId,name,shirt,pos,secondary,basket,comparison,bio,...rest],i)=>{
  const n=teamId;
  if(n===''||n==null)return;
  const approved=rest[6]===true;
  frontGrades.set(Number(n),Object.fromEntries(['SHO','FIN','PLY','DEF','REB','PHY'].map((key,i)=>[key,String(rest[i]).trim()])));
  tables[0].push([n,name,'',String(shirt),pos,secondary,name,true,approved?'APPROVED':'DRAFT']);
  tables[1].push([n]);tables[2].push([n,name,...calc[i]]);
  comparisons.set(n,comparison);
  const row=editorial.get(Number(teamId))||[];
  const copy=label=>row[fh.indexOf(label)]||'';
  const title=copy('영문 시그니처');
  const normalize=v=>String(v).trim().replace(/\s+/g,' ');
  if(title && copy('원고 기준 이름')===name && normalize(copy('원고 기준 시그니처'))===normalize(basket) && normalize(copy('원고 기준 선수 설명'))===normalize(bio)){
   bio=copy('카드용 선수 설명')||bio;
   noteById.set(Number(n),copy('한 줄 코멘트'));
  }
  tables[3].push([n,name,noteById.has(Number(n))?title:'농구 시그니처','basketball','농구','',(noteById.has(Number(n))&&copy('시그니처 한글 해설'))||basket]);
  tables[4].push([n,name,bio,'VISION','Natural stance','Focused','Eye level','Arena lighting','Natural texture','AUTO']);
 });
 const result=assemble(tables,false,comparisons);
 result.players.forEach(p=>{
  if(fh.includes('영문 시그니처')){p.scoreScale='EVENT_80';p.frontGrades=frontGrades.get(p.playerNumber);}
  if(noteById.has(p.playerNumber)){
   const note=noteById.get(p.playerNumber);
   if(note)p.scoutingNote=note;
  }
 });
 return result;
}

function updateStatHeaderNotes(){
 const book=SpreadsheetApp.getActive();
 const input=book.getSheetByName(SIMPLE[0]), final=book.getSheetByName(SIMPLE[2]);
 const offset=input.getRange('C1').getValue()==='등번호'?1:0;
 const notes=[
  '3점슛·중거리슛·자유투를 얼마나 꾸준히 넣는지 보세요.',
  '돌파로 골밑 기회를 만들고 레이업이나 몸싸움 뒤 골밑슛을 얼마나 잘 넣는지 보세요.',
  '드리블로 공을 지키고 빈 동료를 찾아 정확히 패스하는지 보세요.',
  '상대 돌파를 막고 스틸이나 블록으로 공격을 끊는지 보세요.',
  '박스아웃으로 자리를 잡고 공격·수비 리바운드를 따내는지 보세요.',
  '달리는 속도, 끝까지 뛰는 체력, 몸싸움에서 버티는 힘을 보세요.'
 ];
 for(const sheet of [input,final]){
  const headers=sheet.getRange(1,8+offset,1,6).getValues()[0];
  if(!headers.every((h,i)=>h===AREAS[i]||(i===1&&h==='마무리')))throw Error(sheet.getName()+' 능력치 열 확인');
 }
 for(const sheet of [input,final])sheet.getRange(1,9+offset).setValue(AREAS[1]);
 const range=input.getRange(1,8+offset,1,6);
 range.setNotes([notes]);
 SpreadsheetApp.flush();
 if(!range.getNotes()[0].every((v,i)=>v===notes[i])||[input,final].some(s=>s.getRange(1,9+offset).getValue()!==AREAS[1]))throw Error('능력치 제목 또는 메모 확인 실패');
}

function addJerseyColumn(){
 const book=SpreadsheetApp.getActive(), input=book.getSheetByName(SIMPLE[0]), final=book.getSheetByName(SIMPLE[2]);
 for(const sheet of [input,final]){
  const header=sheet.getRange('C1').getValue();
  if(header==='주 포지션')sheet.insertColumnAfter(2);
  else if(header!=='등번호')throw Error(sheet.getName()+' 열 확인');
  sheet.getRange('A1').setValue('선수 고유번호').setNote('명단 연결용 고정번호 01~21');
  sheet.setColumnWidth(1,100);
  sheet.getRange('C1').setValue('등번호').setNote('유니폼에 표시할 번호. 0 또는 00도 입력할 수 있습니다. 선택 입력.');
 }
 input.getRange('C2:C22').setNumberFormat('@');
 const formulas=[],statuses=[];
 for(let r=2;r<=22;r++){
  const ref=c=>"'선수 입력'!"+c+r;
  formulas.push(['=IF('+ref('C')+'="","",'+ref('C')+')']);
  statuses.push(['=IF(COUNTA('+ref('B')+','+ref('D')+','+ref('F')+':N'+r+')<11,"입력 중",IF('+ref('D')+'='+ref('E')+',"포지션 중복",IF('+ref('O')+',"승인 완료","승인 대기")))']);
 }
 final.getRange('C2:C22').setFormulas(formulas);
 final.getRange('O2:O22').setFormulas(statuses);
 SpreadsheetApp.flush();
 if([input,final].some(s=>s.getRange('C1').getValue()!=='등번호'||s.getRange('D1').getValue()!=='주 포지션')||final.getRange('O2').getDisplayValue().startsWith('#'))throw Error('등번호 열 확인 실패');
}

function comparisonHeaders(sheet){return sheet.getRange(1,1,1,sheet.getLastColumn()).getDisplayValues()[0];}
function columnIndex(headers,label){const i=headers.indexOf(label);if(i<0)throw Error(label+' 열 확인');return i;}
function setupComparisonColumn(){
 const book=SpreadsheetApp.getActive(),input=book.getSheetByName(SIMPLE[0]),final=book.getSheetByName(SIMPLE[2]);
 for(const sheet of [input,final]){
  const h=comparisonHeaders(sheet), idx=h.includes('컴페리즌')?h.indexOf('컴페리즌'):columnIndex(h,'재미 시그니처');
  if(sheet===input&&h[idx]==='재미 시그니처'){
   const r=sheet.getRange(2,idx+1,21);
   r.setNotes(r.getDisplayValues().map(([v])=>[v?'이전 재미 시그니처 · '+v:'']));
   r.clearContent();
  }
  sheet.getRange(1,idx+1).setValue('컴페리즌').setNote('플레이 스타일이 닮은 실제 농구선수 한 명. 예: 크리스 폴. 선택 입력.');
 }
 const h=comparisonHeaders(input),f=comparisonHeaders(final),forms=[],names=['이름','주 포지션','농구 시그니처','선수 설명',...AREAS];
 for(let r=2;r<=22;r++){
  const ref=n=>"'선수 입력'!"+input.getRange(r,columnIndex(h,n)+1).getA1Notation();
  forms.push(['=IF(COUNTA('+names.map(ref).join(',')+')<10,"입력 중",IF('+ref('주 포지션')+'='+ref('부 포지션')+',"포지션 중복",IF('+ref('승인')+',"승인 완료","승인 대기")))']);
 }
 final.getRange(2,columnIndex(f,'상태')+1,21).setFormulas(forms);
 const cmp=columnIndex(h,'컴페리즌')+1;
 final.getRange(2,columnIndex(f,'컴페리즌')+1,21).setFormulas(Array.from({length:21},(_,i)=>{
  const ref="'선수 입력'!"+input.getRange(i+2,cmp).getA1Notation();
  return ['=IF('+ref+'="","",'+ref+')'];
 }));
 SpreadsheetApp.flush();
}
