'use strict';
// Isolated self-study preview. Existing bank, scoring and quiz renderer are reused.
window.studyFlow=(()=>{
 const PAGE_SIZE=10;
 let groups=[], selected=new Set(), studying=[], shown=0, chooserTopics=[], lastRoute=null, sourcePage='home', studyBack='home';
 const enabled=()=>!student&&!teaching&&!window.studyRoom?.active;
 const loc=()=>langs[state.lang]||'it';
 const txt=(it,en,pcm=en)=>[it,en,pcm][state.lang]||it;
 const lab=(it,en,pcm=en)=>esc(txt(it,en,pcm));
 const route=()=> 'course.html?course='+encodeURIComponent(course)+'&lang='+loc();
 const isSession=()=>String(current).startsWith('flow_');
 const ordered=t=>[...BANK[t]].sort((a,b)=>{
   const ar=String(a.ref||''),br=String(b.ref||'');
   return ar&&br?ar.localeCompare(br,undefined,{numeric:true}):a.id-b.id
 });
 function makeGroups(topics) {
   return topics.flatMap(t=>{
     const list=ordered(t), out=[], native=BUNDLE.nativeSheets?.[t];
     if(native){
       let start=0;
       native.forEach(([count,label],index)=>{
         const rows=list.slice(start,start+count);
         out.push({key:t+'_'+index,t,index,start,nativeTitle:label,rows,ids:rows.map(q=>q.id)});
         start+=count;
       });
       if(start!==list.length)throw Error('Native sheet count mismatch');
       return out;
     }
     for(let i=0;i<list.length;i+=PAGE_SIZE){
       const rows=list.slice(i,i+PAGE_SIZE);
       out.push({key:t+'_'+(i/PAGE_SIZE),t,index:i/PAGE_SIZE,start:i,rows,ids:rows.map(q=>q.id)});
     }return out
   })
 }
 function name(g){return txt('Scheda','Sheet','Sheet')+' '+pad(g.index+1)+(g.nativeTitle?' · '+g.nativeTitle.replace(/^\d+\)\s*/,''):'')}
 function where(g){return title(g.t)+' · '+name(g)}
 function activeGroups(){return groups.filter(g=>selected.has(g.key))}
 function openTopics(topics,direct=false){
   if(!enabled())return false;
   chooserTopics=[...new Set(topics)].filter(t=>Number.isInteger(t)&&BANK[t]?.length);
   if(!chooserTopics.length)return false;
   groups=makeGroups(chooserTopics); selected=new Set(groups.map(g=>g.key));
   studying=[];shown=0;sourcePage=page==='progress'?'progress':'home';
   studyBack=direct?sourcePage:'flowSheets';if(pop.open)pop.close();
   if(direct){const id=Number(query.trim()),index=groups.findIndex(g=>g.ids.includes(id));study(groups,Math.max(0,index));if(index>=0)requestAnimationFrame(()=>document.getElementById('flow-q-'+id)?.scrollIntoView({block:'center'}));}else{page='flowSheets';render()}return true
 }
 function openTopic(t){return openTopics([t],true)}
 function openSelectedTopics(ts){return openTopics(ts)}
 function heading(name,sub=''){
   return '<div class="flowHeader"><button type="button" class="flowBack" data-flow="back" aria-label="'+lab('Indietro','Back')+'">'+ic('back')+'</button><strong>'+esc(name)+'</strong><span>'+esc(sub)+'</span></div>'
 }
 function statsHTML(g){
   const s=stats(g.rows);
   return '<div class="flowStats"><span>'+lab('Corrette','Correct')+'<b class="flowGood">'+s.correct+'</b></span><span>'+lab('Errori','Mistakes')+'<b class="flowBad">'+s.bad.length+'</b></span><span>'+lab('Non risposte','Unanswered')+'<b>'+(g.rows.length-s.count)+'</b></span><span>'+lab('Totale','Total')+'<b>'+g.rows.length+'</b></span></div><div class="flowBar"><span style="width:'+Math.round(100*s.count/g.rows.length)+'%"></span></div>'
 }
 function card(g){
   // Only the topic cover is shown before the student answers.
   return '<article class="flowGroup"><button type="button" class="flowGroupOpen" data-flow="sheet" data-key="'+g.key+'"><div class="flowGroupImage">'+cover(g.t)+'</div><h3>'+esc(name(g))+' · '+esc(title(g.t))+'</h3><p>'+lab('Domande','Questions')+' '+(g.start+1)+'–'+(g.start+g.rows.length)+'</p></button><label class="flowCheck"><input type="checkbox" data-flow-check="'+g.key+'" '+(selected.has(g.key)?'checked':'')+' aria-label="'+esc(where(g))+'"></label><div class="flowProgress">'+statsHTML(g)+'</div></article>'
 }
 function updateSelection(){
   const n=selected.size, count=activeGroups().reduce((a,g)=>a+g.rows.length,0);
   root.querySelector('#flowSelected').textContent=txt(n+' di '+groups.length+' schede selezionate',n+' of '+groups.length+' sheets selected',n+' of '+groups.length+' sheets marked');
   root.querySelector('#flowSelectedCount').textContent=count+' '+w('questions');
   root.querySelector('#flowQuiz').disabled=!n;
   root.querySelectorAll('[data-flow-check]').forEach(x=>x.checked=selected.has(x.dataset.flowCheck));
 }
 function lazyPhotos(){
   const photos=[...root.querySelectorAll('[data-flow-photo]')];
   function load(img){
     const q=byId.get(Number(img.dataset.flowPhoto)); if(!q||!q.card)return;
     visiblePic(q).then(src=>{if(src&&img.isConnected){img.src=src;img.hidden=false}}).catch(()=>{});
   }
   if(!('IntersectionObserver' in window)){photos.forEach(load);return}
   const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){obs.unobserve(e.target);load(e.target)}}),{rootMargin:'150px'});
   photos.forEach(x=>obs.observe(x));
 }
 function sheetPage(){
   const total=groups.reduce((a,g)=>a+g.rows.length,0);
   const name=chooserTopics.length===1?title(chooserTopics[0]):txt('Argomenti selezionati','Selected topics','Selected topics');
   const done=groups.reduce((a,g)=>a+stats(g.rows).count,0);
   root.innerHTML=heading(txt('Scegli scheda','Choose sheet','Choose sheet'),licence())+'<section class="flowIntro"><h1>'+esc(name)+'</h1><p>'+groups.length+' '+lab('Schede','Sheets')+' · '+total+' '+lab('domande','questions')+'</p><strong>'+lab('Completo','Completed')+': '+done+'/'+total+'</strong></section><div class="flowTools"><button data-flow="none">'+lab('Deseleziona tutte','Unselect all','Unmark all')+'</button><button data-flow="one">'+lab('Seleziona','Select','Select')+'</button><button data-flow="all">'+lab('Seleziona tutte','Select all','Mark all')+'</button></div><div id="flowSelected" role="status"></div><div class="flowGroups">'+groups.map(card).join('')+'</div><div class="flowDock"><span id="flowSelectedCount"></span><button id="flowQuiz" data-flow="studySelected">'+lab('Studia le domande','Study questions','Study questions')+' '+ic('arrow')+'</button></div>';
   updateSelection();lazyPhotos()
 }
 function study(list,index=0){
   if(!list.length)return;
   studying=list;shown=Math.max(0,Math.min(index,list.length-1));page='flowStudy';render()
 }
 function counts(q){
   const h=state.flowHistory?.[q.id];
   if(h)return h;
   return q.id in state.log?{good:state.log[q.id]===q.a?1:0,bad:state.log[q.id]!==q.a?1:0}:{good:0,bad:0}
 }
 function tool(act,label,icon,q){return '<button type="button" data-flow="'+act+'" data-id="'+q.id+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+icon+'</button>'}
 const transIcon='<span class="flowLangIcon">文 A</span>';
 function question(q,i){
   const count=counts(q);
   const label=vf(q.a);
   return '<article class="flowQuestion" id="flow-q-'+q.id+'"><div class="flowQuestionTop"><b>'+i+'</b><strong class="'+(q.a?'flowTrue':'flowFalse')+'" aria-label="'+esc(label)+'">'+(q.a?'V':'F')+'</strong></div>'+(q.sign?'<img class="flowSign" src="'+esc(art(q.sign))+'" alt="'+w('sign')+'">':'')+'<h2>'+esc(q.q[state.lang]||q.q[0])+'</h2><div class="flowQuestionTools">'+tool('illustration',txt('Scheda illustrata','Illustrated explanation'),ic('bulb'),q)+tool('speak',txt('Ascolta','Read aloud'),ic('sound'),q)+tool('translation',txt('Traduzione','Translation'),transIcon,q)+tool('manual',txt('Manuale','Handbook'),ic('book'),q)+'</div></article><div class="flowAttempts"><b>'+lab('(TU) Hai risposto:','(YOU) Answered:','(YOU) Answer:')+'</b><div><span class="flowGood">'+lab('Giusto','Correct')+' '+count.good+'</span><span class="flowBad">'+lab('Sbagliato','Incorrect')+' '+count.bad+'</span></div></div>'
 }
 const TEST_LIMIT=40;
 function eligibleIds(list){return [...new Set(list.flatMap(g=>g.ids))].filter(id=>byId.has(id)&&!byId.get(id).qaMissingFigure)}
 function testIds(){return eligibleIds(studying)}
 function shuffled(ids){return sample(ids.map(id=>byId.get(id)).filter(Boolean)).slice(0,TEST_LIMIT)}
 function poolForKey(key){
   const parts=String(key).split('_').slice(1), keys=new Set(), topics=new Set();
   if(parts.length%2)return [];
   for(let i=0;i<parts.length;i+=2){
     const t=Number(parts[i]),s=Number(parts[i+1]);
     if(Number.isInteger(t)&&Number.isInteger(s)&&BANK[t]?.length){keys.add(t+'_'+s);topics.add(t)}
   }
   return eligibleIds(makeGroups([...topics]).filter(g=>keys.has(g.key)))
 }
 function studyPage(){
   if(!studying.length){page='flowSheets';sheetPage();return}
   const g=studying[shown],n=studying.reduce((a,x)=>a+x.rows.length,0),eligible=Math.min(TEST_LIMIT,testIds().length);
   const offset=studying.slice(0,shown).reduce((a,x)=>a+x.rows.length,0);
   root.innerHTML=heading(txt('Argomenti','Topics')+' '+licence())+'<div class="flowStudyInfo"><h2>'+esc(where(g))+'</h2><label><span>'+lab('Scegli scheda','Choose sheet')+'</span><select id="flowStudySelect">'+studying.map((x,i)=>'<option value="'+i+'" '+(i===shown?'selected':'')+'>'+esc(where(x))+'</option>').join('')+'</select></label><p>'+g.rows.length+' '+lab('domande caricate','questions loaded')+' · '+n+' '+lab('totali','total selected')+'</p><button class="outline compact" type="button" data-flow="sheets">'+lab('Scegli schede','Choose sheets')+'</button></div><div class="flowQuestions">'+g.rows.map((q,i)=>question(byId.get(q.id),offset+i+1)).join('')+'</div><div class="flowSheetNav"><button data-flow="prior" '+(shown===0?'disabled':'')+'>'+ic('back')+' '+lab('Scheda precedente','Previous sheet')+'</button><button data-flow="nextSheet" '+(shown===studying.length-1?'disabled':'')+'>'+lab('Prossima scheda','Next sheet')+' '+ic('arrow')+'</button></div><div class="flowDock flowTestDock"><button data-flow="start" '+(eligible?'':'disabled')+'>'+ic('play')+' '+lab('Inizia il test','Start the test','Start test')+' · '+eligible+'</button></div>';
   root.querySelector('#flowStudySelect').onchange=e=>{shown=Number(e.target.value);render()}
 }
 function start(){
   const ids=shuffled(testIds());
   if(!ids.length)return;
   // Draw a fresh set of up to 40 unique eligible questions from the selected study sheets.
   const key='flow_'+studying.map(g=>g.key).join('_');
   const list=studying.map(g=>g.key); lastRoute={topics:chooserTopics.slice(),selected:[...selected],list,shown,sourcePage,studyBack};
   quizOptions((instant,italianOnly)=>begin(key,ids,true,false,40,false,{practiceInstant:instant,italianOnly}))
 }
 function fromQuiz(){
   if(!enabled()||!['quiz','result'].includes(page))return false;
   const q=getQ();if(!q)return false;
   chooserTopics=[q.t];groups=makeGroups(chooserTopics);selected=new Set(groups.map(g=>g.key));sourcePage='home';studyBack='home';
   const g=groups.find(g=>g.ids.includes(q.id));if(!g)return false;
   if(pop.open)pop.close();study([g]);
   requestAnimationFrame(()=>document.getElementById('flow-q-'+q.id)?.scrollIntoView({block:'center'}));
   return true
 }
 function backFromQuiz(){
   if(!enabled()||!isSession()||!['quiz','result'].includes(page))return false;
   if(lastRoute){
     sourcePage=lastRoute.sourcePage;studyBack=lastRoute.studyBack;chooserTopics=lastRoute.topics;groups=makeGroups(chooserTopics);selected=new Set(lastRoute.selected);
     const list=lastRoute.list.map(k=>groups.find(g=>g.key===k)).filter(Boolean);
     if(list.length){study(list,lastRoute.shown);return true}
   }
   return fromQuiz()
 }
 function restart(){
   if(!enabled()||!isSession()||!session())return false;
   const key=current,pool=poolForKey(key),ids=shuffled(pool.length?pool:session().ids);
   if(!ids.length)return false;
   quizOptions((instant,italianOnly)=>begin(key,ids,true,false,40,false,{practiceInstant:instant,italianOnly}));return true
 }
 function track(id,ok){
   if(!isSession())return;
   state.flowHistory??={};const h=state.flowHistory[id]??={good:0,bad:0};
   h[ok?'good':'bad']++;state.flowHistory[id]=h
 }
 function back(){
   if(page==='flowStudy'){page=studyBack;render();return}
   if(page==='flowSheets'){page=sourcePage;render();return}
   location.href=route()
 }
 function explain(q){
   openDialog('<h2>'+w('card')+'</h2><div class="flowIllustration"><img id="flowExplain" hidden alt="'+w('card')+'"></div><p id="flowNoPic"></p><strong>'+w('label')+' · '+esc(vf(q.a))+'</strong><p>'+esc(q.e?.[state.lang]||q.e?.[0]||'')+'</p>','flowStudyDialog');
   const img=pop.querySelector('#flowExplain'), empty=pop.querySelector('#flowNoPic');
   const missing=()=>{empty.textContent=txt('Illustrazione non disponibile per questa domanda.','Illustration unavailable for this question.','No picture for this question.')};
   if(q.card)visiblePic(q).then(src=>{if(img.isConnected&&src){img.src=src;img.hidden=false}else missing()}).catch(missing);
   else if(q.sign){img.src=art(q.sign);img.hidden=false}else missing()
 }
 function translation(q){
   openDialog('<h2>'+lab('Traduzione','Translation')+'</h2>'+langs.map((l,i)=>'<h3>'+['Italiano','English','Pidgin English'][i]+'</h3><p>'+esc(q.q[i]||q.q[0])+'</p>').join(''),'flowStudyDialog')
 }
 function speakStudy(q){
   if(!('speechSynthesis' in window)){toast(txt('Voce non disponibile','Voice unavailable'));return}
   const u=new SpeechSynthesisUtterance(q.q[state.lang]||q.q[0]);u.lang=['it-IT','en-GB','en-NG'][state.lang];u.rate=.95;
   const voices=speechSynthesis.getVoices(),voice=voices.find(v=>v.lang===u.lang)||voices.find(v=>v.lang.startsWith(u.lang.slice(0,2)));if(voice)u.voice=voice;
   speechSynthesis.cancel();speechSynthesis.speak(u)
 }
 function manual(){
   openDialog('<h2>'+lab('Manuale','Handbook')+' · '+esc(licence())+'</h2><p>'+lab('Il manuale completo è disponibile nell’app PRODRIVE.','The full handbook is available in the PRODRIVE app.')+'</p><p><a class="flowAppLink" href="https://play.google.com/store/apps/details?id=com.prodrivemj.patentequiz" target="_blank" rel="noopener">'+lab('Apri l’app','Open app')+'</a></p>','flowStudyDialog')
 }
 document.addEventListener('change',e=>{
   const box=e.target.closest('[data-flow-check]');if(!box)return;
   if(box.checked)selected.add(box.dataset.flowCheck);else selected.delete(box.dataset.flowCheck);updateSelection()
 });
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-flow]');if(!b||b.disabled)return;e.preventDefault();
   const a=b.dataset.flow, q=byId.get(Number(b.dataset.id));
   switch(a){
   case 'back':back();break;
   case 'sheets':studyBack='flowSheets';page='flowSheets';render();break;
   case 'none':selected.clear();updateSelection();break;
   case 'one':if(groups.length&&!selected.size)selected.add(groups[0].key);updateSelection();break;
   case 'all':selected=new Set(groups.map(g=>g.key));updateSelection();break;
   case 'sheet':{const g=groups.find(g=>g.key===b.dataset.key);if(g){studyBack='flowSheets';study([g])}break}
   case 'studySelected':studyBack='flowSheets';study(activeGroups());break;
   case 'prior':if(shown>0){shown--;render()}break;
   case 'nextSheet':if(shown<studying.length-1){shown++;render()}break;
   case 'start':start();break;
   case 'illustration':if(q)explain(q);break;
   case 'translation':if(q)translation(q);break;
   case 'speak':if(q)speakStudy(q);break;
   case 'manual':manual();break;
   }
 });
 function draw(){
   if(!enabled())return false;
   if(page==='flowSheets'){sheetPage();return true}
   if(page==='flowStudy'){studyPage();return true}
   return false
 }
 return {draw,openTopic,openSelectedTopics,fromQuiz,backFromQuiz,restart,isSession,track}
})();
