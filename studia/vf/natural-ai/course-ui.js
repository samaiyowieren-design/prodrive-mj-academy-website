/* Shared reader integration for every live PRODRIVE course. Loaded before the course runtime. */
'use strict';
const voiceTitle=()=>tr('Voce|Voice|Voice');
const testLabel=()=>tr('Prova voce|Test voice|Test voice');
let activeRead='',playToken=0,pdReadButton=null,pdReadLabel='';
function voicePref(lang=state.lang){const p=window.ProdriveNatural.prefs(lang);return {...p,id:p.gender}}
function voiceId(v){return v.gender}
function localVoices(lang=state.lang){return window.ProdriveNatural.voices(lang)}
function selectedVoice(list,lang=state.lang){return list.find(v=>v.gender===voicePref(lang).gender)||list[0]}
function voiceName(v){return tr('Naturale AI|Natural AI|Natural AI')+' · '+v.name+' · '+(v.gender==='female'?tr('Femminile|Female|Woman'):tr('Maschile|Male|Man'))}
function statusFor(id,button){
 if(id==='preview')return $('#voiceNotice');
 const card=button?.closest('.flowQuestion'),parent=card||$('.vStatus')||$('.statusline')||button?.parentElement;
 if(!parent)return null;
 let status=document.getElementById('pdVoiceStatus');
 if(!status){status=document.createElement('div');status.id='pdVoiceStatus';status.className='pdVoiceStatus';status.setAttribute('role','status')}
 if(status.parentElement!==parent)parent.append(status);
 status.hidden=false;return status
}
function pdStatus(id,button,message,error=false){
 // No normal loading/preparation banner in quizzes or topic cards.
 if(id!=='preview'&&!error){const el=$('#pdVoiceStatus');if(el){el.hidden=true;el.textContent='';el.removeAttribute('data-pd-error')}return}
 const status=statusFor(id,button);if(status){status.hidden=false;status.textContent=message;if(error)status.setAttribute('data-pd-error','1');else status.removeAttribute('data-pd-error')}else if(message&&error)toast(message)
}
function restoreButton(){
 if(pdReadButton){pdReadButton.removeAttribute('aria-busy');pdReadButton.classList.remove('pdReading');if(pdReadLabel)pdReadButton.setAttribute('aria-label',pdReadLabel);else pdReadButton.removeAttribute('aria-label')}
 pdReadButton=null;pdReadLabel=''
}
function endRead(message=''){
 const previous=activeRead,button=pdReadButton;
 restoreButton();activeRead='';speaking=false;
 if(previous&&message)pdStatus(previous,button,message,true);
 else if(previous&&previous!=='preview'){const status=$('#pdVoiceStatus');if(status)status.hidden=true}
 if(previous==='preview'&&!message){const el=$('#voiceNotice');if(el)el.textContent=tr('Riproduzione completata.|Playback completed.|Playback don finish.')}
 if(previous==='read'||previous==='whyRead')window.studyRoom?.changed()
}
function stopAudio(){
 playToken++;
 const previous=activeRead;if(previous)window.prodriveReader?.cancel();endRead();
 if(previous==='read'||previous==='whyRead')window.studyRoom?.read('')
}
function naturalError(e){
 if(String(e).includes('audio-locked'))return tr('Tocca di nuovo il pulsante audio per attivarlo.|Tap the speaker again to enable audio.|Tap speaker again to allow audio.');
 if(String(e).includes('model-loading-timeout'))return tr('Il modello AI non è ancora pronto. Riprova con Chrome o Edge aggiornato.|AI audio is not ready yet. Retry with updated Chrome or Edge.|AI audio never ready yet. Retry with updated Chrome or Edge.');
 if(String(e).includes('model-timeout'))return tr('Preparazione troppo lenta. Riprova con internet attivo: il modello già scaricato resta disponibile.|Preparation took too long. Retry with internet enabled; downloaded model data is kept.|E take too long. Retry with internet on.');
 return tr('Audio AI non disponibile. Riprova con internet attivo.|AI audio could not load. Retry with internet enabled.|AI audio no load. Try again with internet on.')+' ('+String(e).slice(0,120)+')'
}
function speakNaturalText(id,text,button,lang=state.lang){
 if(window.studyRoom?.follow)return;
 if(activeRead===id){stopAudio();return}
 stopAudio();
 const voice=selectedVoice(localVoices(lang),lang),rate=voicePref(lang).rate;
 if(!window.ProdriveNatural.available()){pdStatus(id,button,tr('Usa Chrome o Edge aggiornato per la voce AI.|Use an updated Chrome or Edge browser for AI audio.|Use updated Chrome or Edge for AI voice.'),true);return}
 if(!String(text||'').trim()){pdStatus(id,button,tr('Nessun testo da leggere.|No text to read.|No text to read.'),true);return}
 const token=playToken;
 activeRead=id;speaking=true;pdReadButton=button||null;pdReadLabel=button?.getAttribute('aria-label')||'';
 if(button){button.setAttribute('aria-busy','true');button.classList.add('pdReading');button.setAttribute('aria-label',tr('Ferma lettura|Stop reading|Stop reading'))}
 pdStatus(id,button,tr('Caricamento audio AI…|Loading AI audio…|AI audio dey load…'));
 // Tell students immediately so their own chosen voice prepares in parallel.
 if(id==='read'||id==='whyRead'){window.studyRoom?.read(id,rate);window.studyRoom?.changed()}
 window.prodriveReader.play({text,voice,rate,
  onProgress(stage,percent){if(token!==playToken)return;if(stage==='generating'){if(id==='preview'){const status=$('#voiceNotice');if(status)status.textContent=''}else{const status=$('#pdVoiceStatus');if(status){status.hidden=true;status.textContent=''}}return}pdStatus(id,button,stage==='download'?tr('Download modello AI (primo uso)|Downloading AI model (first use)|AI model dey download')+' '+Math.round(percent||0)+'%':tr('Caricamento voce AI…|Loading AI voice…|AI voice dey load…'))},
  onStart(){if(token!==playToken)return;if(id==='preview'){const status=$('#voiceNotice');if(status)status.textContent=''}else{const status=$('#pdVoiceStatus');if(status){status.hidden=true;status.textContent='';status.removeAttribute('data-pd-error')}};if(id!=='preview')window.prodrivePrepareQuestion?.()},
  onEnd(){if(token===playToken){endRead();window.prodrivePrepareQuestion?.()}},
  onError(e){if(token!==playToken)return;endRead(naturalError(e));if(id==='read'||id==='whyRead')window.studyRoom?.read('')}
 })
}
function speak(id='read'){
 if(window.studyRoom?.follow)return;
 if(id!=='preview'&&(page!=='quiz'||id==='whyRead'&&!canShow()))return;
 const q=id==='preview'?null:getQ(),sample=tr('Benvenuti in aula. Oggi studiamo insieme i segnali stradali.|Welcome to class. Today we will study road signs together.|Welcome to class. Today we go learn about road signs together.');
 const texts=q?.[id==='whyRead'?'e':'q'];
 const language=id==='preview'||texts?.[state.lang]?state.lang:0;
 speakNaturalText(id,id==='preview'?sample:(texts?.[language]||''),$('#'+id),language)
}
function speakStudyNatural(q,button){
 if(q){const language=q.q[state.lang]?state.lang:0;speakNaturalText('study-'+q.id,q.q[language],button,language);pdPrepareVisible(q)}
}

let pdPrepareTimer=0;
function pdPrepareVisible(clicked=null){
 const reader=window.prodriveReader;if(!reader)return;
 try{
  let questions=[];
  if(page==='quiz'){
   const q=getQ();if(q)questions.push(q);
   const s=session();for(const id of s?.ids?.slice(s.i+1,s.i+3)||[]){const upcoming=byId.get(id);if(upcoming)questions.push(upcoming)}
  }else{
   const cards=Array.from(document.querySelectorAll('.flowQuestion[id^="flow-q-"]'));
   let best=Infinity,index=-1;
   if(clicked)index=cards.findIndex(c=>Number(c.id.slice(7))===Number(clicked.id));
   if(index<0)for(let i=0;i<cards.length;i++){
    const r=cards[i].getBoundingClientRect();if(r.bottom<=0||r.top>=window.innerHeight)continue;
    const distance=Math.abs((r.top+r.bottom)/2-window.innerHeight/2);
    if(distance<best){best=distance;index=i}
   }
   if(index>=0)questions=cards.slice(index,index+3).map(c=>byId.get(Number(c.id.slice(7)))).filter(Boolean);
  }
  if(!questions.length){if(!reader.active)reader.discardPrepared();return}
  const items=questions.map(q=>{const lang=q.q?.[state.lang]?state.lang:0;return {text:q.q?.[lang],voice:selectedVoice(localVoices(lang),lang),rate:voicePref(lang).rate}});
  reader.prepareMany(items)
 }catch{}
}
window.prodrivePrepareQuestion=()=>{
 clearTimeout(pdPrepareTimer);pdPrepareTimer=setTimeout(pdPrepareVisible,180);
};
window.addEventListener('scroll',()=>{if(document.querySelector('.flowQuestion'))window.prodrivePrepareQuestion()},{passive:true,capture:true});

function voiceDialog(){personalVoiceDialog()}
function personalVoiceDialog(){
 let dialog=$('#personalVoice');
 if(!dialog){dialog=document.createElement('dialog');dialog.id='personalVoice';dialog.className='voiceDialog';document.body.append(dialog)}
 if(dialog.open)return;
 const following=!!window.studyRoom?.follow;
 dialog.innerHTML='<h2>'+voiceTitle()+'</h2><p>'+tr('Scegli Nicola o Sara. La scelta rimane su questo dispositivo e vale per tutte le letture.|Choose Nicola or Sara. Your choice is saved on this device for every reading.|Choose Nicola or Sara. Your choice go stay for this device.')+'</p>'+
 '<label>'+tr('Voce di lettura|Reading voice|Reading voice')+'<select id="deviceVoice">'+localVoices().map(v=>'<option value="'+voiceId(v)+'">'+esc(voiceName(v))+'</option>').join('')+'</select></label>'+
 '<label>'+tr('Velocità|Speed|Speed')+'<select id="pace"><option value="1">1×</option><option value="0.9">0.9×</option><option value="0.8">0.8×</option></select></label>'+
 '<p role="status" id="voiceNotice">'+tr('La voce legge il testo in tempo reale. Il modello si scarica al primo uso; la domanda visibile viene preparata in memoria.|The voice reads the text live. The first use downloads the model; the current question is prepared in memory.|Voice dey read live. The first time e downloads the model; e prepares the question for memory.')+'</p>'+
 '<div class="actions">'+(following?'':'<button type="button" class="gold" id="preview">'+ic('sound')+testLabel()+'</button>')+'<button type="button" class="outline" id="personalVoiceDone">'+tr('Fine|Done|Done')+'</button></div>';
 const choice=dialog.querySelector('#deviceVoice'),pace=dialog.querySelector('#pace');
 choice.value=voicePref().gender;pace.value=String(voicePref().rate);
 function saveChoice(){
  if(activeRead==='preview')stopAudio();
  window.ProdriveNatural.save(choice.value,Number(pace.value));
  try{void window.prodriveReader.unlock().catch(()=>{})}catch{}
 }
 choice.onchange=pace.onchange=saveChoice;
 dialog.querySelector('#preview')?.addEventListener('click',()=>speak('preview'));
 dialog.querySelector('#personalVoiceDone').onclick=()=>{saveChoice();dialog.close()};
 dialog.onclose=()=>{if(activeRead==='preview')stopAudio();window.prodrivePrepareQuestion?.()};
 dialog.showModal()
}

