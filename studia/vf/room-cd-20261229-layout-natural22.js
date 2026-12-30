'use strict';
// Temporary student groups. Individual responses are sent only to the admitted teacher.
// The invitation fragment stays in the browser. The optional relay key is teacher-only and memory-only.
window.studyRoom=(()=>{
 const MAX_STUDENTS=30, MAX_PEOPLE=MAX_STUDENTS+1
 const tools=window.ProdriveClassroomTools, learning=window.ProdriveLearning, turn=window.ProdriveTurn
 const lastAttendanceKey=()=> 'pd.attendance.last.'+course
 const title=()=>tr('Studia insieme|Study together|Study together')
 const project='sdwhproxgfejszlgawpx.supabase.co'
 const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const enc=new TextEncoder(),dec=new TextDecoder()
 let room=null, resumeOnce=null
 const valid=ids=>Array.isArray(ids)&&ids.length>0&&ids.length<=40&&ids.every(id=>Number.isSafeInteger(id)&&byId.has(id))
 const pack=b=>{let s='';for(const n of new Uint8Array(b))s+=String.fromCharCode(n);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
 const unpack=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
 const shortLink=r=>location.origin+'/g/cd/#'+course+'.'+r.token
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
 // Email is entered by the student, not a verified account login. Only the teacher receives it.
 const emailAddress=s=>{if(typeof s!=='string')return null;const e=s.trim();if(e.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e))return null;const at=e.indexOf('@');if(at>64)return null;return e.slice(0,at)+'@'+e.slice(at+1).toLowerCase()}
 const studentLabel=id=>tr('Studente|Student|Student')+' '+id.slice(0,6).toUpperCase()
 const reconnectText=()=>tr('Riconnessione in corso… Resta qui. Il link non cambia.|Reconnecting… Stay here. The link stays the same.|We dey reconnect. Stay here, na the same link.')
 const readyText=()=>tr('Richiesta inviata. Attendi che chi ha creato il gruppo ti accetti.|Request sent. Wait for the host to accept you.|Request don go. Wait make the host accept you.')
 const seekingText=()=>tr('Cerco il gruppo. Chiedi a chi lo ha creato di tornare su PRODRIVE. Riprovo automaticamente.|Looking for the group. Ask the host to return to PRODRIVE. Retrying automatically.|We dey find the group. Tell the host to come back to PRODRIVE. We go try again.')
 const retry=()=>tr('Impossibile avviare il gruppo. Apri il link completo in Chrome o Safari e riprova.|Could not start. Open the full link in Chrome or Safari and retry.|Open the full link for Chrome or Safari and try again.')
 const inviting=()=>tr('Invita|Invite|Invite')
 const cacheKey=()=> 'pd.room.2.'+course
 const inviteKey=token=>'pd.room.guest.'+course+'.'+token
 const endedKey=token=>'pd.room.ended.'+course+'.'+token
 function readGuest(token){
  if(!roomId.test(token||''))return null
  try{
   const data=JSON.parse(localStorage.getItem(inviteKey(token)))
   if(data?.until>Date.now()&&emailAddress(data.email)&&publicId.test(data.identity?.pub||'')&&data.identity.private?.d)return data
   localStorage.removeItem(inviteKey(token))
  }catch{}
  return null
 }
 function rememberGuest(r){
  if(r.host||!r.started||!r.identity||!roomId.test(r.token||''))return
  try{localStorage.setItem(inviteKey(r.token),JSON.stringify({email:r.email,identity:r.identity,until:Date.now()+86400000}))}catch{}
 }
 function knownEnded(token){
  try{return Number(localStorage.getItem(endedKey(token)))>Date.now()}catch{return false}
 }
 function markEnded(token){
  if(!roomId.test(token||''))return
  try{localStorage.removeItem(inviteKey(token));localStorage.setItem(endedKey(token),String(Date.now()+86400000))}catch{}
 }
 const groupEnded=()=>tr('La lezione è terminata|The class has ended|Class don finish')
 const notAvailable=()=>tr('Lezione non disponibile|Class unavailable|Class no dey available')
 function departure(token,ended=false,unavailable=false,removed=false){
  if(pop.open)pop.close()
  render(false)
  document.body.classList.add('rDeparted')
  root.innerHTML='<section id="rDeparture" class="rDeparture" translate="no"><img src="assets/logo.jpg" alt="PRODRIVE M&amp;J ACADEMY"><h1>'+esc(removed?tr('Sei stato rimosso dalla lezione|You were removed from the class|Teacher remove you from class'):ended?groupEnded():unavailable?notAvailable():tr('Hai lasciato la lezione|You left the class|You don comot from class'))+'</h1><p>'+esc(removed?tr('Non puoi rientrare con questo accesso. Contatta il docente per una nuova autorizzazione.|You cannot rejoin with this access. Contact the teacher for new teacher approval.|You no fit enter with this access. Contact teacher make e approve you again.'):ended?tr('Questo link è scaduto. Chiedi un nuovo invito per la prossima lezione.|This invitation has expired. Ask for a new link for the next class.|This link don expire. Ask for new link for next class.'):unavailable?tr('La lezione potrebbe essere terminata o il docente non è connesso. Riprova solo se è ancora in corso.|The class may have ended or the host may be offline. Try again if it is still running.|Class fit don finish or host no dey online. Try again if e still dey run.'):tr('Puoi rientrare senza una nuova approvazione finché la lezione è in corso.|You can rejoin without another approval while the class is running.|You fit enter again without new approval while class dey go on.'))+'</p>'+(!ended?'<button id="rRejoin" class="gold">'+esc(unavailable?tr('Riprova|Try again|Try again'):tr('Rientra nella lezione|Rejoin class|Enter class again'))+'</button>':'')+'<button id="rBackStudy" class="outline">'+tr('Torna allo studio|Back to study|Go back to study')+'</button></section>'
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
 function endGuest(r,removed=false){
  if(room!==r)return
  const token=r.token;markEnded(token);stop()
  history.replaceState(null,'',location.pathname+'?action=together#join='+token)
  departure(token,true,false,removed)
 }
 function unavailableGuest(r){
  if(room!==r)return
  const token=r.token;stop()
  history.replaceState(null,'',location.pathname+'?action=together#join='+token)
  departure(token,false,true)
 }
 function persist(r){
  if(!r.host||!r.started||!r.identity)return
  try{sessionStorage.setItem(cacheKey(),JSON.stringify({opened:r.opened,name:r.name,ids:r.ids,idx:r.idx,identity:r.identity,token:r.token,secret:r.secret,seq:r.seq,allowed:[...r.allowed],approvedEmails:[...r.approvedEmails],denied:[...r.denied],attendance:r.attendance?.serialize()||r.attendanceSaved||[],answers:r.book?.serialize()||[],relayEnabled:!!r.relayGrant,until:Date.now()+10800000}))}catch{}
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
 function shareText(url,live=true){
  return 'PRODRIVE M&J Academy · '+licence()+'\n'+(live?tr('Entra nella videochiamata|Join the video call|Join the video call')+'\n':'')+url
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
  openDialog('<h2>'+inviting()+' · '+esc(licence())+'</h2>'+invite(shortLink(r))+'<p class="rHint">'+tr('Dopo WhatsApp torna qui. Quando compare l’email, tocca Accetta. Tieni aperta questa pagina.|After WhatsApp, come back here. When an email appears, tap Accept. Keep this page open.|After WhatsApp, come back here. When email show, tap Accept. Leave this page open.')+'</p><button class="gold" id="rReady">'+tr('Torna al gruppo|Back to group|Go back to group')+'</button>','rModal')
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
  const only=tr('Entra senza audio e video|Join without audio or video|Enter without sound or video')
  const ready=tr('Entra|Join|Enter')
  const request=guestResume?tr('Rientra nella lezione|Rejoin class|Enter class again'):tr('Chiedi di entrare|Ask to join|Ask to join')
  const mediaText=tr('Chiamata diretta. Gli altri possono vedere il tuo IP. Fino a 4 persone, se necessario, il servizio di gruppo trasmette immagini cifrate della videocamera o dello schermo condiviso.|Direct call. Others may see your IP. In calls of up to 4, the group service may relay encrypted camera or shared screen images if needed.|Direct call. Others fit see your IP. For up to 4 people, group service fit pass encrypted pictures from camera or screen wey you share.')
  const off=tr('Puoi attivarli dopo l’ingresso.|Turn them on after joining.|You fit turn dem on after you enter.')
  openDialog('<h2>'+(host?heading:guestResume?request:title())+' · '+esc(licence())+'</h2>'+
   (pre?'<div id="rCreate"><p>'+intro+'</p><button class="gold" id="rMake">'+ic('share')+tr('Crea link|Create link|Create link')+'</button></div>':'')+
   '<form id="rJoin" '+(pre?'hidden':'')+'><div id="rPreLink"></div>'+(host?'<label>'+tr('Nome del docente|Teacher display name|Teacher display name')+'<input autocomplete="nickname" maxlength="24" required id="rName" value="'+esc(tr('Docente|Teacher|Teacher'))+'"></label>':'<label>'+tr('La tua email|Your email address|Your email address')+'<input type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" required id="rName" placeholder="nome@example.com"></label><p class="rHint">'+tr('Inserisci la tua email per chiedere accesso al docente. L’indirizzo non viene mostrato agli altri studenti. Non è una verifica dell’account email.|Enter your email to request access from the teacher. Other students do not see your email. Email ownership is not verified.|Enter your email to ask teacher for access. Other students no go see your email. We no verify who own the email.')+'</p>')+
   (host?'<label>'+tr('Cloudflare TURN · chiave docente (facoltativa)|Cloudflare TURN · teacher key (optional)|Cloudflare TURN · teacher key (optional)')+'<input id="rTurnKey" type="password" autocomplete="off" spellcheck="false" maxlength="128" placeholder="TURN_ADMIN_KEY"></label><p class="rHint">'+tr('Inserisci la chiave privata del docente per migliorare la connessione. Gli studenti non devono inserirla.|Enter your private teacher key to enable relay support. Students do not enter this key.|Enter your private teacher key to enable relay. Students no need am.')+'</p>':'')+
    '<div id="rBefore"><div><span>✕</span> '+tr('Microfono spento|Mic off|Mic off')+'</div><div><span>✕</span> '+tr('Video spento|Camera off|Camera off')+'</div></div>'+
   '<p class="rHint">'+off+' '+mediaText+' '+tr('Il docente può esportare email degli studenti, orari e durata approssimativa delle presenze. Le registrazioni didattiche sono segnalate in aula. Le risposte individuali sono inviate in privato al docente per i risultati della lezione. |The teacher can export your email, attendance times and approximate duration. Teaching-material recordings are indicated in class. Individual answers are sent privately to the teacher for classroom results. |Teacher fit export email, time and approximate duration. Class go show when teacher record lesson material. Your individual answers go privately to teacher for results.')+'</p>'+
   '<button class="gold" type="submit">'+(host?ready:request)+'</button><button type="submit" class="outline" id="rOnly">'+only+'</button></form><p id="rInfo" aria-live="polite"></p><button id="rRoomClose" class="outline" hidden>'+tr('Annulla|Cancel|Cancel')+'</button>'+
   (pre?'<details id="rPractice"><summary>'+tr('Solo esercizi, senza gruppo|Questions only, no group|Questions only, no group')+'</summary>'+invite(seed?location.origin+'/g/cd/#'+course+'.s.'+seed:original(ids),false)+'</details>':''),'rModal')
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
  $('#rJoin').onsubmit=e=>{
   e.preventDefault()
   const field=$('#rName'),email=host?null:emailAddress(field.value)
   const name=host?field.value.trim():tr('Studente|Student|Student')
   if(room)return
   if(host&&!named(name)||!host&&!email){$('#rInfo').textContent=tr('Inserisci un indirizzo email valido.|Enter a valid email address.|Enter correct email address.');field.focus();return}
   enableSound()
   if(!host)try{
    // Request device playback from the student's own join gesture.
    const init=new SpeechSynthesisUtterance(' ')
    init.volume=0;window.speechSynthesis.speak(init)
   }catch{}
   const quizOnly=(e.submitter||document.activeElement)===$('#rOnly')
   const audioVideo=!restored&&!quizOnly&&!!window.RTCPeerConnection
    const relayKey=host?$('#rTurnKey')?.value.trim():''
    if(host&&$('#rTurnKey'))$('#rTurnKey').value=''
   const r=room={host,name,email,ids,token,audioVideo,guestResume:!!guestResume,firstCall:host&&!here&&!restored&&!quizOnly,opened:restored?.opened||Date.now(),idx:restored?restored.idx:here&&!fromLink?session().i:0,people:new Map(),peers:new Map(),seq:restored?Math.max(restored.seq,Date.now()):0,page:0,chat:[],hands:new Set(),raised:false,attendanceSaved:restored?.attendance||[],book:host?new learning.QuizBook(restored?.answers||[]):null,poll:null,receipts:new Map(),pendingAnswer:null,homework:[],started:false,queue:Promise.resolve(),marks:[],waiting:new Map(),allowed:new Set(restored?.allowed||[]),approvedEmails:new Map((restored?.approvedEmails||[]).filter(v=>Array.isArray(v)&&isID(v[0])&&emailAddress(v[1]))),denied:new Set(restored?.denied||[]),pairs:new Map(),generation:0,retries:0,restored:!!restored}
   $('#rName').readOnly=true;$('#rJoin').querySelectorAll('button').forEach(b=>b.disabled=true);$('#rRoomClose').hidden=false
   if($('#rPractice'))$('#rPractice').hidden=true
   status(r,tr('Connessione…|Connecting…|Dey connect…'))
   pop.addEventListener('close',()=>{if(room===r&&!r.started)sendCancel(r)},{once:true})
   if(pre){Object.assign(r,pre);r.people.get(r.id).name=name}
   if(!host)r.joinLimit=setTimeout(()=>{if(room===r&&!r.started&&!r.hostSeen)unavailableGuest(r)},25000)
   ;(pre?Promise.resolve():setup(r,restored||guestResume)).then(async()=>{
     if(room!==r)return;
     if(relayKey){
      if(!turn||relayKey.length<32)return fail(r,tr('Chiave TURN non valida. Riprova.|Invalid TURN key. Try again.|TURN key no correct. Try again.'));
      r.relayIssuer=turn.issuer(relayKey);
      status(r,tr('Verifica Cloudflare TURN…|Checking Cloudflare TURN…|Dey check Cloudflare TURN…'));
      try{r.relayGrant=await r.relayIssuer.issue(r.id)}catch{
       if(room===r)fail(r,tr('Cloudflare TURN non disponibile. Controlla la chiave o lasciala vuota per la connessione diretta.|Cloudflare TURN unavailable. Check your key or leave it blank for a direct connection.|Cloudflare TURN no available. Check key or leave am empty for direct connection.'));return;
      }
     }
     if(room===r)connect(r)
    }).catch(()=>fail(r))
  }
  if(guestResume){$('#rName').value=guestResume.email;$('#rName').readOnly=true;if(quick)$('#rJoin [type=submit]').click()}
  if(restored){$('#rName').value=emailAddress(restored.name)?tr('Docente|Teacher|Teacher'):restored.name;if(!restored.relayEnabled)$('#rJoin [type=submit]').click();else $('#rTurnKey')?.focus()}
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
   $('#rInfo').textContent=msg;$('#rJoin').querySelectorAll('button').forEach(b=>b.disabled=false);$('#rName').readOnly=false;$('#rRoomClose').hidden=true
   if($('#rPractice'))$('#rPractice').hidden=false
  }else {render(false);toast(msg)}
 }
 function disconnect(r){
  r.generation++;r.ready=false
  clearTimeout(r.reconnect);clearTimeout(r.deadline);clearInterval(r.timer)
  const socket=r.socket;r.socket=null
  if(socket){socket.onclose=socket.onerror=socket.onmessage=socket.onopen=null;socket.close()}
 }
 function stop(park=false){
  const r=room;if(!r)return
  clearTimeout(r.changeTimer);clearTimeout(r.inkTimer);clearTimeout(r.joinLimit)
   r.relayIssuer?.dispose();r.relayIssuer=null;r.relayGrant=null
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
  clearInterval(r.clock);clearTimeout(r.arrival);clearTimeout(r.chatNotice);r.recorder?.stop();if(!park)disconnect(r);r.call?.dispose();r.call=null;$('#rAlert')?.remove()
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
   r.ending=true;markEnded(r.token);finishAttendance(r);saveLearningReport(r);r.recorder?.stop()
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
  r.topic='realtime:pd2-'+course+'-'+r.token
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
  if(room!==r||!r.ready||r.socket?.readyState!==1)return false
  broadcast(r,{...meta,iv:hex(iv),data:pack(data)});return true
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
   if(m.type==='answer'){
    if(r.started&&r.allowed.has(p.id)&&r.people.has(p.id)){
     const q=byId.get(r.poll?.question),current=r.ids[r.idx];
     const result=r.book.submit({poll:currentPoll(r),question:current,correct:q?.a,topic:q?tr(course==='D'&&q.t===8?'Sicurezza dei passeggeri|Passenger safety|Passenger safety':titles[q.t]||'Argomento|Topic|Topic'):'',teacher:r.id,admitted:new Map([...r.people].filter(([id])=>r.allowed.has(id)).map(([id,u])=>[id,u.name]))},p.id,m)
     await direct(r,p,{type:'answerAck',round:m.round,status:result.status,answer:result.answer})
     if(result.status==='accepted'){saveLearningReport(r);persist(r);manageLearning(r)}
    }
    return
   }
   if(m.type==='private'){if(r.started&&tools.privateAllowed(r,p.id,m))message(r,p.id,m.text,'private');return}
   if(m.type==='hand'&&r.started&&r.allowed.has(p.id)&&r.people.has(p.id)&&typeof m.up==='boolean'){
    const was=r.hands.has(p.id);if(m.up)r.hands.add(p.id);else r.hands.delete(p.id)
    if(m.up&&!was){notice(r,r.people.get(p.id).name+' · '+tr('Ha alzato la mano|Raised a hand|Raise hand'),true)}
    manage(r);return
   }
   if(m.type==='depart'){
    if(r.allowed.has(p.id)){r.people.delete(p.id);r.waiting.delete(p.id);roster(r);sync(r);alerts(r)}
    return
   }
   if(m.type==='cancel'){r.waiting.delete(p.id);alerts(r);return}
   if(m.type!=='request')return
   const email=emailAddress(m.email)
   if(!email)return direct(r,p,{type:'emailRequired'})
   if(r.denied.has(p.id))return direct(r,p,{type:'deny'})
   if(!r.people.has(p.id)&&r.people.size>=MAX_PEOPLE)return direct(r,p,{type:'full'})
   if(r.allowed.has(p.id)&&r.approvedEmails.get(p.id)===email)return admit(r,p,email)
   if(r.allowed.has(p.id)&&r.approvedEmails.has(p.id))return direct(r,p,{type:'deny'})
   if(!r.waiting.has(p.id)){
    if(r.waiting.size>=50)return direct(r,p,{type:'full'})
    r.waiting.set(p.id,{p,email,at:Date.now()})
    alerts(r);ring()
   }else if(r.waiting.get(p.id).email!==email)return direct(r,p,{type:'deny'})
   else r.waiting.get(p.id).at=Date.now()
   return direct(r,p,{type:'waiting'})
  }
  r.last=Date.now();r.direct=p;r.hostSeen=true;clearTimeout(r.joinLimit)
  if(m.type==='closed')return endGuest(r,m.reason==='removed')
  if(r.parked||r.leaving)return
  if(m.type==='answerAck'){
   if(r.started&&p.id===r.lead&&r.poll?.id===m.round&&['accepted','duplicate','rejected'].includes(m.status)){
    if(['accepted','duplicate'].includes(m.status)&&typeof m.answer==='boolean')r.receipts.set(m.round,m.answer)
    r.pendingAnswer=null;manageLearning(r)
   }
   return
  }
  if(m.type==='homework'){
   if(r.started&&p.id===r.lead){const a=learning.assignment(m.item,id=>byId.has(id));if(a&&a.course===course&&learning.upsert(localStorage,learning.keys.homework,a)){notice(r,tr('Nuovo compito salvato|New homework saved|New homework don save')+' · '+a.title,true);manageLearning(r)}}
   return
  }
  if(m.type==='schedule'){
   if(r.started&&p.id===r.lead&&Array.isArray(m.items)&&m.items.length<=50){const rows=learning.sortSchedule(m.items);if(learning.write(localStorage,learning.keys.studentSchedule,rows))notice(r,tr('Orario aggiornato|Class timetable updated|Class time don update'),true)}
   return
  }
  if(m.type==='private'){if(r.started&&tools.privateAllowed(r,p.id,m))message(r,p.id,m.text,'private');return}
  if(m.type==='handReset'){if(r.started&&p.id===r.lead){r.raised=false;manage(r)}return}
  if(m.type==='emailRequired')return fail(r,tr('Aggiorna la pagina e inserisci la tua email.|Refresh the page and enter your email.|Refresh page and enter your email.'))
  if(m.type==='deny')return fail(r,tr('Richiesta rifiutata da chi ha creato il gruppo.|The host declined your request.|Host no accept your request.'))
  if(m.type==='full')return fail(r,tr('Gruppo completo|Room full|Room don full'))
  if(m.type==='waiting'){status(r,readyText());return}
  if(m.type!=='allow'||!valid(m.ids)||typeof m.secret!=='string'||m.secret.length!==43)return
  const key=await groupKey(m.secret)
  if(room!==r)return
  r.key=key;r.lead=p.id;if(!r.started)r.ids=m.ids
   if(m.relayGrant)r.relayGrant=turn?.grant(m.relayGrant)||r.relayGrant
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
  const view=r.call?.paused||studyUI.capture()
  r.lastView=JSON.stringify(view)
  return {seq:++r.seq,i:r.idx,ids:r.ids,view,mode:r.call?.mode||'quiz',presenter:r.call?.presenter||r.id,permission:r.call?.permission||null,speech:r.speech,recording:!!r.recording,poll:currentPoll(r),who:Array.from(r.people,([id,p])=>[id,p.name])}
 }
 async function admit(r,p,email){
  if(!emailAddress(email))return
  const name=studentLabel(p.id)
  if(!r.people.has(p.id)&&r.people.size>=MAX_PEOPLE)return direct(r,p,{type:'full'})
  r.admitting??=new Set()
  if(r.admitting.has(p.id))return
  r.admitting.add(p.id)
  const fresh=!r.people.has(p.id)
  r.allowed.add(p.id);r.approvedEmails.set(p.id,email);r.people.set(p.id,{name,email,at:Date.now()})
  try{
   let relayGrant=null
   if(r.relayIssuer){
    try{relayGrant=await r.relayIssuer.issue(p.id)}catch{
     if(room===r)notice(r,tr('TURN non disponibile per uno studente: connessione diretta.|TURN unavailable for one student: direct connection.|TURN no available for one student: direct connection.'))
    }
   }
   if(room!==r||r.ending||!r.allowed.has(p.id)||!r.people.has(p.id)||r.denied.has(p.id))return
   if(fresh){roster(r);sync(r)}
   await direct(r,p,{type:'allow',secret:r.secret,ids:r.ids,...snapshot(r),...(relayGrant?{relayGrant}:{})})
   if(r.marks.length)setTimeout(()=>{if(room===r)inkChange()},500)
   persist(r)
  }finally{r.admitting.delete(p.id)}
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
   if(view){
    if(!r.prefs)r.prefs={lang:state.lang,night:!!state.night}
    state.lang=view.lang;state.night=!!view.night
   }
   r.view=view;r.ids=ids;r.teacherRecording=m.recording===true
   const oldPoll=r.poll?.id;r.poll=validPoll(m.poll,ids[m.i]);if(oldPoll!==r.poll?.id)r.pendingAnswer=null
   r.lead=m.id;r.people=people;r.last=Date.now();if(r.notice)status(r,'');r.seq=m.seq;r.idx=m.i

   if(!r.started)enter(r)
   else if(newDeck){r.session=null;begin('shared',ids,true);if(m.i)move(m.i)}
   else if(session().i!==m.i)move(m.i)
   else if(redraw)render(false)
   const wasCall=r.call?.mode!=='quiz'
   r.call?.follow(m)
   if(view&&r.call?.mode==='quiz')studyUI.reflect(view,moving||wasCall?null:before)
   if(rosterChanged)roster(r);else manage(r);manageLearning(r)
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
  r.ids=ids;r.session=null;r.marks=[]
  begin('shared',ids,true)
  sync(r)
 }
 function sync(r){
  if(!r.host)return
  send(r,{type:'sync',...snapshot(r)})
  persist(r);manageLearning(r)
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

 function downloadFile(blob,name){
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)
 }
 function attendance(r){
  if(!r.host)return null
  if(!r.attendance)r.attendance=new tools.Attendance(r.id,r.attendanceSaved)
  r.attendance.reconcile(new Map([...r.people].map(([id,p])=>[id,{name:p.email||p.name}])))
  return r.attendance
 }
 function exportAttendance(rows,opened){
  if(!rows.length)return
  downloadFile(new Blob([tools.attendanceCSV(rows)],{type:'text/csv;charset=utf-8'}),'PRODRIVE-'+course+'-attendance-'+new Date(opened||Date.now()).toISOString().slice(0,10)+'.csv')
 }
 function finishAttendance(r){
  const a=attendance(r);if(!a)return
  a.reconcile(new Map(),Date.now())
  const rows=a.report()
  if(!rows.length)return
  try{sessionStorage.setItem(lastAttendanceKey(),JSON.stringify({rows,opened:r.opened}))}catch{}
  exportAttendance(rows,r.opened)
 }
 function priorAttendance(){
  try{const x=JSON.parse(sessionStorage.getItem(lastAttendanceKey()));return x&&Array.isArray(x.rows)&&x.rows.length?x:null}catch{return null}
 }
 const participant=(r,id)=>[...r.pairs.values()].find(p=>p.id===id)
 function notice(r,text,alert=false){
  const n=$('#rNotice');if(!n||room!==r)return
  n.textContent=text;clearTimeout(r.chatNotice);r.chatNotice=setTimeout(()=>{if(n.isConnected)n.textContent=''},5000);if(alert)ring()
 }
 function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o}
 function manage(r){
  if(!$('#rManage')||room!==r)return
  manageLearning(r)
  const audience=$('#rAudience'),raised=$('#rRaise')
  $('#rRecordingNotice').hidden=!(r.host?r.recording:r.teacherRecording)
  raised.hidden=r.host;raised.disabled=!r.ready;raised.setAttribute('aria-pressed',String(!!r.raised));raised.textContent=r.raised?tr('Abbassa la mano|Lower hand|Lower hand'):tr('Alza la mano|Raise hand|Raise hand')
  if(!r.host){
   if(audience.options.length===0)audience.replaceChildren(option('all',tr('Tutti|Everyone|Everybody')),option('teacher',tr('Solo docente|Teacher only|Only teacher')))
   return
  }
  attendance(r);for(const id of r.hands)if(!r.people.has(id))r.hands.delete(id)
  const guests=[...r.people].filter(([id])=>id!==r.id)
  const select=$('#rStudentSelect'),key=JSON.stringify(guests.map(([id,p])=>[id,p.email||p.name]))
  if(select.dataset.key!==key){
   select.dataset.key=key;const chosen=select.value,recipient=audience.value;
   select.replaceChildren(option('',tr('Scegli studente|Choose student|Choose student')),...guests.map(([id,p])=>option(id,p.email||p.name)))
   audience.replaceChildren(option('all',tr('Tutti|Everyone|Everybody')),...guests.map(([id,p])=>option(id,(p.email||p.name)+' · '+tr('Privato|Private|Private'))))
   if(guests.some(([id])=>id===chosen))select.value=chosen
   if(guests.some(([id])=>id===recipient))audience.value=recipient
  }
  $('#rRemove').disabled=!r.ready||r.removing||!select.value
  const hands=$('#rHands'),handKey=[...r.hands].map(id=>id+':'+r.people.get(id)?.name).join(',')
  if(hands.dataset.key!==handKey){
   hands.dataset.key=handKey;hands.replaceChildren()
   for(const id of r.hands){const b=document.createElement('button');b.type='button';b.textContent='✋ '+r.people.get(id).name+' · '+tr('Abbassa|Lower|Lower');b.onclick=async()=>{const p=participant(r,id);if(!p||!r.ready)return;await direct(r,p,{type:'handReset'});r.hands.delete(id);manage(r)};hands.append(b)}
  }
  $('#rAttendance').textContent=tr('Presenze · CSV|Attendance · CSV|Attendance · CSV')+' ('+r.attendance.report().length+')'
  $('#rAttendance').disabled=!r.attendance.report().length
  $('#rPreviousAttendance').hidden=!priorAttendance()
 }
 async function removeStudent(r){
  const id=$('#rStudentSelect').value,p=r.people.get(id)
  if(!r.host||!r.ready||!p||id===r.id||r.removing)return
  if(!confirm(tr('Rimuovere questo studente dalla lezione?|Remove this student from the class?|Remove this student from class?')+' '+p.name))return
  $('#rRemove').disabled=true
  try{await tools.removeParticipant(r,id,{
   freshKey:async()=>{const secret=pack(random(32));return {secret,key:await groupKey(secret)}},
   changed:()=>{r.hands.delete(id);roster(r);persist(r);alerts(r)},
   notify:(peer,kind)=>kind==='removed'?direct(r,peer,{type:'closed',reason:'removed'}):direct(r,peer,{type:'allow',secret:r.secret,ids:r.ids,...snapshot(r)})
  });sync(r);notice(r,tr('Studente rimosso|Student removed|Student removed'))}catch{notice(r,tr('Rimozione non riuscita. Riprova.|Removal failed. Try again.|E no work. Try again.'))}
  finally{manage(r)}
 }

 function validPoll(p,id){return p&&typeof p.id==='string'&&/^[A-Za-z0-9_-]{16}$/.test(p.id)&&p.question===id&&typeof p.open==='boolean'?{id:p.id,question:p.question,open:p.open}:null}
 function currentPoll(r){
  if(!r.host)return r.poll
  const question=r.ids[r.idx],q=byId.get(question),canOpen=r.ready&&r.call?.mode==='quiz'&&session()&&!chosen(session(),r.idx)&&q&&!q.qaMissingFigure&&typeof q.a==='boolean'
  if(r.poll&&r.poll.question!==question)r.poll=null
  if(!r.poll&&canOpen)r.poll={id:pack(random(12)),question,open:true}
  if(r.poll&&!canOpen&&r.ready&&(r.call?.mode!=='quiz'||!session()||chosen(session(),r.idx)))r.poll.open=false
  return r.poll
 }
 function saveLearningReport(r){
  if(!r.host||!r.book)return false
  const report={id:course+'-'+r.opened,course,opened:r.opened,saved:Date.now(),attendance:r.attendance?.report()||[],performance:r.book.report()}
  if(!report.attendance.length&&!report.performance.length)return false
  return learning.upsert(localStorage,learning.keys.reports,report,30)
 }
 function updateReportButton(r){
  const button=$('#rSaveReport');if(button)button.disabled=!r.ready&&!r.book?.serialize().length
 }
 function manageLearning(r){
  const panel=$('#rLearning');if(!panel||room!==r||!r.call)return
  const quiz=r.call.mode==='quiz'
  panel.hidden=!quiz
  if(!quiz)return
  const p=r.host?currentPoll(r):r.poll
  const label=$('#rPollState'),results=$('#rPollResults')
  if(r.host){
   const rows=p?r.book.results(p.id):[],right=rows.filter(x=>x.correct).length
   const open=!!p?.open,selected=!session()||chosen(session(),r.idx)
   $('#rPollOpen').disabled=!r.ready||open||selected
   $('#rPollClose').disabled=!open
   label.textContent=open?tr('Risposte studenti|Student responses|Student answers')+': '+rows.length+' / '+Math.max(0,r.people.size-1):p?tr('Risposte chiuse|Responses closed|Answers closed')+' · '+rows.length+' / '+Math.max(0,r.people.size-1):selected?tr('Passa alla prossima domanda per raccogliere risposte.|Move to another question to collect responses.|Go next question to collect answers.'):tr('Apri le risposte prima di rispondere tu.|Open responses before you answer.|Open student answers before your own answer.')
   const k=JSON.stringify([p?.id,rows.map(x=>[r.approvedEmails.get(x.student)||x.name,x.answer,x.correct]),r.people.size,state.lang])
   if(results.dataset.key!==k){
    results.dataset.key=k;results.replaceChildren()
    if(rows.length){
     const score=document.createElement('p');score.className='rPollScore';score.textContent=right+' '+tr('corrette|correct|correct')+' · '+(rows.length-right)+' '+tr('errate|incorrect|wrong');results.append(score)
     for(const x of rows){const row=document.createElement('div');row.className='rPollResult '+(x.correct?'correct':'wrong');const name=document.createElement('strong');name.textContent=r.approvedEmails.get(x.student)||x.name;const v=document.createElement('span');v.textContent=vf(x.answer)+' · '+(x.correct?tr('Corretta|Correct|Correct'):tr('Errata|Incorrect|Wrong'));row.append(name,v);results.append(row)}
    }
   }
   updateReportButton(r)
  }else{
   const sent=p&&r.receipts.has(p.id)
   const pending=p&&r.pendingAnswer?.round===p.id
   const b0=$('#rPollTrue'),b1=$('#rPollFalse')
   b0.disabled=b1.disabled=!r.ready||!p?.open||!!pending||!!sent
   const selection=sent?r.receipts.get(p.id):pending?r.pendingAnswer.answer:null
   b0.setAttribute('aria-pressed',String(selection===true));b1.setAttribute('aria-pressed',String(selection===false))
   b0.querySelector('.rChoiceLabel').textContent=vf(true);b1.querySelector('.rChoiceLabel').textContent=vf(false)
   label.textContent=sent?tr('Risposta ricevuta dal docente|Answer received by teacher|Teacher don receive answer')+' · '+vf(r.receipts.get(p.id)):pending?tr('Invio risposta…|Sending answer…|Dey send answer…'):p?.open?tr('Rispondi in privato al docente.|Answer privately to the teacher.|Answer privately to teacher.'):p?tr('Risposte chiuse dal docente.|Teacher closed responses.|Teacher don close answers.'):tr('Attendi che il docente apra le risposte.|Wait for the teacher to open responses.|Wait make teacher open answers.')
  }
 }
 async function studentAnswer(r,answer){
  const p=r.poll
  if(r.host||!r.ready||!r.direct||!p?.open||r.receipts.has(p.id)||r.pendingAnswer)return
  r.pendingAnswer={round:p.id,answer};manageLearning(r)
  try{if(!await direct(r,r.direct,{type:'answer',round:p.id,question:p.question,answer}))throw Error('offline')}
  catch{r.pendingAnswer=null;manageLearning(r);return}
  setTimeout(()=>{if(room===r&&r.pendingAnswer?.round===p.id){r.pendingAnswer=null;manageLearning(r)}},4500)
 }
 async function assignmentSend(r,e){
  e.preventDefault()
  const a=learning.assignment({id:pack(random(12)),course,title:$('#rHwTitle').value,due:$('#rHwDue').value,ids:r.ids,at:Date.now()},id=>byId.has(id))
  if(!a||!r.host||!r.ready)return
  if(!learning.upsert(localStorage,learning.keys.assignments,a)){notice(r,tr('Memoria locale non disponibile|Local storage unavailable|Local storage no dey available'));return}
  $('#rHwTitle').value='';$('#rHwDue').value=''
  const peers=[...r.pairs.values()].filter(p=>r.people.has(p.id)&&r.allowed.has(p.id))
  const sent=await Promise.allSettled(peers.map(p=>direct(r,p,{type:'homework',item:a})))
  notice(r,tr('Compito salvato · invii|Homework saved · sent|Homework don save · sent')+' '+sent.filter(x=>x.status==='fulfilled'&&x.value).length)
 }
 async function shareSchedule(r){
  if(!r.host||!r.ready)return
  const items=learning.sortSchedule(learning.read(localStorage,learning.keys.schedule)).slice(0,50)
  if(!items.length){notice(r,tr('Aggiungi lezioni nel dashboard prima di inviare.|Add lessons in the dashboard before sharing.|Add lessons for dashboard before sharing.'));return}
  const peers=[...r.pairs.values()].filter(p=>r.people.has(p.id)&&r.allowed.has(p.id))
  const sent=await Promise.allSettled(peers.map(p=>direct(r,p,{type:'schedule',items})))
  notice(r,tr('Orario inviato · studenti|Timetable sent · students|Class time sent · students')+' '+sent.filter(x=>x.status==='fulfilled'&&x.value).length)
 }
 function setupLearning(r,el){
  const dash=document.createElement('a');dash.href='classroom-dashboard.html?mode='+(r.host?'teacher':'student')+'&lang='+['it','en','pcm'][state.lang];dash.target='_blank';dash.rel='noopener';dash.className='rDashLink';dash.textContent=r.host?tr('Dashboard docente|Teacher dashboard|Teacher dashboard'):tr('Compiti e orario|Homework & timetable|Homework & timetable');$('#rClassTools').append(dash)
  if(r.host){const share=document.createElement('button');share.type='button';share.textContent=tr('Invia orario|Share timetable|Share timetable');share.onclick=()=>shareSchedule(r);$('#rClassTools').append(share)}
  const panel=document.createElement('section');panel.id='rLearning';panel.hidden=true;panel.setAttribute('aria-label',tr('Risposte individuali|Individual responses|Individual answers'))
  panel.innerHTML='<h3>'+(r.host?tr('Risposte in diretta|Live responses|Live answers'):tr('Rispondi al quiz|Answer the quiz|Answer the quiz'))+'</h3><p id="rPollState" role="status"></p>'+(r.host?
   '<div class="rTeacherTitle">'+tr('Risposta docente|Teacher answer|Teacher answer')+'</div><div class="rStudentAnswers" id="rTeacherAnswer"></div><div class="rLearningActions"><button type="button" class="avGold" id="rPollOpen">'+tr('Apri risposte|Open responses|Open answers')+'</button><button type="button" id="rPollClose">'+tr('Chiudi risposte|Close responses|Close answers')+'</button><button type="button" id="rSaveReport">'+tr('Salva risultati|Save results|Save results')+'</button></div><div id="rPollResults"></div><details id="rHomeworkForm"><summary>'+tr('Assegna compito da questa scheda|Assign homework from this set|Assign homework from this set')+'</summary><form id="rHwForm"><label>'+tr('Titolo|Title|Title')+'<input id="rHwTitle" maxlength="100" required></label><label>'+tr('Scadenza|Due date|Due date')+'<input id="rHwDue" type="date" required></label><button class="avGold" type="submit">'+tr('Assegna compito|Assign homework|Assign homework')+'</button></form></details>':
   '<div class="rStudentAnswers"><button type="button" class="rTrue" id="rPollTrue" aria-pressed="false"><span class="rChoiceLetter">V</span><span class="rChoiceLabel">'+esc(vf(true))+'</span></button><button type="button" class="rFalse" id="rPollFalse" aria-pressed="false"><span class="rChoiceLetter">F</span><span class="rChoiceLabel">'+esc(vf(false))+'</span></button></div>')
  el.append(panel)
  if(r.host){
   $('#rPollOpen').onclick=()=>{if(!r.ready||r.call.mode!=='quiz'||!session()||chosen(session(),r.idx))return;const p=currentPoll(r);if(p&&!p.open)p.open=true;sync(r)}
   $('#rPollClose').onclick=()=>{if(r.poll){r.poll.open=false;sync(r)}}
   $('#rSaveReport').onclick=()=>{attendance(r);notice(r,saveLearningReport(r)?tr('Risultati salvati nel dashboard|Results saved to dashboard|Results don save for dashboard'):tr('Nessun risultato da salvare o memoria piena|No results to save or storage full|No result or storage don full'))}
   $('#rHwForm').onsubmit=e=>assignmentSend(r,e)
  }else{
   $('#rPollTrue').onclick=()=>studentAnswer(r,true);$('#rPollFalse').onclick=()=>studentAnswer(r,false)
  }
  manageLearning(r)
 }
 function message(r,id,text,kind='',label=''){
  r.chat.push([label||r.people.get(id)?.name||'',text,kind]);if(r.chat.length>60)r.chat.shift()
  const log=$('#rLog')
  log.innerHTML=r.chat.map(([n,t,k])=>'<p'+(k==='private'?' class="rPrivate"':'')+'><b>'+esc(n)+'</b> '+(k==='private'?'<small>'+esc(tr('Privato|Private|Private'))+' · </small>':'')+esc(t)+'</p>').join('')
  log.scrollTop=log.scrollHeight
  if(!$('#rDetail').open){$('#rCount').classList.add('rUnread');if(id!==r.id)notice(r,r.people.get(id)?.name+' · '+(kind==='private'?tr('Messaggio privato|Private message|Private message'):tr('Nuovo messaggio|New chat message|New message')),false)}
 }

 function setupRecorder(r){
  let recorder=null,streams=[],parts=[],bytes=0,startTime=0,limitTimer=0,loading=false,stopRequested=false
  const supported=!!(navigator.mediaDevices?.getDisplayMedia&&window.MediaRecorder)
  const button=$('#rRecord'), voice=$('#rRecordVoice')
  const consent=document.createElement('section');consent.hidden=true;consent.className='rNet';consent.setAttribute('role','region');consent.setAttribute('aria-label',tr('Registrazione|Recording|Recording'))
  consent.innerHTML='<p>'+esc(tr('Registra solo il materiale didattico e, se selezionato, la tua voce. Non registrare immagini, nomi o voci degli studenti senza il loro consenso. Scegli una scheda o finestra senza dati personali. Il file si salva sul tuo dispositivo (fino a 45 minuti per registrazione).|Record teaching material and, if selected, your own voice. Do not record students’ images, names or voices without their consent. Choose a tab or window without personal data. The file is saved on your device (up to 45 minutes per recording).|Record lesson material and your own voice if you choose. No record student face, name or voice without consent. Choose tab or window without personal data. File go save for your device (up to 45 minutes each time).'))+'</p><div class="rClassTools"><button type="button" class="avGold">'+tr('Continua|Continue|Continue')+'</button><button type="button">'+tr('Annulla|Cancel|Cancel')+'</button></div>'
  button.parentElement.after(consent)
  const [proceed,cancel]=consent.querySelectorAll('button');cancel.onclick=()=>{consent.hidden=true;button.focus()};proceed.onclick=()=>{consent.hidden=true;begin()}
  button.disabled=!supported
  if(!supported)button.title=tr('Usa Chrome o Edge sul computer per registrare.|Use Chrome or Edge on your computer to record.|Use Chrome or Edge on computer to record.')
  const release=()=>{clearTimeout(limitTimer);for(const stream of streams)stream.getTracks().forEach(t=>t.stop());streams=[];document.documentElement.classList.remove('rRecording')}
  const beforeUnload=e=>{if(recorder&&recorder.state!=='inactive'){e.preventDefault();e.returnValue=''}}
  const stop=()=>{consent.hidden=true;stopRequested=true;if(recorder&&recorder.state!=='inactive'){button.disabled=true;try{recorder.stop()}catch{release()}}else if(!loading&&!recorder)release()}
  async function begin(){
   if(!supported||loading||recorder||room!==r)return
   loading=true;stopRequested=false;button.disabled=true;parts=[];bytes=0
   document.documentElement.classList.add('rRecording')
   try{
    const display=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:12,max:20}},audio:false})
    streams.push(display);display.getAudioTracks().forEach(t=>t.stop())
    if(stopRequested||room!==r)throw Error('cancel')
    let mic=null
    if(voice.checked){
     const own=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:true}})
     streams.push(own);mic=own.getAudioTracks()[0]||null
    }
    if(stopRequested||room!==r||!display.getVideoTracks().some(t=>t.readyState==='live'))throw Error('cancel')
    const stream=new MediaStream(tools.recordingTracks(display,mic))
    const mime=['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(x=>MediaRecorder.isTypeSupported?.(x))
    recorder=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:650000,audioBitsPerSecond:64000})
    recorder.ondataavailable=e=>{if(e.data.size){parts.push(e.data);bytes+=e.data.size;if(bytes>250*1024*1024)stop()}}
    recorder.onerror=()=>stop()
    recorder.onstop=()=>{
     const type=recorder.mimeType||parts[0]?.type||'video/webm',ext=type.includes('mp4')?'mp4':'webm'
     if(parts.length)downloadFile(new Blob(parts,{type}),'PRODRIVE-'+course+'-lesson-'+new Date(startTime).toISOString().replaceAll(':','-')+'.'+ext)
     parts=[];release();recorder=null;r.recording=false;window.removeEventListener('beforeunload',beforeUnload)
     if(room===r&&!r.ending){button.disabled=!supported;button.textContent=tr('Registra lezione|Record lesson|Record lesson');voice.disabled=false;manage(r);sync(r);notice(r,tr('Registrazione terminata. Controlla i download.|Recording stopped. Check Downloads.|Recording don stop. Check Downloads.'))}
    }
    display.getVideoTracks()[0].addEventListener('ended',stop,{once:true})
    startTime=Date.now();recorder.start(1000);r.recording=true
    window.addEventListener('beforeunload',beforeUnload)
    limitTimer=setTimeout(stop,45*60*1000)
    button.disabled=false;button.textContent=tr('Ferma e salva|Stop and save|Stop and save');voice.disabled=true
    manage(r);sync(r)
   }catch{release();recorder=null;if(room===r){button.disabled=!supported;notice(r,tr('Registrazione non avviata. Controlla le autorizzazioni e riprova.|Recording not started. Check permissions and try again.|Recording no start. Check permission and try again.'))}}
   finally{loading=false}
  }
  button.onclick=()=>{if(recorder&&recorder.state!=='inactive')stop();else if(supported&&!loading){consent.hidden=!consent.hidden;if(!consent.hidden)proceed.focus()}}
  return {stop}
 }
 function roster(r){
  if(!$('#vRoom'))return
  $('#rInvite').innerHTML=ic('share')+inviting();$('#rLeaveQuick').innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M2 12q10-9 20 0l-3 4-4-2v-3H9v3l-4 2z"/></svg> '+(r.host?tr('Termina lezione|End class|End class'):tr('Lascia la lezione|Leave class|Comot from class'))
  $('.rTop b').textContent=r.host?tr('Aula|Class|Class')+' '+licence()+' · '+Math.max(0,r.people.size-1)+'/'+MAX_STUDENTS+' '+tr('studenti|students|students'):r.view?tr('Segui|Following|You dey follow')+' · '+r.people.get(r.lead).name+' · '+tr('Solo visione|View only|Watch only'):tr('In gruppo|Joined|You don join')
  $('#rExit').textContent=r.host?tr('Termina lezione|End class|End class'):tr('Lascia la lezione|Leave class|Comot from class')
  $('#rNet').textContent=r.notice||''
   const relayLabel=$('#rTurnState');if(relayLabel){relayLabel.hidden=!turn?.grant(r.relayGrant);relayLabel.textContent=tr('Cloudflare TURN disponibile|Cloudflare TURN available|Cloudflare TURN available')}
  const list=[...r.people],count=list.length
  if(r.seen){
   const names=list.filter(([id])=>!r.seen.has(id)&&id!==r.id).map(([,p])=>p.name)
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
  $('#rList').innerHTML=list.slice(r.page*6,r.page*6+6).map(([id,p])=>'<span>'+(id===(r.host?r.id:r.lead)?'★ ':'')+esc(p.name)+'</span>').join('')
  $('#rPages').hidden=count<=6
  $('#rPg').textContent=(r.page+1)+' / '+Math.ceil(count/6)
  $('#rBack').disabled=!r.page;$('#rNext').disabled=(r.page+1)*6>=count
  r.call?.roster();manage(r)
 }
 function mount(old){
  const r=room
  if(!r.session)r.session=session()
  const changed=r.idx!==session().i
  if(changed)r.marks=[]
  r.idx=session().i
  const el=old||document.createElement('aside');el.id='vRoom';el.classList.toggle('rHost',r.host)
  $('.vSpace').before(el)
  if(!old){
   el.innerHTML='<div id="avPin"><div class="rTop"><button id="rClock"></button><b></b><button id="rVoice" type="button"></button><button id="rInvite"></button></div><div id="avPending"></div><div role="status" id="rArrival"></div><span id="rReading" role="status" hidden></span><p id="rNet" class="rNet" role="status"></p><div id="avActions"></div><div id="rClassTools" class="rClassTools"><button type="button" id="rRaise"></button><button type="button" id="rFocus" aria-pressed="false"></button><button type="button" id="rFull"></button></div><div id="rRecordingNotice" role="status" hidden>● '+tr('Registrazione lezione in corso|Lesson recording in progress|Lesson recording dey go on')+'</div><div id="rNotice" role="status" aria-live="polite"></div><small id="rTurnState" hidden></small></div><details id="rDetail"><summary id="rCount"></summary><div id="rBody"><div id="rList"></div><div id="rPages"><button id="rBack">←</button><span id="rPg"></span><button id="rNext">→</button></div><section id="rManage" hidden><div id="rHands"></div><div class="rManageRow"><select id="rStudentSelect" aria-label="'+tr('Scegli studente|Choose student|Choose student')+'"></select><button type="button" id="rRemove" class="avRed">'+tr('Rimuovi|Remove|Remove')+'</button></div><div class="rManageRow"><button type="button" id="rAttendance"></button><button type="button" id="rPreviousAttendance">'+tr('Ultime presenze|Previous attendance|Previous attendance')+'</button></div></section><div class="rButtons"><button id="rExit">'+tr('Esci|Leave|Comot')+'</button></div><p id="rStatus"></p><div id="rLog" aria-live="polite"></div><form id="rChat"><select id="rAudience" aria-label="'+tr('Destinatario|Recipient|Recipient')+'"></select><input maxlength="300" placeholder="Chat" aria-label="Chat" required><button aria-label="'+tr('Invia|Send|Send')+'">➤</button></form></div></details><div id="rLeaveDock" hidden><button id="rLeaveQuick" class="avRed"></button></div>'
   $('#rInvite').onclick=()=>showLink(r);$('#rInvite').hidden=!r.host;$('#rLeaveQuick').onclick=()=>{if(!r.host||confirm(tr('Terminare la lezione per tutti? Il link scadrà.|End the class for everyone? The invitation will expire.|End class for everybody? Link go expire.')))leave()}
   $('#rVoice').onclick=personalVoiceDialog;$('#rVoice').textContent=voiceTitle();
   $('#rExit').onclick=()=>{if(!r.host||confirm(tr('Terminare la lezione per tutti? Il link scadrà.|End the class for everyone? The invitation will expire.|End class for everybody? Link go expire.')))leave()}
   $('#rManage').hidden=!r.host
   $('#rFocus').textContent=tr('Nascondi video|Hide videos|Hide videos')
   $('#rFocus').onclick=()=>{const hide=el.classList.toggle('rHideFaces');$('#rFocus').setAttribute('aria-pressed',String(hide));$('#rFocus').textContent=hide?tr('Mostra video|Show videos|Show videos'):tr('Nascondi video|Hide videos|Hide videos')}
   $('#rFull').textContent=tr('Schermo intero|Full screen|Full screen')
   $('#rFull').hidden=!r.host||!document.documentElement.requestFullscreen
   $('#rFull').onclick=()=>{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notice(r,tr('Schermo intero non disponibile|Full screen unavailable|Full screen unavailable')))}
   $('#rRaise').onclick=async()=>{if(r.host||!r.ready||!r.direct)return;r.raised=!r.raised;manage(r);try{if(!await direct(r,r.direct,{type:'hand',up:r.raised}))throw Error('offline')}catch{r.raised=!r.raised;manage(r)}}
   $('#rStudentSelect').onchange=()=>manage(r)
   $('#rRemove').onclick=()=>removeStudent(r)
   $('#rAttendance').onclick=()=>{const a=attendance(r);if(a)exportAttendance(a.report(),r.opened)}
   $('#rPreviousAttendance').onclick=()=>{const a=priorAttendance();if(a)exportAttendance(a.rows,a.opened)}
   if(r.host){
    const controls=document.createElement('div');controls.id='rRecordControls';controls.className='rClassTools'
    controls.innerHTML='<button type="button" id="rRecord">'+tr('Registra lezione|Record lesson|Record lesson')+'</button><label><input id="rRecordVoice" type="checkbox"> '+tr('La mia voce|My voice|My voice')+'</label>'
    $('#rClassTools').after(controls);r.recorder=setupRecorder(r)
   }
   const clock=$('#rClock'),tick=()=>{
    const seconds=Math.max(0,Math.floor((Date.now()-r.opened)/1000))
    clock.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
   }
   tick();r.clock=setInterval(tick,1000)
   clock.title=r.host?tr('Torna alla chiamata|Return to call|Go back to call'):tr('Vai al gruppo|Show class|Show class')
   clock.onclick=()=>{
    if(r.host&&r.call.mode==='quiz')r.call.discuss()
    else if(r.call.mode==='quiz'){$('#rDetail').open=true;$('#rDetail').scrollIntoView({block:'center'})}
    else {$('#rDetail').open=false;window.scrollTo(0,0)}
   }

   r.call=window.createClassCall(r,{send:async(m,pub)=>{
    const msg={...m,type:'av'}
    if(!pub)return send(r,{...msg,pub:r.pub})
    const peer=await pair(r,pub,true)
    if((m.op==='preview'||m.op==='castFrame')&&(r.socket?.bufferedAmount>32000||!r.ready))return
    if(room===r&&peer&&peer.id===m.to&&r.people.has(peer.id)&&r.call.connected&&(!['castFrame','preview'].includes(m.op)||r.people.size<=4))
     await post(r,peer.key,msg,{mode:'media',from:r.pub,to:peer.id,sender:r.id})
   },sync:()=>sync(r),leave})
   setupLearning(r,el)
   // Keep the five controls outside the video stage so they remain available without video.
   el.append($('#avBar'))
   // Teacher email requests are only mounted in the teacher's own classroom.
   $('#avStage').after($('#avPending'))
   $('#rCount').onclick=()=>$('#rCount').classList.remove('rUnread')
   $('#rSendInvite').onclick=()=>shareLink(shortLink(r),r)
   $('#rBack').onclick=()=>{r.page--;roster(r)}
   $('#rNext').onclick=()=>{r.page++;roster(r)}
   $('#rChat').onsubmit=async e=>{
    e.preventDefault();const input=$('#rChat input'),text=input.value.trim(),to=$('#rAudience').value
    if(!text||!r.ready)return
    if(to==='all'){message(r,r.id,text);send(r,{type:'say',text});input.value='';return}
    const peer=r.host?participant(r,to):r.direct
    if(!peer||!r.people.has(peer.id)||r.host&&!r.allowed.has(peer.id))return notice(r,tr('Destinatario non disponibile|Recipient unavailable|Recipient no dey available'))
    input.value=''
    try{if(!await direct(r,peer,{type:'private',text}))throw Error('offline');if(room===r)message(r,r.id,text,'private',tr('A|To|To')+' '+r.people.get(peer.id)?.name)}catch{input.value=text;notice(r,tr('Invio non riuscito|Message not sent|Message no send'))}
   }
  }
  // Move only the teacher's original quiz answer buttons into the sidebar;
  // student responses use the existing private, independently acknowledged poll.
  const teacherAnswers=$('#rTeacherAnswer')
  if(teacherAnswers)teacherAnswers.replaceChildren()
  for(const button of document.querySelectorAll('.vWork .vChoices .vPick')){
   if(r.host&&teacherAnswers){
    const yes=button.dataset.act==='yes';button.classList.remove('vPick');button.classList.add(yes?'rTrue':'rFalse','rTeacherChoice')
    button.innerHTML='<span class="rChoiceLetter">'+(yes?'V':'F')+'</span><span class="rChoiceLabel">'+esc(vf(yes))+'</span>'
    teacherAnswers.append(button)
   }else button.hidden=true
  }
  for(const arrow of document.querySelectorAll('.vWork .vChoices .vArrow')){const caption=document.createElement('span');caption.className='rNavLabel';caption.textContent=arrow.getAttribute('aria-label')||arrow.title||'';arrow.append(caption)}
  const speaker=$('#read'),focus=$('.vFocus')
  if(speaker&&focus){speaker.classList.add('rQuestionSpeaker');focus.append(speaker)}
  roster(r);alerts(r)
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
  },start,mount,inkChange,inkPreview,changed,newSet,leave,
  personal(s){const r=room;if(!r?.solo)return r?.prefs?{...s,...r.prefs}:s;const sessions={...s.sessions};if(r.solo.hadShared)sessions.shared=r.solo.shared;else delete sessions.shared;return {...s,...r.prefs,last:r.solo.last,sessions}},
  get view(){return room?.started&&!room.host?room.view:null},
  get revealed(){return !!this.view&&chosen(this.view,session().i)},
  get active(){return !!room?.started},get follow(){return room?.started&&!room.host},
  check(){if(room?.started&&(page!=='quiz'||room.session&&room.session!==session())){const r=room;if(!r.host&&r.ready&&r.direct)direct(r,r.direct,{type:'depart'}).catch(()=>{});stop();return false}return true}}
})()

