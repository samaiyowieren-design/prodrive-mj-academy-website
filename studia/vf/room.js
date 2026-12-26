'use strict';
// Temporary student groups. The host presents the quiz. Guest scores remain private.
// The invitation fragment stays in the browser. No teacher credentials are used.
window.studyRoom=(()=>{
 const title=()=>tr('Studia insieme|Study together|Study together')
 const project='sdwhproxgfejszlgawpx.supabase.co'
 const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const enc=new TextEncoder(),dec=new TextDecoder()
 let room=null
 const valid=ids=>Array.isArray(ids)&&ids.length>0&&ids.length<=40&&ids.every(id=>Number.isSafeInteger(id)&&byId.has(id))
 const pack=b=>{let s='';for(const n of new Uint8Array(b))s+=String.fromCharCode(n);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
 const unpack=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
 const shortLink=r=>location.origin+'/g/#'+course+'.'+r.token
 const original=ids=>location.origin+location.pathname+'?action=together#set='+ids.join('.')
 // A short seed is enough for the separate, unsynchronised mixed exercise.
 // A deliberately chosen set still uses its exact IDs for independent practice.
 function practice(seed){
  const pool=Array.from(byId.keys()).sort((a,b)=>a-b)
  let n=parseInt(seed,16)>>>0
  for(let i=0;i<Math.min(40,pool.length);i++){
   n=(Math.imul(n,1664525)+1013904223)>>>0
   const j=i+Math.floor(n/4294967296*(pool.length-i))
   const id=pool[i];pool[i]=pool[j];pool[j]=id
  }
  return pool.slice(0,40)
 }
 const roomId=/^[A-Za-z0-9_-]{22}$/
 const publicId=/^[A-Za-z0-9_-]{87}$/
 const isID=id=>typeof id==='string'&&/^[a-f0-9]{24}$/.test(id)
 const named=s=>typeof s==='string'&&s.trim().length>0&&s.length<=24
 const reconnectText=()=>tr('Riconnessione in corso… Resta qui. Il link non cambia.|Reconnecting… Stay here. The link stays the same.|We dey reconnect. Stay here, na the same link.')
 const readyText=()=>tr('Richiesta inviata. Attendi che chi ha creato il gruppo ti accetti.|Request sent. Wait for the host to accept you.|Request don go. Wait make the host accept you.')
 const seekingText=()=>tr('Cerco il gruppo. Chiedi a chi lo ha creato di tornare su PRODRIVE. Riprovo automaticamente.|Looking for the group. Ask the host to return to PRODRIVE. Retrying automatically.|We dey find the group. Tell the host to come back to PRODRIVE. We go try again.')
 const retry=()=>tr('Impossibile avviare il gruppo. Apri il link completo in Chrome o Safari e riprova.|Could not start. Open the full link in Chrome or Safari and retry.|Open the full link for Chrome or Safari and try again.')
 const inviting=()=>tr('Invita|Invite|Invite')
 const cacheKey=()=> 'pd.room.2.'+course
 function persist(r){
  if(!r.host||!r.started||!r.identity)return
  try{sessionStorage.setItem(cacheKey(),JSON.stringify({name:r.name,ids:r.ids,idx:r.idx,identity:r.identity,token:r.token,secret:r.secret,seq:r.seq,allowed:[...r.allowed],denied:[...r.denied],until:Date.now()+10800000}))}catch{}
 }
 function recover(token){
  try{
   const data=JSON.parse(sessionStorage.getItem(cacheKey()))
   if(data?.token===token&&data.until>Date.now()&&valid(data.ids)&&named(data.name))return data
  }catch{}
 }
 let sound
 function enableSound(){
  try{
   sound=sound||new (window.AudioContext||window.webkitAudioContext)()
   sound.resume().catch(()=>{})
  }catch{}
 }
 function ring(){
  try{
   if(sound?.state!=='running')return
   const o=sound.createOscillator(),v=sound.createGain(),now=sound.currentTime
   o.frequency.setValueAtTime(660,now);o.frequency.setValueAtTime(880,now+.12)
   v.gain.setValueAtTime(0,now);v.gain.linearRampToValueAtTime(.052,now+.02);v.gain.exponentialRampToValueAtTime(.001,now+.38)
   o.connect(v);v.connect(sound.destination);o.start();o.stop(now+.4)
  }catch{}
 }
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
  openDialog('<h2>'+inviting()+' · '+esc(licence())+'</h2>'+invite(shortLink(r))+'<p class="rHint">'+tr('Dopo WhatsApp torna qui. Quando compare il nome, tocca Accetta. Tieni aperta questa pagina.|After WhatsApp, come back here. When a name appears, tap Accept. Keep this page open.|After WhatsApp, come back here. When name show, tap Accept. Leave this page open.')+'</p><button class="gold" id="rReady">'+tr('Torna al gruppo|Back to group|Go back to group')+'</button>','rModal')
  copy()
  $('#rReady').onclick=()=>pop.close()
 }
 function start(){
  if(room)return
  const args=new URLSearchParams(location.hash.slice(1)),token=args.get('join')||args.get('host')
  const sheet=args.get('sheet')
  if(!token&&sheet&&/^[a-f0-9]{8}$/.test(sheet)){
   history.replaceState(null,'',location.pathname);begin('shared',practice(sheet),true);return
  }
  const given=(args.get('set')||'').split('.').map(Number)
  const fromLink=valid(given),restored=args.has('host')&&recover(token)
  const host=!token||!!restored
  const here=page==='quiz'&&!session().exam&&!session().finished
  const seed=!here&&host&&!restored&&!fromLink?hex(random(4)):null
  const ids=restored?restored.ids:fromLink?given:!host?null:here?session().ids.slice(0,40):practice(seed)
  if(args.has('room')||((args.has('join')||args.has('host'))&&!roomId.test(token))||(args.has('set')&&!fromLink)){
   openDialog('<h2>'+title()+'</h2><p>'+tr('Chiedi un nuovo link breve a chi ha creato il gruppo.|Ask the host for a new short invitation.|Ask the host for new short link.')+'</p>'+(fromLink?'<button id="rSolo" class="gold">'+tr('Studia da solo|Study on your own|Study by yourself')+'</button>':''),'rModal')
   if(fromLink)$('#rSolo').onclick=()=>{history.replaceState(null,'',location.pathname);begin('shared',ids,true)}
   return
  }
  if(fromLink&&host){begin('shared',ids,true);history.replaceState(null,'',location.pathname);return}
  const create=tr('Crea gruppo|Create group|Create group'),request=tr('Chiedi di entrare|Ask to join|Ask to join')
  const intro=host?tr('Crea il gruppo, poi manda il link su WhatsApp. Decidi tu chi entra.|Create the group, then send the link on WhatsApp. You choose who joins.|Create group, send link for WhatsApp. Na you go choose who go enter.'):tr('Inserisci il tuo nome. Chi ha creato il gruppo deve accettarti.|Enter your name. The host needs to accept your request.|Enter your name. The host go accept your request.')
  const notice=host?tr('Il gruppo vedrà le tue risposte e spiegazioni.|The group will see your answers and explanations.|Everyone go see your answers and explanations.'):tr('Solo chi guida controlla il quiz, le immagini e la lettura. Puoi usare la chat.|Only the host controls the quiz, images and read-aloud. You can chat.|Na only the host fit control quiz, pictures and reading. You fit chat.')
  openDialog('<h2>'+title()+' · '+esc(licence())+'</h2><p>'+intro+' '+notice+'</p><form id="rJoin"><label>'+tr('Soprannome|Nickname|Nickname')+'<input autocomplete="off" maxlength="24" required id="rName"></label><button class="gold" type="submit">'+(host?create:request)+'</button></form><p id="rInfo" aria-live="polite"></p><button id="rRoomClose" class="outline" hidden>'+tr('Annulla|Cancel|Cancel')+'</button>'+(host?'<details id="rPractice"><summary>'+tr('Solo esercizi, senza gruppo|Questions only, no group|Questions only, no group')+'</summary>'+invite(seed?location.origin+'/g/#'+course+'.s.'+seed:original(ids))+'</details>':''),'rModal')
  if(host)copy()
  $('#rRoomClose').onclick=()=>{if(room)sendCancel(room);pop.close()}
  $('#rJoin').onsubmit=e=>{
   e.preventDefault()
   const name=$('#rName').value.trim()
   if(!named(name)||room)return
   if(host)enableSound()
   const r=room={host,name,ids,token,idx:restored?restored.idx:here&&!fromLink?session().i:0,people:new Map(),peers:new Map(),seq:restored?Math.max(restored.seq,Date.now()):0,page:0,chat:[],started:false,queue:Promise.resolve(),marks:[],waiting:new Map(),allowed:new Set(restored?.allowed||[]),denied:new Set(restored?.denied||[]),pairs:new Map(),generation:0,retries:0,restored:!!restored}
   $('#rName').readOnly=true;$('#rJoin button').disabled=true;$('#rRoomClose').hidden=false
   if($('#rPractice'))$('#rPractice').hidden=true
   status(r,tr('Connessione…|Connecting…|Dey connect…'))
   pop.addEventListener('close',()=>{if(room===r&&!r.started)sendCancel(r)},{once:true})
   setup(r,restored).then(()=>{if(room===r)connect(r)}).catch(()=>fail(r))
  }
  if(restored){$('#rName').value=restored.name;$('#rJoin button').click()}
 }
 function status(r,msg){
  if(room!==r)return
  r.notice=msg
  const el=$(r.started?'#rNet':'#rInfo')
  if(el)el.textContent=msg
 }
 function fail(r,msg=retry()){
  if(room!==r)return
  stop()
  if(!r.started&&$('#rInfo')&&pop.open){
   $('#rInfo').textContent=msg;$('#rJoin button').disabled=false;$('#rName').readOnly=false;$('#rRoomClose').hidden=true
   if($('#rPractice'))$('#rPractice').hidden=false
  }else {if(page==='quiz')render(false);toast(msg)}
 }
 function disconnect(r){
  r.generation++;r.ready=false
  clearTimeout(r.reconnect);clearTimeout(r.deadline);clearInterval(r.timer)
  const socket=r.socket;r.socket=null
  if(socket){socket.onclose=socket.onerror=socket.onmessage=socket.onopen=null;socket.close()}
 }
 function stop(){
  const r=room;if(!r)return
  clearTimeout(r.changeTimer);clearTimeout(r.inkTimer)
  if(r.prefs){
   if(pop.open)pop.close()
   Object.assign(state,r.prefs)
  }
  room=null
  disconnect(r);endMedia(r);$('#rAlert')?.remove()
  if(r.host&&r.started){
   try{sessionStorage.removeItem(cacheKey())}catch{}
   if(location.hash.startsWith('#host='))history.replaceState(null,'',location.pathname)
  }
 }
 async function sendCancel(r){
  if(r.cancelling)return
  r.cancelling=true
  if(!r.host&&r.direct&&r.ready)await direct(r,r.direct,{type:'cancel'}).catch(()=>{})
  if(room===r)stop()
 }
 async function leave(){
  const r=room;if(!r)return
  if(r.started&&r.ready)await Promise.all([send(r,{type:'bye'}),...Array.from(r.waiting.values(),u=>direct(r,u.p,{type:'closed'}))]).catch(()=>{})
  if(room!==r)return
  stop();history.replaceState(null,'',location.pathname);render(false)
 }
 // The link identifies the host's public key. Only approved guests receive
 // the quiz set and group key, over a separate Web Crypto channel per guest.
 const curve={name:'ECDH',namedCurve:'P-256'}
 const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
 const groupKey=secret=>crypto.subtle.importKey('raw',unpack(secret),'AES-GCM',false,['encrypt','decrypt'])
 async function setup(r,restored){
  if(restored){
   r.identity=restored.identity
   r.private=await crypto.subtle.importKey('jwk',r.identity.private,curve,false,['deriveKey'])
   r.pub=r.identity.pub
  }else{
   const keys=await crypto.subtle.generateKey(curve,true,['deriveKey'])
   r.private=keys.privateKey
   r.pub=pack(await crypto.subtle.exportKey('raw',keys.publicKey))
   if(r.host)r.identity={pub:r.pub,private:await crypto.subtle.exportKey('jwk',r.private)}
  }
  const hash=await digest(unpack(r.pub));r.id=hex(hash.slice(0,12))
  if(r.host){
   r.secret=restored?.secret||pack(random(32));r.key=await groupKey(r.secret)
   r.token=pack(hash.slice(0,16))
   r.people.set(r.id,{name:r.name,at:Date.now()})
  }
  r.topic='realtime:pd2-'+course+'-'+r.token
 }
 async function pair(r,pub){
  if(typeof pub!=='string'||!publicId.test(pub)||pub===r.pub)return
  if(r.pairs.has(pub))return r.pairs.get(pub)
  const raw=unpack(pub),hash=await digest(raw)
  if(pack(raw)!==pub||raw[0]!==4||!r.host&&pack(hash.slice(0,16))!==r.token)return
  const other=await crypto.subtle.importKey('raw',raw,curve,false,[])
  const key=await crypto.subtle.deriveKey({name:'ECDH',public:other},r.private,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const p={pub,key,id:hex(hash.slice(0,12))}
  if(r.pairs.size>=100)r.pairs.delete(r.pairs.keys().next().value)
  r.pairs.set(pub,p)
  return p
 }
 function frame(r,event,payload,topic=r.topic){
  if(room===r&&r.socket?.readyState===1)r.socket.send(JSON.stringify({topic,event,payload,ref:String(r.ref++)}))
 }
 function broadcast(r,payload){
  if(r.ready)frame(r,'broadcast',{type:'broadcast',event:'study',payload})
 }
 async function post(r,key,msg,meta){
  if(room!==r||!r.ready||!key)return
  const iv=random(12)
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({...msg,id:r.id})))
  broadcast(r,{...meta,iv:hex(iv),data:pack(data)})
 }
 const direct=(r,p,msg)=>post(r,p.key,msg,{mode:'direct',from:r.pub,to:p.id})
 const send=(r,msg)=>post(r,r.key,msg,{mode:'room'})
 function ask(r){
  if(r.host||!r.ready||r.cancelling)return
  if(!r.direct)broadcast(r,{mode:'hello',from:r.pub})
  else direct(r,r.direct,{type:'request',name:r.name})
 }
 async function packet(r,b){
  if(!b||room!==r||!r.ready||r.cancelling)return
  if(b.mode==='hello'&&r.host){
   const p=await pair(r,b.from)
   if(p)broadcast(r,{mode:'host',to:p.id,from:r.pub})
   return
  }
  if(b.mode==='host'&&!r.host&&b.to===r.id){
   const p=await pair(r,b.from)
   if(p){r.direct=p;ask(r)}
   return
  }
  if(typeof b.data!=='string'||typeof b.iv!=='string'||!/^[a-f0-9]{24}$/.test(b.iv))return
  const lobby=b.mode==='direct'
  if(lobby?b.to!==r.id:b.mode!=='room'||!r.key)return
  const p=lobby?await pair(r,b.from):null
  if(lobby&&!p)return
  const iv=Uint8Array.from(b.iv.match(/../g),n=>parseInt(n,16))
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv},lobby?p.key:r.key,unpack(b.data))
  if(room!==r||!r.ready)return
  const m=JSON.parse(dec.decode(data))
  if(!lobby)return receive(r,m)
  if(m.id!==p.id)return
  if(r.host){
   if(m.type==='cancel'){r.waiting.delete(p.id);alerts(r);return}
   if(m.type!=='request'||!named(m.name))return
   if(r.denied.has(p.id))return direct(r,p,{type:'deny'})
   if(!r.people.has(p.id)&&r.people.size>=30)return direct(r,p,{type:'full'})
   if(r.allowed.has(p.id))return admit(r,p,m.name)
   if(!r.waiting.has(p.id)){
    if(r.waiting.size>=50)return direct(r,p,{type:'full'})
    r.waiting.set(p.id,{p,name:m.name,at:Date.now()})
    alerts(r);ring()
   }else r.waiting.get(p.id).at=Date.now()
   return direct(r,p,{type:'waiting'})
  }
  r.last=Date.now();r.direct=p
  if(m.type==='closed')return fail(r,tr('Il gruppo è terminato.|Group ended.|Group don end.'))
  if(m.type==='deny')return fail(r,tr('Richiesta rifiutata da chi ha creato il gruppo.|The host declined your request.|Host no accept your request.'))
  if(m.type==='full')return fail(r,tr('Gruppo completo|Room full|Room don full'))
  if(m.type==='waiting'){status(r,readyText());return}
  if(m.type!=='allow'||!valid(m.ids)||typeof m.secret!=='string'||m.secret.length!==43)return
  const key=await groupKey(m.secret)
  if(room!==r)return
  r.key=key;r.lead=p.id;if(!r.started)r.ids=m.ids
  receive(r,{...m,type:'sync'})
  if(r.started)status(r,'')
 }
 function alerts(r){
  if(room!==r||!r.host)return
  let panel=$('#rAlert')
  if(!r.waiting.size){panel?.remove();return}
  if(!panel){panel=document.createElement('section');panel.id='rAlert';panel.setAttribute('role','alert')}
  const parent=pop.open?pop:document.body
  if(panel.parentNode!==parent){parent.prepend(panel);if(pop.open)pop.scrollTop=0}
  const keys=Array.from(r.waiting.keys()).join(',')
  if(panel.dataset.keys===keys)return
  panel.dataset.keys=keys
  panel.innerHTML='<h3>'+tr('Richieste di accesso|Join requests|Dem wan join')+' · '+r.waiting.size+'</h3>'+Array.from(r.waiting,([id,user])=>'<div class="rPerson"><strong dir="auto">'+esc(user.name)+'</strong><div class="rChoice"><button class="rYes" data-allow="'+id+'">'+tr('Accetta|Accept|Accept')+'</button><button data-deny="'+id+'">'+tr('Rifiuta|Decline|Decline')+'</button></div></div>').join('')
  panel.onclick=e=>{
   const b=e.target.closest('button');if(!b||room!==r)return
   const id=b.dataset.allow||b.dataset.deny,u=r.waiting.get(id)
   if(!u)return
   r.waiting.delete(id);alerts(r)
   if(b.dataset.allow){
    admit(r,u.p,u.name)
    if(!r.waiting.size&&pop.open&&$('#rReady'))pop.close()
    if($('#rDetail'))$('#rDetail').open=true
   }else{
    r.denied.add(id);persist(r);direct(r,u.p,{type:'deny'})
   }
  }
 }
 function snapshot(r){
  const view=studyUI.capture()
  r.lastView=JSON.stringify(view)
  return {seq:++r.seq,i:r.idx,ids:r.ids,view,present:!!r.stream,who:Array.from(r.people,([id,p])=>[id,p.name])}
 }
 function admit(r,p,name){
  if(!r.people.has(p.id)&&r.people.size>=30)return direct(r,p,{type:'full'})
  const fresh=!r.people.has(p.id)
  r.allowed.add(p.id);r.people.set(p.id,{name,at:Date.now()})
  if(fresh){roster(r);sync(r)}
  direct(r,p,{type:'allow',secret:r.secret,ids:r.ids,...snapshot(r)})
  if(r.marks.length)setTimeout(()=>{if(room===r)inkChange()},500)
  persist(r)
 }
 function retryNetwork(r){
  if(room!==r||r.cancelling)return
  disconnect(r);status(r,reconnectText())
  const delay=Math.min(12000,750*2**Math.min(4,r.retries++))
  r.reconnect=setTimeout(()=>connect(r),delay)
 }
 function pulse(r){
  if(room!==r||!r.ready)return
  const now=Date.now()
  if(now-r.pong>39000)return retryNetwork(r)
  if(now-r.ping>14000){r.ping=now;frame(r,'heartbeat',{},'phoenix')}
  if(!r.host){
   if(!r.started){
    if(now-r.last>25000)status(r,seekingText())
    ask(r)
   }else if(now-r.last>24000){
    status(r,seekingText());ask(r)
   }else if(now-r.sent>12000){r.sent=now;send(r,{type:'alive'})}
   return
  }
  let changed=false
  for(const [id,p] of r.people)if(id!==r.id&&now-p.at>90000){r.people.delete(id);closePeer(r,id);changed=true}
  for(const [id,u] of r.waiting)if(now-u.at>120000)r.waiting.delete(id)
  alerts(r)
  if(changed||now-r.sent>9000){r.sent=now;sync(r);roster(r)}
 }
 async function connect(r){
  if(room!==r)return
  disconnect(r)
  const gen=r.generation,live=()=>room===r&&gen===r.generation
  const lost=()=>{if(live())retryNetwork(r)}
  r.deadline=setTimeout(lost,18000)
  try{
   if(!r.api){
    const res=await fetch('https://'+project+'/functions/v1/website-messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'public_config'})})
    const key=(await res.json()).publishable_key
    if(!live())return
    if(!res.ok||!key||!/^(sb_publishable_|eyJ)/.test(key))throw Error()
    r.api=key
   }
   const key=r.api
   r.ref=1
   const sock=r.socket=new WebSocket('wss://'+project+'/realtime/v1/websocket?apikey='+encodeURIComponent(key)+'&vsn=1.0.0')
   sock.onopen=()=>frame(r,'phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false},...(key.startsWith('eyJ')?{access_token:key}:{})})
   sock.onclose=sock.onerror=lost
   sock.onmessage=e=>{
    if(!live()||typeof e.data!=='string'||e.data.length>190000)return
    let f;try{f=JSON.parse(e.data)}catch{return}
    if(f?.topic==='phoenix'&&f.event==='phx_reply'){r.pong=Date.now();return}
    if(f?.topic!==r.topic)return
    if(f.event==='phx_error'||f.event==='phx_close')return lost()
    if(f.event==='phx_reply'&&f.ref==='1'){
     if(f.payload.status!=='ok')return lost()
     clearTimeout(r.deadline);r.ready=true;r.retries=0
     r.ping=r.pong=r.sent=Date.now();r.last=r.last||Date.now()
     if(r.host){
      if(!r.started)enter(r)
      else {sync(r);roster(r);alerts(r)}
      status(r,'')
     }else{
      status(r,r.started?reconnectText():tr('Richiesta in corso… Resta qui.|Requesting access… Stay here.|We dey ask. Stay here.'))
      ask(r)
     }
     r.timer=setInterval(()=>pulse(r),5000)
     return
    }
    if(f.event!=='broadcast'||f.payload?.event!=='study')return
    r.queue=r.queue.then(()=>{if(live())return packet(r,f.payload.payload)}).catch(()=>{})
   }
  }catch{lost()}
 }
 function receive(r,m){
  if(!m||!isID(m.id)||m.id===r.id||m.to&&m.to!==r.id)return

  if(m.type==='alive'&&r.host&&r.people.has(m.id)){r.people.get(m.id).at=Date.now();return}
  if(m.type==='sync'&&!r.host&&(!r.lead||m.id===r.lead)&&Number.isSafeInteger(m.seq)&&m.seq>r.seq&&Array.isArray(m.who)&&m.who.length<=30&&m.who.every(v=>Array.isArray(v)&&isID(v[0])&&named(v[1]))&&Number.isInteger(m.i)&&m.i>=0&&valid(m.ids||r.ids)&&m.i<(m.ids||r.ids).length){
   const people=new Map(m.who.map(([id,name])=>[id,{name}]))
   if(!people.has(r.id)||!people.has(m.id))return
   const before=r.view,ids=m.ids||r.ids,view=studyUI.decode(m.view,ids.length)
   const newDeck=r.ids.join('.')!==ids.join('.')
   const moving=!r.started||newDeck||r.idx!==m.i
   const redraw=view&&(before?.codes!==view.codes||before?.lang!==view.lang||before?.night!==view.night)
   const rosterChanged=JSON.stringify(m.who)!==r.listKey||r.present!==!!m.present||before?.lang!==view?.lang
   r.listKey=JSON.stringify(m.who)
   if(moving){r.marks=[];if(pop.open)pop.close()}
   if(view){
    if(!r.prefs)r.prefs={lang:state.lang,night:!!state.night}
    state.lang=view.lang;state.night=!!view.night
   }
   r.view=view;r.ids=ids
   r.lead=m.id;r.people=people;r.last=Date.now();if(r.notice)status(r,'');r.seq=m.seq;r.idx=m.i
   if(!m.present&&r.present)endMedia(r)
   r.present=!!m.present
   if(!r.started)enter(r)
   else if(newDeck){r.session=null;begin('shared',ids,true);if(m.i)move(m.i)}
   else if(session().i!==m.i)move(m.i)
   else if(redraw)render(false)
   if(view)studyUI.reflect(view,moving?null:before)
   if(rosterChanged)roster(r)
   return
  }
  if(!r.started||!r.people.has(m.id))return
  if(m.type==='bye'){
   if(r.lead===m.id)return fail(r,tr('Il gruppo è terminato.|Group ended.|Group don end.'))
   if(r.host){r.people.delete(m.id);r.allowed.delete(m.id);closePeer(r,m.id);roster(r);sync(r)}
  }
  if(m.type==='ink'&&r.lead===m.id&&m.idx===r.idx&&Array.isArray(m.strokes)&&m.strokes.length<=32&&m.strokes.every(s=>s&&/^#[a-f0-9]{6}$/i.test(s.hex)&&Array.isArray(s.points)&&s.points.length>0&&s.points.length<=100&&s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<3)))){
   r.marks=m.strokes;classroomInk.receiveMarks(r.marks)
  }
  if(m.type==='say'&&typeof m.text==='string'&&m.text.length<=300)message(r,m.id,m.text)
  if(m.to===r.id&&['watch','offer','answer','unwatch'].includes(m.type))signal(r,m).catch(()=>mediaError(r,m.id))
 }

 function enter(r){
  r.started=true
  if(pop.open)pop.close()
  const i=r.idx
  if(r.host){
   history.replaceState(null,'',location.pathname+'?action=together#host='+r.token)
   persist(r)
  }
  if(page==='quiz'&&r.host&&!session().exam&&!session().finished){r.session=session();render(false)}
  else if(r.restored&&session()?.ids.join('.')===r.ids.join('.')&&!session().finished&&!session().exam){
   page='quiz';move(i)
  }else{begin('shared',r.ids,true);if(i)move(i)}
  if(r.host&&!r.restored)showLink(r)
 }
 // Send the newest state on a short trailing timer, including the final scroll
 // position. The periodic full snapshot also repairs an interrupted connection.
 function changed(){
  const r=room
  if(!r?.started||!r.host||!r.ready||r.changeTimer)return
  r.changeTimer=setTimeout(()=>{
   r.changeTimer=0
   if(room===r&&r.ready&&page==='quiz'&&JSON.stringify(studyUI.capture())!==r.lastView)sync(r)
  },120)
 }
 function newSet(ids){
  const r=room
  if(!r?.host||!r.started||!valid(ids))return
  r.ids=ids;r.session=null;r.marks=[]
  begin('shared',ids,true)
  sync(r)
 }
 function sync(r){
  if(!r.host)return
  send(r,{type:'sync',...snapshot(r)})
  persist(r)
 }
 function inkPreview(){
  const r=room
  if(!r?.started||!r.host||r.inkTimer)return
  r.inkTimer=setTimeout(()=>{if(room===r)inkChange()},180)
 }
 function inkChange(){
  const r=room;if(!r?.started||!r.host)return
  clearTimeout(r.inkTimer);r.inkTimer=0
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
  $('#rInvite').innerHTML=ic('share')+inviting()
  $('.rTop b').textContent=r.host?tr('Gestisci gruppo|Group host|You be host'):r.view?tr('Segui|Following|You dey follow')+' · '+r.people.get(r.lead).name+' · '+tr('Solo visione|View only|Watch only'):tr('In gruppo|Joined|You don join')
  $('#rExit').textContent=tr('Esci|Leave|Comot')
  $('#rNet').textContent=r.notice||''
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
   el.innerHTML='<div class="rTop"><b></b><button id="rInvite"></button></div><span id="rReading" role="status" hidden></span><p id="rNet" class="rNet" role="status"></p><details id="rDetail" '+(innerWidth>=900?'open':'')+'><summary id="rCount"></summary><div id="rBody"><div id="rList"></div><div id="rPages"><button id="rBack">←</button><span id="rPg"></span><button id="rNext">→</button></div><div class="rButtons"><button id="rExit">'+tr('Esci|Leave|Comot')+'</button></div><button id="rShare" hidden></button><video controls autoplay playsinline id="rVideo" hidden></video><p id="rStatus"></p><div id="rLog" aria-live="polite"></div><form id="rChat"><input maxlength="300" placeholder="Chat" aria-label="Chat" required><button aria-label="'+tr('Invia|Send|Send')+'">➤</button></form></div></details>'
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
  roster(r);alerts(r)
  if(changed||!old)sync(r);else if(r.host)window.studyRoom.changed()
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

 function wake(){
  const r=room
  if(!r||!r.topic||document.hidden||r.cancelling)return
  if(r.host){alerts(r);if(r.waiting.size&&r.away)ring()}
  r.away=false
  if(!r.ready||r.socket?.readyState!==1||Date.now()-r.pong>21000){
   if(r.socket?.readyState!==0)connect(r)
   return
  }
  frame(r,'heartbeat',{},'phoenix')
  if(r.host)sync(r);else ask(r)
 }
 document.addEventListener('pointerdown',()=>{if(room?.host&&sound?.state!=='running')enableSound()},{passive:true})
 window.addEventListener('pagehide',()=>{
  if(!room)return
  persist(room);disconnect(room);endMedia(room)
 })
 document.addEventListener('visibilitychange',()=>{
  if(!room)return
  if(document.hidden){room.away=true;persist(room)}
  else wake()
 })
 window.addEventListener('pageshow',e=>{if(e.persisted)wake()})
 window.addEventListener('online',wake)
 window.addEventListener('offline',()=>{if(room)retryNetwork(room)})
 // Keep the host's decision visible even when the invitation or a quiz dialog is open.
 document.addEventListener('DOMContentLoaded',()=>{
  new MutationObserver(()=>{if(room?.host&&room.waiting.size)alerts(room)}).observe(pop,{attributes:true,attributeFilter:['open'],childList:true})
 })
 return {start,mount,inkChange,inkPreview,changed,newSet,leave,
  personal(s){return room?.prefs?{...s,...room.prefs}:s},
  get view(){return room?.started&&!room.host?room.view:null},
  get revealed(){return !!this.view&&chosen(this.view,session().i)},
  get active(){return !!room?.started},get follow(){return room?.started&&!room.host},
  check(){if(room?.started&&(page!=='quiz'||room.session&&room.session!==session())){stop();return false}return true}}
})()
