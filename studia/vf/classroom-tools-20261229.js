'use strict';
(function(root){
 class Attendance{
  constructor(teacher, saved=[]){this.teacher=teacher;this.rows=new Map((Array.isArray(saved)?saved:[]).filter(r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&Number.isFinite(r.first)&&Number.isFinite(r.total)&&Number.isInteger(r.visits)).map(r=>[r.id,{...r}]));}
  reconcile(people,at=Date.now()){
   for(const [id,p] of people)if(id!==this.teacher){
    let r=this.rows.get(id);
    if(!r){r={id,name:p.name,first:at,last:at,total:0,since:at,visits:1};this.rows.set(id,r);}
    else {r.name=p.name;if(r.since===null){r.since=at;r.visits++;}}
   }
   for(const [id,r] of this.rows)if(r.since!==null&&!people.has(id)){r.total+=Math.max(0,at-r.since);r.last=at;r.since=null;}
  }
  report(at=Date.now()){return [...this.rows.values()].map(({name,first,last,total,since,visits})=>({name,first,last:since===null?last:at,duration:total+(since===null?0:Math.max(0,at-since)),visits,active:since!==null}));}
  serialize(){return [...this.rows.values()].map(x=>({...x}));}
 }
 const csvCell=v=>{let s=String(v??'');if(/^[\s]*[=+@\-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 function attendanceCSV(rows){return '\uFEFF'+[['Student','First joined','Last seen / left','Minutes present (approx.)','Visits','Present'],...rows.map(r=>[r.name,new Date(r.first).toISOString(),new Date(r.last).toISOString(),(r.duration/60000).toFixed(2),r.visits,r.active?'Yes':'No'])].map(r=>r.map(csvCell).join(',')).join('\r\n');}
 function privateAllowed(r,from,m){return !!(r.people.has(from)&&from!==r.id&&(r.host?r.allowed.has(from):from===r.lead)&&m.type==='private'&&typeof m.text==='string'&&m.text.trim().length>0&&m.text.length<=300);}
 async function removeParticipant(r,id,{freshKey,notify,changed}){
  if(!r.host||r.removing||id===r.id||!r.people.has(id))return false;
  r.removing=true;
  try{
   const next=await freshKey();
   if(!r.people.has(id))return false;
   r.key=next.key;r.secret=next.secret;r.allowed.delete(id);r.denied.add(id);r.people.delete(id);r.waiting.delete(id);
   changed();
   const peers=[...r.pairs.values()];
   await Promise.allSettled(peers.filter(p=>p.id===id||r.people.has(p.id)&&r.allowed.has(p.id)).map(p=>notify(p,p.id===id?'removed':'rekey')));
   return true;
  }finally{r.removing=false;}
 }
 function recordingTracks(display,voice){return [...display.getVideoTracks(),...(voice?.kind==='audio'?[voice]:[])];}
 const api={Attendance,attendanceCSV,privateAllowed,removeParticipant,recordingTracks};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ProdriveClassroomTools=api;
})(typeof window==='undefined'?globalThis:window);
