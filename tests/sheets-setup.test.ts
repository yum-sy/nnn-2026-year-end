import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

// Minimal in-memory Apps Script sheet. Formula strings are inspected, not evaluated.
function setupHarness(){
 const sheets=new Map<string,ReturnType<typeof sheet>>()
 const mutations:string[]=[]
 function sheet(){
  const values=new Map<string,unknown>(),rules=new Map<string,string>(),formats=new Map<string,string>()
  const protections=new Map<string,unknown>()
  let filter=false,frozenRows=0,frozenCols=0
  function getRange(row:number,col:number,height=1,width=1){
   const key=[row,col,height,width].join(',')
   function put(get:(r:number,c:number)=>unknown){
    for(let r=0;r<height;r++)for(let c=0;c<width;c++)values.set([row+r,col+c].join(','),get(r,c))
    mutations.push(key)
    return range
   }
   const range={
    setValues:(v:unknown[][])=>put((r,c)=>v[r][c]),setValue:(v:unknown)=>put(()=>v),
    getValues:()=>Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>values.get([row+r,col+c].join(','))??'')),
    setFormulaR1C1:(f:string)=>put(()=>f),setDataValidation:(rule:string)=>rules.set(key,rule),
    setNumberFormat:(format:string)=>formats.set(key,format),setBackground:()=>range,setFontColor:()=>range,
    setFontWeight:()=>range,setWrap:()=>range,setVerticalAlignment:()=>range,setNotes:()=>range,
    insertCheckboxes:()=>range,createFilter:()=>{assert.equal(filter,false);filter=true},
    getA1Notation:()=>key,protect:()=>({setDescription:(desc:string)=>{
     protections.set(desc,{getDescription:()=>desc})
     return {setWarningOnly:()=>{}}
    }})
   }
   return range
  }
  return {getRange,values,rules,formats,protections,getLastRow:()=>Math.max(0,...Array.from(values.keys(),k=>Number(k.split(',')[0]))),
   getProtections:()=>Array.from(protections.values()),getFilter:()=>filter,
   setFrozenRows:(n:number)=>{frozenRows=n},setFrozenColumns:(n:number)=>{frozenCols=n},frozen:()=>[frozenRows,frozenCols],
   setRowHeight:()=>{},setColumnWidths:()=>{},setColumnWidth:()=>{},setRowHeights:()=>{},setConditionalFormatRules:()=>{}}
 }
 const book={rename:()=>{},getSheetByName:(name:string)=>sheets.get(name),insertSheet:(name:string)=>{
  assert.ok(!sheets.has(name));const s=sheet();sheets.set(name,s);return s
 }}
 function builder(){
  const b={rule:'',requireValueInList:(a:string[])=>{b.rule=a.join(',');return b},
   requireFormulaSatisfied:(formula:string)=>{b.rule=formula;return b},setAllowInvalid:()=>b,
   setGradientMinpoint:()=>b,setGradientMaxpoint:()=>b,setRanges:()=>b,build:()=>b.rule}
  return b
 }
 const ctx=vm.createContext({SpreadsheetApp:{getActive:()=>book,ProtectionType:{RANGE:'RANGE'},
  newDataValidation:builder,newConditionalFormatRule:builder}})
 vm.runInContext(readFileSync('google-sheets/Code.gs','utf8'),ctx)
 ctx.onOpen=()=>{}
 return {ctx,sheets,mutations}
}

test('template creates five linked sheets and refresh preserves manager-entered cells',()=>{
 const {ctx,sheets,mutations}=setupHarness()
 ctx.setupTemplate()
 assert.equal(sheets.size,5)
 for(const col of [4,9]){
  const icons=sheets.get('시그니처')!.rules.get([2,col,15,1].join(','))!.split(',')
  for(const id of ['basketball','cheers','humor','wall'])assert.ok(icons.includes(id))
 }
 for(const s of sheets.values()){
  assert.deepEqual(s.frozen(),[1,2]);assert.ok(s.getFilter())
  assert.deepEqual(s.getRange(2,1,15).getValues().flat(),Array.from({length:15},(_,i)=>i+1))
 }
 const basic=sheets.get('선수 기본 정보')!,stats=sheets.get('능력치')!
 assert.equal(basic.rules.get('2,9,15,1'),'DRAFT,REVIEW,APPROVED')
 assert.equal(basic.values.get('2,9'),'DRAFT');assert.equal(basic.values.get('2,8'),true)
 assert.match(stats.rules.get('2,3,15,18')!,/C2=INT\(C2\)/)
 assert.match(String(stats.values.get('16,26')),/ROUND\(AVERAGE\(RC18:RC20\),0\)/)
 assert.match(String(stats.values.get('2,2')),/VLOOKUP\(RC1/)
 basic.getRange(3,2).setValue('예시 선수');basic.getRange(3,9).setValue('APPROVED')
 stats.getRange(3,3).setValue(95)
 const count=stats.protections.size
 ctx.setupTemplate()
 assert.equal(basic.values.get('3,2'),'예시 선수');assert.equal(basic.values.get('3,9'),'APPROVED')
 assert.equal(stats.values.get('3,3'),95);assert.equal(stats.protections.size,count)
 sheets.get('카드 연출')!.getRange(1,1).setValue('수정된 헤더')
 mutations.length=0
 assert.throws(()=>ctx.setupTemplate(),/헤더/);assert.equal(mutations.length,0)
})
