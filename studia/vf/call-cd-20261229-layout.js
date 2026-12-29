'use strict';
// Call state lives across quiz renders. Only the presenter changes what the room sees.
window.createClassCall=function(r,{send,sync,leave}){
 const host=r.host, me=r.id, lead=host?me:r.lead, roomEl=$('#vRoom')
 const local=[null,null,null], peers=new Map(), remote=new Map()
 let presenter=lead, permission=null, shareRequest=null, requested=false
 let mode=r.firstCall?'call':'quiz',paused=null,connected=!!r.audioVideo,dead=false,revision=0,videoPage=0,epoch=0
 const waitingOffers=new Map(), earlyIce=new Map(), requesting=new Set()
 const deviceGeneration=[0,0,0], mediaAsks=new Set()
 let moderationKey=''
 const iceServers=()=>[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']},...(window.ProdriveTurn?.iceServers(r.relayGrant)||[]),...(Array.isArray(window.PRODRIVE_ICE_SERVERS)?window.PRODRIVE_ICE_SERVERS:[])]
 let audioBlocked=false,serial=-1,reading=null,pending=null,retryTimer,unlockTimer,speechKey='',lastRoster=''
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
 el('avActions').innerHTML='<span id="avSound"></span><button id="avDiscuss" class="avGold"></button><button id="avConnect" class="avGold"></button><button id="avQuick" hidden></button><button id="avQuickCam" hidden></button><button id="avQuickShare" hidden></button><button id="avQuickAudio"></button>'
 roomEl.insertAdjacentHTML('beforeend',`
  <div id="avMsg" role="status"></div><div id="avMediaRequest" role="status" hidden></div><div id="avPermission" role="status" hidden><span></span><button id="avApprove" class="avGold"></button><button id="avDecline"></button></div><button id="avRetry" class="avGold" hidden></button>
  <section id="avStage" hidden>
   <div id="avWelcome" hidden><strong></strong><p></p><button class="avGold" id="rSendInvite"></button></div><div id="avHeading"><strong></strong><button id="avStop" class="avRed"></button></div>
   <div id="avConsent"><span></span><button id="avJoin" class="avGold"></button></div>
   <div id="avDisplay"><div id="avSharePane" hidden><video id="avCast" autoplay muted playsinline></video><img id="avStill" hidden alt=""><span></span></div>
    <div id="avFaces"><div id="avGrid"></div><div id="avPages"><button id="avPrev">‹</button><b></b><button id="avNext">›</button></div></div>
   </div>
   <div id="avModes"><button id="avQuiz" class="avGold"></button><button id="avShare"></button></div>
   <div id="avBar"><button id="avMic"></button><button id="avCam"></button><button id="avPeople"></button><button id="avChat"></button><button id="avEnd" class="avRed"></button></div>
  </section>`)
 el('avPin').append(el('avMediaRequest'))
 if(host){
  el('rList').style.display='none'
  el('rList').insertAdjacentHTML('afterend','<section id="avModeration" aria-label="'+tr('Controlli studenti|Student controls|Student controls')+'"></section>')
 }
 function label(id,name,text,off=false){
  const b=el(id);b.title=text;b.setAttribute('aria-label',text)
  const captions={avMic:tr('Microfono|Mic|Mic'),avCam:tr('Video|Camera|Camera'),avPeople:tr('Partecipanti|Participants|People'),avChat:'Chat',avEnd:host?tr('Termina|End|End'):tr('Esci|Leave|Comot')}
  b.innerHTML=icon(name,off)+(captions[id]?'<span class="avBarLabel">'+captions[id]+'</span>':'')
 }
 const info=text=>{if(!dead)el('avMsg').textContent=text}
 function mediaText(i){return i===0?tr('Microfono|Microphone|Mic'):tr('Videocamera|Camera|Camera')}
 function paintRequests(){
  const panel=el('avMediaRequest')
  panel.hidden=!mediaAsks.size
  panel.replaceChildren()
  for(const i of mediaAsks){
   const row=document.createElement('div'), label=document.createElement('span')
   label.textContent=tr('Il docente chiede di attivare:|The teacher asks you to enable:|Teacher ask make you turn on:')+' '+mediaText(i)
   const approve=document.createElement('button'),decline=document.createElement('button')
   approve.className='avGold';approve.textContent=tr('Attiva|Enable|On');decline.textContent=tr('Non ora|Not now|Not now')
   approve.onclick=()=>{mediaAsks.delete(i);paintRequests();if(!local[i])toggle(i)}
   decline.onclick=()=>{mediaAsks.delete(i);paintRequests()}
   row.append(label,approve,decline);panel.append(row)
  }
 }
 function paintModeration(){
  if(!host||dead)return
  const panel=el('avModeration')
  if(!panel)return
  const page=[...r.people].slice(r.page*6,r.page*6+6).filter(([id])=>id!==me)
  const key=JSON.stringify([connected,r.ready,page.map(([id,p])=>[id,p.name,remote.get(id)?.on,remote.get(id)?.mic,remote.get(id)?.cam,remote.get(id)?.pub])])
  if(key===moderationKey)return
  moderationKey=key;panel.replaceChildren()
  panel.hidden=!page.length
  for(const [id,p] of page){
   const m=remote.get(id),row=document.createElement('div'),name=document.createElement('strong')
   row.className='avModerationRow';name.textContent=p.name;row.append(name)
   const connectedStudent=!!(connected&&r.ready&&m?.on&&m.pub)
   if(!connectedStudent){
    const status=document.createElement('small');status.textContent=tr('Audio/video non collegati|Audio/video not connected|Mic/camera never connect');row.append(status)
   }else for(const i of [0,1]){
    const on=i===0?m.mic:m.cam, button=document.createElement('button')
    button.type='button';button.className=on?'avMediaOff':'avMediaAsk'
    button.textContent=on?(i===0?tr('Silenzia|Mute|Mute'):tr('Spegni video|Stop video|Stop video')):(i===0?tr('Chiedi microfono|Ask for mic|Ask for mic'):tr('Chiedi video|Ask for video|Ask for video'))
    button.onclick=()=>{
     const now=remote.get(id)
     if(!host||dead||!connected||!r.ready||!now?.on||!now.pub||!r.people.has(id))return
     const action=(i===0?now.mic:now.cam)?'off':'ask'
     if(action==='ask'&&!confirm(tr('Inviare una richiesta allo studente?|Send a request to the student?|Send request to student?')))return
     button.disabled=true
     send({op:'mediaControl',to:id,device:i,action},now.pub).then(()=>info(tr('In attesa dello stato dello studente…|Waiting for the student’s status…|Dey wait for student status…'))).catch(()=>info(tr('Invio non riuscito. Riprova.|Could not send. Try again.|E no send. Try again.'))).finally(()=>{setTimeout(()=>{if(button.isConnected)button.disabled=false},2000)})
    }
    row.append(button)
   }
   panel.append(row)
  }
 }
 function labels(){
  const show=mode==='screen',quiz=mode==='quiz'
  roomEl.closest('.vStudio')?.classList.toggle('vCalling',!quiz)
  roomEl.classList.toggle('avQuizMode',quiz)
  el('avStage').hidden=quiz&&(!connected||(!local[1]&&![...remote.values()].some(p=>p.on&&p.cam)));el('avActions').hidden=!quiz;el('rLeaveDock').hidden=true
  el('avQuickShare').hidden=host||!quiz||!connected
  const allowed=host||permission===me
  const sharingText=allowed?tr('Condividi schermo|Share screen|Share screen'):requested?tr('Richiesta inviata|Request sent|Request don go'):tr('Chiedi di condividere|Request to share|Ask to share')
  el('avQuickShare').innerHTML=icon('screen')+sharingText
  el('avQuickShare').disabled=requested||show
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
  el('avQuick').hidden=el('avQuickCam').hidden=true
  el('avConnect').hidden=connected;el('avConnect').textContent=tr('Collegati audio/video|Connect audio/video|Connect audio/video')
  el('avQuickAudio').hidden=!audioBlocked
  el('avQuickAudio').textContent=tr('Attiva audio|Enable audio|Allow sound')
  el('avConsent').hidden=connected
  el('avConsent').querySelector('span').textContent=tr('Microfono e video spenti. La chiamata diretta può mostrare il tuo IP. Fino a 4 persone, se la connessione fallisce, le immagini della videocamera o dello schermo condiviso passano cifrate dal servizio di gruppo.|Mic and camera start off. Direct calls may reveal your IP. In groups of up to 4, encrypted camera or shared screen frames use the group service if the direct link fails.|Mic and camera dey off. Direct call fit show your IP. For up to 4 people, if direct call fail, group service go pass encrypted pictures from camera or screen wey you share.')
  el('avJoin').textContent=tr('Collegati|Connect|Connect')
  el('avHeading').querySelector('strong').textContent=show?presenter===me?tr('Stai condividendo lo schermo|You are sharing your screen|You dey share your screen'):(tr('Schermo condiviso|Shared screen|Shared screen')+' · '+(r.people.get(presenter)?.name||'')):tr('Videochiamata|Video call|Video call')
  el('avStop').hidden=(!host&&presenter!==me)||!show;el('avStop').textContent=tr('Interrompi condivisione|Stop sharing|Stop sharing')
  el('avSharePane').hidden=!show;el('avDisplay').classList.toggle('avSharing',show)
  el('avModes').hidden=!host&&(!connected||show);el('avQuiz').hidden=!host;el('avQuiz').innerHTML=icon('quiz')+(r.firstCall?tr('Condividi quiz|Share quiz|Share quiz'):tr('Riprendi quiz|Resume quiz|Continue quiz'))
  el('avShare').hidden=show;el('avShare').disabled=requested;el('avShare').innerHTML=icon('screen')+sharingText
  for(const id of ['avMic','avQuick']){
   label(id,'mic',local[0]?tr('Disattiva microfono|Mute|Mute'):tr('Attiva microfono|Unmute|Open mic'),!local[0])
   el(id).setAttribute('aria-pressed',String(!!local[0]))
  }
  for(const id of ['avCam','avQuickCam']){label(id,'video',local[1]?tr('Spegni videocamera|Stop video|Stop video'):tr('Accendi videocamera|Start video|Start video'),!local[1]);el(id).setAttribute('aria-pressed',String(!!local[1]))}
  label('avPeople','people',tr('Partecipanti|People|People'));label('avChat','chat','Chat')
  label('avEnd','end',host?tr('Termina lezione|End class|End class'):tr('Esci dalla lezione|Leave class|Comot from class'))
  el('avRetry').textContent=tr('Attiva audio|Enable audio|Allow sound')
  for(const id of ['avMic','avCam','avQuick','avQuickCam'])el(id).disabled=dead||!window.RTCPeerConnection
 }
 // A serial represents a deliberate play or stop. Heartbeats never replay a completed reading.
 function cancelRead(){
  clearTimeout(unlockTimer);clearTimeout(retryTimer)
  pending=null;el('avRetry').hidden=!audioBlocked;document.querySelector('.avUnlock')?.remove()
  if(reading){reading=null;window.speechSynthesis?.cancel()}
 }
 function blocked(){
  if(!pending||dead)return
  el('avRetry').hidden=false
  if(pop.open&&!pop.querySelector('.avUnlock')){
   const b=document.createElement('button');b.className='avUnlock gold';b.textContent=el('avRetry').textContent
   b.onclick=unlock;pop.prepend(b)
  }
 }
 function play(){
  if(!pending||dead)return
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){
   info(tr('Lettura non disponibile. Prova un altro browser.|Reading unavailable. Try another browser.|Try another browser for reading.'));return
  }
  const job=pending
  try{
   const voice=selectedVoice(localVoices().filter(v=>!v.wave))
   const a=reading=new SpeechSynthesisUtterance(job.text)
   if(voice)a.voice=voice
   a.lang=voice?.lang||(state.lang?'en-GB':'it-IT');a.rate=job.rate
   a.onstart=()=>{if(reading===a){pending=null;clearTimeout(unlockTimer);el('avRetry').hidden=!audioBlocked;document.querySelector('.avUnlock')?.remove()}}
   a.onend=()=>{if(reading===a){reading=pending=null;clearTimeout(unlockTimer)}}
   a.onerror=()=>{if(reading===a){reading=null;pending=job;blocked()}}
   unlockTimer=setTimeout(blocked,1800)
   window.speechSynthesis.speak(a)
  }catch{reading=null;blocked()}
 }
 function unlock(){
  audioBlocked=false
  el('avRetry').hidden=!audioBlocked;document.querySelector('.avUnlock')?.remove()
  if(pending){
   if(reading){reading=null;window.speechSynthesis?.cancel()}
   clearTimeout(unlockTimer);play()
  }
  for(const p of peers.values())if(p.audio.srcObject)hear(p)
  for(const v of roomEl.querySelectorAll('video'))if(v.srcObject)v.play().catch(()=>{})
 }
 el('avRetry').onclick=el('avQuickAudio').onclick=unlock
 function follow(m){
  if(host||dead)return
  const next=['screen','call'].includes(m.mode)?m.mode:'quiz'
  const nextPresenter=next==='screen'&&r.people.has(m.presenter)?m.presenter:lead
  if(presenter!==nextPresenter){clearCast();presenter=nextPresenter}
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
  retryTimer=setTimeout(cancelRead,90000)
  play()
 }
 function stop(i){
  const t=local[i];local[i]=null
  if(t){t.onended=null;t.stop()}
  if(i===1){wants.clear();releaseSource()}
 }
 function switchMode(next){
  if(dead||mode===next)return
  if(pop.open)pop.close()
  if(mode==='quiz'){
   if(host){stopAudio();paused=studyUI.capture();r.speech=null}
   cancelRead()
  }
  epoch++;clearCast();if(next!=='screen')stop(2);if(next!=='screen'&&host){presenter=lead;permission=null}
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
  if(!host||confirm(tr('Terminare il gruppo per tutti?|End the group for everyone?|End group for everybody?')))leave()
 }
 el('avChat').onclick=el('avPeople').onclick=e=>{
  el('rDetail').open=true;el('rCount').classList.remove('rUnread')
  if(e.currentTarget===el('avChat'))el('rChat').querySelector('input').focus()
  else el('rDetail').scrollIntoView({block:'center'})
 }
 function connectMedia(){
  if(dead||!window.RTCPeerConnection){info(tr('Prova un altro browser per le chiamate.|Try another browser for calls.|Try another browser for calls.'));return false}
  if(!connected){connected=true;info('');labels();unlock();publish()}
  return true
 }
 el('avJoin').onclick=el('avConnect').onclick=connectMedia
 async function toggle(i){
  if(dead||requesting.has(i)||i===2&&!host&&permission!==me)return
  if(!connected&&!connectMedia())return
  if(local[i]){stop(i);labels();publish();return}
  const version=epoch,generation=deviceGeneration[i]
  requesting.add(i)
  info('')
  try{
   const devices=navigator.mediaDevices
   const stream=i===2?await devices.getDisplayMedia({video:{frameRate:{ideal:10,max:15}},audio:false}):
    await devices.getUserMedia(i?{video:{width:{ideal:320},height:{ideal:240},frameRate:{ideal:12}},audio:false}:{audio:{echoCancellation:true,noiseSuppression:true},video:false})
   if(dead||!connected||version!==epoch||generation!==deviceGeneration[i]||local[i]){stream.getTracks().forEach(t=>t.stop());return}
   const track=local[i]=stream.getTracks()[0]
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
   if(!dead&&epoch===version&&generation===deviceGeneration[i])info(i===2?tr('Condivisione annullata o non disponibile. Riprendi il quiz o usa un computer.|Sharing cancelled or unavailable. Resume the quiz or use a computer.|Screen no share. Continue quiz or use computer.'):tr('Controlla i permessi di microfono e videocamera.|Check microphone and camera permissions.|Check mic and camera permission.'))
  }finally{requesting.delete(i)}
 }
 el('avMic').onclick=el('avQuick').onclick=()=>toggle(0)
 el('avCam').onclick=el('avQuickCam').onclick=()=>toggle(1)
 el('avShare').onclick=el('avQuickShare').onclick=()=>{
  if(!navigator.mediaDevices?.getDisplayMedia)return info(tr('Per condividere lo schermo usa un computer. Qui puoi condividere il quiz.|Use a computer to share a screen. You can still present the quiz here.|Use computer to share screen. You fit share quiz here.'))
  if(!connected){el('avJoin').focus();return info(tr('Prima tocca Collegati.|Tap Connect first.|Tap Connect first.'))}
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
  // Optional low-rate camera preview for small calls when the direct path stalls.
 // Only send on explicit, short-lived requests using the existing pairwise channel.
 const previews=new Map(),wants=new Map(),waiting=new Map()
 let previewSource=null,nextFrame=0,frameBusy=false
 function releaseSource(){
  if(previewSource){previewSource.pause();previewSource.srcObject=null;previewSource=null}
 }
 function clearPreviews(){
  previews.clear();wants.clear();waiting.clear();releaseSource()
 }
 function eligible(id){
  const m=remote.get(id)
  return !dead&&connected&&r.ready&&r.people.size<=4&&
    r.people.has(id)&&m?.on&&m.light&&Date.now()-m.at<24000
 }
 function requestFrame(id,want){
  const m=remote.get(id)
  if(m?.pub)send({op:'watchBackup',to:id,want},m.pub).catch(()=>{})
 }
 function backup(m){
  if(!eligible(m.id)||m.to!==me)return
  const other=remote.get(m.id)
  if(m.op==='watchBackup'){
   if(m.want===true&&local[1]&&other.visible.includes(me))wants.set(m.id,Date.now()+6500)
   else wants.delete(m.id)
   return
  }
  if(!other.cam||!visible().includes(m.id)||!waiting.get(m.id)?.asked||m.rev!==other.rev)return
  if(typeof m.jpg!=='string'||m.jpg.length>9000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(m.jpg))return
  const now=Date.now(),prev=previews.get(m.id)
  if(prev&&now-prev.at<300)return
  previews.set(m.id,{src:m.jpg,at:now});paint()
 }
 // A presenter can also send low-rate screen frames to approved viewers
 // when a browser screen capture is active but the direct path has stalled.
 const castRequests=new Map()
 let missingSince=0,lastAsk=0,lastCast=0,lastImage=0
 function clearCast(){
  castRequests.clear()
  missingSince=lastAsk=lastCast=lastImage=0
  el('avStill').hidden=true
  el('avStill').removeAttribute('src')
 }
 function castMessage(m){
  if(mode!=='screen'||!eligible(m.id)||m.to!==me)return
  const other=remote.get(m.id)
  if(presenter===me&&m.op==='watchCast'){
   if(m.want===true&&local[2])castRequests.set(m.id,Date.now()+6500)
   else castRequests.delete(m.id)
  }else if(presenter!==me&&m.id===presenter&&m.op==='castFrame'&&lastAsk&&other.share&&m.rev===other.rev){
   if(typeof m.jpg!=='string'||m.jpg.length>42000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(m.jpg))return
   if(Date.now()-lastImage<500)return
   lastImage=Date.now()
   el('avStill').src=m.jpg;el('avStill').hidden=false
   el('avSharePane').querySelector('span').textContent=tr('Video ridotto|Low frame rate|Slow video')
  }
 }
 function castTick(){
  if(mode!=='screen'||!connected||dead||!r.ready||r.people.size>4){
   if(missingSince||castRequests.size)clearCast()
   return
  }
  const now=Date.now(),v=el('avCast')
  if(presenter!==me){
   const other=remote.get(presenter)
   if(!eligible(presenter)||!other.share||(!v.paused&&v.readyState>=2&&v.videoWidth&&!peers.get(presenter)?.tracks[2]?.muted)){
    if(lastAsk&&other?.pub)send({op:'watchCast',to:presenter,want:false},other.pub).catch(()=>{})
    if(missingSince){clearCast();paint()}
    return
   }
   if(!missingSince)missingSince=now
   if(now-missingSince>4000&&now-lastAsk>2900){
    lastAsk=now;send({op:'watchCast',to:presenter,want:true},other.pub).catch(()=>{})
   }
   if(lastImage&&now-lastImage>5200){clearCast();paint()}
   return
  }
  for(const [id,until] of castRequests)if(until<now||!eligible(id))castRequests.delete(id)
  if(!castRequests.size||now-lastCast<1200*castRequests.size||!local[2]||local[2].muted||local[2].readyState!=='live'||v.readyState<2||!v.videoWidth)return
  lastCast=now
  const cv=document.createElement('canvas')
  for(const max of [720,480,320]){
   const k=Math.min(1,max/Math.max(v.videoWidth,v.videoHeight))
   cv.width=Math.round(k*v.videoWidth);cv.height=Math.round(k*v.videoHeight)
   cv.getContext('2d').drawImage(v,0,0,cv.width,cv.height)
   const jpg=cv.toDataURL('image/jpeg',.52)
   if(jpg.length>42000)continue
   for(const id of castRequests.keys())send({op:'castFrame',to:id,jpg,rev:revision},remote.get(id).pub).catch(()=>{})
   break
  }
 }
 function backupTick(){
  castTick()
  if(dead)return
  if(!connected||!r.ready||r.people.size>4){
   if(previews.size||waiting.size||previewSource){clearPreviews();paint()}
   return
  }
  const now=Date.now(),ids=visible()
  let repaint=false
  for(const [id,m] of remote){
   const t=waiting.get(id)
   const video=el('avGrid').children[ids.indexOf(id)]?.querySelector('video')
   const playing=video&&!video.hidden&&!video.paused&&video.videoWidth&&video.readyState>=2
   if(!eligible(id)||!video||!m.cam||playing){
    if(t?.asked)requestFrame(id,false)
    waiting.delete(id)
    if(previews.delete(id))repaint=true
   }else if(!t)waiting.set(id,{since:now,asked:0})
   else if(now-t.since>4500&&now-t.asked>=3000){
    t.asked=now;requestFrame(id,true)
   }
   if(now-previews.get(id)?.at>3600){previews.delete(id);repaint=true}
  }
  if(repaint)paint()
  for(const [id,until] of wants)if(until<now||!eligible(id)||!remote.get(id).visible.includes(me))wants.delete(id)
  if(!local[1]||local[1].readyState!=='live'||local[1].muted||!wants.size){releaseSource();return}
  if(!previewSource){
   previewSource=document.createElement('video');previewSource.muted=true;previewSource.playsInline=true
   attach(previewSource,local[1]);return
  }
  if(frameBusy||now<nextFrame||previewSource.readyState<2||!previewSource.videoWidth)return
  nextFrame=now+Math.max(1,r.people.size-1)*500
  const cv=document.createElement('canvas'),source=previewSource
  const scale=192/Math.max(source.videoWidth,source.videoHeight)
  cv.width=Math.round(source.videoWidth*scale);cv.height=Math.round(source.videoHeight*scale)
  cv.getContext('2d').drawImage(source,0,0,cv.width,cv.height)
  let jpg=cv.toDataURL('image/jpeg',.42)
  if(jpg.length>9000)jpg=cv.toDataURL('image/jpeg',.2)
  if(jpg.length>9000)return
  frameBusy=true
  Promise.all([...wants.keys()].map(id=>send({op:'preview',to:id,jpg,rev:revision},remote.get(id).pub)))
   .catch(()=>{}).finally(()=>{frameBusy=false})
 }
 const backupTimer=setInterval(backupTick,500)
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
  el('avSharePane').querySelector('span').textContent=!el('avStill').hidden?tr('Video ridotto|Low frame rate|Slow video'):screen&&!screen.muted?'':connected?tr('Connessione allo schermo…|Connecting to screen…|Dey connect…'):tr('Tocca Collegati|Tap Connect|Tap Connect')
  const grid=el('avGrid'),ids=visible()
  while(grid.children.length>ids.length)grid.lastChild.remove()
  ids.forEach((id,i)=>{
   let tile=grid.children[i]
   if(!tile){
    tile=document.createElement('div')
    tile.innerHTML='<i></i><video autoplay muted playsinline></video><img hidden alt=""><span></span><b></b><small hidden></small>'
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
   const pic=tile.querySelector('img'),badge=tile.querySelector('small')
   const preview=other?.cam&&eligible(id)&&previews.get(id)
   pic.hidden=badge.hidden=!preview
   if(preview){
    if(pic.getAttribute('src')!==preview.src)pic.src=preview.src
    badge.textContent=tr('Video ridotto|Low frame rate|Slow video')
   }else pic.removeAttribute('src')
  })
  paintModeration()
  el('avPages').hidden=r.people.size<=6
  el('avPrev').setAttribute('aria-label',tr('Pagina precedente|Previous page|Last page'))
  el('avNext').setAttribute('aria-label',tr('Pagina successiva|Next page|Next page'))
  el('avPrev').disabled=!videoPage;el('avNext').disabled=(videoPage+1)*6>=r.people.size
  el('avPages').querySelector('b').textContent=(videoPage+1)+' / '+Math.ceil(r.people.size/6)
 }
 el('avPrev').onclick=()=>{if(videoPage>0){videoPage--;publish()}}
 el('avNext').onclick=()=>{if((videoPage+1)*6<r.people.size){videoPage++;publish()}}
 function roster(){
  if(dead)return
  const key=[...r.people.keys()].join()
  for(const id of remote.keys())if(!r.people.has(id)){close(id);remote.delete(id);waitingOffers.delete(id);earlyIce.delete(id);wants.delete(id);waiting.delete(id);previews.delete(id)}
  if(host&&shareRequest&&!r.people.has(shareRequest))shareRequest=null
  if(host&&permission&&!r.people.has(permission))permission=null
  if(host&&mode==='screen'&&!r.people.has(presenter)){presenter=lead;switchMode('call')}
  videoPage=Math.max(0,Math.min(videoPage,Math.ceil(r.people.size/6)-1))
  labels();paint()
  if(key!==lastRoster){lastRoster=key;if(connected)publish()}
 }
 function announce(){
  if(dead||!r.ready)return
  send({op:'state',rev:++revision,light:true,on:connected,mic:!!local[0],cam:!!local[1],share:!!local[2],visible:visible()}).catch(()=>{})
 }
 function publish(){
  if(dead)return
  paint()
  if(!connected)return
  announce()
  for(const id of remote.keys())refresh(id)
 }
 function hear(p){
  p.audio.play().catch(()=>{if(!dead&&peers.get(p.id)===p&&p.audio.srcObject){audioBlocked=true;el('avRetry').hidden=false}})
 }
 function close(id){
  const p=peers.get(id)
  if(!p)return
  peers.delete(id);clearTimeout(p.timer)
  p.audio.srcObject=null;p.pc.close()
 }
 function fail(p){
  if(dead||peers.get(p.id)!==p)return
  close(p.id);paint()
  if(needed(p.id))info(previews.has(p.id)?
   tr('Video ridotto. Riprovo a collegare audio e video.|Low frame rate. Retrying direct audio and video.|Slow video. We dey try connect sound and video again.'):
   tr('Audio e video non collegati. Riprovo…|No audio/video connection. Retrying…|Call no connect. Dey try again…'))
  if(connected)setTimeout(()=>{if(!dead&&connected&&needed(p.id)){
   if(me>p.id)send({op:'retry',tag:p.tag,to:p.id},remote.get(p.id).pub).catch(()=>{})
   announce();refresh(p.id)
  }},3200)
 }
 function outgoing(id){
  const other=remote.get(id)
  return [local[0],other?.visible?.includes(me)?local[1]:null,local[2]&&(presenter===me||permission===me)?local[2]:null]
 }
 function needed(id){
  const other=remote.get(id)
  return !dead&&connected&&r.people.has(id)&&other?.on&&(outgoing(id).some(Boolean)||other.mic||
    other.cam&&visible().includes(id)||(id===presenter||id===permission)&&other.share)
 }
 // Each pair negotiates once, with separate fixed senders for mic, camera and the host's screen.
 async function update(p){
  if(!p.ready)return
  const tracks=outgoing(p.id)
  await Promise.all(p.pc.getTransceivers().slice(0,3).map((t,i)=>t.sender.track===tracks[i]?null:t.sender.replaceTrack(tracks[i])))
 }
 function refresh(id){
  const p=peers.get(id)
  if(p){
   if(!needed(id)&&Date.now()-p.used>25000)close(id)
   else {if(needed(id))p.used=Date.now();update(p).catch(()=>fail(p))}
   return
  }
  if(!needed(id)||me>id)return
  negotiate(id).catch(()=>{})
 }
 function newPeer(id,tag){
  const pc=new RTCPeerConnection({iceServers:iceServers(),bundlePolicy:'max-bundle'})
  const p={pc,tag,id,used:Date.now(),audio:new Audio(),tracks:[],ice:[],iceSeen:new Set(),readyForIce:false,drainingIce:false}
  peers.set(id,p)
  // Encrypted signalling is asynchronous: trickled ICE may arrive before its offer.
  const queued=earlyIce.get(id)
  if(queued&&queued.tag<=tag){earlyIce.delete(id);if(queued.tag===tag&&queued.until>Date.now())queueIce(p,queued.list)}
  p.timer=setTimeout(()=>fail(p),26000)
  pc.oniceconnectionstatechange=()=>{
   if(peers.get(id)!==p)return
   if(['connected','completed'].includes(pc.iceConnectionState)){clearTimeout(p.timer);info('')}
   if(pc.iceConnectionState==='failed')return fail(p)
   if(pc.iceConnectionState==='disconnected'){clearTimeout(p.timer);p.timer=setTimeout(()=>{if(pc.iceConnectionState==='disconnected')fail(p)},10000)}
  }
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')fail(p)}
  pc.ontrack=e=>{
   if(peers.get(id)!==p)return
   const n=pc.getTransceivers().findIndex(t=>t===e.transceiver||t.receiver===e.receiver||t.receiver.track===e.track)
   if(n<0||n>2)return
   p.tracks[n]=e.track
   if(n===0){p.audio.srcObject=new MediaStream([e.track]);hear(p)}
   else {e.track.onunmute=e.track.onmute=paint;paint()}
  }
  return p
 }
 function validIce(ice){
  return typeof ice?.candidate==='string'&&ice.candidate.length>0&&ice.candidate.length<2000
 }
 const iceKey=ice=>[ice.candidate,ice.sdpMid,ice.sdpMLineIndex].join('|')
 function queueIce(p,list){
  for(const ice of list){
   if(!validIce(ice)||p.iceSeen.size>=80)continue
   const key=iceKey(ice)
   if(p.iceSeen.has(key))continue
   p.iceSeen.add(key);p.ice.push(ice)
  }
 }
 function retainEarlyIce(id,tag,list){
  const now=Date.now(),prior=earlyIce.get(id)
  // Only the offerer can initiate a new negotiation; keep one bounded queue per admitted peer.
  if(prior&&prior.until>now&&prior.tag>tag)return
  const entry=prior&&prior.tag===tag&&prior.until>now?prior:{tag,until:now+30000,list:[],seen:new Set()}
  for(const ice of list){
   if(!validIce(ice)||entry.list.length>=40)continue
   const key=iceKey(ice)
   if(entry.seen.has(key))continue
   entry.seen.add(key);entry.list.push(ice)
  }
  if(entry.list.length)earlyIce.set(id,entry)
 }
 async function addCandidates(p){
  if(!p.readyForIce||p.drainingIce)return
  p.drainingIce=true
  try{
   while(p.ice.length&&peers.get(p.id)===p){
    const ice=p.ice.shift()
    try{await p.pc.addIceCandidate(ice)}catch{}
   }
  }finally{p.drainingIce=false}
 }
 async function negotiate(id,offer){
  if(offer){const existing=peers.get(id);if(existing?.tag===offer.tag){if(existing.wire&&remote.get(id)?.pub)await send(existing.wire,remote.get(id).pub);return}close(id)}
  const p=newPeer(id,offer?offer.tag:Date.now()),pc=p.pc
  try{
   if(offer){
    await pc.setRemoteDescription({type:'offer',sdp:offer.sdp});p.readyForIce=true;addCandidates(p)
    const slots=pc.getTransceivers()
    if(slots.length!==3||slots.map(t=>t.receiver.track.kind).join()!=='audio,video,video')throw Error()
    slots.forEach(t=>t.direction='sendrecv')
   }else for(const kind of ['audio','video','video'])pc.addTransceiver(kind,{direction:'sendrecv'})
   p.ready=true;await update(p)
   if(peers.get(id)!==p)return
   const extra=[]
   let sent=false
   const trickle=()=>{if(sent&&extra.length&&peers.get(id)===p){
    send({op:'ice',to:id,tag:p.tag,list:extra.splice(0,20)},remote.get(id).pub).catch(()=>{})
   }}
   pc.onicecandidate=e=>{
    if(!e.candidate)return
    extra.push(e.candidate.toJSON());if(sent)setTimeout(trickle,120)
   }
   await pc.setLocalDescription(await (offer?pc.createAnswer():pc.createOffer()))
   await new Promise(resolve=>{
    if(pc.iceGatheringState==='complete')return resolve()
    const timer=setTimeout(resolve,remote.get(id)?.light?700:4000)
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timer);resolve()}}
   })
   if(peers.get(id)!==p)return
   extra.length=0
   if(peers.get(id)===p){p.wire={op:pc.localDescription.type,sdp:pc.localDescription.sdp,to:id,tag:p.tag};await send(p.wire,remote.get(id).pub);sent=true;trickle();if(!offer){const retry=()=>{if(!dead&&peers.get(id)===p&&!p.pc.remoteDescription){if(remote.get(id)?.pub)send(p.wire,remote.get(id).pub).catch(()=>{});setTimeout(retry,3500)}};setTimeout(retry,3500)}}
  }catch{fail(p)}
 }
 function receive(m){
  if(dead||!r.people.has(m.id))return
  const id=m.id,old=remote.get(id)
  if(m.op==='state'){
   if(!Number.isSafeInteger(m.rev)||typeof m.pub!=='string'||m.pub.length!==87||!Array.isArray(m.visible)||m.visible.length>6)return
   if(old&&old.rev>=m.rev&&Date.now()-old.at<30000)return
   remote.set(id,{...m,at:Date.now()})
   if(id===presenter&&(!m.share||!m.on))clearCast()
   if(!m.cam||!m.on){previews.delete(id);waiting.delete(id)}
   if(!m.on){close(id);waitingOffers.delete(id);earlyIce.delete(id)}
   else if(connected){
    if(!old?.on)announce()
    refresh(id)
    const queued=waitingOffers.get(id);if(queued){waitingOffers.delete(id);receive(queued)}
   }
   labels();paint();return
  }
  if(m.to===me){
   if(!host&&id===lead&&m.op==='mediaControl'&&connected&&[0,1].includes(m.device)&&['off','ask'].includes(m.action)){
    const i=m.device
    if(m.action==='off'){deviceGeneration[i]++;mediaAsks.delete(i);stop(i);paintRequests();labels();publish();info(tr('Il docente ha disattivato:|The teacher turned off:|Teacher don off:')+' '+mediaText(i))}
    else if(!local[i]){mediaAsks.add(i);paintRequests()}
    return
   }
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
  if(m.op==='watchCast'||m.op==='castFrame'){castMessage(m);return}
  if(m.op==='watchBackup'||m.op==='preview'){backup(m);return}
  if(!connected||m.to!==me||!Number.isSafeInteger(m.tag))return
  const live=peers.get(id)
  if(m.op==='retry'&&me<id&&live?.tag===m.tag){
   close(id);refresh(id);return
  }
  if(m.op==='ice'){
   if(!Array.isArray(m.list)||m.list.length>20)return
   if(live?.tag===m.tag){queueIce(live,m.list);addCandidates(live)}
   else if(id<me&&(!live||m.tag>live.tag))retainEarlyIce(id,m.tag,m.list)
   return
  }
  if(!connected||m.to!==me||typeof m.sdp!=='string'||m.sdp.length>60000||!Number.isSafeInteger(m.tag))return
  if(!old?.on){if(m.op==='offer'&&id<me){waitingOffers.set(id,m);announce()}return}
  if(m.op==='offer'&&id<me)negotiate(id,m).catch(()=>{})
  const p=peers.get(id)
  if(m.op==='answer'&&me<id&&p&&p.tag===m.tag&&!p.pc.remoteDescription)
   {if(!p.answering){p.answering=true;p.pc.setRemoteDescription({type:'answer',sdp:m.sdp}).then(()=>{p.readyForIce=true;addCandidates(p)}).catch(()=>fail(p))}}
 }
 function pause(){
  epoch++;mediaAsks.clear();if(!dead)paintRequests();cancelRead();waitingOffers.clear();earlyIce.clear();clearPreviews();clearCast()
  for(let i=0;i<3;i++)stop(i)
  for(const id of peers.keys())close(id)
  if(connected){connected=false;announce()}
  if(mode==='screen'&&host)discuss()
  if(!dead){labels();paint()}
 }
 const timer=setInterval(()=>{
  if(!connected||dead)return
  if(!r.ready||!host&&Date.now()-r.last>35000){pause();return}
  for(const [id,m] of remote)if(Date.now()-m.at>45000){close(id);remote.delete(id);earlyIce.delete(id)}
  for(const [id,queued] of earlyIce)if(queued.until<=Date.now()||!r.people.has(id))earlyIce.delete(id)
  publish()
 },15000)
 function dispose(){clearInterval(backupTimer);clearInterval(timer);dead=true;pause()}
 return {roster,follow,discuss,receive,pause,dispose,resume(){if(connected&&!dead){unlock();publish()}},get presenter(){return presenter},get permission(){return permission},get mode(){return mode},get paused(){return paused},get connected(){return connected}}
}

