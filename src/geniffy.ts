import {setTimeout as wait} from 'node:timers/promises'
export class Fault extends Error {}
export function check(condition:unknown, message='Unexpected Geniffy response'): asserts condition {
  if (!condition) throw new Fault(message)
}
export function safe(value:unknown,max=1500):string {
  check(typeof value==='string' && value.trim() && value.length<=max,'Invalid or missing field')
  const scan=value.replace(/\b[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\b/gi,'')
  check(!/(gnf_|\bsk[-_]|gh[pousr]_|github_pat_|AKIA[A-Z0-9]{16}|xox[baprs]-|eyJ[\w-]+\.[\w-]+\.|bearer\s+\S+|private key|(?:password|passwd|secret|api[_ -]?key|token|authorization|cookie)\s*["']?\s*[:=]|\w+:\/\/[^/\s]+@|[\w.+-]+@[\w.-]+\.\w+|(?:\+?\d[ ()-]?){10,16}\b|[A-Za-z0-9_+/]{40,})/i.test(scan),'Possible credential or private data. Remove it first.')
  return value.trim()
}
export function identity(s:unknown){
  check(typeof s==='string' && /^[a-zA-Z0-9][\w.-]{0,62}$/.test(s),'Check space and member aliases')
  return safe(s)
}
export function config(){
  return {space:identity(process.env.BRAIN_SPACE||'team_brain_demo'), member:identity(process.env.BRAIN_MEMBER||'dev1'),key:process.env.GENIFFY_API_KEY||''}
}
async function rpcResult(r:Response,id:number) {
  if(!r.headers.get('content-type')?.includes('text/event-stream'))return r.json()
  check(r.body)
  let buffer=''
  for await(const part of r.body.pipeThrough(new TextDecoderStream())){
    buffer+=part
    const blocks=buffer.split(/\r?\n\r?\n/)
    buffer=blocks.pop()!
    for(const block of blocks){
      const data=block.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5)).join('\n')
      if(data){const v=JSON.parse(data);if(v.id===id)return v}
    }
  }
  throw new Fault('MCP stream interrupted')
}
export class Geniffy {
  #key:string
  #session=''
  #id=0
  #ready=false
  #fetch:typeof fetch
  space:string
  member:string
  constructor(c=config(),transport=fetch){
    this.#key=c.key
    this.space=identity(c.space)
    this.member=identity(c.member)
    this.#fetch=transport
  }
  async #send(path:string, method='GET',body?:unknown,headers:Record<string,string>={},retry=method==='GET'){
    for(let attempt=0;;attempt++){
      let r:Response
      try{
        r=await this.#fetch('https://api.geniffy.com'+path,{
          method,redirect:'error',signal:AbortSignal.timeout(15000),
          headers:{Authorization:'Bearer '+this.#key,'Content-Type':'application/json',...headers},
          body:body?JSON.stringify(body):undefined
        })
      }catch{
        if(retry&&!attempt){await wait(350);continue}
        throw new Fault('Cannot reach Geniffy. Check network and retry reads. Inspect writes before retrying.')
      }
      const request=r.headers.get('x-request-id')||''
      console.error(JSON.stringify({service:'geniffy',route:path.split('?')[0],status:r.status,requestId:/^[\w.-]{1,100}$/.test(request)&&!request.includes(this.#key)?request:undefined}))
      if(retry&&!attempt&&[429,502,503,504].includes(r.status)){
        const seconds=Number(r.headers.get('retry-after')||1)
        if(seconds>=0&&seconds<=4){await wait(seconds*1000);continue}
      }
      check(r.ok,'Geniffy HTTP '+r.status+'. Check key, space and service status.')
      return r
    }
  }
  async #rpc(method:string,params:object,notify=false){
    const id=++this.#id
    const headers:Record<string,string>={Accept:'application/json, text/event-stream'}
    if(method!=='initialize')headers['MCP-Protocol-Version']='2025-06-18'
    if(this.#session)headers['Mcp-Session-Id']=this.#session
    const r=await this.#send('/mcp','POST',{jsonrpc:'2.0',id:notify?undefined:id,method,params},headers)
    if(notify)return
    if(method==='initialize')this.#session=r.headers.get('mcp-session-id')||''
    const response=await rpcResult(r,id)
    check(response?.id===id && response.result && !response.result.isError,'Geniffy MCP rejected '+method)
    return response.result
  }
  async connect(){
    this.#ready=false
    this.#session=''
    check(this.#key.startsWith('gnf_live_'),'Add a scoped Geniffy key to .env')
    const me=await (await this.#send('/v1/me')).json()
    check(me.limited===true,'Account keys are forbidden. Use a teammate key.')
    const review=await (await this.#send('/v1/review?space='+this.space)).json()
    check(review.review_first===true,'Enable approval in Geniffy Skills / Review for this space.')
    const init=await this.#rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'brain',version:'1.0.0'}})
    check(init.protocolVersion==='2025-06-18','Unsupported MCP protocol version')
    await this.#rpc('notifications/initialized',{},true)
    this.#ready=true
    return {space:this.space,member:this.member,waiting:review.waiting}
  }
  async #tool(name:string,args:object){
    check(this.#ready,'Connect first')
    const result=await this.#rpc('tools/call',{name,arguments:args})
    return result.structuredContent??JSON.parse(result.content[0].text)
  }
  async briefing(task:string){
    const v=await this.#tool('briefing',{project:this.space,cue:safe(task,300)})
    check(typeof v.briefing==='string')
    return v.briefing as string
  }
  async search(task:string){
    const v=await this.#tool('search',{query:safe(task,500),limit:25})
    check(Array.isArray(v.results))
    return v.results.map((m:any)=>({id:m.id,text:m.text,status:m.status,source:m.source?.title,at:m.said_at}))
  }
  async correct(id:string,text:string){
    check(/^memory:\d+$/.test(id),'Use a memory ID from search')
    await this.#tool('correct',{id,text:safe(text,2000)})
  }
  async write(path:string,text:string){
    check(this.#ready && path.startsWith('/brain/'+this.space+'/'))
    const r=await this.#send('/v1/files','PUT',{space:this.space,path,text})
    check((await r.json()).path===path)
  }
  async read(query:string){
    check(this.#ready)
    return (await this.#send('/v1/files?space='+this.space+'&'+query)).json()
  }
}
