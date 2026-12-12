const $=s=>document.querySelector(s)
const views=['Overview','Memory explorer','Agent activity','Handoffs','Impact','Settings']
const descriptions=['Where the project stands across coding sessions.','Search Geniffy or filter recent records.','Latest task and contributions by tool.','Resume from a previous session.','Compare the same regression with and without prior knowledge.','Project access, review policy and agent setup.']
const escapeHtml=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const esc=escapeHtml
let data={},view=0,version=0,access=''
const page=$('#page')
const panel=(title,body)=>'<div class="panel"><h2>'+title+'</h2>'+body+'</div>'
const step=(n,title,body)=>'<div class="step"><b>0'+n+'</b><div><strong>'+title+'</strong><p>'+body+'</p></div></div>'
const settings=()=>panel('Connect your workspace',
 step(1,'Issue a scoped key','Ask the owner for a separate key limited to <b>'+esc(data.space||'your team space')+'</b>. Manage members in <a href="https://geniffy.com" target="_blank" rel="noreferrer">Geniffy</a> under API / End users.')+
 step(2,'Require human review','In Skills / Review select the team space and enable "Approve before agents use them".')+
 step(3,'Configure this machine','Set BRAIN_SPACE, BRAIN_MEMBER and GENIFFY_API_KEY in the private .env file. Restart the server and run <code>npm run brain -- doctor</code>'))+
 panel('Agent onboarding','<p>Install the official plugin. Launch the agent with its scoped environment key. See README for setup and verification.</p>'+['Claude Code','Cursor','Codex','OpenCode'].map(a=>'<details><summary>'+a+'</summary><code>npm run brain -- start "'+a+'" "Your task"</code></details>').join('')+'<p><a href="https://docs.geniffy.com/recall/teams" target="_blank" rel="noreferrer">Team setup guide &nearr;</a></p>')
async function api(payload={}){
 const r=await fetch('/api',{method:'POST',headers:{'X-Access':access,'X-Brain':$('meta[name=brain]').content,'Content-Type':'application/json'},body:JSON.stringify(payload)})
 const body=await r.json()
 if(r.status===401)return body
 if(!r.ok)throw Error(body.error||'Check the local server.')
 return body
}
function items(rows){
 return rows.map(e=>'<button class="item" data-record="'+esc(e.id)+'"><div class="row"><small>'+esc(e.agent)+' &middot; '+esc(e.member)+' / '+esc(e.category)+'</small><small class="'+esc(e.status)+'">'+esc(e.status)+'</small></div><strong>'+esc(e.task)+'</strong><div>'+esc(e.detail.slice(0,180))+'</div><time>'+esc(new Date(e.at).toLocaleString())+'</time></button>').join('')||'<p>No matching records.</p>'
}
function stats(obj){
 const symbols=['Agent activity','Settings','Memory explorer','Handoffs']
 return '<div class="stats">'+Object.entries(obj).map(([k,v],i)=>'<div>'+icon(symbols[i])+'<small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div>'
}
const paths={
  Overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  'Memory explorer':'M20 6c0 4-16 4-16 0s16-4 16 0v12c0 4-16 4-16 0V6 M4 12c0 4 16 4 16 0',
  'Agent activity':'M2 12h5l3-9 4 18 3-9h5',
  Handoffs:'M3 7h17l-4-4m5 14H4l4 4',
  Impact:'M4 20v-6m7 6V4m8 16V9',
  Settings:'M3 7h5m5 0h8M3 17h9m5 0h4M8 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M12 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  lock:'M5 10h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1 M7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  hide:'M3 3l18 18M8 6Q16 3 22 12l-3 4M5 8l-3 4q6 9 14 6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  help:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  key:'M13 13a6 6 0 1 0-2-2l-8 8v3h4v-3h3v-3zM17 7h.1',
  terminal:'M4 5l7 7-7 7m9 0h7',
  down:'M6 9l6 6 6-6'
}
function icon(name){
 return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`
}

// Diagram of the supported tools. This never represents live connection status.
function memoryArt(){
 const diamond='M-132 -7 -12 -71Q0 -77 12 -71L132 -7Q144 0 132 7L12 71Q0 77 -12 71L-132 7Q-144 0 -132 -7Z'
 const plate=(y,n)=>`<g transform="translate(300 ${y})">
   <path d="${diamond}" fill="#38fbd5" filter="url(#blur)" opacity=".35"/>
   <path d="${diamond}" transform="translate(0 18)" fill="#0b3035" stroke="#75ffed" stroke-width="1.4"/>
   <path d="M-138 0V18Q-138 22 -132 25L-12 89Q0 95 12 89L132 25Q138 22 138 18V0L0 73Z" fill="url(#edge)" stroke="#62e3d5" stroke-width=".8"/>
   <path d="${diamond}" fill="url(#glass)" stroke="#acfff2" stroke-width="1.6"/>
   <path d="${diamond}" fill="url(#mesh)" opacity=".46"/>
   <path d="${diamond}" transform="scale(.9)" fill="none" stroke="#90ffec" stroke-width=".7"/>
   <path d="M-124 16l99 53M22 72l102-55" stroke="#a6fff2" opacity=".65" stroke-dasharray="1 4" stroke-width="3"/>
   ${n===2?'<g transform="scale(1 .58)" fill="#c3fff1"><path d="M-52 -15 0 -45 52 -15 0 15Z M-52 2 -42 -4 0 20 42 -4 52 2 0 32Z M-52 19 -42 13 0 37 42 13 52 19 0 49Z"/></g>':''}
 </g>`
 const marks=toolMarks()
 const nodes=['Claude Code','Cursor','Codex','OpenCode'].map((label,i)=>{
   const x=i%2?509:91,y=i<2?73:343
   return `<g transform="translate(${x} ${y})">
     <rect x="-31" y="-31" width="62" height="62" rx="16" fill="url(#tile)" stroke="#41555a"/>
     ${marks[i]}<text y="54" text-anchor="middle" fill="#c0cdcf" font-size="15" font-weight="500">${label}</text>
   </g>`
 }).join('')
 return `<svg viewBox="0 0 600 445" class="network" aria-label="Claude Code, Cursor, Codex and OpenCode share project memory" role="img">
  <defs>
   <pattern id="mesh" width="30" height="16" patternUnits="userSpaceOnUse"><path d="M0 8 15 0 30 8 15 16Z" stroke="#6cf9de" stroke-width=".55" fill="none"/></pattern>
   <linearGradient id="glass" x2=".9" y2="1"><stop stop-color="#16605e"/><stop offset=".45" stop-color="#19998b"/><stop offset="1" stop-color="#0d414b"/></linearGradient>
   <linearGradient id="edge"><stop stop-color="#41958e"/><stop offset=".04" stop-color="#0d4647"/><stop offset=".46" stop-color="#125859"/><stop offset=".5" stop-color="#72e1d3"/><stop offset=".56" stop-color="#146064"/><stop offset=".94" stop-color="#0b383f"/><stop offset="1" stop-color="#4eaca8"/></linearGradient>
   <linearGradient id="tile" x2="0" y2="1"><stop stop-color="#243037"/><stop offset="1" stop-color="#11171c"/></linearGradient>
   <filter id="blur" x="-60%" y="-80%" width="220%" height="260%"><feGaussianBlur stdDeviation="18"/></filter>
   <g id="wire" fill="none">
    <path d="M122 73H173L220 120V187M91 312V260L129 222H188" stroke="#3b7d79" stroke-width="1.5"/>
    <path d="M120 60H179L233 114V150M78 312V254L123 209H172M91 104V153L120 182H190" stroke="#2b474c" stroke-dasharray="3 5"/>
    <g fill="#89f9e2" stroke="#2b5957" stroke-width="3"><circle cx="173" cy="73" r="4.5"/><circle cx="91" cy="260" r="4.5"/></g>
   </g>
  </defs>
  <use href="#wire"/><use href="#wire" transform="translate(600) scale(-1 1)"/>
  <path d="M300 14V420M30 200H570" stroke="#508582" opacity=".5" stroke-dasharray="2 7"/>
  <g transform="translate(300 290) scale(1.25)" fill="none" stroke="#3d8479" opacity=".55" stroke-dasharray="4 6"><path d="${diamond}"/></g>
  ${plate(272,0)}${plate(219,1)}${plate(166,2)}${nodes}
 </svg>`
}
function unlock(){
 page.innerHTML=`<div class="access-layout">
  <div class="illustration">${memoryArt()}</div>
  <div class="access-card">
   <div class="seal">${icon('lock')}</div>
   <h1>Unlock this dashboard</h1>
   <p>Enter the code shown in your terminal after running <code>npm start</code>.</p>
   <form id="unlock">
    <label for="local-code">Dashboard code</label>
    <div class="entry">${icon('key')}
      <input id="local-code" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Enter 32-character code" required aria-describedby="feedback">
      <button type="button" id="reveal" aria-label="Show code">${icon('eye')}</button>
    </div>
    <div id="feedback" role="alert">${access?'Code not recognized. Use the latest code from your terminal.':''}</div>
    <button class="primary" id="submit-code">Unlock dashboard ${icon('arrow')}</button>
   </form>
   <details class="hint"><summary>${icon('help')}Where do I find the code? ${icon('down')}</summary>
   <p>Look for <strong>Local dashboard code</strong> in your running terminal. Copy the 32 characters after the label. A restart generates a new code. Keep your Geniffy API key private.</p></details>
  </div>
 </div>`
 const input=$('#local-code'),toggle=$('#reveal'),feedback=$('#feedback')
 toggle.onclick=()=>{
   const reveal=input.type==='password'
   input.type=reveal?'text':'password'
   toggle.innerHTML=icon(reveal?'hide':'eye')
   toggle.setAttribute('aria-label',reveal?'Hide code':'Show code')
   input.focus()
 }
 input.oninput=()=>{feedback.textContent='';input.removeAttribute('aria-invalid')}
 $('#unlock').onsubmit=e=>{
   e.preventDefault()
   const code=input.value.trim()
   if(!/^[a-f0-9]{32}$/i.test(code)){
     feedback.textContent='Enter the 32-character dashboard code from your terminal.'
     input.setAttribute('aria-invalid','true')
     input.focus()
     return
   }
   access=code.toLowerCase()
   input.type='password'
   $('#submit-code').disabled=true
   $('#submit-code').textContent='Unlocking.'
   refresh()
 }
}

function toolMarks(){return [
  Array.from({length:12},(_,i)=>`<path transform="rotate(${i*30})" d="M-2 0-2.8 -17 1 -18 2 0Z" fill="#f59b79"/>`).join(''),
  '<path fill="white" d="M0 -17 15 -9V9L0 18 -15 9V-9Z"/><path fill="#151f28" d="M-12 -7H12L0 14V1Z"/><path fill="#99a4af" d="M0 14 12 -7V7Z"/>',
  '<path fill="none" stroke="#93cfff" stroke-width="3" d="M-16 0Q-15 -10 -7 -10Q0 -20 10 -10Q22 -7 15 5L10 11H-7Q-17 10 -16 0Z M-6 -5 -1 0 -6 5M1 5H7"/>',
  '<path fill="#e4e8eb" fill-rule="evenodd" d="M-14-16H14V16H-14Z M-6-9V9H6V-9Z"/><path fill="#77838e" d="M-6 0H6V9H-6Z"/>'
 ]
}
const agentsList=['Claude Code','Cursor','Codex','OpenCode']
const docs=['claude-code','cursor','codex','opencode']
const jump=(i,label)=>`<button class="jump" data-view="${i}">${label} ${icon('arrow')}</button>`
const command=text=>`<div class="command"><code>${esc(text)}</code><button data-copy="true">Copy</button></div>`
const link=(url,label)=>`<a class="external" href="${url}" target="_blank" rel="noreferrer">${label} &nearr;</a>`
const reviewLink=()=>link('https://geniffy.com/app/skills/review','Open Skills Review')
const formatTime=at=>esc(new Date(at).toLocaleString())
function mark(agent){
 const i=agentsList.indexOf(agent)
 return `<span class="toolmark tone${i}" aria-hidden="true"><svg viewBox="-21 -21 42 42">${toolMarks()[i]||''}</svg></span>`
}
function handoff(entry){
 const h=entry.handoff
 const sections=['DONE','NEXT','BROKEN']
 return `<section class="brief">
  <div class="byline">${mark(entry.agent)}<div><strong>${esc(entry.agent)}</strong> · ${esc(entry.member)}<br><time>${formatTime(entry.at)}</time></div></div>
  <h3>${esc(entry.task)}</h3>
  ${sections.map((k,i)=>`<div class="segment phase${i}"><small>${k}</small><div>${esc(h[k]||'Not recorded')}</div></div>`).join('')}
  <details><summary>Files, tests and references</summary>${Object.entries(h).filter(([k])=>!sections.includes(k)).map(([k,v])=>'<b>'+esc(k)+'</b><pre>'+esc(v)+'</pre>').join('')}</details></section>`
}
function agentCards(rows,live){
 return '<div class="toolgrid">'+agentsList.map((agent,i)=>{
  const records=rows.filter(r=>r.agent===agent),last=records.find(e=>e.handoff)
  return `<section class="panel tool">
   <div class="byline">${mark(agent)}<div><h2>${agent}</h2><time>${live?(records.length?formatTime(records[0].at):'No recent activity'):'Activity unavailable'}</time></div></div>
   ${records.length?items(records.slice(0,3)):''}
   ${last?'<details><summary>Latest handoff</summary>'+handoff(last)+'</details>':''}
   <details ${records.length?'':'open'}><summary>Start a session</summary>
   ${command('npm run brain -- start "'+agent+'" "Your task"')}
   ${link('https://docs.geniffy.com/mcp/'+docs[i],agent+' setup')}</details></section>`
 }).join('')+'</div>'
}
function summaryMetrics(rows,live){
 const counters=[
  ['Memory explorer','Memories',rows.length,1],
  ['Agent activity','Active tools',new Set(rows.map(r=>r.agent)).size,2],
  ['Handoffs','Handoffs',rows.filter(r=>r.handoff).length,3],
  ['Impact','Failed attempts',rows.filter(r=>r.status==='failed').length,1]
 ]
 return '<div class="counters">'+counters.map(([symbol,label,value,page],i)=>
 `<button data-view="${page}" ${i===3?'data-filter="failed"':''}><span>${icon(symbol)}${label}</span><strong>${live?value:'&mdash;'}</strong></button>`).join('')+'</div>'
}
function briefingForm(){
 return `<form class="query"><input required maxlength="300" placeholder="Describe a task or paste an error" aria-label="Task"><button class="primary">Get briefing ${icon('arrow')}</button></form><div id="answer"></div>`
}
function overview(rows,live){
 const recent=rows.find(e=>e.handoff)
 return `<div class="launch"><div><small>PROJECT MEMORY</small><h2>${live?'Start a session':'Connect your workspace'}</h2>
 <p>${live?'Find previous decisions, failed approaches and fixes before you start.':'Bring decisions, fixes and handoffs from your coding tools into one project.'}</p>
 ${live?briefingForm():jump(5,'Workspace settings')+jump(2,'Set up agents')}</div>
 <div class="miniature">${memoryArt()}</div></div>
 ${summaryMetrics(rows,live)}<p class="caption">${live?'Based on up to 40 recent Brain records.':'Counts appear when project memory is available.'}</p>
 <div class="grid">${panel('Recent activity',live&&rows.length?items(rows.slice(0,5)):`<p>${live?'No Brain records yet.':'Activity is unavailable until the workspace connects.'}</p>`+jump(1,'Explore memory'))}
 ${panel('Latest handoff',recent?handoff(recent):'<p>Resume a task with the last session’s work, next steps and blockers.</p>'+jump(3,'View handoffs'))}</div>`
}
function explorer(rows,live,filterBy){
 if(!live){
  page.innerHTML=panel('Task briefing and semantic search','<p>Once connected, search across sessions by task or error. To request the same briefing from a terminal, replace the task below.</p>'+command('npm run brain -- start Codex "Your task"'))+
   panel('Memory states',['Successful|Recheck the fix against your current code.','Failed|Read the evidence before repeating an attempt.','Outdated|A later finding supersedes this approach.','Unverified|Treat this as a hypothesis.'].map(t=>{const [title,desc]=t.split('|');return '<div class="legend"><strong class="'+title.toLowerCase()+'">'+title+'</strong>'+desc+'</div>'}).join(''))
  return
 }
 const select=(name,options)=>'<select aria-label="'+name+'"><option value="">All '+name+'</option>'+options.map(x=>'<option>'+esc(x)+'</option>').join('')+'</select>'
 page.innerHTML=panel('Task briefing and semantic search',briefingForm())+panel('Recent memories','<div class="row"><input id="filter" placeholder="Filter recent records" aria-label="Filter">'+select('categories',data.categories)+select('states',['successful','failed','unverified','outdated'])+'</div><div id="list"></div>')
 const [c,s]=document.querySelectorAll('select')
 s.value=filterBy||''
 const filter=()=>{$('#list').innerHTML=items(rows.filter(e=>(!c.value||e.category===c.value)&&(!s.value||e.status===s.value)&&JSON.stringify(e).toLowerCase().includes($('#filter').value.toLowerCase())))}
 $('#filter').oninput=c.onchange=s.onchange=filter
 filter()
}
function handoffPage(rows,live){
 const entries=rows.filter(e=>e.handoff)
 const template=['DONE','NEXT','BROKEN','files','changes','tests','dependencies','references'].map(k=>'  '+k+" = ''").join('\n')
 const guide=panel('Publish a handoff','<p>Fill in all eight fields in PowerShell. Replace the tool name and task before running.</p>'+command('@{\n'+template+'\n} | ConvertTo-Json | npm run brain -- end Codex "Your task"'))
 return entries.length?'<div class="ledger">'+entries.map(e=>'<div class="panel">'+handoff(e)+'</div>').join('')+'</div>':panel(live?'No handoffs yet':'Session handoffs','<div class="phases">'+['DONE|Completed and tested work','NEXT|The first action to take','BROKEN|Blockers and failed attempts'].map((s,i)=>'<div class="segment phase'+i+'"><small>'+s.split('|')[0]+'</small><div>'+s.split('|')[1]+'</div></div>').join('')+'</div>')+guide
}
function impactPage(){
 const runs=data.impact||[]
 return (runs.map(m=>panel(esc(m.task),stats({'OFF · TRIES':m.off.attempts,'ON · TRIES':m.on.attempts,'FAILURES AVOIDED':m.avoided,'SAVED · MS':m.saved})+'<p>Off '+m.off.ms+' ms · On '+m.on.ms+' ms · Tokens unavailable</p>')).join('')||
 panel(data.rows?'No paired runs':'Compare two sessions','<p>Use a fresh run ID in both tools. Each command writes test records to the configured space once connected.</p><div class="phases"><div class="segment phase1"><small>01 / MEMORY OFF</small><h3>Reproduce the bug</h3>'+command('npm run brain -- demo-a Codex stage01')+'</div><div class="segment phase0"><small>02 / MEMORY ON</small><h3>Replay in a fresh tool</h3>'+command('npm run brain -- demo-b Cursor stage01')+'</div></div>'))+
 panel('How to read the results','<p>Time saved is the first run’s duration minus the replay duration. A negative value means retrieval took longer. Failed attempts avoided compares failures on the same fixture. Token usage is unavailable.</p>')
}
function workspace(i,filterBy){
 const rows=data.rows||[],live=Array.isArray(data.rows)
 const approval=/enable approval/i.test(data.error||'')
 $('#notice').innerHTML=live?'':`<div class="warning">${icon('lock')}<div><strong>${approval?'Review approval required':data.error?'Memory unavailable':'Setup required'}</strong><div>${approval?'Choose your space in Skills Review and enable “Approve before agents use them”. Then refresh.':esc(data.error||'Configure your local project key to load live records.')}</div></div>${approval?reviewLink():jump(5,'Setup guide')}</div>`
 if(i===0)page.innerHTML=overview(rows,live)
 if(i===1)explorer(rows,live,filterBy)
 if(i===2)page.innerHTML=agentCards(rows,live)
 if(i===3)page.innerHTML=handoffPage(rows,live)
 if(i===4)page.innerHTML=impactPage()
 if(i===5)page.innerHTML=panel('Project access','<div class="legend"><strong>Space</strong>'+esc(data.space||'Unavailable')+'</div><div class="legend"><strong>Member</strong>'+esc(data.member||'Unavailable')+'</div><div class="legend"><strong>Skills Review</strong>'+reviewLink()+'</div>')+(live?panel('Recent contributors',esc([...new Set(rows.map(e=>e.member))].join(', ')||'No records')+' · Awaiting review '+esc(data.waiting??'unknown')):'')+settings()
}
function render(i,filterBy){
 version++
 view=i
 $('body').className=data.locked?'gate':'workspace'
 $('#refresh').innerHTML=icon('refresh')+' Refresh'
 $('nav').innerHTML=views.map((v,n)=>'<button data-view="'+n+'" aria-current="'+(n===i?'page':'false')+'" class="'+(n===i?'active':'')+'">'+icon(v)+v+'</button>').join('')
 $('#title').innerHTML='<h1>'+views[i]+'</h1><p>'+descriptions[i]+'</p>'
 $('#lock-workspace').hidden=!access||Boolean(data.locked)
 $('#lock-workspace').innerHTML=icon('lock')+' Lock dashboard'
 $('#notice').innerHTML=''
 if(data.locked){unlock();return}
 workspace(i,filterBy)
 if($('form'))$('form').onsubmit=async ev=>{
 ev.preventDefault()
 const token=++version,box=$('#answer')
 box.textContent='Retrieving Geniffy context.'
 try{
 const result=await api({task:$('form input').value})
 if(result.locked){data=result;render(0);return}
 const s=result.session
 if(token===version)box.innerHTML='<p>'+esc(s.caution)+'</p><pre>'+esc(s.briefing)+'</pre><h2>Failed approaches</h2>'+items(s.avoid)+'<h2>Fixes to recheck</h2>'+items(s.candidates)+'<h2>Geniffy matches</h2>'+s.matches.map(m=>'<pre>'+esc(m.id)+' &middot; '+esc(m.status)+'\n'+esc(m.text)+'</pre>').join('')
 }catch(e){box.textContent=e.message}
 }
}
document.onclick=e=>{
 const b=e.target.closest('button')
 if(b?.dataset.view){
   render(Number(b.dataset.view),b.dataset.filter)
   window.scrollTo(0,0)
 }
 if(b?.dataset.copy){
   navigator.clipboard.writeText(b.previousElementSibling.textContent).then(()=>{
     b.textContent='Copied'
     setTimeout(()=>{b.textContent='Copy'},1500)
   }).catch(()=>{b.textContent='Select text'})
 }
 if(b?.dataset.record){
  const entry=data.rows.find(x=>x.id===b.dataset.record)
  if(!entry)return
  $('#record-title').textContent=entry.task
  $('#details').innerHTML=Object.entries(entry).filter(([k])=>k!=='task').map(([k,v])=>
    '<small>'+esc(k.toUpperCase())+'</small><pre>'+esc(typeof v==='object'?JSON.stringify(v,null,2):v)+'</pre>').join('')
  $('dialog').showModal()
 }
}
$('#lock-workspace').onclick=()=>location.reload()
$('#close').onclick=()=>$('dialog').close()
async function refresh(){
 $('#refresh').disabled=true
 $('#status').textContent='Checking'
 $('#lock-workspace').disabled=true
 try{data=await api()}catch(e){data={error:e.message}}
 $('#space').textContent=data.space?data.space+' / '+data.member:'Local workspace'
 $('#status').textContent=data.locked?'Local access':/enable approval/i.test(data.error||'')?'Review required':data.error?'Offline':data.rows?'Review enabled':'Setup required'
 $('#status').className=data.rows?'ok':''
 $('#refresh').disabled=false
 $('#lock-workspace').disabled=false
 render(view)
}
refresh()
