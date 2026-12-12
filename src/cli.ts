import {readFileSync} from 'node:fs'
import {Geniffy,Fault,check,safe} from './geniffy.ts'
import {agents,start,record,finish,retire,categories} from './memory.ts'
import {demo} from './demo.ts'

async function main(){
  const [action,agent,task,...args]=process.argv.slice(2)
  const g=new Geniffy()
  if(action==='doctor')return g.connect()
  check(agents.includes(agent),'Use Claude Code, Cursor, Codex or OpenCode')
  safe(task,300)
  await g.connect()
  if(action==='demo-a'||action==='demo-b')return demo(g,agent,task,action==='demo-b')
  const session=await start(g,task)
  switch(action){
    case 'start': return session
    case 'save': {
      const [category,status,detail,evidence]=args
      check(categories.includes(category)&&!['handoff','correction'].includes(category),'Use end or correct for special records')
      return record(g,agent,task,category,status,detail,evidence)
    }
    case 'correct':
      await retire(g,agent,session,args[0],args[1],args[2])
      return {corrected:args[0]}
    case 'end': return finish(g,agent,task,JSON.parse(readFileSync(0,'utf8')))
    default: throw new Fault('Use doctor, start, save, correct, end, demo-a or demo-b')
  }
}
try{
  const output=JSON.stringify(await main(),null,2)
  check(!process.env.GENIFFY_API_KEY || !output.includes(process.env.GENIFFY_API_KEY),'Sensitive output blocked')
  console.log(output)
}catch(e){
  console.error(e instanceof Fault?e.message:'Operation failed. Check input and remote state before retrying.')
  process.exitCode=1
}
