'use strict';
(function(root){
 const finiteId=x=>Number.isSafeInteger(x)&&x>0;
 const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
 const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=max;
 const course=x=>['C','D'].includes(x);
 const date=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const d=new Date(x+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===x;};
 class QuizBook{
  constructor(saved=[]){this.rows=new Map((Array.isArray(saved)?saved:[]).filter(r=>r&&token(r.round)&&token(r.student)&&text(r.name,24)&&finiteId(r.question)&&typeof r.answer==='boolean'&&typeof r.correct==='boolean'&&typeof r.topic==='string').slice(-4000).map(r=>[r.round+'|'+r.student,{...r}]));}
  submit(state,id,m){
   const p=state.poll;
   if(!p||id===state.teacher||!state.admitted.has(id)||!m||m.round!==p.id||m.question!==p.question||typeof m.answer!=='boolean')return {status:'rejected'};
   const key=p.id+'|'+id, old=this.rows.get(key);
   if(old)return {status:'duplicate',answer:old.answer};
   if(!p.open||state.question!==p.question||typeof state.correct!=='boolean'||this.rows.size>=4000)return {status:'rejected'};
   const row={round:p.id,student:id,name:state.admitted.get(id),question:p.question,topic:state.topic||'—',answer:m.answer,correct:m.answer===state.correct,at:Date.now()};
   this.rows.set(key,row);return {status:'accepted',answer:row.answer};
  }
  results(round){return [...this.rows.values()].filter(r=>r.round===round);}
  serialize(){return [...this.rows.values()].map(r=>({...r}));}
  report(){
   const groups=new Map();
   for(const r of this.rows.values()){
    let a=groups.get(r.student);if(!a){a={name:r.name,total:0,correct:0,topics:new Map()};groups.set(r.student,a);}
    a.total++;a.correct+=Number(r.correct);let t=a.topics.get(r.topic);if(!t){t={name:r.topic,seen:0,wrong:0};a.topics.set(r.topic,t);}t.seen++;t.wrong+=Number(!r.correct);
   }
   return [...groups.values()].map(a=>({...a,topics:[...a.topics.values()].sort((x,y)=>y.wrong-x.wrong||x.name.localeCompare(y.name))}));
  }
 }
 function assignment(x,valid=()=>true){
  if(!x||!token(x.id)||!course(x.course)||!text(x.title,100)||!date(x.due)||!Array.isArray(x.ids)||x.ids.length<1||x.ids.length>40||!x.ids.every(id=>finiteId(id)&&valid(id))||!Number.isFinite(x.at))return null;
  return {id:x.id,course:x.course,title:x.title.trim(),due:x.due,ids:[...new Set(x.ids)],at:x.at};
 }
 function homeworkHref(x,lang='it'){const a=assignment(x);return a?a.course+'-flow-preview.html?lang='+(['it','en','pcm'].includes(lang)?lang:'it')+'&action=classReview&ids='+a.ids.join(','):null;}
 function scheduleEntry(x){
  if(!x||!token(x.id)||!course(x.course)||!text(x.title,100)||!date(x.date)||typeof x.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time)||!Number.isInteger(x.minutes)||x.minutes<15||x.minutes>360)return null;
  return {id:x.id,course:x.course,title:x.title.trim(),date:x.date,time:x.time,minutes:x.minutes};
 }
 function sortSchedule(rows){return rows.map(scheduleEntry).filter(Boolean).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));}
 const csvCell=v=>{let s=String(v??'');if(/^[\s]*[=+@\-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 function performanceCSV(rows){const out=[['Student','Correct','Total','Topic','Attempted','Wrong']];for(const r of rows)for(const t of r.topics)out.push([r.name,r.correct,r.total,t.name,t.seen,t.wrong]);return '\uFEFF'+out.map(r=>r.map(csvCell).join(',')).join('\r\n');}
 const keys={reports:'pd.learning.reports.v1',assignments:'pd.learning.assignments.v1',homework:'pd.learning.homework.v1',schedule:'pd.learning.schedule.v1',studentSchedule:'pd.learning.student.schedule.v1'};
 function read(storage,key){try{const x=JSON.parse(storage.getItem(key));return Array.isArray(x)?x:[]}catch{return []}}
 function write(storage,key,rows){try{storage.setItem(key,JSON.stringify(rows));return true}catch{return false}}
 function upsert(storage,key,item,limit=50){const rows=read(storage,key).filter(x=>x&&x.id!==item.id);rows.unshift(item);return write(storage,key,rows.slice(0,limit));}
 function storageAffects(mode,tab,key){if(tab==='overview')return mode==='teacher'&&key===keys.reports;if(tab==='homework')return key===(mode==='teacher'?keys.assignments:keys.homework);if(tab==='schedule')return key===(mode==='teacher'?keys.schedule:keys.studentSchedule);return false;}
 const api={storageAffects,QuizBook,assignment,homeworkHref,scheduleEntry,sortSchedule,performanceCSV,keys,read,write,upsert};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ProdriveLearning=api;
})(typeof window==='undefined'?globalThis:window);
