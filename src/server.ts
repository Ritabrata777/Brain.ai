import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {config,Geniffy,check,Fault} from './geniffy.ts'
import {history,current,impact,start,agents,categories} from './memory.ts'
const files=new Map([['/','index.html'],['/app.js','app.js'],['/style.css','style.css'],['/favicon.svg','favicon.svg']])
export function dashboard(port:number,c=config(),make=()=>new Geniffy(c),access=randomBytes(16).toString('hex')){
  const host='127.0.0.1:'+port
  // Capability is sent only to same-origin JS after loopback Host validation.
  const nonce=randomBytes(32).toString('hex')
  if(c.key)console.log('Local dashboard code (valid until restart): '+access)
  const server=createServer(async(req,res)=>{
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Cache-Control','no-store')
    const url=req.url||'/'
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host)||['cross-site','same-site'].includes(req.headers['sec-fetch-site']||'')){
      res.writeHead(403).end();return
    }
    const file=files.get(url)
    if(file&&req.method==='GET'){
      const content=readFileSync(new URL('../public/'+file,import.meta.url),'utf8')
      res.setHeader('Content-Type',(file.endsWith('svg')?'image/svg+xml':file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html')+'; charset=utf-8')
      res.end(content.replace('__NONCE__',nonce));return
    }
    if(req.method!=='POST'||url!=='/api'||req.headers['x-brain']!==nonce){
      res.writeHead(403).end();return
    }
    res.setHeader('Content-Type','application/json')
    if(c.key&&req.headers['x-access']!==access){
      res.writeHead(401).end(JSON.stringify({locked:true}));return
    }
    try{
      let data=''
      for await(const chunk of req){data+=chunk;check(data.length<3000,'Request too large')}
      const input=JSON.parse(data)
      check(input&&Object.keys(input).every(k=>k==='task'),'Invalid request')
      const meta={space:c.space,member:c.member,agents,categories,configured:Boolean(c.key)}
      if(!c.key){res.end(JSON.stringify(meta));return}
      const g=make()
      const status=await g.connect()
      const body=input.task?{session:await start(g,input.task)}:await (async()=>{
        const rows=current(await history(g))
        return {rows,impact:impact(rows)}
      })()
      const output=JSON.stringify({...meta,...status,...body})
      check(!output.includes(c.key)&&!output.includes('gnf_live_'),'Sensitive output blocked')
      res.end(output)
    }catch(e){
      res.statusCode=502
      res.end(JSON.stringify({error:e instanceof Fault?e.message:'Unable to load records. Check connection and data format.'}))
    }
  })
  return server
}
if(import.meta.main){
  const port=Number(process.env.PORT||4317)
  check(Number.isInteger(port)&&port>1023&&port<=65535,'Invalid PORT')
  dashboard(port).listen(port,'127.0.0.1',()=>console.log('Brain on http://127.0.0.1:'+port))
}
