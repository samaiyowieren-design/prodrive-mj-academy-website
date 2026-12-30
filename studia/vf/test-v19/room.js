'use strict';
// Temporary student groups. The host presents the quiz. Guest scores remain private.
// The invitation fragment stays in the browser. No teacher credentials are used.
window.studyRoom=(()=>{
 const MAX_STUDENTS=30, MAX_PEOPLE=MAX_STUDENTS+1
 const title=()=>tr('Studia insieme|Study together|Study together')
 const project='sdwhproxgfejszlgawpx.supabase.co'
 const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const enc=new TextEncoder(),dec=new TextDecoder()
 let room=null, resumeOnce=null
 const valid=ids=>Array.isArray(ids)&&ids.length>0&&ids.length<=40&&ids.every(id=>Number.isSafeInteger(id)&&byId.has(id))
 const pack=b=>{let s='';for(const n of new Uint8Array(b))s+=String.fromCharCode(n);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
 const unpack=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
 const shortLink=r=>location.origin+'/g-v19/#'+course+'.'+r.token
 const original=ids=>location.origin+location.pathname+'?action=together#set='+ids.join('.')
 // A short seed is enough for the separate, unsynchronised mixed exercise.
 // A deliberately chosen set still uses its exact IDs for independent practice.
 function practice(seed){
  const pool=Array.from(byId.values()).filter(q=>!q.qaMissingFigure).map(q=>q.id).sort((a,b)=>a-b)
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
 const emailValid=s=>typeof s==='string'&&s.length<=254&&/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(s)
 const privateLabel=(r,p)=>r.host&&p.email?p.email:p.name
 const reconnectText=()=>tr('Riconnessione in corso… Resta qui. Il link non cambia.|Reconnecting… Stay here. The link stays the same.|We dey reconnect. Stay here, na the same link.')
 const readyText=()=>tr('Richiesta inviata. Attendi che chi ha creato il gruppo ti accetti.|Request sent. Wait for the host to accept you.|Request don go. Wait make the host accept you.')
 const seekingText=()=>tr('Cerco il gruppo. Chiedi a chi lo ha creato di tornare su PRODRIVE. Riprovo automaticamente.|Looking for the group. Ask the host to return to PRODRIVE. Retrying automatically.|We dey find the group. Tell the host to come back to PRODRIVE. We go try again.')
 const retry=()=>tr('Impossibile avviare il gruppo. Apri il link completo in Chrome o Safari e riprova.|Could not start. Open the full link in Chrome or Safari and retry.|Open the full link for Chrome or Safari and try again.')
 const inviting=()=>tr('Invita|Invite|Invite')
 const cacheKey=()=> 'pd.room.test-v19.'+course
 const inviteKey=token=>'pd.room.test-v19.guest.'+course+'.'+token
 const endedKey=token=>'pd.room.test-v19.ended.'+course+'.'+token
 function readGuest(token){
  if(!roomId.test(token||''))return null
  try{
   const data=JSON.parse(sessionStorage.getItem(inviteKey(token)))
   if(data?.until>Date.now()&&emailValid(data.email)&&publicId.test(data.identity?.pub||'')&&data.identity.private?.d)return data
   sessionStorage.removeItem(inviteKey(token))
  }catch{}
  return null
 }
 function rememberGuest(r){
  if(r.host||!r.started||!r.identity||!roomId.test(r.token||''))return
  try{sessionStorage.setItem(inviteKey(r.token),JSON.stringify({email:r.email,identity:r.identity,until:Date.now()+86400000}))}catch{}
 }
 function knownEnded(token){
  try{return Number(localStorage.getItem(endedKey(token)))>Date.now()}catch{return false}
 }
 function markEnded(token){
  if(!roomId.test(token||''))return
  try{sessionStorage.removeItem(inviteKey(token));localStorage.setItem(endedKey(token),String(Date.now()+86400000))}catch{}
 }
 const groupEnded=()=>tr('La lezione è terminata|The class has ended|Class don finish')
 const notAvailable=()=>tr('Lezione non disponibile|Class unavailable|Class no dey available')
 function departure(token,ended=false,unavailable=false){
  if(pop.open)pop.close()
  render(false)
  document.body.classList.add('rDeparted')
  root.innerHTML='<section id="rDeparture" class="rDeparture" translate="no"><img src="assets/logo.jpg" alt="PRODRIVE M&amp;J ACADEMY"><h1>'+esc(ended?groupEnded():unavailable?notAvailable():tr('Hai lasciato la lezione|You left the class|You don comot from class'))+'</h1><p>'+esc(ended?tr('Questo link è scaduto. Chiedi un nuovo invito per la prossima lezione.|This invitation has expired. Ask for a new link for the next class.|This link don expire. Ask for new link for next class.'):unavailable?tr('La lezione potrebbe essere terminata o il docente non è connesso. Riprova solo se è ancora in corso.|The class may have ended or the host may be offline. Try again if it is still running.|Class fit don finish or host no dey online. Try again if e still dey run.'):tr('Puoi rientrare senza una nuova approvazione finché la lezione è in corso.|You can rejoin without another approval while the class is running.|You fit enter again without new approval while class dey go on.'))+'</p>'+(!ended?'<button id="rRejoin" class="gold">'+esc(unavailable?tr('Riprova|Try again|Try again'):tr('Rientra nella lezione|Rejoin class|Enter class again'))+'</button>':'')+'<button id="rBackStudy" class="outline">'+tr('Torna allo studio|Back to study|Go back to study')+'</button></section>'
  if($('#rRejoin'))$('#rRejoin').onclick=()=>{
   if(room?.parked){resumeOnce={token:room.token,email:room.email,identity:room.identity};stop()}
   document.body.classList.remove('rDeparted')
   render(false)
   history.replaceState(null,'',location.pathname+'?action=together#join='+token)
   start(true)
  }
  $('#rBackStudy').onclick=()=>{
   if(room?.parked)stop()
   history.replaceState(null,'',location.pathname)
   document.body.classList.remove('rDeparted');render(false)
  }
  window.scrollTo(0,0)
 }
 function endGuest(r){
  if(room!==r)return
  const token=r.token;markEnded(token);stop()
  history.replaceState(null,'',location.pathname+'?action=together#join='+token)
  departure(token,true)
 }
 function unavailableGuest(r){
  if(room!==r)return
  const token=r.token;stop()
  history.replaceState(null,'',location.pathname+'?action=together#join='+token)
  departure(token,false,true)
 }
 function persist(r){
  if(!r.host||!r.started||!r.identity)return
  try{sessionStorage.setItem(cacheKey(),JSON.stringify({opened:r.opened,email:r.email,name:r.name,ids:r.ids,idx:r.idx,identity:r.identity,token:r.token,secret:r.secret,seq:r.seq,allowed:[...r.allowed],approvedEmails:[...r.approvedEmails],aliases:[...r.aliases],denied:[...r.denied],until:Date.now()+10800000}))}catch{}
 }
 function recover(token){
  try{
   const data=JSON.parse(sessionStorage.getItem(cacheKey()))
   if(data?.token===token&&data.until>Date.now()&&valid(data.ids)&&emailValid(data.email)&&named(data.name))return data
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
 function shareText(url,live=true){
  return 'PRODRIVE M&J Academy · '+licence()+'\n'+(live?tr('Entra con la tua email|Join with your email|Enter with your email')+'\n':'')+url
 }
 function invite(url,live=true){
  return '<div class="rLink"><input aria-label="Link" readonly value="'+esc(url)+'">'+(live&&navigator.share?'<button type="button" class="gold" id="rNative">'+tr('Condividi|Share|Share')+'</button>':'')+'<button class="outline" type="button" id="rCopy">'+tr('Copia link|Copy link|Copy link')+'</button><a rel="noopener noreferrer" target="_blank" href="https://wa.me/?text='+encodeURIComponent(shareText(url,live))+'">WhatsApp</a></div>'
 }
 async function shareLink(url,r){
  if(navigator.share)try{
   await navigator.share({text:shareText(url).trim().split('\n').slice(0,2).join('\n'),url})
   if(r&&room===r&&pop.open&&$('#rReady'))pop.close()
   return
  }catch(e){if(e.name==='AbortError')return}
  if(r&&room===r&&!pop.open)showLink(r)
  else $('.rLink input')?.select()
 }
 function copy(){
  const field=$('.rLink input')
  if(!field)return
  if($('#rNative'))$('#rNative').onclick=()=>shareLink(field.value,room)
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
  openDialog('<h2>'+inviting()+' · '+esc(licence())+'</h2>'+invite(shortLink(r))+'<p class="rHint">'+tr('Dopo WhatsApp torna qui. Quando compare l’email, tocca Accetta. Tieni aperta questa pagina.|After WhatsApp, return here. When the email appears, tap Accept. Keep this page open.|After WhatsApp, come back here. When email show, tap Accept. Leave this page open.')+'</p><button class="gold" id="rReady">'+tr('Torna al gruppo|Back to group|Go back to group')+'</button>','rModal')
  copy()
  $('#rReady').onclick=()=>pop.close()
 }
 function start(quick=false){
  if(room)return
  const args=new URLSearchParams(location.hash.slice(1)),token=args.get('join')||args.get('host')
  const sheet=args.get('sheet')
  if(!token&&sheet&&/^[a-f0-9]{8}$/.test(sheet)){
   history.replaceState(null,'',location.pathname);begin('shared',practice(sheet),true);return
  }
  const given=(args.get('set')||'').split('.').map(Number)
  const fromLink=valid(given),restored=args.has('host')&&recover(token)
  const host=!token||!!restored
  if(token&&roomId.test(token)&&knownEnded(token)){departure(token,true);return}
  const guestResume=!host?(resumeOnce?.token===token?resumeOnce:readGuest(token)):null
  resumeOnce=null
  const here=page==='quiz'&&!session().exam&&!session().finished
  const seed=!here&&host&&!restored&&!fromLink?hex(random(4)):null
  const ids=restored?restored.ids:fromLink?given:!host?null:here?session().ids.slice(0,40):practice(seed)
  if(args.has('room')||((args.has('join')||args.has('host'))&&!roomId.test(token))||(args.has('set')&&!fromLink)){
   openDialog('<h2>'+title()+'</h2><p>'+tr('Chiedi un nuovo link breve a chi ha creato il gruppo.|Ask the host for a new short invitation.|Ask the host for new short link.')+'</p>'+(fromLink?'<button id="rSolo" class="gold">'+tr('Studia da solo|Study on your own|Study by yourself')+'</button>':''),'rModal')
   if(fromLink)$('#rSolo').onclick=()=>{history.replaceState(null,'',location.pathname);begin('shared',ids,true)}
   return
  }
  if(fromLink&&host){begin('shared',ids,true);history.replaceState(null,'',location.pathname);return}
  const pre=host&&!restored?{host:true,people:new Map()}:null
  const heading=tr('Nuova chiamata|New call|New call')
  const intro=tr('Entra per primo, poi invita la classe su WhatsApp. Decidi tu chi entra.|Join first, then invite the class on WhatsApp. You choose who joins.|Enter first, then invite your class for WhatsApp. Na you go choose who fit join.')
  const ready=tr('Entra|Join|Enter')
  const request=guestResume?tr('Rientra nella lezione|Rejoin class|Enter class again'):tr('Chiedi di entrare|Ask to join|Ask to join')
  const mediaText=tr('La chiamata diretta può mostrare il tuo IP agli altri partecipanti. Il browser chiederà il permesso quando attivi microfono, video o condivisione.|Direct calls may reveal your IP to other participants. Your browser asks permission when you activate your mic, camera or screen.|Direct call fit show your IP to other people. Browser go ask permission when you open mic, camera or share screen.')
  const off=tr('Puoi attivarli dopo l’ingresso.|Turn them on after joining.|You fit turn dem on after you enter.')
  openDialog('<h2>'+(host?heading:guestResume?request:title())+' · '+esc(licence())+'</h2>'+
   (pre?'<div id="rCreate"><p>'+intro+'</p><button class="gold" id="rMake">'+ic('share')+tr('Crea link|Create link|Create link')+'</button></div>':'')+
   '<form id="rJoin" '+(pre?'hidden':'')+'><div id="rPreLink"></div><label>'+tr('La tua email|Your email|Your email')+'<input type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="254" required id="rName" placeholder="nome@example.com"></label>'+
   (!host?'<p class="rHint">'+tr('La tua email sarà visibile solo a chi conduce la lezione.|Only the class host will see your email.|Na only the teacher go see your email.')+'</p>':'')+
   '<div id="rBefore"><div><span>✕</span> '+tr('Microfono spento|Mic off|Mic off')+'</div><div><span>✕</span> '+tr('Video spento|Camera off|Camera off')+'</div></div>'+
   '<p class="rHint">'+off+' '+mediaText+'</p>'+
   '<button class="gold" type="submit">'+(host?ready:request)+'</button></form><p id="rInfo" aria-live="polite"></p><button id="rRoomClose" class="outline" hidden>'+tr('Annulla|Cancel|Cancel')+'</button>'+
   (pre?'<details id="rPractice"><summary>'+tr('Solo esercizi, senza gruppo|Questions only, no group|Questions only, no group')+'</summary>'+invite(seed?location.origin+'/g-v19/#'+course+'.s.'+seed:original(ids),false)+'</details>':''),'rModal')
  if(pre){
   copy()
   const make=$('#rMake')
   make.onclick=async()=>{
    make.disabled=true
    try{
     await setup(pre)
     if(!make.isConnected||!pop.open)return
     $('#rInfo').textContent=''
     $('#rCreate').hidden=true;$('#rPractice').remove()
     $('#rPreLink').innerHTML='<small>'+tr('Entra per attivare il link|Join to activate this link|Enter to activate this link')+'</small>'+invite(shortLink(pre))
     copy()
     $('#rJoin').hidden=false
     $('#rName').focus()
    }catch{make.disabled=false;$('#rInfo').textContent=retry()}
   }
  }
  $('#rRoomClose').onclick=()=>{if(room)sendCancel(room);pop.close()}
  $('#rName').oninput=e=>e.currentTarget.setCustomValidity('')
   $('#rJoin').onsubmit=e=>{
   e.preventDefault()
   const email=$('#rName').value.trim()
   if(!emailValid(email)){ $('#rName').setCustomValidity(tr('Inserisci un indirizzo email valido.|Enter a valid email address.|Enter correct email address.'));$('#rName').reportValidity();return }
   if(room)return
   const name=host?'Mr. SAM':tr('Studente|Student|Student')
   enableSound()
   if(!host)try{
    // Request device playback from the student's own join gesture.
    const init=new SpeechSynthesisUtterance(' ')
    init.volume=0;window.speechSynthesis.speak(init)
   }catch{}
   const audioVideo=!!window.RTCPeerConnection
   const r=room={host,name,email,ids,token,audioVideo,guestResume:!!guestResume,firstCall:host&&!here&&!restored,opened:restored?.opened||Date.now(),idx:restored?restored.idx:here&&!fromLink?session().i:0,people:new Map(),peers:new Map(),seq:restored?Math.max(restored.seq,Date.now()):0,page:0,chat:[],started:false,queue:Promise.resolve(),marks:[],waiting:new Map(),allowed:new Set(restored?.allowed||[]),denied:new Set(restored?.denied||[]),approvedEmails:new Map(restored?.approvedEmails||[]),aliases:new Map(restored?.aliases||[]),pairs:new Map(),generation:0,retries:0,restored:!!restored}
   $('#rName').readOnly=true;$('#rJoin').querySelectorAll('button').forEach(b=>b.disabled=true);$('#rRoomClose').hidden=false
   if($('#rPractice'))$('#rPractice').hidden=true
   status(r,tr('Connessione…|Connecting…|Dey connect…'))
   pop.addEventListener('close',()=>{if(room===r&&!r.started)sendCancel(r)},{once:true})
   if(pre){Object.assign(r,pre);r.people.get(r.id).name=name}
   if(!host)r.joinLimit=setTimeout(()=>{if(room===r&&!r.started&&!r.hostSeen)unavailableGuest(r)},25000)
   ;(pre?Promise.resolve():setup(r,restored||guestResume)).then(()=>{if(room===r)connect(r)}).catch(()=>fail(r))
  }
  if(guestResume){$('#rName').value=guestResume.email;$('#rName').readOnly=true;if(quick)$('#rJoin [type=submit]').click()}
  if(restored){$('#rName').value=restored.email;$('#rJoin [type=submit]').click()}
 }
 function status(r,msg){
  if(room!==r)return
  r.notice=msg
  const el=$(r.started?'#rNet':'#rInfo')
  if(el)el.textContent=msg
  if(r.started)renderVotes(r)
 }
 function fail(r,msg=retry()){
  if(room!==r)return
  stop()
  if(!r.started&&$('#rInfo')&&pop.open){
   $('#rInfo').textContent=msg;$('#rJoin').querySelectorAll('button').forEach(b=>b.disabled=false);$('#rName').readOnly=false;$('#rRoomClose').hidden=true
   if($('#rPractice'))$('#rPractice').hidden=false
  }else {render(false);toast(msg)}
 }
 function disconnect(r){
  r.generation++;r.ready=false;r.call?.connectionStatus()
  clearTimeout(r.reconnect);clearTimeout(r.deadline);clearInterval(r.timer)
  const socket=r.socket;r.socket=null
  if(socket){socket.onclose=socket.onerror=socket.onmessage=socket.onopen=null;socket.close()}
 }
 function stop(park=false){
  const r=room;if(!r)return
  r.relayIssuer?.dispose();r.relayIssuer=null;r.relayGrant=null;r.relayGuests?.clear();r.relayPending?.clear();
  clearTimeout(r.changeTimer);clearTimeout(r.inkTimer);clearTimeout(r.joinLimit)
  if(r.prefs){
   if(pop.open)pop.close()
   Object.assign(state,r.prefs)
  }
  if(!r.host&&r.solo){
   if(pop.open)pop.close()
   if(r.solo.hadShared)state.sessions.shared=r.solo.shared;else delete state.sessions.shared;
   state.last=r.solo.last;current=r.solo.current;page='home';review=false;hidden=false;
  }
  if(park){r.parked=true;r.started=false}
  else room=null
  clearInterval(r.clock);clearTimeout(r.arrival);if(!park)disconnect(r);r.call?.dispose();r.call=null;$('#rAlert')?.remove()
  if(!r.host&&r.solo){
   history.replaceState(null,'',park?location.pathname+'?action=together#join='+r.token:location.pathname)
   r.solo=null;r.prefs=null;save()
  }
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
  const r=room;if(!r||r.leaving)return
  r.leaving=true
  if(r.host){
   r.ending=true;markEnded(r.token)
   const peers=[...r.pairs.values()].filter(p=>r.allowed.has(p.id)||r.waiting.has(p.id))
   if(r.started&&r.ready)await Promise.race([Promise.all([send(r,{type:'bye'}),...peers.map(p=>direct(r,p,{type:'closed'}))]).catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1200))])
   if(room!==r)return
   stop();history.replaceState(null,'',location.pathname);render(false);return
  }
  const token=r.token
  rememberGuest(r)
  if(r.started&&r.ready&&r.direct)await Promise.race([direct(r,r.direct,{type:'depart'}).catch(()=>{}),new Promise(resolve=>setTimeout(resolve,800))])
  if(room!==r)return
  // Leave the active roster and close every camera/microphone/peer connection.
  // Keep only the signalling subscription so the waiting screen learns when class ends.
  stop(true)
  r.leaving=false
  history.replaceState(null,'',location.pathname+'?action=together#join='+token)
  departure(token)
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
   r.identity={pub:r.pub,private:await crypto.subtle.exportKey('jwk',r.private)}
  }
  const hash=await digest(unpack(r.pub));r.id=hex(hash.slice(0,12))
  if(r.host){
   r.secret=restored?.secret||pack(random(32));r.key=await groupKey(r.secret)
   r.token=pack(hash.slice(0,16))
   r.people.set(r.id,{name:r.name,at:Date.now()})
  }
  r.topic='realtime:pd19-'+course+'-'+r.token
 }
 async function pair(r,pub,media=false){
  if(typeof pub!=='string'||!publicId.test(pub)||pub===r.pub)return
  if(r.pairs.has(pub)&&(r.host||media||pub===r.direct?.pub))return r.pairs.get(pub)
  const raw=unpack(pub),hash=await digest(raw)
  if(pack(raw)!==pub||raw[0]!==4||!r.host&&!media&&pack(hash.slice(0,16))!==r.token)return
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
  if(r.host||r.parked||!r.ready||r.cancelling||r.leaving)return
  if(!r.direct)broadcast(r,{mode:'hello',from:r.pub})
  else direct(r,r.direct,{type:'request',email:r.email})
 }
 async function packet(r,b){
  if(!b||room!==r||!r.ready||r.cancelling)return
  if(b.mode==='hello'&&r.host){
   if(r.ending)return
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
  if(b.mode==='media'){
   if(!r.started||b.to!==r.id||!r.call?.connected||!r.people.has(b.sender))return
   const peer=await pair(r,b.from,true)
   if(!peer||peer.id!==b.sender)return
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(b.iv.match(/../g),n=>parseInt(n,16))},peer.key,unpack(b.data))
   const msg=JSON.parse(dec.decode(bytes))
   if(room===r&&msg.type==='av'&&msg.id===peer.id&&msg.to===r.id)receive(r,msg)
   return
  }
  const lobby=b.mode==='direct'
  if(lobby?b.to!==r.id:b.mode!=='room'||!r.key)return
  const p=lobby?await pair(r,b.from):null
  if(lobby&&!p)return
  const iv=Uint8Array.from(b.iv.match(/../g),n=>parseInt(n,16))
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv},lobby?p.key:r.key,unpack(b.data))
  if(room!==r||!r.ready)return
  const m=JSON.parse(dec.decode(data))
  if(!lobby){if(m.type!=='av'||m.op==='state')receive(r,m);return}
  if(m.id!==p.id)return
  if(r.host){
   if(r.ending)return direct(r,p,{type:'closed'})
   if(m.type==='vote'){
    if(!r.started||!r.allowed.has(p.id)||!r.people.has(p.id)||!Number.isSafeInteger(m.serial)||typeof m.answer!=='boolean'||typeof m.key!=='string')return
    const key=voteKey(r),open=voteOpen(r)&&m.key===key
    if(open){
     const votes=ballots(r,key),prior=votes.get(p.id)
     if(!prior||m.serial>=prior.serial)votes.set(p.id,{value:m.answer,serial:m.serial})
     renderVotes(r)
     return direct(r,p,{type:'voteAck',key:m.key,serial:m.serial,accepted:votes.get(p.id)?.serial===m.serial,answer:votes.get(p.id)?.value})
    }
    return direct(r,p,{type:'voteAck',key:m.key,serial:m.serial,accepted:false})
   }
   if(m.type==='depart'){
    if(r.allowed.has(p.id)){r.people.delete(p.id);r.waiting.delete(p.id);roster(r);sync(r);alerts(r)}
    return
   }
   if(m.type==='cancel'){r.waiting.delete(p.id);alerts(r);return}
   if(m.type!=='request'||!emailValid(m.email))return
   if(r.denied.has(p.id))return direct(r,p,{type:'deny'})
   if(!r.people.has(p.id)&&r.people.size>=MAX_PEOPLE)return direct(r,p,{type:'full'})
   if(r.allowed.has(p.id))return r.approvedEmails.get(p.id)===m.email?admit(r,p,m.email):direct(r,p,{type:'deny'})
   if(!r.waiting.has(p.id)){
    if(r.waiting.size>=50)return direct(r,p,{type:'full'})
    r.waiting.set(p.id,{p,email:m.email,at:Date.now()})
    alerts(r);ring()
   }else if(r.waiting.get(p.id).email!==m.email){r.waiting.set(p.id,{p,email:m.email,at:Date.now()});$('#rAlert')?.remove();alerts(r)}else r.waiting.get(p.id).at=Date.now()
   return direct(r,p,{type:'waiting'})
  }
  r.last=Date.now();r.direct=p;r.hostSeen=true;clearTimeout(r.joinLimit)
  if(m.type==='closed')return endGuest(r)
  if(m.type==='voteAck'){
   const pending=r.pendingVote
   if(!r.started||p.id!==r.lead||!pending||pending.key!==m.key||pending.serial!==m.serial)return
   clearTimeout(pending.timer);r.pendingVote=null
   if(m.accepted===true&&typeof m.answer==='boolean'){
    guestVotes(r).set(m.key,m.answer);r.voteMessage={key:m.key,text:tr('Risposta ricevuta|Answer received|Your answer don reach')}
   }else r.voteMessage={key:m.key,text:tr('Risposta non accettata. Attendi la prossima domanda.|Answer not accepted. Wait for the next question.|Answer no enter. Wait for next question.')}
   renderVotes(r);return
  }
  if(r.parked||r.leaving)return
  if(m.type==='relay'){if(r.started&&p.id===r.lead)installRelay(r,m.grant);return}
  if(m.type==='deny')return fail(r,tr('Richiesta rifiutata da chi ha creato il gruppo.|The host declined your request.|Host no accept your request.'))
  if(m.type==='full')return fail(r,tr('Gruppo completo|Room full|Room don full'))
  if(m.type==='waiting'){status(r,readyText());return}
  if(m.type!=='allow'||!valid(m.ids)||typeof m.secret!=='string'||m.secret.length!==43)return
  const key=await groupKey(m.secret)
  if(room!==r)return
  r.key=key;r.lead=p.id;if(m.relayGrant)installRelay(r,m.relayGrant);if(!r.started)r.ids=m.ids
  receive(r,{...m,type:'sync'})
  if(r.started)status(r,'')
 }
 function alerts(r){
  if(room!==r||!r.host)return
  let panel=$('#rAlert')
  if(!r.waiting.size){panel?.remove();return}
  if(!panel){panel=document.createElement('section');panel.id='rAlert';panel.setAttribute('role','alert')}
  const parent=pop.open?pop:$('#avPending')||document.body
  if(panel.parentNode!==parent){parent.prepend(panel);if(pop.open)pop.scrollTop=0}
  const keys=Array.from(r.waiting.keys()).join(',')
  if(panel.dataset.keys===keys)return
  panel.dataset.keys=keys
  panel.innerHTML='<h3>'+tr('Richieste di accesso|Join requests|Dem wan join')+' · '+r.waiting.size+'</h3>'+Array.from(r.waiting,([id,user])=>'<div class="rPerson"><strong dir="auto">'+esc(user.email)+'</strong><div class="rChoice"><button class="rYes" data-allow="'+id+'">'+tr('Accetta|Accept|Accept')+'</button><button data-deny="'+id+'">'+tr('Rifiuta|Decline|Decline')+'</button></div></div>').join('')
  panel.onclick=e=>{
   const b=e.target.closest('button');if(!b||room!==r)return
   const id=b.dataset.allow||b.dataset.deny,u=r.waiting.get(id)
   if(!u)return
   r.waiting.delete(id);alerts(r)
   if(b.dataset.allow){
    admit(r,u.p,u.email)
    if(!r.waiting.size&&pop.open&&$('#rReady'))pop.close()
    if($('#rDetail'))$('#rDetail').open=false
   }else{
    r.denied.add(id);persist(r);direct(r,u.p,{type:'deny'})
   }
  }
 }
 function snapshot(r){
  if(r.host&&r.call?.mode!=='quiz')r.votePermit=''
  const view=r.call?.paused||studyUI.capture()
  r.lastView=JSON.stringify(view)
  return {seq:++r.seq,i:r.idx,ids:r.ids,view,voteRound:r.voteRound??=hex(random(8)),voteOpen:voteOpen(r),mode:r.call?.mode||'quiz',presenter:r.call?.presenter||r.id,permission:r.call?.permission||null,speech:r.speech,who:Array.from(r.people,([id,p])=>[id,p.name])}
 }
 function validRelay(value){return window.ProdriveTurn?.grant(value)||null}
 function installRelay(r,value){
  const grant=validRelay(value);if(!grant||room!==r)return false
  if(r.relayGrant?.expiresAt===grant.expiresAt&&JSON.stringify(r.relayGrant.iceServers)===JSON.stringify(grant.iceServers))return true
  r.relayGrant=grant;r.call?.relayChanged();return true
 }
 async function issueGuestRelay(r,p){
  const issuer=r.relayIssuer;if(!issuer||room!==r||!r.started||!r.allowed.has(p.id)||!r.people.has(p.id))return
  r.relayGuests??=new Map();r.relayPending??=new Set()
  let grant=validRelay(r.relayGuests.get(p.id));
  if(!grant){
   if(r.relayPending.has(p.id))return
   const pending=r.relayPending;pending.add(p.id)
   try{grant=await issuer.issue(p.id)}catch{if(room===r&&r.relayIssuer===issuer){r.relayGuestFailure=true;r.call?.connectionStatus()}return}
   finally{pending.delete(p.id)}
  }
  if(room!==r||r.relayIssuer!==issuer||!r.started||!r.allowed.has(p.id)||!r.people.has(p.id)||!validRelay(grant))return
  r.relayGuests.set(p.id,grant)
  r.relayGuestFailure=[...r.people.keys()].some(id=>id!==r.id&&r.allowed.has(id)&&!validRelay(r.relayGuests.get(id)));r.call?.connectionStatus()
  if(r.ready)await direct(r,p,{type:'relay',grant}).catch(()=>{if(room===r&&r.relayIssuer===issuer){r.relayGuests.delete(p.id);r.relayGuestFailure=true;r.call?.connectionStatus()}})
 }
 function configureRelay(r){
  if(room!==r||!r.host||!r.started)return
  const currently=validRelay(r.relayGrant)
  openDialog('<h2>'+tr('Relay audio/video|Audio/video relay|Audio/video relay')+'</h2><p>'+tr('Il relay aiuta a collegare reti diverse. Usa la chiave privata del servizio TURN già configurato; gli studenti non devono inserirla.|The relay helps connect different networks. Use the private key for your configured TURN service; students never enter it.|Relay help connect different networks. Use your private TURN service key; students no need enter am.')+'</p>'+(currently?'<p>'+tr('Relay attualmente disponibile.|Relay currently available.|Relay dey available.')+'</p>':'')+'<form id="rRelayForm"><label>'+tr('Chiave privata docente|Private teacher key|Private teacher key')+'<input id="rRelayKey" type="password" autocomplete="off" spellcheck="false" maxlength="128" minlength="32" required></label><p class="rHint">'+tr('La chiave rimane in memoria per questa lezione e non viene salvata o condivisa.|The key stays in memory for this class and is not saved or shared.|Key stay for memory for this class; no save or share.')+'</p><p id="rRelayResult" role="status"></p><button class="gold" type="submit">'+tr('Attiva relay|Enable relay|Enable relay')+'</button></form>','rModal')
  const form=$('#rRelayForm'),result=$('#rRelayResult'),field=$('#rRelayKey')
  form.onsubmit=async e=>{
   e.preventDefault();if(room!==r||!r.started)return
   const secret=field.value.trim();field.value=''
   if(secret.length<32||!window.ProdriveTurn){result.textContent=tr('Chiave o servizio non valido.|Invalid key or service unavailable.|Key or service no valid.');return}
   const issuer=window.ProdriveTurn.issuer(secret),button=form.querySelector('button');button.disabled=true
   result.textContent=tr('Verifica relay…|Checking relay…|Dey check relay…')
   try{
    const grant=await issuer.issue(r.id)
    if(room!==r||!r.started||!form.isConnected||!pop.open){issuer.dispose();return}
    if(!validRelay(grant))throw Error('relay grant rejected')
    r.relayIssuer?.dispose();r.relayIssuer=issuer;r.relayGuests=new Map();r.relayGuestFailure=false;r.relayPending=new Set()
    installRelay(r,grant)
    for(const p of r.pairs.values())if(r.allowed.has(p.id)&&r.people.has(p.id))issueGuestRelay(r,p).catch(()=>{})
    result.textContent=tr('Relay attivo. Gli studenti ricevono automaticamente le credenziali temporanee.|Relay enabled. Students automatically receive temporary credentials.|Relay active. Students go receive temporary credentials.')
    pop.close();r.call?.connectionStatus()
   }catch{
    issuer.dispose();if(form.isConnected&&pop.open){result.textContent=tr('Relay non disponibile. Controlla la chiave. La lezione continua con la connessione diretta.|Relay unavailable. Check the key. Class continues using the direct connection.|Relay no available. Check key; class still continue direct.');button.disabled=false}
   }
  }
 }
 function admit(r,p,email){
  if(!r.people.has(p.id)&&r.people.size>=MAX_PEOPLE)return direct(r,p,{type:'full'})
  const fresh=!r.people.has(p.id)
  r.allowed.add(p.id);r.approvedEmails.set(p.id,email)
   if(!r.aliases.has(p.id))r.aliases.set(p.id,'Studente '+(r.aliases.size+1))
   r.people.set(p.id,{name:r.aliases.get(p.id),email,at:Date.now()})
  if(fresh){roster(r);sync(r)}
  const relayGrant=validRelay(r.relayGuests?.get(p.id));
  direct(r,p,{type:'allow',secret:r.secret,ids:r.ids,...snapshot(r),...(relayGrant?{relayGrant}:{})}).then(()=>{if(!relayGrant)issueGuestRelay(r,p).catch(()=>{})}).catch(()=>{})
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
   if(r.parked)return
   if(!r.started){
    if(now-r.last>25000)status(r,seekingText())
    ask(r)
   }else if(now-r.last>24000){
    status(r,seekingText());ask(r)
   }else if(now-r.sent>12000){r.sent=now;send(r,{type:'alive'})}
   return
  }
  if(r.relayIssuer&&now-(r.relayRefreshAt||0)>60000){
   r.relayRefreshAt=now
   const issuer=r.relayIssuer
   if(r.relayGrant&&!validRelay(r.relayGrant))issuer.issue(r.id).then(g=>{if(room===r&&r.relayIssuer===issuer)installRelay(r,g)}).catch(()=>{})
   for(const p of r.pairs.values())if(r.allowed.has(p.id)&&r.people.has(p.id)&&!validRelay(r.relayGuests?.get(p.id)))issueGuestRelay(r,p).catch(()=>{})
  }
  let changed=false
  for(const [id,p] of r.people)if(id!==r.id&&now-p.at>90000){r.people.delete(id);changed=true}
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
    const config=await res.json(),key=config.publishable_key
    if(!live())return
    if(!res.ok||!key||!/^(sb_publishable_|eyJ)/.test(key))throw Error()
    r.api=key
    // Optional short-lived TURN relay credentials from the server. No relay secret in browser code.
    if(Array.isArray(config.ice_servers))r.iceServers=config.ice_servers.filter(v=>v&&[v.urls].flat().every(u=>typeof u==='string'&&/^(stun|stuns|turn|turns):/.test(u))).slice(0,8)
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
     clearTimeout(r.deadline);r.ready=true;r.retries=0;r.call?.resume()
     r.ping=r.pong=r.sent=Date.now();r.last=r.last||Date.now()
     if(r.host){
      if(!r.started)enter(r)
      else {sync(r);roster(r);alerts(r)}
      status(r,'')
     }else{
      if(r.parked){r.timer=setInterval(()=>pulse(r),5000);return}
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
  if(!r.host&&r.lead===m.id&&m.type==='bye')return endGuest(r)
  if(r.parked||r.leaving)return

  if(m.type==='alive'&&r.host&&r.people.has(m.id)){r.people.get(m.id).at=Date.now();return}
  if(m.type==='sync'&&!r.host&&(!r.lead||m.id===r.lead)&&Number.isSafeInteger(m.seq)&&m.seq>r.seq&&Array.isArray(m.who)&&m.who.length<=MAX_PEOPLE&&m.who.every(v=>Array.isArray(v)&&isID(v[0])&&named(v[1]))&&Number.isInteger(m.i)&&m.i>=0&&valid(m.ids||r.ids)&&m.i<(m.ids||r.ids).length){
   const people=new Map(m.who.map(([id,name])=>[id,{name}]))
   if(!people.has(r.id)||!people.has(m.id))return
   const before=r.view,ids=m.ids||r.ids,view=studyUI.decode(m.view,ids.length)
   const newDeck=r.ids.join('.')!==ids.join('.')
   const moving=!r.started||newDeck||r.idx!==m.i
   const redraw=view&&(before?.codes!==view.codes||before?.lang!==view.lang||before?.night!==view.night)
   const rosterChanged=JSON.stringify(m.who)!==r.listKey||before?.lang!==view?.lang
   r.listKey=JSON.stringify(m.who)
   if(moving){r.marks=[];if(pop.open)pop.close()}
   if(newDeck){r.guestVotes=new Map();r.voteMessage=null}
   if(view){
    if(!r.prefs)r.prefs={lang:state.lang,night:!!state.night}
    state.lang=view.lang;state.night=!!view.night
   }
   r.voteRound=typeof m.voteRound==='string'&&/^[a-f0-9]{16}$/.test(m.voteRound)?m.voteRound:null
   r.view=view;r.ids=ids
   r.lead=m.id;r.people=people;r.last=Date.now();if(r.notice)status(r,'');r.seq=m.seq;r.idx=m.i
   r.votePermit=m.voteOpen===true?voteKey(r):''

   if(!r.started)enter(r)
   else if(newDeck){r.session=null;begin('shared',ids,true);if(m.i)move(m.i)}
   else if(session().i!==m.i)move(m.i)
   else if(redraw)render(false)
   const wasCall=r.call?.mode!=='quiz'
   r.call?.follow(m)
   if(view&&r.call?.mode==='quiz')studyUI.reflect(view,moving||wasCall?null:before)
   renderVotes(r)
   if(rosterChanged)roster(r)
   return
  }
  if(!r.started||!r.people.has(m.id))return
  if(m.type==='bye'){
   if(r.host){r.people.delete(m.id);roster(r);sync(r)}
  }
  if(m.type==='ink'&&r.lead===m.id&&m.idx===r.idx&&Array.isArray(m.strokes)&&m.strokes.length<=32&&m.strokes.every(s=>s&&/^#[a-f0-9]{6}$/i.test(s.hex)&&Array.isArray(s.points)&&s.points.length>0&&s.points.length<=100&&s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<3)))){
   r.marks=m.strokes;classroomInk.receiveMarks(r.marks)
  }
  if(m.type==='say'&&typeof m.text==='string'&&m.text.length<=300)message(r,m.id,m.text)
  if(m.type==='av')r.call?.receive(m)
 }

 function enter(r){
  if(!r.host)r.solo={hadShared:Object.prototype.hasOwnProperty.call(state.sessions,'shared'),shared:state.sessions.shared,last:state.last,current};
  r.started=true;clearTimeout(r.joinLimit);rememberGuest(r)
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
  if(r.host&&!r.restored&&!r.firstCall)showLink(r)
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
  r.ids=ids;r.session=null;r.marks=[];r.ballots=new Map();r.voteRound=hex(random(8));r.votePermit=''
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
 // Approved students send private, pair-encrypted votes, separate from the shared quiz.
 function voteKey(r){if(r.host)r.voteRound??=hex(random(8));return !r.voteRound||r.ids?.[r.idx]===undefined?'':r.voteRound+':'+r.idx+':'+r.ids.join('.')}
 function voteOpen(r){
  if(!r.started||!voteKey(r)||r.votePermit!==voteKey(r)||r.call?.mode!=='quiz'||r.leaving)return false
  const view=r.host?session():r.view
  return !!view&&!view.finished&&!chosen(view,r.idx)
 }
 function ballots(r,key){
  r.ballots??=new Map()
  if(!r.ballots.has(key))r.ballots.set(key,new Map())
  return r.ballots.get(key)
 }
 function guestVotes(r){return r.guestVotes??=new Map()}
 function castVote(r,value){
  const key=voteKey(r)
  if(room!==r||r.host||typeof value!=='boolean'||!key||!r.ready||!r.direct||!voteOpen(r)||r.pendingVote?.key===key)return
  if(r.pendingVote)clearTimeout(r.pendingVote.timer)
  const serial=r.voteSerial=Math.max(Date.now(),(r.voteSerial||0)+1),pending={key,serial}
  r.pendingVote=pending;r.voteMessage={key,text:tr('Invio risposta…|Sending answer…|Dey send answer…')}
  const timeout=()=>{
   if(room!==r||r.pendingVote!==pending)return
   r.pendingVote=null;r.voteMessage={key,text:tr('Nessuna conferma. Tocca di nuovo per riprovare.|No confirmation. Tap again to retry.|No confirmation. Tap again.')}
   renderVotes(r)
  }
  pending.timer=setTimeout(timeout,5500);renderVotes(r)
  direct(r,r.direct,{type:'vote',key,serial,answer:value}).catch(timeout)
 }
 function renderVotes(r){
  const el=$('#rVotes');if(!el||room!==r)return
  const key=voteKey(r),open=voteOpen(r),labels=[tr('VERO|TRUE|NA TRUE'),tr('FALSO|FALSE|NA FALSE')]
  el.hidden=r.call?.mode!=='quiz'||!key
  if(el.hidden)return
  if(!r.host){
   const studio=$('.vStudio'),rail=$('.vChoices'),status=$('#rGuestVoteStatus')
   if(!studio||!rail||!status)return
   const picked=guestVotes(r).get(key),pending=r.pendingVote?.key===key,available=open&&r.ready&&!!r.direct&&!pending
   const teacherPicked=r.view?.answers?.[r.idx],teacherShown=typeof teacherPicked==='boolean'
   studio.classList.toggle('vGuestWaiting',!open&&!teacherShown)
   studio.classList.toggle('vGuestVoting',open)
   status.textContent=open?(r.voteMessage?.key===key?r.voteMessage.text:!r.ready?tr('Riconnessione…|Reconnecting…|Dey reconnect…'):picked!==undefined?tr('Risposta ricevuta|Answer received|Your answer don reach'):tr('Ora puoi rispondere|You can answer now|You fit answer now')):tr('Attendi il docente|Wait for the teacher|Wait for your teacher')
   for(const [i,b] of [...rail.querySelectorAll('.vPick')].entries()){
    const v=i===0,selected=(open?picked:teacherPicked)===v
    b.disabled=!available;b.setAttribute('aria-pressed',String(selected))
    b.classList.remove('vCorrect','vIncorrect','vCorrectOutline','vNeutral')
    if(open&&selected)b.classList.add('vNeutral')
    else if(!open&&teacherShown){if(selected)b.classList.add(v===getQ().a?'vCorrect':'vIncorrect');else if(v===getQ().a)b.classList.add('vCorrectOutline')}
   }
   return
  }
  el.querySelector('h3').textContent=tr('Risposte studenti|Student answers|Students answer')+' · '+(r.idx+1)
  const status=el.querySelector('#rVoteStatus'),body=el.querySelector('#rVoteBody')
  if(r.host){
   const votes=ballots(r,key),members=[...r.people].filter(([id])=>id!==r.id)
   const yes=members.filter(([id])=>votes.get(id)?.value===true).length,no=members.filter(([id])=>votes.get(id)?.value===false).length
   status.textContent=(yes+no)+' / '+members.length+' · '+(open?tr('In attesa di risposte|Accepting answers|Dey wait for answers'):tr('Risposte chiuse|Answers closed|Answers don close'))
   if(!body.querySelector('.rVoteTotals')){
    body.innerHTML='<button type="button" id="rVoteGate"></button><div class="rVoteDetailWrap"><div class="rVoteTotals"><div class="rVoteTrue"><span></span><strong></strong></div><div class="rVoteFalse"><span></span><strong></strong></div></div><details class="rVoteDetails"><summary></summary><div class="rVoteNames"></div></details></div>'
    $('#rVoteGate').onclick=()=>{
     if(room!==r||!r.host||!r.ready||r.call?.mode!=='quiz'||chosen(session(),r.idx))return
     if(voteOpen(r))r.votePermit=''
     else {r.voteRound=hex(random(8));r.votePermit=voteKey(r);r.ballots=new Map()}
     renderVotes(r);sync(r)
    }
    const details=body.querySelector('.rVoteDetails')
    details.open=r.voteDetailsOpen??window.matchMedia('(min-width:900px)').matches
    details.ontoggle=()=>{r.voteDetailsOpen=details.open}
   }
   const gate=$('#rVoteGate')
   gate.textContent=open?tr('Chiudi risposte|Close answers|Close answers'):tr('Apri risposte|Open answers|Open answers')
   gate.disabled=!r.ready||chosen(session(),r.idx)
   gate.setAttribute('aria-pressed',String(open))
   body.querySelector('.rVoteDetailWrap').hidden=!open&&!votes.size
   for(const [i,n] of [yes,no].entries()){
    const item=body.querySelectorAll('.rVoteTotals>div')[i]
    item.querySelector('span').textContent=labels[i];item.querySelector('strong').textContent=n
   }
   const details=body.querySelector('.rVoteDetails')
   details.querySelector('summary').textContent=tr('Risposte individuali|Individual answers|Individual answers')+' · '+members.length
   const markup=members.map(([id,p])=>'<div><span dir="auto">'+esc(privateLabel(r,p))+'</span><b class="'+(votes.get(id)?.value===true?'rVT':votes.get(id)?.value===false?'rVF':'')+'">'+(votes.has(id)?(votes.get(id).value?'V':'F'):'—')+'</b></div>').join('')
   if(r.voteMarkup!==markup||!details.querySelector('.rVoteNames').childElementCount&&members.length){details.querySelector('.rVoteNames').innerHTML=markup;r.voteMarkup=markup}
   return
  }
 }
 function message(r,id,text){
  r.chat.push([privateLabel(r,r.people.get(id)),text]);if(r.chat.length>40)r.chat.shift()
  const log=$('#rLog')
  log.innerHTML=r.chat.map(([n,t])=>'<p><b>'+esc(n)+'</b> '+esc(t)+'</p>').join('')
  log.scrollTop=log.scrollHeight
  if(!$('#rDetail').open){
   $('#rCount').classList.add('rUnread');$('#avChat')?.classList.add('rUnread')
   if(id!==r.id){
    const toast=$('#rChatToast')
    toast.textContent=privateLabel(r,r.people.get(id))+': '+text;toast.hidden=false
    clearTimeout(r.chatToastTimer);r.chatToastTimer=setTimeout(()=>toast.hidden=true,4500)
   }
  }
 }
 function roster(r){
  if(!$('#vRoom'))return
  $('#rInvite').innerHTML=ic('share')+inviting()
  $('.rTop b').textContent=r.host?tr('Aula|Class|Class')+' '+licence()+' · '+Math.max(0,r.people.size-1)+'/'+MAX_STUDENTS+' '+tr('studenti|students|students'):r.view?tr('Segui|Following|You dey follow')+' · '+r.people.get(r.lead).name+' · '+tr('Aula dal vivo|Live classroom|Live class'):tr('In gruppo|Joined|You don join')
  $('#rExit').textContent=r.host?tr('Termina lezione|End class|End class'):tr('Lascia la lezione|Leave class|Comot from class')
  $('#rNet').textContent=r.notice||''
  const list=[...r.people],count=list.length
  if(r.seen){
   const names=list.filter(([id])=>!r.seen.has(id)&&id!==r.id).map(([,p])=>privateLabel(r,p))
   if(names.length){
    const note=$('#rArrival')
    note.textContent=tr('In aula|Joined|Don join')+' · '+names.join(', ')
    clearTimeout(r.arrival);r.arrival=setTimeout(()=>note.textContent='',4000)
    ring()
   }
  }
  r.seen=new Set(r.people.keys())
  $('#rCount').textContent=title()+' · '+count+'/'+MAX_PEOPLE
  r.page=Math.min(r.page,Math.floor((count-1)/6))
  $('#rList').innerHTML=list.slice(r.page*6,r.page*6+6).map(([id,p])=>'<span class="'+(r.host&&p.email?'rEmail':'')+'">'+(id===(r.host?r.id:r.lead)?'★ ':'')+esc(privateLabel(r,p))+'</span>').join('')
  $('#rPages').hidden=count<=6
  $('#rPg').textContent=(r.page+1)+' / '+Math.ceil(count/6)
  $('#rBack').disabled=!r.page;$('#rNext').disabled=(r.page+1)*6>=count
  r.call?.roster();renderVotes(r)
 }
 // This preference is local to the current participant; it never changes
 // the class state, remote sharing, permissions, microphone or camera.
 function setPanel(r,hidden){
  if(room!==r||!$('#vRoom'))return
  r.panelHidden=!!hidden
  $('#vRoom').classList.toggle('rPanelHidden',r.panelHidden)
  const toggle=$('#rPanelToggle')
  toggle.setAttribute('aria-expanded',String(!r.panelHidden))
  toggle.innerHTML='<span aria-hidden="true" class="rChevron">'+(r.panelHidden?'⌄':'⌃')+'</span><span>'+esc(r.panelHidden?tr('Mostra aula|Show classroom|Show class'):tr('Nascondi aula|Hide classroom|Hide class'))+'</span>'
 }
 function mount(old){
  const r=room
  if(!r.session)r.session=session()
  const changed=r.idx!==session().i
  if(changed){r.marks=[];if(r.host){r.votePermit='';r.voteRound=hex(random(8));r.ballots=new Map()}}
  r.idx=session().i
  const el=old||document.createElement('aside');el.id='vRoom';el.classList.toggle('rTeacher',r.host)
  $('.vSpace').before(el)
  if(!old){
   el.innerHTML='<div id="rToolbar"><span id="rClock" role="timer" aria-live="off"></span><button type="button" id="rVoice"></button><button type="button" id="rPanelToggle" aria-expanded="true" aria-controls="avPin rDetail avStage"></button></div><div id="avPending"></div><section id="rVotes" hidden><h3></h3><div id="rVoteStatus" role="status" aria-live="polite"></div><div id="rVoteBody"></div></section><div id="rChatToast" role="status" hidden></div><div id="avPin"><div class="rTop"><b></b><button id="rInvite"></button></div><div role="status" id="rArrival"></div><span id="rReading" role="status" hidden></span><p id="rNet" class="rNet" role="status"></p><div id="avActions"></div></div><details id="rDetail"><summary id="rCount"></summary><div id="rBody"><div id="rList"></div><div id="rPages"><button id="rBack">←</button><span id="rPg"></span><button id="rNext">→</button></div><div class="rButtons"><button id="rExit" hidden>'+tr('Esci|Leave|Comot')+'</button></div><p id="rStatus"></p><div id="rLog" aria-live="polite"></div><form id="rChat"><input maxlength="300" placeholder="Chat" aria-label="Chat" required><button aria-label="'+tr('Invia|Send|Send')+'">➤</button></form></div></details>'
   $('#rInvite').onclick=()=>showLink(r);$('#rInvite').hidden=!r.host
   $('#rExit').onclick=leave;$('#rVoice').onclick=personalVoiceDialog
   const clock=$('#rClock'),tick=()=>{
    const seconds=Math.max(0,Math.floor((Date.now()-r.opened)/1000))
    clock.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
   }
   tick();r.clock=setInterval(tick,1000)
   clock.title=tr('Durata della lezione|Class duration|Class time')
   const toggle=$('#rPanelToggle')
   toggle.onclick=()=>setPanel(r,!r.panelHidden)
   setPanel(r,!!r.panelHidden)

   r.refreshVotes=()=>renderVotes(r)
   r.call=window.createClassCall(r,{send:async(m,pub)=>{
    const msg={...m,type:'av'}
    if(!pub)return send(r,{...msg,pub:r.pub})
    const peer=await pair(r,pub,true)
    if(room===r&&peer&&peer.id===m.to&&r.people.has(peer.id)&&r.call.connected)
     await post(r,peer.key,msg,{mode:'media',from:r.pub,to:peer.id,sender:r.id})
   },sync:()=>sync(r),leave,expandPanel:()=>setPanel(r,false),configureRelay:()=>configureRelay(r)})
   $('#rCount').onclick=()=>{$('#rCount').classList.remove('rUnread');$('#avChat')?.classList.remove('rUnread')}
   $('#rSendInvite').onclick=()=>shareLink(shortLink(r),r)
   $('#rBack').onclick=()=>{r.page--;roster(r)}
   $('#rNext').onclick=()=>{r.page++;roster(r)}
   $('#rChat').onsubmit=e=>{
    e.preventDefault();const input=$('#rChat input'),text=input.value.trim()
    if(!text)return
    message(r,r.id,text);send(r,{type:'say',text});input.value=''
   }
  }
  $('#rVoice').textContent=voiceTitle();$('#rVoice').title=tr('Impostazioni voce personale|Personal voice settings|Your voice settings');
  setPanel(r,!!r.panelHidden);roster(r);renderVotes(r);alerts(r)
  if(changed||!old)sync(r);else if(r.host)window.studyRoom.changed()
  if(r.marks.length)classroomInk.receiveMarks(r.marks)
 }
 function wake(){
  const r=room
  if(!r||!r.topic||document.hidden||r.cancelling)return
  if(r.host){alerts(r);if(r.waiting.size&&r.away)ring()}
  if(r.away&&r.started)r.call?.resume()
  r.away=false
  if(!r.ready||r.socket?.readyState!==1||Date.now()-r.pong>21000){
   if(r.socket?.readyState!==0)connect(r)
   return
  }
  frame(r,'heartbeat',{},'phoenix')
  if(r.host)sync(r);else if(!r.parked)ask(r)
 }
 document.addEventListener('pointerdown',()=>{if(room&&sound?.state!=='running')enableSound()},{passive:true})
 window.addEventListener('pagehide',()=>{
  if(!room)return
  persist(room);room.call?.pause();disconnect(room)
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
 return {discuss(){if(room?.host)room.call?.discuss()},
  read(id,rate){
   const r=room
   if(!r?.started||!r.host||!r.call||r.call.mode!=='quiz')return
   r.speech={serial:r.seq+1,id,rate,index:r.idx}
   sync(r)
  },start,mount,inkChange,inkPreview,changed,newSet,leave,vote(value){if(room?.started&&!room.host)castVote(room,value)},
  personal(s){const r=room;if(!r?.solo)return r?.prefs?{...s,...r.prefs}:s;const sessions={...s.sessions};if(r.solo.hadShared)sessions.shared=r.solo.shared;else delete sessions.shared;return {...s,...r.prefs,last:r.solo.last,sessions}},
  get view(){return room?.started&&!room.host?room.view:null},
  get revealed(){return !!this.view&&chosen(this.view,session().i)},
  get active(){return !!room?.started},get follow(){return room?.started&&!room.host},
  check(){if(room?.started&&(page!=='quiz'||room.session&&room.session!==session())){const r=room;if(!r.host&&r.ready&&r.direct)direct(r,r.direct,{type:'depart'}).catch(()=>{});stop();return false}return true}}
})()

