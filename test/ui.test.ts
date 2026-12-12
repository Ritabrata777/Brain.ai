import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {setImmediate as tick} from 'node:timers/promises'
import {agents,categories} from '../src/memory.ts'

async function mount(data:object){
  const elements=new Map()
  const querySelector=(s:string)=>{
    if(!elements.has(s))elements.set(s,{getAttribute:()=>'',value:''})
    return elements.get(s)
  }
  const sandbox={document:{querySelector,querySelectorAll:()=>[{value:''},{value:''}]},fetch:async()=>Response.json(data)}
  runInNewContext(readFileSync('public/app.js','utf8'),sandbox)
  await tick()
  return (i:number)=>{
    runInNewContext('render('+i+')',sandbox)
    return querySelector('#page').innerHTML
  }
}
test('approval failure keeps six distinct pages without inventing activity',async()=>{
  const view=await mount({error:'Enable approval in Geniffy Skills / Review for this space.'})
  const pages=[0,1,2,3,4,5].map(view)
  assert.equal(new Set(pages).size,6)
  for(const [i,re] of [/Recent activity/,/Memory states/,/Cursor setup/,/Publish a handoff/,/Compare two sessions/,/Project access/].entries()){
    assert.match(pages[i],re)
    assert.doesNotMatch(pages[i],/data-record=|Shared memory powered by/)
  }
  assert.match(pages[0],/&mdash;/)
})
test('dashboard setup, locked and connected views escape record text',async()=>{
  assert.match((await mount({configured:false}))(0),/Connect your workspace/)
  assert.match((await mount({locked:true}))(0),/Unlock this dashboard/)
  const view=await mount({agents,categories,impact:[],rows:[{
    id:'abc',task:'<script>bad()</script>',agent:'Cursor',member:'dev',at:new Date().toISOString(),
    status:'unverified',category:'handoff',detail:'Done',handoff:{DONE:'OK'}
  }]})
  for(const [i,re] of [/Recent activity/,/semantic search/,/Latest handoff/,/DONE/,/No paired runs/,/Recent contributors/].entries()){
    assert.match(view(i),re)
    assert.doesNotMatch(view(i),/<script>/)
  }
})
