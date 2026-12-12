import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {Geniffy,config} from '../src/geniffy.ts'
import {demo} from '../src/demo.ts'
import {start,retire} from '../src/memory.ts'
import {setTimeout as wait} from 'node:timers/promises'

test('live Geniffy scoped team save, fresh return, semantic recall and correct',
 {skip:process.env.BRAIN_LIVE!=='1',timeout:180000},async()=>{
  const c=config()
  assert.ok(c.space.startsWith('test_'),'Use a disposable test_ space')
  const a=new Geniffy(c)
  await a.connect()
  await assert.rejects(new Geniffy({...c,space:'other_'+randomUUID()}).connect(),/403/)
  const id='run'+randomUUID().slice(0,8)
  const first=await demo(a,'Codex',id,false)
  const b=new Geniffy({...c,key:process.env.BRAIN_SECOND_KEY||c.key,member:'dev2'})
  await b.connect()
  const second=await demo(b,'Cursor',id,true)
  assert.equal(second.skipped.length,2)
  for(let i=0;i<12;i++){
    const s=await start(b,first.task)
    const m=s.matches.find((v:any)=>v.source?.endsWith(first.saved[2].id+'.json')&&/multiply|quantity/i.test(v.text))
    if(m){
      await retire(b,'Cursor',s,m.id,'Test case retired after integration run','Disposable fixture only')
      assert.ok(!(await start(b,first.task)).candidates.some(e=>e.id===first.saved[2].id))
      return
    }
    await wait(3000)
  }
  assert.fail('Semantic indexing did not produce a matching source in time')
})
