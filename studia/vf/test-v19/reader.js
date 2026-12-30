/* PRODRIVE · desktop reader stability. No credentials or external endpoints. */
(function(root){
 'use strict';
 const locale=v=>String(v.lang||'').toLowerCase().replace(/_/g,'-');
 const orders=[['it-it','it'],['en-gb','en-us','en'],['pcm-ng','pcm','en-ng','en-gb','en-us','en']];
 const rank=(v,lang)=>orders[lang].findIndex(x=>locale(v)===x||locale(v).startsWith(x+'-'));
 const natural=v=>/\b(natural|neural|premium|enhanced|online)\b/i.test(v.name);
 const male=v=>/\b(diego|giuseppe|cosimo|luca|marco|ryan|guy|thomas|david|mark|george|daniel|james|william|male)\b/i.test(v.name)&&!/\bfemale\b/i.test(v.name);
 const id=v=>JSON.stringify([v.voiceURI,v.name,v.lang]);
 function voices(engine,lang,desktop){
  return (engine?.getVoices()||[]).filter(v=>rank(v,lang)>=0&&(desktop||v.localService))
   .sort((a,b)=>{
    const exact=v=>lang===2?rank(v,lang):0;
    const quality=v=>desktop?(natural(v)?0:v.localService?1:2):0;
    return exact(a)-exact(b)||quality(a)-quality(b)||(desktop?Number(male(b))-Number(male(a)):0)||rank(a,lang)-rank(b,lang)||Number(b.default)-Number(a.default)||a.name.localeCompare(b.name);
   });
 }
 function parts(text){
  let s=String(text||'').replace(/\s+/gu,' ').trim(),out=[];
  // Brief questions remain one natural utterance. Only long explanations are split.
  while(s.length>260){
   const min=100,limit=250,head=s.slice(0,limit+1);
   let i=-1;
   for(const re of [/[.!?;]\s/gu,/[,:\u2013]\s/gu,/\s/gu]){
    const matches=[...head.matchAll(re)].filter(m=>m.index>=min);
    if(matches.length){const m=matches[matches.length-1];i=m.index+m[0].trimEnd().length;break}
   }
   if(i<min){const space=s.indexOf(' ',limit);if(space<0)break;i=space}
   out.push(s.slice(0,i).trim());s=s.slice(i).trim();
  }
  if(s)out.push(s);return out;
 }
 function create(engine,Utterance,timers=root){
  let job=null,lastCancel=-Infinity;
  const now=()=>Date.now();
  function clear(j){timers.clearTimeout(j.timer);timers.clearTimeout(j.next)}
  function finish(j,error){
   if(job!==j)return;job=null;clear(j);
   if(j.a){j.a.onstart=j.a.onend=j.a.onerror=null;j.a=null}
   if(error&&engine&&(engine.speaking||engine.pending)){lastCancel=now();engine.cancel()}
   if(error)j.options.onError?.(error);else j.options.onEnd?.()
  }
  function cancel(){
   if(!job)return;const j=job;job=null;clear(j);
   if(j.a){j.a.onstart=j.a.onend=j.a.onerror=null;j.a=null;lastCancel=now();engine?.cancel()}
  }
  function play(options){
   cancel();if(!engine||!Utterance){options.onError?.('unavailable');return false}
   const chunks=parts(options.text);if(!chunks.length){options.onError?.('empty');return false}
   const j=job={options,chunks,a:null,timer:0,next:0,started:false};
   function next(){
    if(job!==j)return;
    const text=j.chunks.shift();if(!text){finish(j);return}
    try{
     if(engine.paused)engine.resume();
     const a=j.a=new Utterance(text);
     if(options.voice)a.voice=options.voice;
     a.lang=options.voice?.lang||options.lang;
     a.rate=Number.isFinite(options.rate)?options.rate:1;
     a.pitch=1;a.volume=1;
     a.onstart=()=>{
      if(job!==j||j.a!==a)return;
      timers.clearTimeout(j.timer);
      j.timer=timers.setTimeout(()=>finish(j,'timeout'),Math.max(30000,text.length*350));
      if(!j.started){j.started=true;options.onStart?.()}
     };
     a.onend=()=>{
      if(job!==j||j.a!==a)return;
      timers.clearTimeout(j.timer);j.a=null;
      if(j.chunks.length)j.next=timers.setTimeout(next,90);else finish(j);
     };
     a.onerror=e=>{if(job===j&&j.a===a)finish(j,e?.error||'speech-error')};
     j.timer=timers.setTimeout(()=>finish(j,'start-timeout'),8500);
     engine.speak(a);
    }catch{finish(j,'speech-error')}
   }
   // Give Windows a short settling interval after a real cancellation, not after every question.
   const wait=Math.max(0,180-(now()-lastCancel));
   if(wait)j.next=timers.setTimeout(next,wait);else next();
   return true
  }
  return {play,cancel,get active(){return !!job}};
 }
 const api={voices,parts,id,create};
 if(typeof module==='object'&&module.exports)module.exports=api;else{root.ProdriveReader=api;root.prodriveReader=api.create(root.speechSynthesis,root.SpeechSynthesisUtterance,root)}
})(typeof window==='object'?window:globalThis);
