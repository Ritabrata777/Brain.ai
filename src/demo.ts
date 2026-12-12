import {readFileSync,writeFileSync,mkdtempSync,rmSync,copyFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {check,identity} from './geniffy.ts'
import {record,finish,start,type Store,type Entry} from './memory.ts'

// Only run local, reviewed edits. Never evaluate retrieved source or commands.
const edits=new Map([
  ['Round the unit price','Math.round(line.cents)'],
  ['Convert the unit price to a number','Number(line.cents)'],
  ['Multiply unit cents by line quantity','line.cents * line.qty']
])
export function trial(change?:string){
  const dir=mkdtempSync(join(tmpdir(),'brain-test-'))
  try{
    const original=readFileSync(new URL('../fixture/price.mjs',import.meta.url),'utf8')
    const edit=change?edits.get(change):'line.cents'
    check(edit,'Unrecognized change. Review manually.')
    writeFileSync(join(dir,'price.mjs'),original.replace('line.cents',edit))
    copyFileSync(new URL('../fixture/check.mjs',import.meta.url),join(dir,'check.mjs'))
    const p=spawnSync(process.execPath,['check.mjs'],{cwd:dir,encoding:'utf8',timeout:5000,env:{SystemRoot:process.env.SystemRoot}})
    check(p.status===0||(p.status===1&&p.stderr.includes('AssertionError')&&p.stderr.includes('165 !== 370')),'Unexpected test failure')
    return {pass:p.status===0,evidence:p.status===0?'check.mjs passed all 3 assertions':'check.mjs failed. Expected 370 cents, received 165.'}
  }finally{rmSync(dir,{force:true,recursive:true})}
}
export async function demo(g:Store,agent:string,run:string,on:boolean){
  const task='Cart total regression '+identity(run)
  let elapsed=0
  const begin=performance.now()
  const session=await start(g,task)
  if(on)elapsed+=performance.now()-begin
  const own=(e:Entry)=>e.task===task
  const previous=session.records.filter(own)
  let changes:string[]
  if(on){
    const a=previous.find(e=>e.metric?.mode==='off')
    const bad=previous.filter(e=>e.status==='failed')
    const good=session.candidates.filter(own)
    check(a&&a.agent!==agent&&!previous.some(e=>e.metric?.mode==='on'),'Need a completed A run from another tool and a fresh B run')
    check(good.length===1&&bad.length===2&&new Set(bad.map(e=>e.detail)).size===2&&
      [...good,...bad].every(e=>e.agent===a.agent&&a.handoff?.references.includes(e.id))&&
      !bad.some(e=>e.detail===good[0].detail)&&edits.has(good[0].detail),'Missing or conflicting history. Review manually.')
    changes=[good[0].detail]
  }else{
    check(!previous.length,'Use a unique run ID')
    changes=[...edits.keys()]
  }
  const now=performance.now()
  check(!trial().pass,'Expected a reproducible regression')
  elapsed+=performance.now()-now
  const saved:Entry[]=[]
  for(const change of changes){
    const t=performance.now()
    const result=trial(change)
    elapsed+=performance.now()-t
    saved.push(await record(g,agent,task,result.pass?'fix':'attempt',result.pass?'successful':'failed',change,result.evidence))
    if(result.pass)break
  }
  const last=saved.at(-1)!
  check(last.status==='successful'&&(on||saved.length===3),'Test expectations changed. Stop and review.')
  const metric={mode:on?'on' as const:'off' as const,ms:Math.round(elapsed),attempts:saved.length,failures:saved.length-1}
  const handoff=await finish(g,agent,task,{
    DONE:'Verified cart totals in an isolated working copy. '+last.detail,
    NEXT:'Add a fractional quantity policy before extending the cart.',
    BROKEN:'Original regression fixture intentionally remains broken. '+[...previous,...saved].filter(e=>e.status==='failed').map(e=>e.detail).join(' and ')+' failed.',
    files:'fixture/price.mjs, fixture/check.mjs',changes:last.detail,tests:last.evidence,
    dependencies:'No dependency changes',references:[...previous,...saved].map(e=>e.id).join(', ')
  },metric)
  return {task,briefingReceived:typeof session.briefing==='string',skipped:previous.filter(e=>e.status==='failed').map(e=>e.detail),saved,handoff}
}
