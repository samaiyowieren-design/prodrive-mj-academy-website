'use strict';
// Call state lives across quiz renders. Only the presenter changes what the room sees.
window.createClassCall=function(r,{send,sync,leave,expandPanel=()=>{},configureRelay=()=>{}}){
 const host=r.host, me=r.id, lead=host?me:r.lead, roomEl=$('#vRoom')
 const local=[null,null,null,null], peers=new Map(), remote=new Map()
 let presenter=lead, permission=null, shareRequest=null, requested=false
 let mode=r.firstCall?'call':'quiz',paused=null,connected=!!r.audioVideo,dead=false,revision=Date.now()*1000,videoPage=0,epoch=0,lastTag=0
 const waitingOffers=new Map(), earlyIce=new Map(), requesting=new Set(), mediaFailures=new Map(), retryAfter=new Map(), restartAt=new Map(), latestOffer=new Map(), failedAudio=new Set(), scheduledRetries=new Map()
 // A production deployment may provide short-lived TURN credentials with the public configuration.
 const iceServers=()=>[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302','stun:stun.cloudflare.com:3478']},...(Array.isArray(r.iceServers)?r.iceServers:[]),...(Array.isArray(window.PRODRIVE_ICE_SERVERS)?window.PRODRIVE_ICE_SERVERS:[]),...(window.ProdriveTurn?.iceServers(r.relayGrant)||[])]
 const hasRelay=()=>iceServers().some(server=>[server.urls].flat().some(url=>/^turns?:/i.test(url))&&typeof server.username==='string'&&server.username&&typeof server.credential==='string'&&server.credential)
 let audioBlocked=false,serial=-1,reading=null,pending=null,retryTimer,unlockTimer,speechKey='',lastRoster='',checkController=null,lastCheck=null
 const el=id=>roomEl.querySelector('#'+id)
 const icon=(name,off=false)=>{
  const d={
   mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8',
   video:'M2 5h13v14H2zM15 10l7-4v12l-7-4',
   people:'M2 20v-1a7 5 0 0 1 14 0v1zM13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q6 3 0 7m1 4q4 1 4 5',
   chat:'M3 3h18v14H9l-6 5zM7 8h10M7 12h6',
   end:'M2 12q10-9 20 0l-3 4-4-2v-3H9v3l-4 2z',
   screen:'M2 3h20v15H2zM8 21h8M12 14V7m-4 4 4-4 4 4',
   quiz:'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v15'
  }
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+d[name]+(off?' M2 2L22 22':'')+'"/></svg>'
 }
 el('avActions').innerHTML='<span id="avSound"></span><button id="avDiscuss" class="avGold"></button>'
 roomEl.insertAdjacentHTML('beforeend',`
  <div id="avMsg" role="status"></div><button id="avRetry" class="avAudioUnlock" hidden></button><div id="avAudioSinks" aria-hidden="true"></div><details id="avConnection"><summary id="avConnStatus"></summary><div id="avConnPanel"><p id="avRelayStatus"></p><button id="avReconnect" type="button"></button><button id="avRelaySettings" type="button" ${host?'':'hidden'}></button><button id="avCheck" type="button"></button><div id="avCheckResult" role="status" aria-live="polite" hidden></div></div></details><div id="avPermission" role="status" hidden><span></span><button id="avApprove" class="avGold"></button><button id="avDecline"></button></div>
  <section id="avStage" hidden>
   <div id="avWelcome" hidden><strong></strong><p></p><button class="avGold" id="rSendInvite"></button></div><div id="avHeading"><strong></strong><button id="avStop" class="avRed"></button></div>
   <div id="avDisplay"><div id="avSharePane" hidden><video id="avCast" autoplay muted playsinline></video><span></span></div>
    <div id="avFaces"><div id="avGrid"></div><div id="avPages"><button id="avPrev">‹</button><b></b><button id="avNext">›</button></div></div>
   </div>
   <div id="avModes"><button id="avQuiz" class="avGold"></button><button id="avShare"></button></div>
  </section>
  <div id="avBar" role="toolbar"><button id="avMic"></button><button id="avCam"></button><button id="avPeople"></button><button id="avChat"></button><button id="avEnd" class="avRed"></button></div>`)
 function label(id,name,text,off=false){
  const b=el(id);b.title=text;b.setAttribute('aria-label',text)
  b.innerHTML=icon(name,off)
 }
 const info=text=>{if(!dead)el('avMsg').textContent=text}
 const peerUp=p=>!!p&&['connected','completed'].includes(p.pc.iceConnectionState)
 function connectionStatus(){
  if(dead)return
  const ids=[...remote.keys()].filter(needed),up=ids.filter(id=>peerUp(peers.get(id))).length
  const label=navigator.onLine===false?tr('rete assente|offline|network no dey'):!connected?tr('non disponibile|unavailable|no available'):!r.ready?tr('riconnessione|reconnecting|dey reconnect'):!ids.length?tr('pronto|ready|ready'):up===ids.length?up+'/'+ids.length+' '+tr('connessi|connected|connected'):up+'/'+ids.length+' '+tr('in connessione|connecting|dey connect')
  el('avConnStatus').textContent=tr('Audio/video|Audio/video|Audio/video')+' · '+label
  el('avRelayStatus').textContent=hasRelay()?tr('Relay disponibile (usato se necessario).|Relay available (used if needed).|Relay available if needed.')+(r.relayGuestFailure?' '+tr('Uno studente usa la connessione diretta.|A student may be using a direct connection.|One student fit use direct connection.'):''):tr('Connessione diretta · relay non configurato.|Direct connection · relay not configured.|Direct connection · relay no configured.')
  el('avReconnect').textContent=tr('Riconnetti audio/video|Reconnect audio/video|Reconnect audio/video');el('avReconnect').disabled=!connected||!r.ready||navigator.onLine===false
  el('avRelaySettings').textContent=tr('Configura relay (docente)|Configure relay (teacher)|Configure relay (teacher)');el('avRelaySettings').disabled=!r.ready
  el('avCheck').textContent=checkController?tr('Verifica in corso…|Checking…|Dey check…'):tr('Verifica connessione|Check connection|Check connection');el('avCheck').disabled=!!checkController||navigator.onLine===false
  renderCheck()
 }
 // The report samples actual RTP byte counters and tests a separate constant-data
 // WebRTC loopback. It never requests mic/camera or disrupts the live lesson.
 function renderCheck(){
  const output=el('avCheckResult')
  output.hidden=!checkController&&!lastCheck
  if(output.hidden)return
  const lines=[]
  if(checkController)lines.push(tr('Controllo del browser e della rete…|Checking browser and network…|Dey check browser and network…'))
  else{
   const {localTest,relayTest,traffic:t}=lastCheck
   const words=status=>status==='passed'?tr('riuscito|passed|pass'):status==='not-configured'?tr('non configurato|not configured|no configured'):status==='unsupported'?tr('non supportato|not supported|no support'):status==='cancelled'?tr('annullato|cancelled|cancel'):tr('non riuscito|not passed|no pass')
   lines.push(tr('Test interno WebRTC|Local WebRTC test|Local WebRTC test')+' · '+words(localTest))
   lines.push(tr('Test relay TURN|TURN relay test|TURN relay test')+' · '+words(relayTest))
   if(t.linked){
    lines.push(tr('Collegamenti verificati|Connections sampled|Connections we check')+' · '+t.sampled+'/'+t.linked)
    if(t.sampled){
     lines.push(tr('Collegamenti via relay|Connections using relay|Connections wey use relay')+' · '+t.relay)
     lines.push(tr('Audio: invio|Audio: sending|Audio: send')+' '+t.audioTx+' · '+tr('ricezione|receiving|receive')+' '+t.audioRx)
     lines.push(tr('Video: invio|Video: sending|Video: send')+' '+t.videoTx+' · '+tr('ricezione|receiving|receive')+' '+t.videoRx)
     if(!t.audioTx&&!t.audioRx&&!t.videoTx&&!t.videoRx)lines.push(tr('Nessun flusso rilevato: attiva microfono o camera e riprova.|No media detected: turn on your microphone or camera and try again.|No media show: open mic or camera and try again.'))
    }
   }else lines.push(tr('Nessun collegamento audio/video attivo. Prova con un altro dispositivo.|No active media connection. Test with another device.|No active audio/video connection. Try with another device.'))
   lines.push(tr('Il test interno non garantisce il collegamento tra reti diverse.|The local test does not guarantee connection across different networks.|Local test no guarantee connection for different networks.'))
  }
  const value=lines.join('\n')
  if(output.textContent!==value)output.textContent=value
 }
 async function runCheck(){
  if(dead||checkController||typeof AbortController!=='function')return
  const engine=window.ProdriveMediaCheck
  if(!engine){lastCheck={localTest:'unsupported',relayTest:'unsupported',traffic:{linked:0}};renderCheck();return}
  const controller=checkController=new AbortController(),signal=controller.signal
  lastCheck=null;connectionStatus()
  try{
   const servers=iceServers(),entries=[...peers].map(([id,p])=>[id,p.pc])
   const [localTest,relayTest,traffic]=await Promise.all([engine.loopback({signal}),engine.loopback({servers,relay:true,signal,timeout:12000}),engine.traffic(entries,{signal})])
   if(!dead&&!signal.aborted)lastCheck={localTest,relayTest,traffic}
  }catch{if(!dead&&!signal.aborted)lastCheck={localTest:'failed',relayTest:hasRelay()?'failed':'not-configured',traffic:{linked:0}}}
  finally{if(checkController===controller){checkController=null;if(!dead)connectionStatus()}}
 }
 el('avCheck').onclick=runCheck
 function mediaMissing(id,p){
  const other=remote.get(id);if(!other||!p)return true
  const expected=[other.mic,other.cam&&visible().includes(id),(id===presenter||id===permission)&&other.share,(id===presenter||id===permission)&&other.screenAudio]
  return expected.some((on,i)=>on&&(!p.tracks[i]||p.tracks[i].muted||p.tracks[i].readyState==='ended'))
 }
 function reconnectMedia(manual=false){
  if(dead||!connected||!r.ready)return
  const ids=[...remote.keys()].filter(needed)
  for(const id of ids){
   const p=peers.get(id);if(peerUp(p)&&(!manual||!mediaMissing(id,p)))continue
   clearTimeout(scheduledRetries.get(id));scheduledRetries.delete(id)
   if(p)close(id);earlyIce.delete(id);waitingOffers.delete(id);retryAfter.delete(id)
   if(hasRelay())mediaFailures.set(id,Math.max(1,mediaFailures.get(id)||0))
   if(me>id&&remote.get(id)?.pub)send({op:'restartMedia',to:id,tag:p?.tag||0},remote.get(id).pub).catch(()=>{})
   else refresh(id)
  }
  announce();paint();connectionStatus()
 }
 el('avReconnect').onclick=()=>{unlock();reconnectMedia(true)}
 el('avRelaySettings').onclick=()=>{if(host)configureRelay()};
 function labels(){
  const show=mode==='screen',quiz=mode==='quiz',watching=!host&&(quiz||show&&presenter!==me)
  roomEl.closest('.vStudio')?.classList.toggle('vCalling',!quiz)
  roomEl.classList.toggle('avQuizMode',quiz)
  el('avStage').hidden=quiz&&(!local[1]&&![...remote.values()].some(p=>p.on&&p.cam));el('avActions').hidden=!quiz||watching
  roomEl.classList.toggle('avWatching',watching);el('avPeople').hidden=el('avChat').hidden=false;el('rDetail').hidden=false
  const allowed=host||permission===me
  const sharingText=allowed?tr('Condividi schermo|Share screen|Share screen'):requested?tr('Richiesta inviata|Request sent|Request don go'):tr('Chiedi di condividere|Request to share|Ask to share')
  el('avPermission').hidden=!host||!shareRequest
  el('avPermission').querySelector('span').textContent=shareRequest&&r.people.has(shareRequest)?r.people.get(shareRequest).name+' · '+tr('Vuole condividere lo schermo|Wants to share their screen|Wan share screen'):''
  el('avApprove').textContent=tr('Consenti|Allow|Allow')
  el('avDecline').textContent=tr('Rifiuta|Decline|Decline')
  el('avWelcome').hidden=!host||quiz||show||r.people.size>1
  el('avWelcome').querySelector('strong').textContent=tr('Sei il primo in aula|You’re the first one here|Na you first enter')
  el('avWelcome').querySelector('p').textContent=tr('Invia il link su WhatsApp. Torna qui per accettare gli studenti.|Send the link on WhatsApp. Return here to admit students.|Send link for WhatsApp. Come back here to accept students.')
  el('rSendInvite').innerHTML=ic('share')+tr('Condividi invito|Share invite|Share invite')
  el('avSound').innerHTML=ic('sound')+tr('Audio per tutti|Audio for everyone|Audio for everybody')
  el('avDiscuss').hidden=!host
  el('avDiscuss').innerHTML=icon('video')+tr('Torna alla videochiamata|Return to video call|Go back to video call')
  el('avHeading').querySelector('strong').textContent=show?presenter===me?tr('Stai condividendo lo schermo|You are sharing your screen|You dey share your screen'):(tr('Schermo condiviso|Shared screen|Shared screen')+' · '+(r.people.get(presenter)?.name||'')):tr('Videochiamata|Video call|Video call')
  el('avStop').hidden=(!host&&presenter!==me)||!show;el('avStop').textContent=tr('Interrompi condivisione|Stop sharing|Stop sharing')
  el('avSharePane').hidden=!show;el('avDisplay').classList.toggle('avSharing',show)
  el('avModes').hidden=watching||(!host&&(!connected||show));el('avQuiz').hidden=!host;el('avQuiz').innerHTML=icon('quiz')+(r.firstCall?tr('Condividi quiz|Share quiz|Share quiz'):tr('Riprendi quiz|Resume quiz|Continue quiz'))
  el('avShare').hidden=show;el('avShare').disabled=requested;el('avShare').innerHTML=icon('screen')+sharingText
  for(const id of ['avMic']){
   label(id,'mic',local[0]?tr('Disattiva microfono|Mute|Mute'):tr('Attiva microfono|Unmute|Open mic'),!local[0])
   el(id).setAttribute('aria-pressed',String(!!local[0]))
  }
  for(const id of ['avCam']){label(id,'video',local[1]?tr('Spegni videocamera|Stop video|Stop video'):tr('Accendi videocamera|Start video|Start video'),!local[1]);el(id).setAttribute('aria-pressed',String(!!local[1]))}
  label('avPeople','people',tr('Partecipanti|People|People'));label('avChat','chat','Chat')
  const endText=host?tr('Termina lezione|End class|End class'):tr('Lascia la lezione|Leave class|Comot from class')
  label('avEnd','end',endText)
  for(const [id,caption] of [['avMic',tr('Mic|Mic|Mic')],['avCam',tr('Camera|Camera|Camera')],['avPeople',tr('Partecipanti|People|People')],['avChat','Chat'],['avEnd',host?tr('Termina|End|End'):tr('Esci|Leave|Comot')]])el(id).insertAdjacentHTML('beforeend','<span>'+esc(caption)+'</span>')
  el('avRetry').textContent=tr('Tocca per attivare audio|Tap to enable sound|Tap to hear sound');el('avRetry').title=tr('Attiva audio|Enable audio|Allow sound');el('avRetry').setAttribute('aria-label',el('avRetry').title)
  for(const id of ['avMic','avCam'])el(id).disabled=!connected
  r.refreshVotes?.()
 }
 // A serial represents a deliberate play or stop. Heartbeats never replay a completed reading.
 function cancelRead(){
  clearTimeout(unlockTimer);clearTimeout(retryTimer)
  pending=null;el('avRetry').hidden=!audioBlocked;document.querySelector('.avUnlock')?.remove()
  if(reading){reading=null;window.prodriveReader?.cancel()}
 }
 function blocked(){
  if(!pending||dead)return
  el('avRetry').hidden=false

 }
 function play(){
  if(!pending||dead)return
  const job=pending
  try{
   const voice=selectedVoice(localVoices().filter(v=>!v.wave));
   if(!voice?.buffered&&(!window.speechSynthesis||!window.SpeechSynthesisUtterance)){
    info(tr('Lettura non disponibile. Prova un altro browser.|Reading unavailable. Try another browser.|Try another browser for reading.'));return
   }
   const a=reading={job};
   if(!voice?.buffered)unlockTimer=setTimeout(blocked,8500);
   window.prodriveReader.play({text:job.text,voice,lang:voice?.lang||(state.lang?'en-GB':'it-IT'),rate:voicePref().id?voicePref().rate:job.rate,
    onStart(){if(reading===a){pending=null;clearTimeout(unlockTimer);el('avRetry').hidden=!audioBlocked;document.querySelector('.avUnlock')?.remove()}},
    onEnd(){if(reading===a){reading=pending=null;clearTimeout(unlockTimer)}},
    onError(){if(reading===a){reading=null;pending=job;blocked()}}
   });
  }catch{reading=null;blocked()}
 }
 function unlock(){
  failedAudio.clear();audioBlocked=false
  el('avRetry').hidden=!audioBlocked;document.querySelector('.avUnlock')?.remove()
  if(pending){
   if(reading){reading=null;window.prodriveReader?.cancel()}
   clearTimeout(unlockTimer);play()
  }
  for(const p of peers.values())if(p.audio.srcObject||p.screenAudio.srcObject)hear(p)
  for(const v of roomEl.querySelectorAll('video'))if(v.srcObject)v.play().catch(()=>{})
 }
 el('avRetry').onclick=unlock
 function follow(m){
  if(host||dead)return
  const next=['screen','call'].includes(m.mode)?m.mode:'quiz'
  const nextPresenter=next==='screen'&&r.people.has(m.presenter)?m.presenter:lead
  if(presenter!==nextPresenter){presenter=nextPresenter}
  const priorPermission=permission
  permission=r.people.has(m.permission)?m.permission:null
  if(permission===me&&priorPermission!==me){requested=false;info(tr('Puoi condividere: tocca Condividi schermo.|You may share: tap Share screen.|You fit share: press Share screen.'))}
  if(next!==mode)switchMode(next)
  if(local[2]&&presenter!==me&&permission!==me){stop(2);publish()}
  labels();paint()
  const job=m.speech,key=[r.ids[r.idx],state.lang,mode].join('/')
  if(speechKey!==key){cancelRead();speechKey=key}
  if(!job||!Number.isSafeInteger(job.serial)||job.serial<=serial)return
  serial=job.serial;cancelRead()
  if(mode!=='quiz'||!m.view?.reading||job.index!==r.idx||!['read','whyRead'].includes(job.id))return
  const text=getQ()[job.id==='whyRead'?'e':'q'][state.lang]
  if(!text)return
  pending={text,rate:Number.isFinite(job.rate)?Math.min(1.6,Math.max(.5,job.rate)):1}
  retryTimer=setTimeout(cancelRead,210000)
  play()
 }
 function stop(i){
  const t=local[i];local[i]=null
  if(t){t.onended=null;t.stop()}
  if(i===2)stop(3)
 }
 function switchMode(next){
  if(dead||mode===next)return
  if(pop.open)pop.close()
  if(mode==='quiz'){
   if(host){stopAudio();paused=studyUI.capture();r.speech=null}
   cancelRead()
  }
  epoch++;if(next!=='screen')stop(2);if(next!=='screen'&&host){presenter=lead;permission=null}
  if(next==='quiz'){paused=null;r.firstCall=false}
  mode=next;el('rDetail').open=false;info('');labels()
  window.scrollTo(0,0)
  if(next==='quiz'&&host)$('#vNumbers')?.realign?.()
  if(host)sync()
  publish()
 }
 const discuss=()=>{if(host)switchMode('call')}
 function finishShare(){
  stop(2)
  if(host){permission=null;presenter=lead;switchMode('call')}
  else {const pub=remote.get(lead)?.pub;if(pub)send({op:'shareStop',to:lead},pub).catch(()=>{});publish()}
  labels();paint()
 }
 el('avDiscuss').onclick=discuss
 el('avStop').onclick=finishShare
 el('avApprove').onclick=()=>{
  if(!host||!shareRequest||mode==='screen')return
  permission=shareRequest;shareRequest=null;sync();labels()
 }
 el('avDecline').onclick=()=>{
  if(!host||!shareRequest)return
  const id=shareRequest;shareRequest=null
  const pub=remote.get(id)?.pub;if(pub)send({op:'shareDenied',to:id},pub).catch(()=>{})
  labels()
 }
 el('avQuiz').onclick=()=>{if(host)switchMode('quiz')}
 el('avEnd').onclick=el('rExit').onclick=()=>{
  if(confirm(host?tr('Terminare il gruppo per tutti?|End the group for everyone?|End group for everybody?'):tr('Vuoi lasciare la lezione?|Leave this class?|You wan comot for class?')))leave()
 }
 el('avChat').onclick=el('avPeople').onclick=e=>{
  expandPanel();el('rDetail').open=true;el('rCount').classList.remove('rUnread');el('avChat').classList.remove('rUnread');el('rChatToast').hidden=true
  if(e.currentTarget===el('avChat'))el('rChat').querySelector('input').focus()
  else el('rDetail').scrollIntoView({block:'center'})
 }
 async function toggle(i){
  if(!connected||dead||requesting.has(i)||i===2&&!host&&permission!==me)return
  unlock();if(local[i]){stop(i);labels();publish();return}
  const version=epoch
  requesting.add(i)
  info('')
  try{
   const devices=navigator.mediaDevices
   const stream=i===2?await devices.getDisplayMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}},audio:true}):
    await devices.getUserMedia(i?{video:{width:{ideal:640},height:{ideal:360},frameRate:{ideal:20,max:24}},audio:false}:{audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:{ideal:1}},video:false})
   if(dead||!connected||i===2&&version!==epoch||local[i]){stream.getTracks().forEach(t=>t.stop());return}
   const track=local[i]=i===0?stream.getAudioTracks()[0]:stream.getVideoTracks()[0]
   if(!track){stream.getTracks().forEach(t=>t.stop());local[i]=null;throw Error('Missing media track')}
   if(i===2){
    try{track.contentHint='detail'}catch{}
    local[3]=stream.getAudioTracks()[0]||null
    if(local[3])local[3].onended=()=>{stop(3);publish()}
   }
   track.onended=()=>{if(local[i]!==track)return;if(i===2)finishShare();else {stop(i);labels();publish()}}
   if(i===2){
    if(host){permission=null;presenter=me;switchMode('screen')}
    else {
     const pub=remote.get(lead)?.pub
     if(!pub||permission!==me){stop(2);return}
     send({op:'shareStart',to:lead},pub).catch(()=>{stop(2);labels();paint()})
     setTimeout(()=>{if(!dead&&local[2]===track&&presenter!==me){stop(2);publish();info(tr('Condivisione non avviata. Riprova.|Sharing did not start. Try again.|Share no start. Try again.'))}},12000)
     publish()
    }
   }else {labels();publish()}
  }catch{
   if(!dead&&epoch===version)info(i===2?tr('Condivisione annullata o non disponibile. Riprendi il quiz o usa un computer.|Sharing cancelled or unavailable. Resume the quiz or use a computer.|Screen no share. Continue quiz or use computer.'):tr('Controlla i permessi di microfono e videocamera.|Check microphone and camera permissions.|Check mic and camera permission.'))
  }finally{requesting.delete(i)}
 }
 el('avMic').onclick=()=>toggle(0)
 el('avCam').onclick=()=>toggle(1)
 el('avShare').onclick=()=>{
  if(!navigator.mediaDevices?.getDisplayMedia)return info(tr('Per condividere lo schermo usa un computer. Qui puoi condividere il quiz.|Use a computer to share a screen. You can still present the quiz here.|Use computer to share screen. You fit share quiz here.'))
  if(!connected||!host&&mode==='quiz'||mode==='screen')return
  if(!host&&permission!==me){
   const pub=remote.get(lead)?.pub
   if(!pub)return info(tr('Attendi la connessione con chi ha creato il gruppo.|Wait for the host connection.|Wait make host connect.'))
   requested=true;labels()
   send({op:'shareRequest',to:lead},pub).catch(()=>{requested=false;labels()})
   setTimeout(()=>{if(requested&&!dead){requested=false;labels()}},30000)
   return
  }
  toggle(2)
 }
 function visible(){return [...r.people.keys()].slice(videoPage*6,videoPage*6+6)}
 function attach(video,track){
  if((video.srcObject?.getTracks()[0]||null)===(track||null))return
  video.srcObject=track?new MediaStream([track]):null
  if(track){video.muted=true;video.playsInline=true;video.play().catch(()=>{
   if(!dead&&video.isConnected&&video.srcObject?.getTracks()[0]===track)el('avRetry').hidden=false
  })}
 }
 function paint(){
  if(dead)return
  const screen=mode==='screen'&&(presenter===me?local[2]:remote.get(presenter)?.share&&peers.get(presenter)?.tracks[2])
  attach(el('avCast'),screen)
  el('avSharePane').querySelector('span').textContent=screen&&!screen.muted?'':tr('Connessione allo schermo…|Waiting for live screen…|Dey wait for live screen…')
  const grid=el('avGrid'),ids=visible()
  while(grid.children.length>ids.length)grid.lastChild.remove()
  ids.forEach((id,i)=>{
   let tile=grid.children[i]
   if(!tile){
    tile=document.createElement('div')
    tile.innerHTML='<i></i><video autoplay muted playsinline></video><span></span><b></b><small hidden></small>'
    grid.append(tile)
   }
   const name=r.people.get(id).name
   const other=remote.get(id),mine=id===me
   const track=mine?local[1]:other?.on&&other.cam&&peers.get(id)?.tracks[1]
   tile.querySelector('i').textContent=Array.from(name)[0].toUpperCase()
   tile.querySelector('span').textContent=(id===lead?'★ ':'')+name
   tile.querySelector('b').innerHTML=icon('mic',mine?!local[0]:!other?.mic)
   const v=tile.querySelector('video')
   v.hidden=!track||track.muted
   attach(v,track)
   if(!v.hidden&&v.paused)v.play().catch(()=>{})
   const badge=tile.querySelector('small')
   badge.hidden=mine||!other?.cam||!!track&&!track.muted
   badge.textContent=tr('Connessione video…|Connecting video…|Dey connect video…')
  })
  el('avPages').hidden=r.people.size<=6
  el('avPrev').setAttribute('aria-label',tr('Pagina precedente|Previous page|Last page'))
  el('avNext').setAttribute('aria-label',tr('Pagina successiva|Next page|Next page'))
  el('avPrev').disabled=!videoPage;el('avNext').disabled=(videoPage+1)*6>=r.people.size
  el('avPages').querySelector('b').textContent=(videoPage+1)+' / '+Math.ceil(r.people.size/6)
  connectionStatus()
 }
 el('avPrev').onclick=()=>{if(videoPage>0){videoPage--;publish()}}
 el('avNext').onclick=()=>{if((videoPage+1)*6<r.people.size){videoPage++;publish()}}
 function roster(){
  if(dead)return
  const key=[...r.people.keys()].join()
  for(const id of remote.keys())if(!r.people.has(id)){close(id);remote.delete(id);waitingOffers.delete(id);earlyIce.delete(id);mediaFailures.delete(id);retryAfter.delete(id);restartAt.delete(id);latestOffer.delete(id);clearTimeout(scheduledRetries.get(id));scheduledRetries.delete(id)}
  if(host&&shareRequest&&!r.people.has(shareRequest))shareRequest=null
  if(host&&permission&&!r.people.has(permission))permission=null
  if(host&&mode==='screen'&&!r.people.has(presenter)){presenter=lead;switchMode('call')}
  videoPage=Math.max(0,Math.min(videoPage,Math.ceil(r.people.size/6)-1))
  labels();paint()
  if(key!==lastRoster){lastRoster=key;if(connected)publish()}
 }
 function announce(){
  if(dead||!r.ready)return
  send({op:'state',rev:++revision,on:connected,mic:!!local[0],cam:!!local[1],share:!!local[2],screenAudio:!!local[3],visible:visible()}).catch(()=>{})
 }
 function publish(){
  if(dead)return
  paint()
  if(!connected)return
  announce()
  for(const id of remote.keys())refresh(id)
 }
 function soundState(){audioBlocked=failedAudio.size>0;if(!dead)el('avRetry').hidden=!audioBlocked&&!pending}
 function hear(p){
  for(const a of [p.audio,p.screenAudio])if(a.srcObject&&a.paused&&!a.pdPlaying){
   a.pdPlaying=true;const source=a.srcObject
   let playback;try{playback=a.play()}catch(e){playback=Promise.reject(e)}
   Promise.resolve(playback).then(()=>{if(peers.get(p.id)===p&&a.srcObject===source){failedAudio.delete(a);soundState()}}).catch(()=>{if(!dead&&peers.get(p.id)===p&&a.srcObject===source){failedAudio.add(a);soundState()}}).finally(()=>{a.pdPlaying=false})
  }
 }
 function close(id){
  const p=peers.get(id)
  if(!p)return
  peers.delete(id);clearTimeout(p.timer);clearTimeout(p.resendTimer)
  for(const a of [p.audio,p.screenAudio]){failedAudio.delete(a);a.srcObject=null;a.remove()}
  soundState();p.pc.close()
 }
 function fail(p){
  if(dead||peers.get(p.id)!==p)return
  close(p.id);paint()
  if(!needed(p.id))return
  const attempts=(mediaFailures.get(p.id)||0)+1
  mediaFailures.set(p.id,attempts)
  const wait=Math.min(12000,1800*2**Math.min(3,attempts-1))
  retryAfter.set(p.id,Date.now()+wait)
  info(attempts>=2&&!hasRelay()?tr('Audio/video non collegato: serve un relay TURN. Quiz e chat restano disponibili.|Audio/video not connected: TURN relay required. Quiz and chat remain available.|Audio/video no connect: TURN relay dey needed. Quiz and chat still dey work.'):tr('Riconnessione audio/video… Quiz e chat disponibili.|Reconnecting audio/video… Quiz and chat available.|Dey reconnect audio/video… Quiz and chat dey work.'))
  clearTimeout(scheduledRetries.get(p.id))
  if(connected)scheduledRetries.set(p.id,setTimeout(()=>{scheduledRetries.delete(p.id);if(!dead&&connected&&r.ready&&needed(p.id)&&!peers.has(p.id)){
   if(me>p.id&&remote.get(p.id)?.pub)send({op:'retry',tag:p.tag,to:p.id},remote.get(p.id).pub).catch(()=>{})
   announce();refresh(p.id)
  }},wait+50))
 }
 function outgoing(id){
  const other=remote.get(id)
  const sharing=local[2]&&(presenter===me||permission===me)
  return [local[0],other?.visible?.includes(me)?local[1]:null,sharing?local[2]:null,sharing?local[3]:null]
 }
 function needed(id){
  const other=remote.get(id)
  return !dead&&connected&&r.people.has(id)&&other?.on&&(outgoing(id).some(Boolean)||other.mic||
    other.cam&&visible().includes(id)||(id===presenter||id===permission)&&other.share)
 }
 // Keep audio intelligible on slower phones and reduce outgoing video bandwidth as a class grows.
 function senderBudget(i,track,id){
  if(!track)return null
  if(i===0)return {maxBitrate:40000}
  if(i===3)return {maxBitrate:64000}
  const viewers=[...remote.keys()].filter(k=>!!outgoing(k)[i]).length
  if(i===1)return {maxBitrate:viewers>6?150000:viewers>3?230000:400000,maxFramerate:viewers>6?12:18}
  return {maxBitrate:viewers>12?320000:viewers>6?480000:viewers>3?650000:1100000,maxFramerate:viewers>6?12:20}
 }
 async function tuneSender(p,sender,i,track){
  const budget=senderBudget(i,track,p.id),key=JSON.stringify(budget)
  if(!budget||p.budgets[i]===key||typeof sender.getParameters!=='function'||typeof sender.setParameters!=='function')return
  try{const params=sender.getParameters();if(!params.encodings?.length)return
   params.encodings.forEach(e=>Object.assign(e,budget));await sender.setParameters(params);p.budgets[i]=key
  }catch{/* Older browsers may reject bitrate hints; keep media connected. */}
 }
 // Each pair negotiates once, with separate fixed senders for mic, camera and the host's screen.
 async function update(p){
  if(!p.ready||peers.get(p.id)!==p)return
  if(p.updating){p.updateAgain=true;return p.updating}
  p.updating=(async()=>{
   do{
    p.updateAgain=false
    if(peers.get(p.id)!==p)return
    const tracks=outgoing(p.id)
    await Promise.all(p.pc.getTransceivers().slice(0,4).map(async(t,i)=>{
     if(t.sender.track!==tracks[i]){await t.sender.replaceTrack(tracks[i]);p.budgets[i]=null}
     if(peers.get(p.id)===p)await tuneSender(p,t.sender,i,tracks[i])
    }))
   }while(p.updateAgain)
  })().finally(()=>{p.updating=null})
  return p.updating
 }
 function refresh(id){
  const p=peers.get(id)
  if(p){
   if(!needed(id)&&Date.now()-p.used>25000)close(id)
   else {if(needed(id))p.used=Date.now();update(p).catch(()=>fail(p))}
   return
  }
  if(!r.ready||!needed(id)||me>id||Date.now()<(retryAfter.get(id)||0))return
  negotiate(id).catch(()=>{})
 }
 function newPeer(id,tag){
  const pc=new RTCPeerConnection({iceServers:iceServers(),bundlePolicy:'max-bundle',iceCandidatePoolSize:0,iceTransportPolicy:hasRelay()&&(mediaFailures.get(id)||0)%2===1?'relay':'all'})
  const makeAudio=()=>{const a=document.createElement('audio');a.autoplay=true;a.playsInline=true;el('avAudioSinks').append(a);return a}
  const p={pc,tag,id,used:Date.now(),audio:makeAudio(),screenAudio:makeAudio(),tracks:[],budgets:[],ice:earlyIce.get(id)?.tag===tag?earlyIce.get(id).list:[],readyForIce:false}
  earlyIce.delete(id);peers.set(id,p);clearTimeout(scheduledRetries.get(id));scheduledRetries.delete(id)
  p.timer=setTimeout(()=>fail(p),hasRelay()?24000:30000)
  p.seenIce=new Set()
  pc.oniceconnectionstatechange=()=>{
   if(peers.get(id)!==p)return
   if(['connected','completed'].includes(pc.iceConnectionState)){clearTimeout(p.timer);clearTimeout(p.resendTimer);mediaFailures.delete(id);retryAfter.delete(id);clearTimeout(scheduledRetries.get(id));scheduledRetries.delete(id);if(!mediaFailures.size)info('');update(p).catch(()=>fail(p))}
   connectionStatus()
   if(pc.iceConnectionState==='failed')return fail(p)
   if(pc.iceConnectionState==='disconnected'){clearTimeout(p.timer);p.timer=setTimeout(()=>{if(pc.iceConnectionState==='disconnected')fail(p)},10000)}
  }
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')fail(p)}
  pc.ontrack=e=>{
   if(peers.get(id)!==p)return
   const n=pc.getTransceivers().findIndex(t=>t===e.transceiver||t.receiver===e.receiver||t.receiver.track===e.track)
   if(n<0||n>3)return
   p.tracks[n]=e.track
   if(n===0||n===3){(n===0?p.audio:p.screenAudio).srcObject=new MediaStream([e.track]);hear(p)}
   else {e.track.onunmute=e.track.onmute=paint;paint()}
  }
  return p
 }
 async function addCandidates(p){
  if(!p.readyForIce||p.adding)return
  p.adding=true
  try{while(p.ice.length&&peers.get(p.id)===p){const candidate=p.ice.shift(),key=[candidate.candidate,candidate.sdpMid,candidate.sdpMLineIndex].join('|');if(p.seenIce.has(key))continue;try{await p.pc.addIceCandidate(candidate);p.seenIce.add(key)}catch{}}}finally{p.adding=false}
 }
 async function negotiate(id,offer){
  if(offer){const existing=peers.get(id);if(existing?.tag===offer.tag){if(existing.wire&&remote.get(id)?.pub)await send(existing.wire,remote.get(id).pub);return}
   if(offer.tag<=(latestOffer.get(id)||0))return
   latestOffer.set(id,offer.tag);close(id)
  }
  const p=newPeer(id,offer?offer.tag:(lastTag=Math.max(lastTag+1,Date.now()))),pc=p.pc
  try{
   if(offer){
    await pc.setRemoteDescription({type:'offer',sdp:offer.sdp});p.readyForIce=true;addCandidates(p)
    const slots=pc.getTransceivers()
    if(slots.length!==4||slots.map(t=>t.receiver.track.kind).join()!=='audio,video,video,audio')throw Error()
    slots.forEach(t=>t.direction='sendrecv')
   }else for(const kind of ['audio','video','video','audio'])pc.addTransceiver(kind,{direction:'sendrecv'})
   p.ready=true;await update(p)
   if(peers.get(id)!==p)return
   const extra=[],history=[]
   let sent=false
   const trickle=()=>{if(sent&&extra.length&&peers.get(id)===p){
    const list=extra.splice(0,20);send({op:'ice',to:id,tag:p.tag,list},remote.get(id).pub).catch(()=>{});if(extra.length)setTimeout(trickle,120)
   }}
   pc.onicecandidate=e=>{
    if(!e.candidate)return
    const candidate=e.candidate.toJSON();extra.push(candidate);if(history.length<80)history.push(candidate);if(sent)setTimeout(trickle,120)
   }
   await pc.setLocalDescription(await (offer?pc.createAnswer():pc.createOffer()))
   // Send immediately and keep all gathered candidates. ICE can arrive before SDP.
   if(peers.get(id)!==p)return
   if(peers.get(id)===p){p.wire={op:pc.localDescription.type,sdp:pc.localDescription.sdp,to:id,tag:p.tag};await send(p.wire,remote.get(id).pub);sent=true;trickle();const repeatIce=()=>{if(dead||peers.get(id)!==p||['connected','completed','closed'].includes(pc.iceConnectionState))return;const pub=remote.get(id)?.pub;if(pub)for(let i=0;i<history.length;i+=20)send({op:'ice',to:id,tag:p.tag,list:history.slice(i,i+20)},pub).catch(()=>{});p.resendTimer=setTimeout(repeatIce,4500)};p.resendTimer=setTimeout(repeatIce,2200);if(!offer){const retry=()=>{if(!dead&&peers.get(id)===p&&!p.pc.remoteDescription){if(remote.get(id)?.pub)send(p.wire,remote.get(id).pub).catch(()=>{});setTimeout(retry,3500)}};setTimeout(retry,3500)}}
  }catch{fail(p)}
 }
 function receive(m){
  if(dead||!r.people.has(m.id))return
  const id=m.id,old=remote.get(id)
  if(m.op==='state'){
   if(!Number.isSafeInteger(m.rev)||typeof m.pub!=='string'||m.pub.length!==87||!Array.isArray(m.visible)||m.visible.length>6)return
   if(old&&old.rev>=m.rev&&Date.now()-old.at<30000)return
   remote.set(id,{...m,at:Date.now()})
   if(!m.on){close(id);waitingOffers.delete(id)}
   else if(connected){
    if(!old?.on)announce()
    refresh(id)
    const queued=waitingOffers.get(id);if(queued){waitingOffers.delete(id);receive(queued)}
   }
   labels();paint();return
  }
  if(m.to===me){
   if(host&&m.op==='shareRequest'&&mode!=='screen'&&connected&&id!==me){
    if(shareRequest&&shareRequest!==id||permission&&permission!==id){if(old?.pub)send({op:'shareDenied',to:id},old.pub).catch(()=>{});return}
    shareRequest=id;labels();return
   }
   if(host&&m.op==='shareStart'&&permission===id&&mode!=='screen'){
    presenter=id;switchMode('screen');publish();return
   }
   if(host&&m.op==='shareStop'&&(presenter===id||permission===id)){
    presenter=lead;permission=null;if(mode==='screen')switchMode('call');else sync();labels();return
   }
   if(!host&&id===lead&&m.op==='shareDenied'){requested=false;labels();info(tr('Richiesta non accettata.|Request declined.|Host no accept request.'));return}
  }
  if(!connected||m.to!==me||!Number.isSafeInteger(m.tag))return
  const live=peers.get(id)
  if(m.op==='restartMedia'&&me<id&&needed(id)){
   const now=Date.now();if(now-(restartAt.get(id)||0)<2500)return;restartAt.set(id,now)
   if(live)close(id);earlyIce.delete(id);retryAfter.delete(id);if(hasRelay())mediaFailures.set(id,Math.max(1,mediaFailures.get(id)||0));refresh(id);return
  }
  if(m.op==='retry'&&me<id&&(!live||live.tag===m.tag)){
   close(id);retryAfter.delete(id);refresh(id);return
  }
  if(m.op==='ice'&&Array.isArray(m.list)&&m.list.length<=20){
   const list=m.list.filter(ice=>typeof ice?.candidate==='string'&&ice.candidate.length<2000)
   if(live?.tag===m.tag){live.ice.push(...list.slice(0,Math.max(0,80-live.ice.length)));addCandidates(live)}
   else if(id<me&&m.tag>(latestOffer.get(id)||0)&&(!live||m.tag>live.tag)){
    const old=earlyIce.get(id),items=old?.tag===m.tag?old.list:[]
    earlyIce.set(id,{tag:m.tag,list:items.concat(list).slice(0,80),at:Date.now()})
   }
   return
  }
  if(!connected||m.to!==me||typeof m.sdp!=='string'||m.sdp.length>60000||!Number.isSafeInteger(m.tag))return
  if(!old?.on){if(m.op==='offer'&&id<me&&m.tag>(latestOffer.get(id)||0)&&m.tag>(waitingOffers.get(id)?.tag||0)){waitingOffers.set(id,m);announce()}return}
  if(m.op==='offer'&&id<me)negotiate(id,m).catch(()=>{})
  const p=peers.get(id)
  if(m.op==='answer'&&me<id&&p&&p.tag===m.tag&&!p.pc.remoteDescription)
   {if(!p.answering){p.answering=true;p.pc.setRemoteDescription({type:'answer',sdp:m.sdp}).then(()=>{p.readyForIce=true;addCandidates(p)}).catch(()=>fail(p))}}
 }
 function pause(){
  checkController?.abort();checkController=null;lastCheck=null;
  epoch++;cancelRead();waitingOffers.clear();earlyIce.clear();mediaFailures.clear();retryAfter.clear();restartAt.clear();for(const t of scheduledRetries.values())clearTimeout(t);scheduledRetries.clear()
  for(let i=0;i<4;i++)stop(i)
  for(const id of peers.keys())close(id)
  if(connected){connected=false;announce()}
  if(mode==='screen'&&host)discuss()
  if(!dead){labels();paint()}
 }
 const timer=setInterval(()=>{
  if(!connected||dead)return
  if(!r.ready){connectionStatus();return}
  for(const [id,p] of earlyIce)if(Date.now()-p.at>45000)earlyIce.delete(id)
  for(const [id,m] of remote)if(Date.now()-m.at>60000){close(id);remote.delete(id)}
  publish()
 },15000)
 function dispose(){clearInterval(timer);dead=true;pause()}
 return {roster,follow,discuss,receive,pause,dispose,connectionStatus,relayChanged(){reconnectMedia(false);connectionStatus()},resume(){if(!dead&&window.RTCPeerConnection){connected=true;labels();publish();connectionStatus()}},get presenter(){return presenter},get permission(){return permission},get mode(){return mode},get paused(){return paused},get connected(){return connected}}
}


