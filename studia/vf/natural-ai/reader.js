/* PRODRIVE Natural AI: only Nicola and Sara, generated live in the browser. */
(function(root){
 'use strict';
 const script=document.currentScript.src;
 const langs=['it','en','pcm'],locale=['it-IT','en-GB','en-GB'];
 const storageKey='prodrive.natural.voice.v22';
 function preference(lang=0){
  let p;try{p=JSON.parse(localStorage.getItem(storageKey)||'null');
   if(!p){const old=JSON.parse(localStorage.getItem('prodrive.preview.v19.voice.audio3.'+langs[lang])||'null');p={gender:/female|Sara|Emma|Elsa/i.test(old?.id||'')?'female':'male',rate:old?.rate||1}}
  }catch{}
  return {gender:p?.gender==='female'?'female':'male',rate:[1,.9,.8].includes(p?.rate)?p.rate:1}
 }
 let sessionPref=null;
 function prefs(lang=0){return sessionPref||(sessionPref=preference(lang))}
 function save(gender,rate){sessionPref={gender:gender==='female'?'female':'male',rate:[1,.9,.8].includes(rate)?rate:1};try{localStorage.setItem(storageKey,JSON.stringify(sessionPref))}catch{}return sessionPref}
 function voices(n=0){n=Number.isInteger(n)&&n>=0&&n<3?n:0;return ['male','female'].map(gender=>({buffered:true,mode:'natural',gender,voiceURI:'pd-ai-'+gender,name:gender==='female'?'Sara':'Nicola',lang:locale[n],modelLang:langs[n]}))}
 function selected(n){return voices(n).find(v=>v.gender===prefs(n).gender)}
 function createReader(options={}){
  const Context=options.Context||root.AudioContext||root.webkitAudioContext,WorkerClass=options.WorkerClass||root.Worker;
  let ctx,worker,job,pending,seq=0,plan=[];
  // Bounded volatile look-ahead: only current/nearby questions, never saved to storage.
  const ready=new Map(),failed=new Set(),MAX_READY=3;
  let used=false;try{used=localStorage.getItem('prodrive.natural.used.v1')==='1'||!!localStorage.getItem(storageKey)}catch{}
  function markUsed(){used=true;try{localStorage.setItem('prodrive.natural.used.v1','1')}catch{}}
  function unlock(){if(!Context)return Promise.reject(Error('AudioContext unavailable'));if(!ctx||ctx.state==='closed')ctx=new Context();return Promise.resolve(ctx.resume())}
  function request(o){
   const text=String(o.text||'').trim();
   const lang=o.voice?.modelLang||langs[o.lang]||'it',gender=o.voice?.gender==='female'?'female':'male';
   const rate=Number.isFinite(o.rate)?Math.max(.7,Math.min(1.2,o.rate)):1;
   return {text,lang,gender,rate,key:JSON.stringify([lang,gender,rate,text])}
  }
  function abort(j){if(!j)return;clearTimeout(j.timeout);if(j.source){j.source.onended=null;try{j.source.stop()}catch{}}if(j.waiting&&worker)try{worker.postMessage({type:'cancel',id:j.id})}catch{}}
  function stop(){const old=job;job=null;abort(old)}
  function cancelPending(){const old=pending;pending=null;abort(old)}
  function discardPrepared(){plan=[];cancelPending();ready.clear();failed.clear()}
  function active(j){return job===j||pending===j}
  function remember(key,value){
   ready.delete(key);ready.set(key,value);
   while(ready.size>MAX_READY)ready.delete(ready.keys().next().value);
  }
  function pump(){
   if(!used||!Context||!WorkerClass||job?.waiting||pending)return;
   const q=plan.find(item=>item.key!==job?.key&&!ready.has(item.key)&&!failed.has(item.key));
   if(!q)return;
   const j=pending={...q,id:++seq,o:null,waiting:true,stage:'loading',timeout:0};
   begin(j);
  }
  function arm(j,ms,reason,kill=false){
   clearTimeout(j.timeout);
   j.timeout=setTimeout(()=>{if(!active(j))return;if(kill&&worker){try{worker.terminate()}catch{}worker=null;j.waiting=false}fail(j,reason)},ms)
  }
  function fail(j,message){
   if(job===j){failed.add(j.key);stop();j.o?.onError?.(String(message))}
   else if(pending===j){failed.add(j.key);pending=null;abort(j)}
   // Do not repeatedly auto-retry a failing model; an explicit speaker tap retries.
  }
  async function playPcm(j,value){
   if(job!==j)return;
   j.waiting=false;clearTimeout(j.timeout);
   try{
    if(!(value.pcm instanceof Float32Array)||value.pcm.length<2400)throw Error('Empty generated audio');
    if(!ctx||ctx.state!=='running')await Promise.race([unlock(),new Promise(resolve=>setTimeout(resolve,2000))]);
    if(job!==j)return;if(ctx.state!=='running')throw Error('audio-locked');
    // Schedule one complete buffer. Never wait for more synthesis during playback.
    const buf=ctx.createBuffer(1,value.pcm.length,value.rate);buf.copyToChannel(value.pcm,0);
    const source=j.source=ctx.createBufferSource();source.buffer=buf;source.connect(ctx.destination);
    source.onended=()=>{if(job!==j)return;job=null;clearTimeout(j.timeout);j.o.onEnd?.();pump()};
    source.start();j.o.onStart?.();arm(j,Math.ceil(buf.duration*1000)+15000,'playback-timeout');pump()
   }catch(e){fail(j,e.message||e)}
  }
  function getWorker(){
   if(worker)return worker;
   worker=new WorkerClass(new URL('worker.js?v=28',script),{type:'module'});
   const instance=worker;
   worker.onmessage=e=>{
    if(worker!==instance)return;
    const d=e.data||{},j=job?.id===d.id?job:pending?.id===d.id?pending:null;if(!j)return;
    if(d.error){fail(j,d.error);return}
    if(d.stage){j.stage=d.stage;j.value=d.value;arm(j,d.stage==='generating'?150000:240000,d.stage==='generating'?'model-timeout':'model-loading-timeout',true);j.o?.onProgress?.(d.stage,d.value);return}
    if(d.pcm){const value={pcm:d.pcm,rate:d.rate};j.waiting=false;clearTimeout(j.timeout);remember(j.key,value);
     if(job===j)void playPcm(j,value);
     else{pending=null;pump()}}
   };
   worker.onerror=e=>{if(worker!==instance)return;const j=job?.waiting?job:pending;worker.terminate();worker=null;if(j)fail(j,e.message||'Audio engine loading failed')};
   return worker
  }
  function begin(j){
   try{
    arm(j,240000,'model-loading-timeout',true);j.o?.onProgress?.('loading');
    getWorker().postMessage({id:j.id,text:j.text,lang:j.lang,gender:j.gender,rate:j.rate})
   }catch(e){fail(j,e.message||e);return false}
   return true
  }
  function prepareMany(items){
   if(!used||!Context||!WorkerClass)return false;
   const next=[];for(const o of items||[]){const q=request(o);if(q.text&&!next.some(x=>x.key===q.key))next.push(q);if(next.length>=MAX_READY)break}
   plan=next;const retain=new Set(next.map(q=>q.key));if(job)retain.add(job.key);
   for(const key of failed)if(!retain.has(key))failed.delete(key);
   if(pending&&!retain.has(pending.key))cancelPending();
   pump();return true
  }
  function prepare(o){return prepareMany([o])}
  function play(o){
   stop();
   if(!Context||!WorkerClass){o.onError?.('Browser cannot run Natural AI audio');return false}
   const q=request(o);if(!q.text){o.onError?.('No text to read');return false}
   markUsed();failed.delete(q.key);
   try{void unlock().catch(()=>{})}catch{}
   if(pending?.key===q.key){
    const j=job=pending;pending=null;j.o=o;o.onProgress?.(j.stage||'loading',j.value);return true
   }
   if(ready.has(q.key)){
    const value=ready.get(q.key);remember(q.key,value);job={...q,id:++seq,o,waiting:false,source:null,timeout:0};
    void playPcm(job,value);return true
   }
   cancelPending();const j=job={...q,id:++seq,o,waiting:true,stage:'loading',source:null,timeout:0};
   return begin(j)
  }
  return {play,prepare,prepareMany,discardPrepared,cancel:stop,unlock,get active(){return !!job}}
 }
 const api={voices,selected,prefs,save,createReader,available:()=>!!(root.Worker&&(root.AudioContext||root.webkitAudioContext))};
 root.ProdriveNatural=api;root.prodriveReader=createReader();
})(window);

