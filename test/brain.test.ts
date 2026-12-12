import test from 'node:test'
import assert from 'node:assert/strict'
import {Geniffy,safe} from '../src/geniffy.ts'
import {agents,start,history,impact,retire,record,finish} from '../src/memory.ts'
import {demo} from '../src/demo.ts'
import {dashboard} from '../src/server.ts'
const c={key:'gnf_live_unit_only',space:'alpha',member:'dev1'}
function mock(limited=true,review=true){
 const files=new Map<string,string>()
 const calls:any[]=[]
 const transport:typeof fetch=async(url,options)=>{
   const {pathname,searchParams:q}=new URL(String(url))
   const h=new Headers(options?.headers)
   assert.equal(h.get('Authorization'),'Bearer '+c.key)
   const b=JSON.parse(String(options?.body||'{}'))
   calls.push(b)
   const json=Response.json
   if(pathname==='/v1/me')return json({limited})
   if(pathname==='/mcp'){
     const reply=(result:any)=>json({id:b.id,jsonrpc:'2.0',result})
     if(b.method==='initialize')return reply({protocolVersion:'2025-06-18'})
     if(b.method==='notifications/initialized')return new Response(null,{status:202})
     assert.ok(!('space' in b.params.arguments))
     const name=b.params.name
     if(name==='briefing')return reply({structuredContent:{briefing:'Brief '+b.params.arguments.cue}})
     if(name==='search')return reply({structuredContent:{results:[...files.keys()].map((title,i)=>({id:'memory:'+i,source:{title}}))}})
     assert.equal(name,'correct')
     return reply({structuredContent:{}})
   }
   if((q.get('space')||b.space)!=='alpha')return new Response(null,{status:403})
   if(pathname==='/v1/review')return json({review_first:review,waiting:0})
   assert.equal(pathname,'/v1/files')
   if(b.path){files.set(b.path,b.text);return json({path:b.path})}
   const path=q.get('path')
   if(path)return json({path,text:files.get(path)})
   return json({files:[...files.keys()].sort().filter(p=>p.startsWith(q.get('prefix')!)).map(path=>({path}))})
 }
 return {files,calls,client:(space='alpha')=>new Geniffy({...c,space},transport)}
}
test('streamed MCP replies, session propagation and transient read retry',async()=>{
 let attempts=0
 const g=new Geniffy(c,async(url,options)=>{
   const path=new URL(String(url)).pathname
   if(path==='/v1/me')return ++attempts===1?new Response(null,{status:503,headers:{'retry-after':'0'}}):Response.json({limited:true})
   if(path==='/v1/review')return Response.json({review_first:true})
   const body=JSON.parse(String(options?.body))
   if(body.method==='initialize')return Response.json({id:body.id,result:{protocolVersion:'2025-06-18'}},{headers:{'mcp-session-id':'session'}})
   assert.equal(new Headers(options?.headers).get('mcp-session-id'),'session')
   if(!body.id)return new Response(null,{status:202})
   const event=JSON.stringify({id:body.id,result:{content:[{text:JSON.stringify({briefing:'ready'})}]}})
   return new Response(': ping\n\ndata: '+event+'\n\n',{headers:{'content-type':'text/event-stream'}})
 })
 await g.connect()
 assert.equal(await g.briefing('test'),'ready')
 assert.equal(attempts,2)
})
test('reject account credentials and review disabled',async()=>{
 await assert.rejects(mock(false).client().connect(),/Account/)
 await assert.rejects(mock(true,false).client().connect(),/approval/)
 await assert.rejects(new Geniffy({...c,key:''}).connect(),/scoped/)
})
test('wrong project blocked before MCP call',async()=>{
 const m=mock()
 await assert.rejects(m.client('beta').connect(),/403/)
 assert.ok(!m.calls.some(x=>x.method))
})
test('all four agent aliases can save and retrieve through adapter',async()=>{
 const g=mock().client()
 await g.connect()
 for(const agent of agents)await record(g,agent,'test','architecture','unverified','Proposed module','Pending review')
 assert.deepEqual(new Set((await history(g)).map(e=>e.agent)),new Set(agents))
})
test('briefing, retrieval, correction and provenance',async()=>{
 const m=mock(),g=m.client()
 await g.connect()
 await record(g,'Codex','totals','fix','successful','multiply','test passed')
 await record(g,'Cursor','totals','attempt','failed','round','test failed')
 const s=await start(g,'totals')
 assert.equal(s.briefing,'Brief totals')
 assert.equal(s.avoid[0].detail,'round')
 assert.equal(s.candidates.length,1)
 await assert.rejects(retire(g,'Cursor',s,'memory:1','old','tests failed'))
 await retire(g,'Cursor',s,'memory:0','changed contract','test now fails')
 assert.equal(m.calls.at(-1).params.name,'correct')
 assert.equal((await start(g,'totals')).candidates.length,0)
})
test('invalid and sensitive records blocked',async()=>{
 const m=mock(),g=m.client()
 for(const value of ['gnf_live_example','password=example','Bearer abc','a@b.test','https://user:pw@host'])assert.throws(()=>safe(value))
 await g.connect()
 await assert.rejects(record(g,'Other','task','fix','successful','abc','xyz'))
 await assert.rejects(record(g,'Codex','task','fix','successful','abc',''))
 await assert.rejects(finish(g,'Codex','task',{} as any))
 assert.equal(m.files.size,0)
})
test('fresh client must retrieve two failures, a fix and handoff before replay',async()=>{
 const m=mock(),a=m.client()
 await a.connect()
 await assert.rejects(demo(a,'Cursor','run1',true))
 const original=await demo(a,'Codex','run1',false)
 assert.equal(original.saved.length,3)
 const b=m.client()
 await b.connect()
 await assert.rejects(demo(b,'Codex','run1',true))
 const replay=await demo(b,'Cursor','run1',true)
 assert.equal(replay.skipped.length,2)
 assert.equal(replay.saved.length,1)
 const rows=await history(b)
 assert.equal(rows.filter(e=>e.handoff).length,2)
 assert.equal(impact(rows)[0].avoided,2)
 await assert.rejects(demo(b,'Cursor','run1',true))
})
test('dashboard rejects cross origin, missing header and space overrides',async t=>{
 const m=mock(),port=14317,server=dashboard(port,c,m.client,'unit')
 await new Promise<void>(resolve=>server.listen(port,'127.0.0.1',resolve))
 t.after(()=>{server.close()})
 const url='http://127.0.0.1:'+port
 const html=await (await fetch(url)).text()
 assert.doesNotMatch(html,/Shared memory powered by/i)
 assert.match(html,/rel="icon".*favicon\.svg/)
 const favicon=await fetch(url+'/favicon.svg')
 assert.equal(favicon.status,200)
 assert.match(favicon.headers.get('content-type')!,/^image\/svg\+xml/)
 assert.match(await favicon.text(),/<svg /)
 const nonce=html.match(/name="brain" content="(\w+)"/)![1]
 const send=(body:string,headers:Record<string,string>)=>fetch(url+'/api',{method:'POST',body,headers})
 assert.equal((await send('{}',{})).status,403)
 assert.equal((await send('{}',{'x-brain':nonce,origin:'https://other.example'})).status,403)
 assert.equal((await send('{}',{'x-brain':nonce})).status,401)
 const headers={'x-brain':nonce,'x-access':'unit'}
 assert.equal((await send('{"space":"beta"}',headers)).status,502)
 const r=await send('{}',headers)
 assert.equal(r.status,200)
 assert.ok(!(await r.text()).includes(c.key))
})
