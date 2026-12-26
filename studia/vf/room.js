'use strict';
// Temporary student groups. Each student answers in their own local quiz.
// The invitation fragment stays in the browser. No teacher credentials are used.
window.studyRoom=(()=>{
 const title=()=>tr('Studia insieme|Study together|Study together')
 const retry=()=>tr('Gruppo non disponibile. Puoi usare la stessa scheda in autonomia.|Room unavailable. You can practise the same questions on your own.|Room no connect. You fit practise the same questions yourself.')
 const project='sdwhproxgfejszlgawpx.supabase.co'
 const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const enc=new TextEncoder(),dec=new TextDecoder()
 let room=null
 const valid=ids=>Array.isArray(ids)&&ids.length>0&&ids.length<=40&&ids.every(id=>Number.isSafeInteger(id)&&byId.has(id))
 const link=(ids,secret='')=>location.origin+location.pathname+'?action=together#'+(secret?'room='+secret+'&':'')+'set='+ids.join('.')
 function invite(url){
  return '<div class="rLink"><input aria-label="Link" readonly value="'+esc(url)+'"><button class="gold" type="button" id="rCopy">'+tr('Copia link|Copy link|Copy link')+'</button><a rel="noopener noreferrer" target="_blank" href="https://wa.me/?text='+encodeURIComponent('PRODRIVE M&J Academy · '+licence()+'\n'+url)+'">WhatsApp</a></div>'
 }
 function copy(){
  const field=$('.rLink input')
  if(!field)return
  field.onclick=()=>field.select()
  $('#rCopy').onclick=async e=>{
   const button=e.currentTarget
   try{await navigator.clipboard.writeText(field.value)}catch{
    field.select()
    if(!document.execCommand('copy'))return
   }
   button.textContent=tr('Copiato|Copied|Copied')
  }
 }
 function showLink(r){
  openDialog('<h2>'+title()+' · '+esc(licence())+'</h2><p>'+tr('Invita i compagni. Tieni aperta questa pagina e cambia domanda con le frecce.|Invite classmates. Keep this page open and use the arrows to lead the quiz.|Invite your friends. Keep this page open and use arrows to change question.')+'</p>'+invite(link(r.ids,r.secret)),'rModal')
  copy()
 }
 function start(){
  if(room)return
  const args=new URLSearchParams(location.hash.slice(1)),secret=args.get('room'),given=(args.get('set')||'').split('.').map(Number)
  const fromLink=valid(given),host=!secret
  const here=page==='quiz'&&!session().exam&&!session().finished
  const ids=fromLink?given:here?session().ids.slice(0,40):sample([...byId.values()])
  if(!valid(ids)||secret&&!/^[a-f0-9]{64}$/.test(secret)||args.has('set')&&!fromLink)return toast(tr('Link non valido|Invalid link|Link no correct'))
  if(fromLink&&host){begin('shared',ids,true);history.replaceState(null,'',location.pathname);return}
  openDialog('<h2>'+title()+' · '+esc(licence())+'</h2><p>'+tr('Tutti vedono la stessa domanda. Le risposte restano personali. Chi ha il link può entrare e vedere soprannomi e chat.|Everyone follows the same question. Your answers stay private. Anyone with the link can join and see nicknames and chat.|Everybody go see the same question. Your answer na your own. Anybody with link fit enter, see names and chat.')+'</p><form id="rJoin"><label>'+tr('Soprannome|Nickname|Nickname')+'<input autocomplete="off" maxlength="24" required id="rName"></label><button class="gold" type="submit">'+(host?tr('Crea gruppo|Create group|Create group'):tr('Entra nel gruppo|Join group|Join group'))+'</button></form><p id="rInfo" role="status"></p><hr>'+(host?'<p>'+tr('Solo link alla scheda, senza diretta|Share just the questions, without a live room|Share only the questions, no live room')+'</p>'+invite(link(ids)):'<button class="outline" id="rSolo">'+tr('Studia da solo|Study on your own|Study by yourself')+'</button>'),'rModal')
  copy()
  if(!host)$('#rSolo').onclick=()=>{stop();begin('shared',ids,true);history.replaceState(null,'',location.pathname)}
  $('#rJoin').onsubmit=e=>{
   e.preventDefault()
   const name=$('#rName').value.trim()
   if(!name||room)return
   const r=room={host,ids,name,secret:secret||hex(random(32)),id:hex(random(12)),idx:here&&!fromLink?session().i:0,people:new Map(),peers:new Map(),seq:0,page:0,chat:[],started:false,ref:1,queue:Promise.resolve(),marks:[]}
   $('#rJoin button').disabled=true;$('#rInfo').textContent=tr('Connessione…|Connecting…|Dey connect…')
   pop.addEventListener('close',()=>{if(room===r&&!r.started)stop()},{once:true})
   r.timeout=setTimeout(()=>fail(r),16000)
   connect(r).catch(()=>fail(r))
  }
 }
 function fail(r,msg=retry()){
  if(room!==r)return
  stop()
  if($('#rInfo')&&pop.open){$('#rInfo').textContent=msg;$('#rJoin button').disabled=false}
  else {if(page==='quiz')render(false);toast(msg)}
 }
 function stop(){
  const r=room;if(!r)return
  room=null
  clearInterval(r.beat);clearInterval(r.tick);clearTimeout(r.timeout)
  endMedia(r);r.socket?.close()
 }
 async function leave(){
  const r=room;if(!r)return
  if(r.started)await send(r,{type:'bye'})
  if(room!==r)return
  stop();history.replaceState(null,'',location.pathname);render(false)
 }
 function frame(r,event,payload,topic=r.topic){
  if(room===r&&r.socket.readyState===1)r.socket.send(JSON.stringify({topic,event,payload,ref:String(r.ref++)}))
 }
 async function send(r,msg){
  if(room!==r||!r.ready)return
  const iv=random(12)
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},r.key,enc.encode(JSON.stringify({...msg,id:r.id})))
  let bytes=''
  for(const n of new Uint8Array(data))bytes+=String.fromCharCode(n)
  frame(r,'broadcast',{type:'broadcast',event:'study',payload:{iv:hex(iv),data:btoa(bytes)}})
 }
 async function connect(r){
  const res=await fetch('https://'+project+'/functions/v1/website-messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'public_config'})})
  const key=(await res.json()).publishable_key
  if(!res.ok||!key||!/^(sb_publishable_|eyJ)/.test(key))throw Error()
  const raw=Uint8Array.from(r.secret.match(/../g),n=>parseInt(n,16))
  r.topic='realtime:pd-'+hex(await crypto.subtle.digest('SHA-256',raw))
  r.key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
  if(room!==r)return
  const sock=r.socket=new WebSocket('wss://'+project+'/realtime/v1/websocket?apikey='+encodeURIComponent(key)+'&vsn=1.0.0')
  sock.onopen=()=>frame(r,'phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false},...(key.startsWith('eyJ')?{access_token:key}:{})})
  sock.onclose=sock.onerror=()=>fail(r)
  sock.onmessage=e=>{
   if(room!==r||typeof e.data!=='string'||e.data.length>190000)return
   let f;try{f=JSON.parse(e.data)}catch{return}
   if(f?.topic!==r.topic)return
   if(f.event==='phx_error'||f.event==='phx_close')return fail(r)
   if(f.event==='phx_reply'&&f.ref==='1'){
    if(f.payload.status!=='ok')return fail(r)
    r.ready=true
    r.beat=setInterval(()=>frame(r,'heartbeat',{},'phoenix'),22000)
    if(r.host){r.people.set(r.id,{name:r.name,at:Date.now()});enter(r)}
    else send(r,{type:'hi',name:r.name})
    r.tick=setInterval(()=>{
     if(r.host){
      for(const [id,p] of r.people)if(id!==r.id&&Date.now()-p.at>60000){r.people.delete(id);closePeer(r,id)}
      sync(r);roster(r)
     }else if(r.started&&Date.now()-r.last>60000)fail(r)
     else send(r,{type:'hi',name:r.name})
    },r.host?10000:12500)
   }
   if(f.event!=='broadcast'||f.payload?.event!=='study')return
   const b=f.payload.payload
   if(!b||typeof b.data!=='string'||typeof b.iv!=='string'||!/^[a-f0-9]{24}$/.test(b.iv))return
   r.queue=r.queue.then(async()=>{
    const iv=Uint8Array.from(b.iv.match(/../g),n=>parseInt(n,16))
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv},r.key,Uint8Array.from(atob(b.data),v=>v.charCodeAt(0)))
    if(room===r)receive(r,JSON.parse(dec.decode(data)))
   }).catch(()=>{})
  }
 }
 const isID=id=>typeof id==='string'&&/^[a-f0-9]{24}$/.test(id)
 const named=s=>typeof s==='string'&&s.length>0&&s.length<=24
 function receive(r,m){
  if(!m||!isID(m.id)||m.id===r.id||m.to&&m.to!==r.id)return
  if(m.type==='hi'&&r.host&&named(m.name)){
   const known=r.people.has(m.id)
   if(!known&&r.people.size>=30)return send(r,{type:'full',to:m.id})
   r.people.set(m.id,{name:m.name,at:Date.now()})
   if(!known){roster(r);sync(r);if(r.marks.length)inkChange()}
   return
  }
  if(m.type==='full'&&!r.started)return fail(r,tr('Gruppo completo|Room full|Room don full'))
  if(m.type==='sync'&&!r.host&&(!r.lead||m.id===r.lead)&&Number.isSafeInteger(m.seq)&&m.seq>r.seq&&Array.isArray(m.who)&&m.who.length<=30&&m.who.every(v=>Array.isArray(v)&&isID(v[0])&&named(v[1]))&&Number.isInteger(m.i)&&m.i>=0&&m.i<r.ids.length){
   const people=new Map(m.who.map(([id,name])=>[id,{name}]))
   if(!people.has(r.id)||!people.has(m.id))return
   r.lead=m.id;r.people=people;r.last=Date.now();r.seq=m.seq;r.idx=m.i
   if(!m.present&&r.present)endMedia(r)
   r.present=!!m.present
   if(!r.started)enter(r)
   else if(session().i!==m.i){r.marks=[];if(pop.open)pop.close();move(m.i)}
   roster(r);return
  }
  if(!r.started||!r.people.has(m.id))return
  if(m.type==='bye'){
   if(r.lead===m.id)return fail(r,tr('Il gruppo è terminato.|Group ended.|Group don end.'))
   if(r.host){r.people.delete(m.id);closePeer(r,m.id);roster(r);sync(r)}
  }
  if(m.type==='ink'&&r.lead===m.id&&m.idx===r.idx&&Array.isArray(m.strokes)&&m.strokes.length<=32&&m.strokes.every(s=>s&&/^#[a-f0-9]{6}$/i.test(s.hex)&&Array.isArray(s.points)&&s.points.length>0&&s.points.length<=100&&s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<3)))){
   r.marks=m.strokes;classroomInk.receiveMarks(r.marks)
  }
  if(m.type==='say'&&typeof m.text==='string'&&m.text.length<=300)message(r,m.id,m.text)
  if(m.to===r.id&&['watch','offer','answer','unwatch'].includes(m.type))signal(r,m).catch(()=>mediaError(r,m.id))
 }
 function enter(r){
  clearTimeout(r.timeout);r.started=true
  if(pop.open)pop.close()
  if(page==='quiz'&&r.host&&!session().exam&&!session().finished){r.session=session();render(false)}
  else{begin('shared',r.ids,true);if(r.idx)move(r.idx)}
  if(r.host)showLink(r)
 }
 function sync(r){
  if(r.host)send(r,{type:'sync',seq:++r.seq,i:r.idx,present:!!r.stream,who:Array.from(r.people,([id,p])=>[id,p.name])})
 }
 function inkChange(){
  const r=room;if(!r?.started||!r.host)return
  r.marks=classroomInk.exportMarks().map(s=>({...s,points:s.points.map(p=>p.map(x=>+x.toFixed(4)))}))
  send(r,{type:'ink',idx:r.idx,strokes:r.marks})
 }
 function message(r,id,text){
  r.chat.push([r.people.get(id).name,text]);if(r.chat.length>40)r.chat.shift()
  const log=$('#rLog')
  log.innerHTML=r.chat.map(([n,t])=>'<p><b>'+esc(n)+'</b> '+esc(t)+'</p>').join('')
  log.scrollTop=log.scrollHeight
  if(!$('#rDetail').open)$('#rCount').classList.add('rUnread')
 }
 function roster(r){
  if(!$('#vRoom'))return
  const list=[...r.people],count=list.length
  $('#rCount').textContent=title()+' · '+count+'/30'
  r.page=Math.min(r.page,Math.floor((count-1)/6))
  $('#rList').innerHTML=list.slice(r.page*6,r.page*6+6).map(([id,p])=>'<span>'+(id===(r.host?r.id:r.lead)?'★ ':'')+esc(p.name)+'</span>').join('')
  $('#rPages').hidden=count<=6
  $('#rPg').textContent=(r.page+1)+' / '+Math.ceil(count/6)
  $('#rBack').disabled=!r.page;$('#rNext').disabled=(r.page+1)*6>=count
  const b=$('#rShare')
  b.hidden=r.host?!navigator.mediaDevices?.getDisplayMedia||!window.RTCPeerConnection:!r.present||!window.RTCPeerConnection
  b.textContent=r.host?r.stream?tr('Interrompi|Stop sharing|Stop sharing'):tr('Condividi schermo|Share screen|Share screen'):r.peers.size?tr('Chiudi video|Close video|Close video'):tr('Guarda schermo|View screen|See screen')
 }
 function mount(old){
  const r=room
  if(!r.session)r.session=session()
  const changed=r.idx!==session().i
  if(changed)r.marks=[]
  r.idx=session().i
  const el=old||document.createElement('aside');el.id='vRoom'
  $('.vSpace').append(el)
  if(!old){
   el.innerHTML='<details id="rDetail" '+(innerWidth>=900?'open':'')+'><summary id="rCount"></summary><div id="rBody"><div id="rList"></div><div id="rPages"><button id="rBack">←</button><span id="rPg"></span><button id="rNext">→</button></div><div class="rButtons"><button id="rInvite">'+ic('share')+' '+w('share')+'</button><button id="rExit">'+tr('Esci|Leave|Comot')+'</button></div><button id="rShare" hidden></button><video controls autoplay playsinline id="rVideo" hidden></video><p id="rStatus"></p><div id="rLog" aria-live="polite"></div><form id="rChat"><input maxlength="300" placeholder="Chat" aria-label="Chat" required><button aria-label="'+tr('Invia|Send|Send')+'">➤</button></form></div></details>'
   $('#rInvite').onclick=()=>showLink(r);$('#rInvite').hidden=!r.host
   $('#rExit').onclick=leave
   $('#rShare').onclick=()=>media(r)
   $('#rCount').onclick=()=>$('#rCount').classList.remove('rUnread')
   $('#rBack').onclick=()=>{r.page--;roster(r)}
   $('#rNext').onclick=()=>{r.page++;roster(r)}
   $('#rChat').onsubmit=e=>{
    e.preventDefault();const input=$('#rChat input'),text=input.value.trim()
    if(!text)return
    message(r,r.id,text);send(r,{type:'say',text});input.value=''
   }
  }
  roster(r)
  if(changed||!old)sync(r)
  if(r.marks.length)classroomInk.receiveMarks(r.marks)
 }
 // Screen sharing is opt-in on both ends. The quiz continues if media fails.
 function closePeer(r,id){
  const pc=r.peers.get(id)
  if(pc){clearTimeout(pc.timer);r.peers.delete(id);pc.close()}
 }
 function endMedia(r){
  for(const id of r.peers.keys())closePeer(r,id)
  if(r.stream)r.stream.getTracks().forEach(t=>t.stop())
  r.stream=null
  const video=$('#rVideo')
  if(video){video.srcObject=null;video.hidden=true}
 }
 function mediaError(r,id){
  if(room!==r)return
  closePeer(r,id)
  if(!r.host)endMedia(r)
  $('#rStatus').textContent=tr('Video non disponibile. Il quiz continua.|Screen unavailable. The quiz continues.|Video no connect. Quiz still dey work.')
  roster(r)
 }
 async function media(r){
  if(r.stream||r.peers.size){
   if(!r.host)send(r,{type:'unwatch',to:r.lead})
   endMedia(r);sync(r);roster(r);$('#rStatus').textContent='';return
  }
  if(!confirm(tr('Connessione diretta con IP visibile ai partecipanti collegati. Condividi solo con persone fidate. Continuare?|Direct connections can reveal your IP to connected participants. Share only with people you trust. Continue?|People wey connect fit see your IP. Share only with people wey you trust. Continue?')))return
  if(r.host){
   try{
    const stream=await navigator.mediaDevices.getDisplayMedia({video:{width:{ideal:1280},frameRate:{ideal:12}},audio:false})
    if(room!==r){stream.getTracks().forEach(t=>t.stop());return}
    r.stream=stream
    stream.getVideoTracks()[0].onended=()=>{if(r.stream===stream&&r===room){endMedia(r);sync(r);roster(r)}}
    sync(r)
   }catch{return}
  }else{
   if(!r.present)return
   peer(r,r.lead);send(r,{type:'watch',to:r.lead})
   $('#rStatus').textContent=tr('Connessione…|Connecting…|Dey connect…')
  }
  roster(r)
 }
 function peer(r,id){
  closePeer(r,id)
  const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
  r.peers.set(id,pc)
  const current=()=>room===r&&r.peers.get(id)===pc
  pc.timer=setTimeout(()=>{if(current())mediaError(r,id)},28000)
  pc.oniceconnectionstatechange=()=>{
   if(!current())return
   if(['connected','completed'].includes(pc.iceConnectionState))clearTimeout(pc.timer)
   if(pc.iceConnectionState==='failed')mediaError(r,id)
  }
  if(!r.host)pc.ontrack=e=>{
   if(!current()||e.track.kind!=='video')return
   const v=$('#rVideo');v.hidden=false;v.muted=true;v.srcObject=new MediaStream([e.track]);$('#rStatus').textContent=''
  }
  return pc
 }
 async function signal(r,m){
  const id=m.id
  if(m.type==='unwatch'&&r.host)return closePeer(r,id)
  let pc=r.peers.get(id)
  if(r.host&&r.stream&&m.type==='watch'){
   pc=peer(r,id)
   pc.addTrack(r.stream.getVideoTracks()[0],r.stream)
   await pc.setLocalDescription(await pc.createOffer())
  }else if(pc&&typeof m.sdp==='string'&&m.sdp.length<30000){
   if(r.host&&m.type==='answer'&&pc.signalingState==='have-local-offer')return pc.setRemoteDescription({type:'answer',sdp:m.sdp})
   if(r.host||id!==r.lead||m.type!=='offer'||pc.remoteDescription)return
   await pc.setRemoteDescription({type:'offer',sdp:m.sdp})
   await pc.setLocalDescription(await pc.createAnswer())
  }else return
  await new Promise(resolve=>{
   if(pc.iceGatheringState==='complete')return resolve()
   const timer=setTimeout(resolve,4500)
   pc.onicecandidate=e=>{if(!e.candidate){clearTimeout(timer);resolve()}}
  })
  if(pc===r.peers.get(id))send(r,{type:pc.localDescription.type,sdp:pc.localDescription.sdp,to:id})
 }
 window.addEventListener('pagehide',stop)
 return {start,mount,inkChange,leave,get active(){return !!room?.started},get follow(){return room?.started&&!room.host},
  check(){if(room?.started&&(page!=='quiz'||room.session&&room.session!==session())){stop();return false}return true}}
})()
