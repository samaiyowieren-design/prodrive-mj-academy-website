const library=[["C","Patente C/CE",3201],["D","Patente D/DE",2968],["Q","CQC Comune",1913],["M","CQC Merci",81],["P","CQC Persone",146],["QM","CQC Comune + Merci",1994],["QP","CQC Comune + Persone",2059]];
const langs=['it','en','pcm'],params=new URLSearchParams(location.search),select=document.querySelector('#language');
const read=k=>{try{return localStorage.getItem('prodrive.solo.1.'+k)}catch{return null}};
let lang=[params.get('lang'),read('language'),'it'].find(l=>langs.includes(l));
const t=s=>s.split('|')[langs.indexOf(lang)];
function draw(){
 select.value=document.documentElement.lang=lang;
 const dest=k=>k+'-flow-preview.html?lang='+lang+(!['C','D'].includes(k)?'&cqc=31':'');
 let lastCD;try{lastCD=localStorage.getItem('prodrive.flow.preview.1.recent')}catch{}const last=['C','D'].includes(lastCD)?lastCD:read('recent');
 let resume='';
 document.querySelector('#courses').innerHTML=library.map(([id,label,total])=>{
  let s;try{s=JSON.parse(['C','D'].includes(id)?localStorage.getItem('prodrive.flow.appqa.2.'+id):read(id))}catch{}
  const num=Object.keys(s?.log||{}).length,active=s?.sessions?.[s.last];
  if(id===last&&active&&!active.finished)resume='<a href="'+dest(id)+'&action=resume">'+t('Riprendi|Resume|Continue')+' · '+label+' →</a>';
  return '<a href="course.html?course='+id+'&lang='+lang+'&from=students"><span class="photo '+id+'">'+(id.length===2?'<span class="duo"></span>':'')+'</span><span class="text"><b>'+label+'</b><span>'+total.toLocaleString(lang==='it'?'it-IT':'en-GB')+' '+t('domande|questions|questions')+(!['C','D'].includes(id)?' · '+t('Ripasso|Review|Revision'):'')+'</span><strong>'+(num?num+' / '+total:t('Apri corso|Open course|Open course'))+' →</strong><progress value="'+num+'" max="'+total+'"></progress></span></a>'
 }).join('');
 document.querySelector('#hero').innerHTML='<small>'+t('Area studenti|Student area|Student area')+'</small><h1>'+t('Studia da solo|Study on your own|Study on your own')+'</h1><p>'+t('Scegli un corso e inizia quando vuoi. I progressi restano in questo browser.|Pick a course and start anytime. Progress stays in this browser.|Pick your course and start anytime. Your progress go stay for this browser.')+'</p>'+(resume||'<a href="#heading">'+t('Scegli il corso|Choose a course|Pick your course')+' ↓</a>');
 const hw=document.querySelector('#homeworkLink');hw.textContent=t('Compiti e orario|Homework & timetable|Homework & timetable');hw.href='classroom-dashboard.html?mode=student&lang='+lang;
 document.querySelector('#heading').textContent=t('I corsi|Courses|Courses');
 document.querySelector('#note').textContent=t('I percorsi CQC sono selezioni per il ripasso. Merci e Persone utilizzano materiale dei corsi C e D.|CQC is a partial revision selection. Freight and passenger practice use C and D material.|CQC na selected practice. Goods and passenger practice use C and D questions.');
}
select.onchange=()=>{lang=select.value;try{localStorage.setItem('prodrive.solo.1.language',lang)}catch{}history.replaceState(null,'','?lang='+lang);draw()};
window.addEventListener('pageshow',draw);draw();
