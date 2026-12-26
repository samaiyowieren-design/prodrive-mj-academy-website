'use strict';
// Call state lives across quiz renders. Only the presenter changes what the room sees.
window.createClassCall=function(r,{send,sync,leave}){
 const host=r.host, me=r.id, lead=host?me:r.lead, roomEl=$('#vRoom')
 const local=[null,null,null], peers=new Map(), remote=new Map()
 let mode='quiz',paused=null,connected=false,dead=false,revision=0,videoPage=0,epoch=0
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
 el('avActions').innerHTML='<span id="avSound"></span><button id="avDiscuss" class="avGold"></button><button id="avQuick" hidden></button>'
 roomEl.insertAdjacentHTML('beforeend',`
  <div id="avMsg" role="status"></div><button id="avRetry" class="avGold" hidden></button>
  <section id="avStage" hidden>
   <div id="avHeading"><strong></strong><button id="avStop" class="avRed"></button></div>
   <div id="avConsent"><span></span><button id="avJoin" class="avGold"></button></div>
   <div id="avDisplay"><div id="avSharePane" hidden><video id="avCast" autoplay muted playsinline></video><span></span></div>
    <div id="avFaces"><div id="avGrid"></div><div id="avPages"><button id="avPrev">‹</button><b></b><button id="avNext">›</button></div></div>
   </div>
   <div id="avModes"><button id="avQuiz" class="avGold"></button><button id="avShare"></button></div>
   <div id="avBar"><button id="avMic"></button><button id="avCam"></button><button id="avPeople"></button><button id="avChat"></button><button id="avEnd" class="avRed"></button></div>
  </section>`)
 function label(id,name,text,off=false){
  const b=el(id);b.title=text;b.setAttribute('aria-label',text)
  b.innerHTML=icon(name,off)
 }
 const info=text=>{if(!dead)el('avMsg').textContent=text}
 function labels(){
  const show=mode==='screen',quiz=mode==='quiz'
  roomEl.closest('.vStudio')?.classList.toggle('vCalling',!quiz)
  el('avStage').hidden=quiz;el('avActions').hidden=!quiz
  el('avSound').innerHTML=ic('sound')+tr('Audio per tutti|Audio for everyone|Audio for everybody')
  el('avDiscuss').hidden=!host
  el('avDiscuss').innerHTML=icon('video')+tr('Torna alla videochiamata|Return to video call|Go back to video call')
  el('avQuick').hidden=!connected
  el('avConsent').hidden=connected
  el('avConsent').querySelector('span').textContent=tr('Microfono e video spenti. La chiamata diretta può mostrare il tuo IP. Fino a 4 persone, se la connessione fallisce, le immagini della videocamera attiva passano cifrate dal servizio di gruppo.|Mic and camera start off. Direct calls may reveal your IP. In groups of up to 4, encrypted camera frames use the group service if the direct link fails.|Mic and camera dey off. Direct call fit show your IP. For up to 4 people, if direct call fail, group service go pass encrypted pictures from camera wey dey on.')
  el('avJoin').textContent=tr('Collegati|Connect|Connect')
  el('avHeading').querySelector('strong').textContent=show?host?tr('Stai condividendo lo schermo|You are sharing your screen|You dey share your screen'):tr('Schermo condiviso|Shared screen|Shared screen'):tr('Videochiamata|Video call|Video call')
  el('avStop').hidden=!host||!show;el('avStop').textContent=tr('Interrompi condivisione|Stop sharing|Stop sharing')
  el('avSharePane').hidden=!show;el('avDisplay').classList.toggle('avSharing',show)
  el('avModes').hidden=!host;el('avQuiz').innerHTML=icon('quiz')+tr('Riprendi quiz|Resume quiz|Continue quiz')
  el('avShare').hidden=show;el('avShare').innerHTML=icon('screen')+tr('Condividi schermo|Share screen|Share screen')
  for(const id of ['avMic','avQuick']){
   label(id,'mic',local[0]?tr('Disattiva microfono|Mute|Mute'):tr('Attiva microfono|Unmute|Open mic'),!local[0])
   el(id).setAttribute('aria-pressed',String(!!local[0]))
  }
  label('avCam','video',local[1]?tr('Spegni videocamera|Stop video|Stop video'):tr('Accendi videocamera|Start video|Start video'),!local[1])
  el('avCam').setAttribute('aria-pressed',String(!!local[1]))
  label('avPeople','people',tr('Partecipanti|People|People'));label('avChat','chat','Chat')
  label('avEnd','end',host?tr('Termina chiamata|End call|End call'):tr('Esci|Leave|Comot'))
  el('avRetry').textContent=tr('Attiva audio|Enable audio|Allow sound')
  for(const id of ['avMic','avCam'])el(id).disabled=!connected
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
 el('avRetry').onclick=unlock
 function follow(m){
  if(host||dead)return
  const next=['screen','call'].includes(m.mode)?m.mode:'quiz'
  if(next!==mode)switchMode(next)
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
  epoch++;clearPreviews();if(next!=='screen')stop(2)
  if(next==='quiz'){stop(1);paused=null}
  mode=next;el('rDetail').open=false;info('');labels()
  window.scrollTo(0,0)
  if(next==='quiz'&&host)$('#vNumbers')?.realign?.()
  if(host)sync()
  publish()
 }
 const discuss=()=>{if(host)switchMode('call')}
 el('avDiscuss').onclick=el('avStop').onclick=discuss
 el('avQuiz').onclick=()=>{if(host)switchMode('quiz')}
 el('avEnd').onclick=el('rExit').onclick=()=>{
  if(!host||confirm(tr('Terminare il gruppo per tutti?|End the group for everyone?|End group for everybody?')))leave()
 }
 el('avChat').onclick=el('avPeople').onclick=e=>{
  el('rDetail').open=true;el('rCount').classList.remove('rUnread')
  if(e.currentTarget===el('avChat'))el('rChat').querySelector('input').focus()
  else el('rDetail').scrollIntoView({block:'center'})
 }
 el('avJoin').onclick=()=>{
  if(!window.RTCPeerConnection)return info(tr('Prova un altro browser per le chiamate.|Try another browser for calls.|Try another browser for calls.'))
  connected=true;info('');labels();unlock();publish()
 }
 async function toggle(i){
  if(!connected||dead||i===2&&!host)return
  if(local[i]){stop(i);labels();publish();return}
  const version=epoch
  info('')
  try{
   const devices=navigator.mediaDevices
   const stream=i===2?await devices.getDisplayMedia({video:{frameRate:{ideal:10,max:15}},audio:false}):
    await devices.getUserMedia(i?{video:{width:{ideal:320},height:{ideal:240},frameRate:{ideal:12}},audio:false}:{audio:{echoCancellation:true,noiseSuppression:true},video:false})
   if(dead||!connected||version!==epoch||local[i]){stream.getTracks().forEach(t=>t.stop());return}
   const track=local[i]=stream.getTracks()[0]
   track.onended=()=>{if(local[i]!==track)return;stop(i);if(i===2)discuss();else {labels();publish()}}
   if(i===2)switchMode('screen');else {labels();publish()}
  }catch{
   if(!dead&&epoch===version)info(i===2?tr('Condivisione annullata o non disponibile. Riprendi il quiz o usa un computer.|Sharing cancelled or unavailable. Resume the quiz or use a computer.|Screen no share. Continue quiz or use computer.'):tr('Controlla i permessi di microfono e videocamera.|Check microphone and camera permissions.|Check mic and camera permission.'))
  }
 }
 el('avMic').onclick=el('avQuick').onclick=()=>toggle(0)
 el('avCam').onclick=()=>toggle(1)
 el('avShare').onclick=()=>{
  if(!navigator.mediaDevices?.getDisplayMedia)return info(tr('Per condividere lo schermo usa un computer. Qui puoi condividere il quiz.|Use a computer to share a screen. You can still present the quiz here.|Use computer to share screen. You fit share quiz here.'))
  if(!connected){el('avJoin').focus();return info(tr('Prima tocca Collegati.|Tap Connect first.|Tap Connect first.'))}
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
  return !dead&&connected&&r.ready&&mode!=='quiz'&&r.people.size<=4&&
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
 function backupTick(){
  if(dead)return
  if(!connected||!r.ready||mode==='quiz'||r.people.size>4){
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
  const screen=mode==='screen'&&(host?local[2]:peers.get(lead)?.tracks[2])
  attach(el('avCast'),screen)
  el('avSharePane').querySelector('span').textContent=screen?'':connected?tr('Connessione allo schermo…|Connecting to screen…|Dey connect…'):tr('Tocca Collegati|Tap Connect|Tap Connect')
  const grid=el('avGrid'),ids=mode==='quiz'?[]:visible()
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
   const track=mine?local[1]:other?.cam&&peers.get(id)?.tracks[1]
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
  for(const id of remote.keys())if(!r.people.has(id)){close(id);remote.delete(id);wants.delete(id);previews.delete(id);waiting.delete(id)}
  videoPage=Math.max(0,Math.min(videoPage,Math.ceil(r.people.size/6)-1))
  labels();paint()
  if(key!==lastRoster){lastRoster=key;if(connected)publish()}
 }
 function announce(){
  if(dead||!r.ready)return
  send({op:'state',rev:++revision,light:true,on:connected,mic:!!local[0],cam:!!local[1],share:!!local[2],visible:mode==='quiz'?[]:visible()}).catch(()=>{})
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
  return [local[0],other?.visible.includes(me)?local[1]:null,host?local[2]:null]
 }
 function needed(id){
  const other=remote.get(id)
  return !dead&&connected&&r.people.has(id)&&other?.on&&(outgoing(id).some(Boolean)||other.mic||
    other.cam&&mode!=='quiz'&&visible().includes(id)||id===lead&&other.share)
 }
 // Each pair negotiates once, with separate fixed senders for mic, camera and the host's screen.
 function update(p){
  if(!p.ready)return
  const tracks=outgoing(p.id)
  p.pc.getTransceivers().forEach((t,i)=>{
   if(i<3&&t.sender.track!==tracks[i])t.sender.replaceTrack(tracks[i]).catch(()=>fail(p))
  })
 }
 function refresh(id){
  const p=peers.get(id)
  if(p){
   if(!needed(id)&&Date.now()-p.used>25000)close(id)
   else {if(needed(id))p.used=Date.now();update(p)}
   return
  }
  if(!needed(id)||me>id)return
  negotiate(id).catch(()=>{})
 }
 function newPeer(id,tag){
  const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}],bundlePolicy:'max-bundle'})
  const p={pc,tag,id,used:Date.now(),audio:new Audio(),tracks:[],ice:[],readyForIce:false}
  peers.set(id,p)
  p.timer=setTimeout(()=>fail(p),19000)
  pc.oniceconnectionstatechange=()=>{
   if(peers.get(id)!==p)return
   if(['connected','completed'].includes(pc.iceConnectionState)){clearTimeout(p.timer);info('')}
   if(pc.iceConnectionState==='failed')fail(p)
   if(pc.iceConnectionState==='disconnected')p.timer=setTimeout(()=>{if(pc.iceConnectionState==='disconnected')fail(p)},10000)
  }
  pc.ontrack=e=>{
   if(peers.get(id)!==p)return
   const n=pc.getTransceivers().findIndex(t=>t===e.transceiver||t.receiver===e.receiver||t.receiver.track===e.track)
   if(n<0||n>2||n===2&&id!==lead)return
   p.tracks[n]=e.track
   if(n===0){p.audio.srcObject=new MediaStream([e.track]);hear(p)}
   else {e.track.onunmute=e.track.onmute=paint;paint()}
  }
  return p
 }
 async function addCandidates(p){
  if(!p.readyForIce)return
  for(const ice of p.ice.splice(0)){
   if(peers.get(p.id)!==p)return
   try{await p.pc.addIceCandidate(ice)}catch{}
  }
 }
 async function negotiate(id,offer){
  if(offer)close(id)
  const p=newPeer(id,offer?offer.tag:Date.now()),pc=p.pc
  try{
   if(offer){
    await pc.setRemoteDescription({type:'offer',sdp:offer.sdp});p.readyForIce=true;addCandidates(p)
    const slots=pc.getTransceivers()
    if(slots.length!==3||slots.map(t=>t.receiver.track.kind).join()!=='audio,video,video')throw Error()
    slots.forEach(t=>t.direction='sendrecv')
   }else for(const kind of ['audio','video','video'])pc.addTransceiver(kind,{direction:'sendrecv'})
   const tracks=outgoing(id)
   await Promise.all(pc.getTransceivers().map((t,i)=>t.sender.replaceTrack(tracks[i])))
   if(peers.get(id)!==p)return
   p.ready=true;update(p)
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
   await send({op:pc.localDescription.type,sdp:pc.localDescription.sdp,to:id,tag:p.tag},remote.get(id).pub)
   sent=true;trickle()
  }catch{fail(p)}
 }
 function receive(m){
  if(dead||!r.people.has(m.id))return
  const id=m.id,old=remote.get(id)
  if(m.op==='state'){
   if(!Number.isSafeInteger(m.rev)||typeof m.pub!=='string'||m.pub.length!==87||!Array.isArray(m.visible)||m.visible.length>6)return
   if(old&&old.rev>=m.rev&&Date.now()-old.at<30000)return
   remote.set(id,{...m,at:Date.now()})
   if(!m.cam||!m.on){previews.delete(id);waiting.delete(id)}
   if(!m.on)close(id)
   else if(connected){
    if(!old?.on)announce()
    refresh(id)
   }
   paint();return
  }
  if(m.op==='watchBackup'||m.op==='preview'){backup(m);return}
  if(!connected||!old?.on||m.to!==me||!Number.isSafeInteger(m.tag))return
  const live=peers.get(id)
  if(m.op==='retry'&&me<id&&live?.tag===m.tag){
   close(id);refresh(id);return
  }
  if(m.op==='ice'&&live?.tag===m.tag&&Array.isArray(m.list)&&m.list.length<=20){
   for(const ice of m.list)if(typeof ice?.candidate==='string'&&ice.candidate.length<2000&&live.ice.length<40)live.ice.push(ice)
   addCandidates(live);return
  }
  if(typeof m.sdp!=='string'||m.sdp.length>60000)return
  if(m.op==='offer'&&id<me)negotiate(id,m).catch(()=>{})
  const p=peers.get(id)
  if(m.op==='answer'&&me<id&&p&&p.tag===m.tag&&!p.pc.remoteDescription)
   p.pc.setRemoteDescription({type:'answer',sdp:m.sdp}).then(()=>{p.readyForIce=true;addCandidates(p)}).catch(()=>fail(p))
 }
 function pause(){
  epoch++;cancelRead();clearPreviews()
  for(let i=0;i<3;i++)stop(i)
  for(const id of peers.keys())close(id)
  if(connected){connected=false;announce()}
  if(mode==='screen'&&host)discuss()
  if(!dead){labels();paint()}
 }
 const timer=setInterval(()=>{
  if(!connected||dead)return
  if(!r.ready||!host&&Date.now()-r.last>35000){pause();return}
  for(const [id,m] of remote)if(Date.now()-m.at>45000){close(id);remote.delete(id)}
  publish()
 },15000)
 function dispose(){clearInterval(backupTimer);clearInterval(timer);dead=true;pause()}
 return {roster,follow,discuss,receive,pause,dispose,get mode(){return mode},get paused(){return paused},get connected(){return connected}}
}
