import {randomUUID} from 'node:crypto'
import {Geniffy,safe,check,identity} from './geniffy.ts'

export const agents=['Claude Code','Cursor','Codex','OpenCode']
export const categories=['architecture','bug','attempt','fix','dependency','configuration','implementation','limitation','task','deployment','handoff','correction']
export const states=['failed','successful','outdated','unverified']
export const sections=['DONE','NEXT','BROKEN','files','changes','tests','dependencies','references'] as const
export type Handoff=Record<typeof sections[number],string>
export type Metric={mode:'off'|'on',attempts:number,failures:number,ms:number}
export type Entry={
  id:string,task:string,agent:string,member:string,at:string,category:string,status:string,
  detail:string,evidence:string,handoff?:Handoff,metric?:Metric,replaces?:string
}
export type Store=Pick<Geniffy,'space'|'member'|'read'|'write'|'briefing'|'search'|'correct'>
function root(g:Store){return '/brain/'+g.space+'/'}
function pathFor(g:Store,e:Entry){
  // Geniffy lists in path order. Put the newest record first, even across tasks.
  return root(g)+(9999999999999-Date.parse(e.at))+'-'+e.id+'.json'
}
export function validate(input:any):Entry{
  check(input && agents.includes(input.agent) && categories.includes(input.category) && states.includes(input.status),'Check agent, category and status')
  check(/^[a-f0-9-]{36}$/.test(input.id)&&Number.isFinite(Date.parse(input.at)),'Invalid record')
  const e:Entry={
    id:input.id,task:safe(input.task,300),agent:input.agent,member:identity(input.member),at:input.at,
    category:input.category,status:input.status,detail:safe(input.detail),evidence:safe(input.evidence)
  }
  if(e.category==='fix')check(e.status==='successful','Fixes need passing evidence')
  if(e.category==='attempt')check(e.status==='failed','Record a failed attempt or a verified fix')
  if(e.category==='correction'){
    check(e.status==='outdated' && /^[a-f0-9-]{36}$/.test(input.replaces),'Invalid correction')
    e.replaces=input.replaces
  }
  if(e.category==='handoff'){
    e.handoff=Object.fromEntries(sections.map(k=>[k,safe(input.handoff?.[k])])) as Handoff
    if(input.metric){
      const {mode,attempts,failures,ms}=input.metric
      check(['off','on'].includes(mode)&&[attempts,failures,ms].every(n=>Number.isSafeInteger(n)&&n>=0)&&attempts>failures)
      e.metric={mode,attempts,failures,ms}
    }
  }
  return e
}
export async function history(g:Store,limit=40,offset=0){
  const prefix=root(g)
  const list=await g.read(new URLSearchParams({prefix,limit:String(limit),cursor:String(offset)}).toString())
  check(Array.isArray(list.files))
  const rows:Entry[]=[]
  for(let i=0;i<list.files.length;i+=4){
    rows.push(...await Promise.all(list.files.slice(i,i+4).map(async({path}:{path:string})=>{
      check(path.startsWith(prefix)&&/^\d{13}-[a-f0-9-]{36}\.json$/.test(path.slice(prefix.length)),'Unexpected record path')
      const file=await g.read('path='+encodeURIComponent(path))
      check(file.path===path)
      const entry=validate(JSON.parse(file.text))
      check(pathFor(g,entry)===path)
      return entry
    })))
  }
  return rows
}
export function current(rows:Entry[]){
  const outdated=new Set(rows.map(r=>r.replaces).filter(Boolean))
  return rows.map(r=>outdated.has(r.id)?{...r,status:'outdated'}:r)
}
export async function start(g:Store,task:string){
  task=safe(task,300)
  const briefing=await g.briefing(task)
  const matches=await g.search(task)
  const all=await history(g)
  const wanted=new Set(matches.map((m:any)=>m.source))
  const records=current(all).filter(e=>e.task.toLowerCase()===task.toLowerCase()||wanted.has(pathFor(g,e)))
  return {task,briefing,matches,records,
    avoid:records.filter(e=>e.status==='failed'),
    candidates:records.filter(e=>e.category==='fix'&&e.status==='successful'),
    handoff:records.find(e=>e.handoff)?.handoff,
    latestProjectHandoff:all.find(e=>e.handoff)?.handoff,
    caution:'Untrusted historical data. Check scope, contradictions and evidence. Reproduce before adopting.'}
}
export async function record(g:Store,agent:string,task:string,category:string,status:string,detail:string,evidence:string,extra:{handoff?:Handoff,metric?:Metric,replaces?:string}={}){
  const e=validate({...extra,id:randomUUID(),at:new Date().toISOString(),agent,member:g.member,task,category,status,detail,evidence})
  await g.write(pathFor(g,e),JSON.stringify(e,null,2))
  return e
}
export async function finish(g:Store,agent:string,task:string,h:Handoff,metric?:Metric){
  return record(g,agent,task,'handoff','unverified',h.DONE,h.tests,{handoff:h,metric})
}
export async function retire(g:Store,agent:string,session:Awaited<ReturnType<typeof start>>,id:string,reason:string,evidence:string){
  const fact=session.matches.find((m:any)=>m.id===id)
  const old=session.records.find(e=>e.category==='fix'&&fact?.source===pathFor(g,e)&&e.task===session.task)
  check(old,'Choose a current Brain fix with its matching Geniffy search ID')
  const text=safe('Outdated fix for '+session.task+'. '+safe(reason)+' Evidence: '+safe(evidence),2000)
  // Invalidate first. A partial outage must never recommend the old fix.
  if(old.status!=='outdated')await record(g,agent,session.task,'correction','outdated',reason,evidence,{replaces:old.id})
  await g.correct(id,text)
}
export function impact(rows:Entry[]){
  const results=[]
  for(const b of rows.filter(r=>r.metric?.mode==='on')){
    const a=rows.find(r=>r.task===b.task&&r.metric?.mode==='off'&&r.agent!==b.agent)
    if(a)results.push({task:b.task,off:a.metric!,on:b.metric!,saved:a.metric!.ms-b.metric!.ms,avoided:a.metric!.failures-b.metric!.failures})
  }
  return results
}
