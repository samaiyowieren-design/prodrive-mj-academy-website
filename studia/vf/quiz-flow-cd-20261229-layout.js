'use strict';
window.studyUI=(()=>{
 let lastSession,offset=0,pen=false
 const turn=()=>window.studyRoom?.active
 const sButton=(act,label,content,cl='',attrs='')=>btn(act,content,cl,'aria-label="'+esc(label)+'" title="'+esc(label)+'" '+attrs)
 const tg='Italiano|English|Pidgin English'.split('|')
function ribbons(){
 return '<div class="vFlags">'+langs.map((code,i)=>{
 const cloth=code==='en'?
   '<path fill="#fff" d="M0 0h110v56H0z"/><path fill="#cd1032" d="M50 0h10v56H50z M0 20C42 37 63 -1 110 16v9C63 8 42 46 0 29z"/>':
   '<path fill="'+(i===0?'#00954e':'#008859')+'" d="M0 0h110v56H0z"/><path fill="white" d="M39 0h34l-8 56H31z"/>'+(i===0?'<path fill="#e91029" d="M73 0h40v56H65z"/>':'');
 const curve='M2 5C35 29 73 -11 108 7L97 18L105 33C68 12 33 55 2 32L13 20Z';
 return '<button data-act="phoneLang" data-i="'+i+'" aria-pressed="'+(i===state.lang)+'" '+(translationsDisabled()&&i!==0?'disabled':'')+'><svg aria-hidden="true" viewBox="0 0 110 46" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="flow'+i+'"><path d="'+curve+'"/></clipPath><linearGradient id="silk'+i+'" x1="0%" y1="50%" x2="100%" y2="62%">'+
 '<stop offset="0" stop-color="#000" stop-opacity=".33"/><stop offset=".23" stop-color="#fff" stop-opacity=".36"/><stop offset=".43" stop-color="#000" stop-opacity=".11"/><stop offset=".62" stop-color="#000" stop-opacity=".22"/><stop offset=".81" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#000" stop-opacity=".27"/></linearGradient></defs>'+
 '<g clip-path="url(#flow'+i+')">'+cloth+'<path d="M0 0h110v50H0z" fill="url(#silk'+i+')"/><path d="'+curve+'" stroke="#ffffff70" stroke-width="1.2" fill="none"/></g></svg><span>'+['Italiano','English','Pidgin English'][i]+'</span></button>'
 }).join('')+'</div>';
}

 // Multi-topic practice is local self-study; it never changes the classroom.
 const topicSelections=new Map();
 function selectedTopics(){
  if(!topicSelections.has(course))topicSelections.set(course,new Set());
  const selected=topicSelections.get(course);
  for(const t of selected)if(!BANK[t]?.length)selected.delete(t);
  return selected
 }
 function topicSelectionText(n){
  return n+' '+tr(n===1?'argomento selezionato|topic selected|topic selected':'argomenti selezionati|topics selected|topics selected')
 }
 function topicStartText(n){
  return '▶ '+tr('Inizia quiz|Start quiz|Start quiz')+' · '+n+' '+tr(n===1?'argomento|topic|topic':'argomenti|topics|topics')
 }
 function syncTopicPicker(){
  const selected=selectedTopics(),n=selected.size;
  const row=root.querySelector('#topicChoiceBar'),dock=root.querySelector('#topicChoiceDock');
  if(!row||!dock)return;
  row.querySelector('[data-topic-count]').textContent=topicSelectionText(n);
  row.querySelector('[data-topic-clear]').disabled=!n;
  row.querySelector('[data-topic-all]').disabled=BANK.every((qs,t)=>!qs.length||selected.has(t));
  dock.hidden=!n;
  dock.querySelector('button').textContent=topicStartText(n);
  for(const wrapper of root.querySelectorAll('.topicPickWrap')){
   const t=Number(wrapper.dataset.topic),on=selected.has(t),check=wrapper.querySelector('.topicCheck');
   wrapper.classList.toggle('topicChecked',on);
   check.setAttribute('aria-checked',String(on));
   check.setAttribute('aria-label',tr(on?'Deseleziona argomento|Deselect topic|Unmark topic':'Seleziona argomento|Select topic|Mark topic')+' '+pad(BUNDLE.nativeTopicNumbers?.[t]??(t+1))+' · '+title(t));
   check.querySelector('span').textContent=on?'✓':''
  }
 }
 function topicQuiz(scope){
  const topics=[...new Set(scope??selectedTopics())].filter(t=>Number.isInteger(t)&&BANK[t]?.length);
  if(!topics.length)return false;
  if(window.studyFlow?.openSelectedTopics(topics))return true;
  const groups=topics.map(t=>BANK[t]),limit=40;
  const pool=[...new Map(groups.flat().map(q=>[q.id,q])).values()];
  // Represent each marked topic where possible, then mix remaining questions.
  const first=[...new Set(groups.slice(0,limit).map(qs=>sample(qs)[0]))];
  const chosen=new Set(first);
  const rest=sample(pool.filter(q=>!chosen.has(q.id))).slice(0,Math.max(0,limit-first.length));
  const ids=sample([...first,...rest].map(id=>({id})));
  if(!ids.length)return false;
  startPractice('selectedTopics',ids,true,null,topics);
  return true
 }
 function repeatTopics(){
  if(page!=='result'||current!=='selectedTopics')return false;
  const s=session(),scope=s.topicScope??s.ids.map(id=>byId.get(id)?.t);
  return topicQuiz(scope)
 }
 function topicPicker(){
  const grid=root.querySelector('#cards');
  if(student||page!=='home'||window.studyRoom?.active||!grid)return;
  let row=root.querySelector('#topicChoiceBar');
  if(!row){
   row=document.createElement('div');row.id='topicChoiceBar';
   row.innerHTML='<strong data-topic-count role="status" aria-live="polite"></strong><div><button type="button" data-topic-clear>'+esc(tr('Deseleziona tutti|Clear all|Unmark all'))+'</button><button type="button" data-topic-all>'+esc(tr('Seleziona tutti|Select all|Mark all'))+'</button></div>';
   grid.before(row);
   row.querySelector('[data-topic-clear]').onclick=()=>{selectedTopics().clear();syncTopicPicker()};
   row.querySelector('[data-topic-all]').onclick=()=>{const selected=selectedTopics();BANK.forEach((qs,t)=>{if(qs.length)selected.add(t)});syncTopicPicker()}
  }
  let dock=root.querySelector('#topicChoiceDock');
  if(!dock){
   dock=document.createElement('div');dock.id='topicChoiceDock';dock.hidden=true;
   const start=document.createElement('button');start.type='button';start.onclick=()=>topicQuiz();
   dock.append(start);grid.after(dock)
  }
  for(const tile of [...grid.querySelectorAll('button.tile[data-act="open"][data-t]')]){
   if(tile.parentElement.classList.contains('topicPickWrap'))continue;
   const t=Number(tile.dataset.t),wrapper=document.createElement('div'),check=document.createElement('button');
   wrapper.className='topicPickWrap';wrapper.dataset.topic=String(t);
   check.type='button';check.className='topicCheck';check.setAttribute('role','checkbox');
   check.innerHTML='<span aria-hidden="true"></span>';
   check.onclick=()=>{const selected=selectedTopics();if(selected.has(t))selected.delete(t);else selected.add(t);syncTopicPicker()};
   tile.before(wrapper);wrapper.append(tile,check)
  }
  syncTopicPicker()
 }
 function prepare(){
  words.selectedTopics='Argomenti selezionati|Selected topics|Selected topics';
  words.shared='Scheda condivisa|Shared questions|Shared questions'
  if(!window.prodriveB||BUNDLE.course!=='B')return
  for(const q of BUNDLE.bank.B.flat()){
   const row=window.prodriveB[q.id];if(!row)continue
   q.deck=row.slice(0,3);q.card='b'+q.id+'.webp';q.q=[q.q[0],row[3],row[4]];q.e=row.slice(5,8)
  }
  window.prodriveB=null
 }
 const decks=new Map(),urls=new Map()
 async function card(q){
  if(urls.has(q.id))return urls.get(q.id)
  const [file,pos,len]=q.deck
  if(!decks.has(file)){
   if(decks.size>=4)decks.delete(decks.keys().next().value)
   decks.set(file,fetch('vf/b'+file+'.bin').then(res=>{if(!res.ok)throw Error();return res.blob()}).catch(e=>{decks.delete(file);throw e}))
  }
  const blob=await decks.get(file)
  if(blob.size<pos+len)throw Error()
  if(urls.size>35){const old=urls.keys().next().value;URL.revokeObjectURL(urls.get(old));urls.delete(old)}
  const url=URL.createObjectURL(blob.slice(pos,pos+len,'image/webp'));urls.set(q.id,url);return url
 }
 // Describe quiz controls only. Never copy page HTML, chat drafts, invitations or
 // admission dialogs. Each browser uses its own course data and image renderer.
 const liveView=()=>window.studyRoom?.view
 const following=()=>!!window.studyRoom?.follow
 // Lock the lesson, not the surrounding room. Chat, leaving, and optional
 // viewing of a host's desktop stream are local participant controls.
 function lockQuiz(){
  for(const b of root.querySelectorAll('.vWork button,.vToolsRow button,.vFlags button,#vTools button'))b.disabled=true
 }
 function lockDialog(){
  pop.querySelector('.close')?.remove()
  for(const b of pop.querySelectorAll('button,input'))b.disabled=true
  for(const summary of pop.querySelectorAll('summary')){
   summary.tabIndex=-1;summary.setAttribute('aria-disabled','true')
  }
  const exit=document.createElement('button')
  exit.type='button';exit.className='vLeaveLesson'
  exit.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M2 12q10-9 20 0l-3 4-4-2v-3H9v3l-4 2z"/></svg> '+tr('Lascia la lezione|Leave class|Comot from class')
  exit.onclick=()=>studyRoom.leave()
  const dock=document.createElement('div');dock.className='vHangFooter';dock.append(exit);pop.append(dock)
  const heading=pop.querySelector('h2,img')
  if(heading){heading.tabIndex=-1;heading.setAttribute('autofocus','')}
 }
 function block(e){e.preventDefault();e.stopImmediatePropagation()}

 const changed=()=>window.studyRoom?.changed()
 const ratio=(n,d)=>d>0?Math.round(1000*Math.max(0,Math.min(1,n/d))):0
 function panel(){
  if(!pop.open)return ''
  if(pop.classList.contains('vReview'))return 'review'
  if(pop.classList.contains('vExplain'))return 'why'
  if(pop.classList.contains('vLang'))return 'language'
  if(pop.classList.contains('lightbox'))return pop.querySelector('.sign')?'sign':'photo'
  if(pop.querySelector('.sets'))return 'topic'
  return ''
 }
 function capture(){
  const s=session(),rail=$('#vNumbers'),kind=panel(),pic=$('#vZoom'),work=$('.vWork')
  if(!rail||!work||page!=='quiz')return null
  const cells=rail.scrollLeft*Math.min(s.ids.length,10)/(rail.clientWidth||1)
  const codes=s.ids.map((_,j)=>s.answers[j]===true?'V':s.answers[j]===false?'F':'-').join('')
  return {codes,reading:activeRead==='read'||activeRead==='whyRead',lang:state.lang,night:!!state.night,x:Math.round(cells*1000),from:offset,
   tray:!$('#vTray').hidden,kind,big:kind==='why'&&pop.classList.contains('vLarge'),
   example:kind==='why'&&!!pop.querySelector('details')?.open,
   y:kind?ratio(pop.scrollTop,pop.scrollHeight-pop.clientHeight):0,
   pan:pic&&kind==='why'?ratio(pic.scrollLeft,pic.scrollWidth-pic.clientWidth):0,
   panY:pic&&kind==='why'?ratio(pic.scrollTop,pic.scrollHeight-pic.clientHeight):0,
   zoom:pic&&kind==='why'?Number(pic.dataset.zoom)||100:100,
   scroll:ratio(window.scrollY,work.getBoundingClientRect().bottom+window.scrollY-innerHeight),
   tools:pen,tool:$('#classPens [aria-pressed=true][data-ink=pen],#classPens [aria-pressed=true][data-ink=marker]')?.dataset.ink||'pointer',
   color:Array.from(document.querySelectorAll('#classPens button[aria-pressed=true]')).find(b=>/^[0-5]$/.test(b.dataset.ink))?.dataset.ink||'0'}
 }
 function decode(v,n){
  if(!v||typeof v.codes!=='string'||v.codes.length!==n||!/^[VF-]+$/.test(v.codes)||
   ![0,1,2].includes(v.lang)||!['','why','language','topic','sign','photo','review'].includes(v.kind)||
   ![v.x,v.y,v.pan,v.scroll,v.from].every(Number.isSafeInteger))return null
  const answers={}
  Array.from(v.codes).forEach((a,i)=>{if(a!=='-')answers[i]=a==='V'})
  return {...v,answers,zoom:Number.isSafeInteger(v.zoom)?Math.max(100,Math.min(400,v.zoom)):100,panY:Number.isSafeInteger(v.panY)?Math.max(0,Math.min(1000,v.panY)):0,tool:['pen','marker'].includes(v.tool)?v.tool:'pointer',color:typeof v.color==='string'&&/^[0-5]$/.test(v.color)?v.color:'0'}
 }
 function place(v){
  if(!v||v!==liveView()||!pop.open||!v.kind)return
  const pic=$('#vZoom')
  if(pic&&v.kind==='why'){pic.scrollLeft=v.pan*(pic.scrollWidth-pic.clientWidth)/1000;pic.scrollTop=v.panY*(pic.scrollHeight-pic.clientHeight)/1000}
  pop.scrollTop=v.y*(pop.scrollHeight-pop.clientHeight)/1000
 }
 function reflect(v,prev){
  if(!v||v!==liveView()||!$('#vNumbers'))return
  $('#vNumbers').followHost?.(v)
  menu(!!v.tray)
  const badge=$('#rReading')
  if(badge){
   badge.hidden=!v.reading
   badge.textContent=v.reading?tr('Lettura in corso|Host reading aloud|Host dey read am'):''
  }
  $('#vTools').hidden=!v.tools
  $('[data-act=vPen]').setAttribute('aria-pressed',String(!!v.tools))
  for(const b of document.querySelectorAll('#classPens button')){
   b.disabled=true
   if(!['clear','undo','tidy'].includes(b.dataset.ink))b.setAttribute('aria-pressed',String([v.color,v.tool].includes(b.dataset.ink)))
  }
  if(!v.kind&&prev?.kind&&panel()===prev.kind)pop.close()
  if(v.kind){
   if(panel()!==v.kind||prev?.lang!==v.lang){
    if(pop.open)pop.close()
    if(v.kind==='why')explain()
    if(v.kind==='language')language()
    if(v.kind==='topic')choose(getQ().t)
    if(v.kind==='review')reviewGroup()
    if(v.kind==='sign'||v.kind==='photo')zoom(v.kind==='sign',v)
   }
   if(v.kind==='why'){
    const details=pop.querySelector('details')
    if(details)details.open=!!v.example
    if($('#vZoom'))setPhotoZoom(v.zoom,!!v.big,false)
   }
   place(v)
  }
  if(!v.kind&&(!prev||v.scroll!==prev.scroll)&&!$('#vRoom')?.contains(document.activeElement)&&window.innerWidth>=960){
   const max=$('.vWork').getBoundingClientRect().bottom+window.scrollY-innerHeight
   window.scrollTo(0,v.scroll*Math.max(0,max)/1000)
  }
 }
 function reviewGroup(){
  const s=session(),answers=liveView()?.answers||s.answers
  const correct=s.ids.filter((id,j)=>byId.get(id).a===answers[j]).length
  const buttons=s.ids.map((id,j)=>btn('vReviewQ',String(j+1),answers[j]===byId.get(id).a?'right':'miss','data-i="'+j+'" '+(liveView()?'disabled':''))).join('')
  openDialog('<h2>'+tr('Risultato di chi guida|Host result|Host result')+'</h2><strong>'+correct+' / '+s.ids.length+'</strong><div class="vReviewGrid">'+buttons+'</div>','vReview')
  if(!following()&&window.studyRoom?.active){
   const b=document.createElement('button');b.className='gold'
   b.textContent=tr('Torna alla videochiamata|Return to video call|Go back to video call')
   b.onclick=()=>studyRoom.discuss();pop.append(b)
  }
 }
 function setPhotoZoom(value,expanded=true,notify=true){
  const pic=$('#vZoom'),img=$('#vCard');if(!pic||!img)return
  const zoom=Math.round(Math.max(100,Math.min(400,Number(value)||100)))
  const scale=zoom/100,oldZoom=Number(pic.dataset.zoom)||100
  // Preserve the centre of the viewed image as magnification changes.
  const cx=pic.scrollWidth>pic.clientWidth?(pic.scrollLeft+pic.clientWidth/2)/pic.scrollWidth:.5
  const cy=pic.scrollHeight>pic.clientHeight?(pic.scrollTop+pic.clientHeight/2)/pic.scrollHeight:.5
  pic.dataset.zoom=expanded?String(zoom):'100'
  pop.classList.toggle('vLarge',expanded)
  $('#vZoomControls').hidden=!expanded
  $('#vZoomOpen').hidden=expanded
  $('#vZoomRange').value=zoom;$('#vZoomValue').textContent=zoom+'%'
  $('#vZoomMinus').disabled=following()||zoom<=100
  $('#vZoomPlus').disabled=following()||zoom>=400
  if(expanded){
   const ratio=img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:1.6
   const fit=Math.min(pic.clientWidth,Math.max(1,pic.clientHeight)*ratio)
   img.style.width=Math.max(1,Math.round(fit*scale))+'px'
   img.style.maxWidth='none'
   img.style.marginInline=fit*scale<=pic.clientWidth?'auto':'0'
   if(notify&&oldZoom!==zoom){
    pic.scrollLeft=cx*pic.scrollWidth-pic.clientWidth/2;pic.scrollTop=cy*pic.scrollHeight-pic.clientHeight/2
   }
  }else{
   img.style.width='';img.style.maxWidth='';img.style.marginInline=''
   pic.scrollLeft=0;pic.scrollTop=0
  }
  if(notify)changed()
 }
 function setupPhotoZoom(){
  const pic=$('#vZoom'),img=$('#vCard')
  const open=()=>{setPhotoZoom(100,true);pic.scrollIntoView({block:'nearest'})}
  if(following())return
  $('#vZoomOpen').onclick=open
  pic.onclick=()=>{if(!pop.classList.contains('vLarge'))open()}
  pic.onkeydown=e=>{if(['Enter',' '].includes(e.key)&&!pop.classList.contains('vLarge')){e.preventDefault();open()}}
  $('#vZoomMinus').onclick=()=>setPhotoZoom((Number(pic.dataset.zoom)||100)-25)
  $('#vZoomPlus').onclick=()=>setPhotoZoom((Number(pic.dataset.zoom)||100)+25)
  $('#vZoomFit').onclick=()=>setPhotoZoom(100)
  $('#vZoomClose').onclick=()=>setPhotoZoom(100,false)
  $('#vZoomRange').oninput=e=>setPhotoZoom(e.currentTarget.value)
  const points=new Map();let pinch=null,drag=null
  const distance=()=>{const [a,b]=points.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0}
  pic.onpointerdown=e=>{
   if(!pop.classList.contains('vLarge')||e.pointerType==='mouse'&&e.button!==0)return
   points.set(e.pointerId,{x:e.clientX,y:e.clientY})
   pic.setPointerCapture(e.pointerId)
   if(points.size===1){drag={x:e.clientX,y:e.clientY,left:pic.scrollLeft,top:pic.scrollTop};pinch=null}
   if(points.size===2){pinch={d:distance(),zoom:Number(pic.dataset.zoom)||100};drag=null}
  }
  pic.onpointermove=e=>{
   if(!points.has(e.pointerId))return
   points.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(pinch&&points.size===2&&pinch.d>0)setPhotoZoom(pinch.zoom*distance()/pinch.d)
   else if(drag&&points.size===1){pic.scrollLeft=drag.left+drag.x-e.clientX;pic.scrollTop=drag.top+drag.y-e.clientY}
  }
  const up=e=>{points.delete(e.pointerId);pinch=null;const a=points.values().next().value;drag=a?{x:a.x,y:a.y,left:pic.scrollLeft,top:pic.scrollTop}:null}
  pic.onpointerup=pic.onpointercancel=pic.onlostpointercapture=up
  img.draggable=false
  pic.onwheel=e=>{if(!pop.classList.contains('vLarge')||!e.ctrlKey&&!e.metaKey)return;e.preventDefault();setPhotoZoom((Number(pic.dataset.zoom)||100)+(e.deltaY<0?10:-10))}
 }
 document.addEventListener('DOMContentLoaded',()=>{
  const refresh=()=>{
   const v=liveView()
   if(v){$('#vNumbers')?.followHost?.(v);if(v.kind==='why'&&$('#vZoom'))setPhotoZoom(v.zoom,!!v.big,false);place(v)}
   else {if($('#vZoom')&&pop.classList.contains('vLarge'))setPhotoZoom($('#vZoom').dataset.zoom,true,false);changed()}
  }
  window.addEventListener('resize',()=>{if(turn()&&!liveView())$('#vNumbers')?.realign?.();refresh()})
  document.addEventListener('scroll',e=>{
   if([document,pop,$('#vZoom'),$('#vNumbers')].includes(e.target))changed()
  },true)
  document.addEventListener('click',changed,true)
  document.addEventListener('toggle',changed,true)
  pop.addEventListener('cancel',e=>{if(following())block(e)})
  for(const event of ['dragstart','contextmenu','dblclick']){
   document.addEventListener(event,e=>{
    if(following()&&e.target.closest('.vSign,#vZoom,dialog img,.lightbox'))block(e)
   },true)
  }
  pop.addEventListener('load',refresh,true)
  pop.addEventListener('close',changed)
  new MutationObserver(changed).observe(pop,{attributes:true,attributeFilter:['class','open'],childList:true})
 })
 function railUI(s){
  const rail=$('#vNumbers'),N=s.ids.length,visible=Math.min(10,N),unit=()=>rail.clientWidth/visible
  let drag=null,block=false
  const clamp=x=>Math.min(N-visible,Math.max(0,x))
  const scroll=(i,smooth=true)=>rail.scrollTo({left:clamp(i)*unit(),behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'})
  function update(){
   if(!rail.isConnected||!rail.clientWidth)return
   const v=liveView(),x=clamp(rail.scrollLeft/unit());offset=v?clamp(v.from):Math.round(x)
   $('#vRange').textContent=tr('Domande da '+(offset+1)+' a '+(offset+visible)+'|Questions '+(offset+1)+'–'+(offset+visible)+'|Questions '+(offset+1)+'–'+(offset+visible))
   $('#vThumb').style.cssText='width:'+100*visible/N+'%;transform:translateX('+100*x/visible+'%)'
   $('#vLess').disabled=!!v||offset===0;$('#vMore').disabled=!!v||offset===N-visible;changed()
  }
  if(following()){
   rail.classList.add('vFollowing')
   rail.followHost=v=>{scroll(v.x/1000,false);update()}
   if(liveView())rail.followHost(liveView());else {scroll(Math.floor(s.i/10)*10,false);update()}
   $('#vRange').disabled=true
   return
  }
  rail.realign=()=>{scroll(offset,false);update()}
  if(lastSession!==s){offset=Math.floor(s.i/10)*10;lastSession=s}
  if(s.i<offset||s.i>=offset+visible)offset=s.i<offset?s.i:s.i-visible+1
  rail.onscroll=update;scroll(offset,false);update()
  $('#vRange').onclick=()=>scroll(Math.floor(s.i/10)*10)
  $('#vLess').onclick=()=>scroll(offset-visible);$('#vMore').onclick=()=>scroll(offset+visible)
  rail.onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&clamp(offset+Math.sign(e.deltaY))!==offset){e.preventDefault();scroll(offset+3*Math.sign(e.deltaY))}}
  rail.onpointerdown=e=>{block=false;if(e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,left:rail.scrollLeft,id:e.pointerId}}
  rail.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId||!(e.buttons&1))return
   const dx=e.clientX-drag.x
   if(!block&&Math.abs(dx)<4)return
   if(!block){rail.setPointerCapture(e.pointerId);rail.classList.add('vDrag');block=true}
   rail.scrollLeft=drag.left-dx
  }
  rail.onpointerup=rail.onpointercancel=rail.onlostpointercapture=()=>{if(!drag)return;drag=null;rail.classList.remove('vDrag');if(block)scroll(Math.round(rail.scrollLeft/unit()))}
  rail.addEventListener('click',e=>{if(block&&e.detail){e.preventDefault();e.stopPropagation()}},true)
 }
 function menu(on){
  const tray=$('#vTray');if(!tray)return
  tray.hidden=!on;$('#vHelp').setAttribute('aria-expanded',String(on));changed()
 }
 function key(e){
  if($('.vCalling'))return true
  if(page!=='quiz')return false
  if(following()){
   if(['v','f','z','arrowleft','arrowright','escape'].includes(e.key.toLowerCase()))e.preventDefault()
   return true
  }
  if(e.key==='Escape'&&!$('#vTray')?.hidden){menu(false);return true}
  return false
 }
 const iconLang='<svg viewBox="0 0 28 28" stroke="currentColor" fill="white" stroke-width="1.8"><rect x="11" y="11" width="16" height="16" rx="3"/><rect x="1" y="1" width="16" height="16" rx="3"/><path d="M4 6h10M9 4v2m3 0q-1 5-7 8m1-7q1 4 7 7M16 24l4-9 4 9m-6-3h4" fill="none"/></svg>'
 const iconList='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6"><path d="M3 6h2m2 0h14M3 12h2m2 0h14M3 18h2m2 0h14"/></svg>'
 function explain(){
  if(delayed())return toast(w('examFormat')+' · '+w('edit'))
  if(following()&&liveView()?.kind!=='why')return
  const showAnswer=canShow()
  if(!showAnswer){toast(tr('L’illustrazione della spiegazione sarà disponibile dopo la risposta.|The explanation illustration will be available after answering.|Explanation picture go show after you answer.'));return}
  const q=getQ(),lang=state.lang,has=q.card||q.sign,e=q.e[lang]||q.e[0],x=q.x?.[lang]
  const note=tr('Scheda illustrata non ancora disponibile.|Illustration not yet available.|Picture never ready yet.')
  const photo=has?'<div id="vPhoto"><div id="vZoomControls" hidden><button type="button" id="vZoomMinus" aria-label="'+tr('Riduci zoom|Zoom out|Reduce zoom')+'">−</button><input id="vZoomRange" type="range" min="100" max="400" step="1" value="100" aria-label="'+tr('Livello zoom|Zoom level|Zoom level')+'"><output id="vZoomValue">100%</output><button type="button" id="vZoomPlus" aria-label="'+tr('Aumenta zoom|Zoom in|Increase zoom')+'">+</button><button type="button" id="vZoomFit">'+tr('Adatta|Fit|Fit')+'</button><button type="button" id="vZoomClose" aria-label="'+tr('Chiudi zoom|Close zoom|Close zoom')+'">×</button></div><div id="vZoom" data-zoom="100" tabindex="0" aria-label="'+w('zoom')+'"><img id="vCard" alt="'+w(q.card?'card':'sign')+'"></div><button type="button" id="vZoomOpen" aria-label="'+w('zoom')+'">'+ic('zoom')+' '+w('zoom')+'</button></div>':''
  const explanation=showAnswer?'<strong>'+w('label')+' · '+vf(q.a)+'</strong>'+(e?'<p>'+esc(e)+'</p>'+btn('whyRead',ic('sound')+w('read'),'outline','id="whyRead"'):'')+(x?'<details><summary>'+w('example')+'</summary>'+esc(x)+'</details>':''):''
  openDialog('<h2>'+w(showAnswer?'explain':'card')+'</h2>'+photo+explanation+'<p id="vMissing">'+(!q.card?note:'')+'</p>','vExplain')
  if(!has)return
  const img=$('#vCard')
  const fallback=()=>{if(img!==$('#vCard'))return;img.onerror=null;$('#vMissing').textContent=note;if(q.sign)img.src=art(q.sign);else $('#vPhoto').hidden=true}
  img.onerror=fallback
  ;(q.card?visiblePic(q):Promise.resolve(art(q.sign))).then(src=>{if(!src)fallback();else img.src=src}).catch(fallback)
  setupPhotoZoom()
 }
 function language(){
  if(translationsDisabled())return;
  openDialog('<h2>'+tr('Lingua|Language|Language')+'</h2><div class="vLangs">'+tg.map((name,i)=>btn('phoneLang',name,state.lang===i?'gold':'outline','data-i="'+i+'" aria-pressed="'+(i===state.lang)+'"')).join('')+'</div><p>'+esc(getQ().q[0])+'</p>'+btn('phoneVoice',ic('sound')+voiceTitle(),'outline'),'vLang')
 }
 document.addEventListener('click',e=>{
  if(page!=='quiz')return
  const b=e.target.closest('[data-act]'),a=b?.dataset.act
  if(following()){
   if(a==='vReturn'||e.target.closest('.vBrand a, .brand')){block(e);studyRoom.leave();return}
   if(e.target.closest('#vRoom,.vLeaveLesson,.avUnlock'))return
   if(a||pop.contains(e.target)||e.target.closest('.vWork button,#vTools,.vFlags,.vToolsRow'))block(e)
   return
  }
  if(turn()&&a==='set'&&!studyRoom.follow){
   e.preventDefault();e.stopImmediatePropagation()
   studyRoom.newSet(setIds(+b.dataset.t,+b.dataset.i));return
  }
  if(a==='vReviewQ'&&turn()&&!studyRoom.follow){pop.close();move(+b.dataset.i);return}
  if(a==='vHelp'){menu($('#vTray').hidden);return}
  menu(false)
  if(a==='vLight')explain()
  if(a==='vLang')language()
  if(a==='vTopic'&&!window.studyFlow?.fromQuiz())choose(getQ().t)
  if(a==='vPen'){pen=!pen;$('#vTools').hidden=!pen;classroomInk.choose(pen?'pen':'pointer');b.setAttribute('aria-pressed',String(pen))}
  if(a==='vShare')window.studyRoom?.start()
  if(a==='vDark'){state.night=!state.night;save();render(false)}
  if(a==='vReturn')window.studyRoom?.discuss()
 },true)
 function renderQuiz(){
  const view=liveView(),own=session()
  const s=view?{...own,answers:view.answers}:own
  const q=getQ(),i=s.i,n=s.ids.length,ans=s.answers[i],locked=answerLocked(s,i),show=canShow(),live=turn()
  const follow=live&&studyRoom.follow
  const chooseBtn=v=>{
   const selected=ans===v;
   const status=selected?(delayed()?'vNeutral':v===q.a?'vCorrect':'vIncorrect'):show&&v===q.a?'vCorrectOutline':'';
   return sButton(v?'yes':'no',vf(v),'<i><span>'+(v?'V':'F')+'</span></i>','vPick '+status,'aria-pressed="'+selected+'" '+(locked?'disabled':''))
  }
  const nav=(act,label,sym,off)=>sButton(act,label,ic(sym),'vArrow',off?'disabled':'')
  const numbers=s.ids.map((id,j)=>{
   const status=chosen(s,j)?delayed()?'vDone':s.answers[j]===byId.get(id).a?'vRight':'vWrong':s.finished?'vWrong':''
   return btn('jump','<span>'+(j+1)+'</span>',status,'data-i="'+j+'" '+(i===j?'aria-current="step"':'')+(follow?' disabled':''))
  }).join('')
  const sign=q.sign&&(!q.qaTeachingFigure||show)?sButton('sign',w('sign'),picture(art(q.sign),w('sign'))+ic('zoom'),'vSign'):''
  const note=state.lang&&q.q[0]===q.q[state.lang]?'<small class="vOriginal">Italiano · '+tr('Testo originale|Original wording|Original question')+'</small>':''
  const help=tr('Aiuto|Help|Help')
  const tray='<div id="vTray" hidden>'+sButton('vLight',w('explain'),ic('bulb'))+sButton('vTopic',w('topics')+' · '+title(q.t),iconList)+(translationsDisabled()?'':sButton('vLang',tr('Lingua|Language|Language'),iconLang))+'</div>'
  const actions=sButton('vHelp',help,ic('grid'),'','id="vHelp" aria-expanded="false" aria-controls="vTray" '+(delayed()?'hidden':''))+sButton('speak',w('read'),ic('sound'),'vSpeaker','id="read"')
  const timer=cue()&&s.deadline?'<b id="clock">'+clock(s)+'</b>':''
  const next=(cue()||delayed())&&i===n-1?'submit':'next'
  const titleBar=s.exam?w('exam'):current==='mix'?w('mix'):w('practice')
  const liveBtn=live||cue()||s.finished?'':sButton('vShare',tr('Studia insieme|Study together|Study together'),ic('share'),'vInvite')
  const prevRoom=$('#vRoom')
  root.innerHTML=`<section translate="no" class="vStudio ${live?'vConnected':''} ${state.night?'vNight':''} ${s.exam?'vExam':''} ${delayed()?'vDelayed':''}">
   <div class="vBrand"><a href="../index.html"><img src="assets/logo.jpg" alt="">PRODRIVE M&amp;J ACADEMY</a>${ribbons()}</div><div class="vLine">${sButton(live?'vReturn':'home',live?follow?tr('Esci|Leave|Comot'):tr('Torna alla videochiamata|Return to video call|Go back to video call'):w('topics'),ic('back'))}<b>${esc(licence())}</b><span>${esc(title(q.t))}</span>
    <div class="vToolsRow">${timer}${cue()||delayed()?btn('submit',w('submit'),'vSubmit'):''}${liveBtn}${starBtn(q.id)}${sButton('vDark',tr('Contrasto|Contrast|Contrast'),'◐')}${sButton('vPen',w('pen'),ic('pen'),'','aria-pressed="'+pen+'"')}</div>
   </div>
   <div id="vTools" ${pen?'':'hidden'}>${classroomInk.toolbar()}</div>
   <div class="vSpace"><div class="vWork">
   <div class="vSheet"><div class="vRow"><button id="vLess" aria-label="−10">‹</button><button id="vRange"></button><button id="vMore" aria-label="+10">›</button></div>
   <div id="vNumbers">${numbers}</div><div class="vTrack"><div id="vThumb"></div></div>
   <div class="vFocus">${sign}<div><h2 aria-live="polite">${current==='keywords'?focusText(q):esc(q.q[state.lang])}</h2>${note}</div></div>
   <div class="vStatus">${saved?'':'<small>'+w('noStore')+'</small>'}</div></div>
   ${academyAd()}
   <div class="vDock"><div class="vLeft">${tray}${actions}</div><div class="vChoices">${chooseBtn(true)}${chooseBtn(false)}${nav('prev',w('previous'),'back',!i||follow)}${nav(next,w(next==='submit'?'submit':!cue()&&count(s)===n?'result':'next'),'arrow',follow)}</div></div>
   </div></div></section>`
  classroomInk.mount()
  if(pen&&!follow)classroomInk.choose('pen',true)
  railUI(s)
  if(follow)lockQuiz()
  if(live)studyRoom.mount(prevRoom)
  if(view)reflect(view,view)
 }
 function draw(){
  window.studyRoom?.check()
  document.body.classList.toggle('vViewer',following())
  if(page!=='quiz'||teaching||student){pen=false;document.body.classList.remove('vfOn');return false}
  document.body.classList.add('vfOn')
  renderQuiz();return true
 }
 return {prepare,topicPicker,repeatTopics,render:draw,card,key,capture,decode,reflect,reviewGroup,lockDialog}
})()

