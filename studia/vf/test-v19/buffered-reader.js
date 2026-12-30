/* PRODRIVE: one complete, cached audio buffer, independent of speechSynthesis. */
(function(root){
 'use strict';
 const script=document.currentScript.src;
 const naturalCandidates=[
  {buffered:true,gender:'male',mode:'natural',voiceURI:'pd-ai-it',name:'PRODRIVE · Nicola (audio)',lang:'it-IT',modelLang:'it',localService:true},
  {buffered:true,gender:'male',mode:'natural',voiceURI:'pd-ai-en',name:'PRODRIVE · George (audio)',lang:'en-GB',modelLang:'en',localService:true},
  {buffered:true,gender:'male',mode:'natural',voiceURI:'pd-ai-pcm',name:'PRODRIVE · George (Pidgin text)',lang:'en-GB',modelLang:'pcm',localService:true}
 ];
 const candidates=naturalCandidates.map(v=>({...v,mode:'fast',voiceURI:'pd-fast-'+v.modelLang,name:'PRODRIVE · Audio stabile (fast)'}));
 const femaleNaturalCandidates=naturalCandidates.map(v=>({...v,gender:'female',voiceURI:'pd-ai-'+v.modelLang+'-female',name:v.modelLang==='it'?'PRODRIVE · Sara (audio)':v.modelLang==='pcm'?'PRODRIVE · Emma (Pidgin text)':'PRODRIVE · Emma (audio)'}));
 const femaleCandidates=femaleNaturalCandidates.map(v=>({...v,mode:'fast',voiceURI:'pd-fast-'+v.modelLang+'-female',name:'PRODRIVE · Audio stabile (fast)'}));
 function voicesFor(index){return [candidates[index],femaleCandidates[index],naturalCandidates[index],femaleNaturalCandidates[index]].filter(Boolean)}
 function available(){return !!(root.Worker&&(root.AudioContext||root.webkitAudioContext))}
 function createBuffered(options={}){
  const Context=options.Context||root.AudioContext||root.webkitAudioContext;
  const WorkerClass=options.WorkerClass||root.Worker;
  let ctx,worker,active,seq=0;
  const cache=new Map();
  function ready(){if(!ctx)ctx=new Context();return ctx.resume()}
  function stop(){
   const job=active;active=null;if(!job)return;
   clearTimeout(job.timeout);
   if(job.source){job.source.onended=null;try{job.source.stop()}catch{}}
   // Do not play any outdated render. Terminate an in-progress job so a new question can start promptly.
   if(job.waiting&&worker){worker.terminate();worker=null}
  }
  function fail(job,message){if(active!==job)return;stop();job.options.onError?.(message)}
  function playPcm(job,pcm,rate){
   if(active!==job)return;
   job.waiting=false;clearTimeout(job.timeout);
   try{
    if(!(pcm instanceof Float32Array)||!pcm.length)throw Error('Empty audio');
    const buf=ctx.createBuffer(1,pcm.length,rate);buf.copyToChannel(pcm,0);
    const source=job.source=ctx.createBufferSource();source.buffer=buf;source.connect(ctx.destination);
    source.onended=()=>{if(active!==job)return;active=null;clearTimeout(job.timeout);job.options.onEnd?.()};
    source.start();job.options.onStart?.();
    job.timeout=setTimeout(()=>fail(job,'playback-timeout'),Math.ceil(buf.duration*1000)+10000);
   }catch(e){fail(job,String(e.message||e))}
  }
  function getWorker(){
   if(worker)return worker;
   worker=new WorkerClass(new URL('neural-worker.js?v=21',script),{type:'module'});
   worker.onmessage=e=>{
    const j=active,d=e.data||{};if(!j||d.id!==j.id)return;
    if(d.error){fail(j,d.error);return}
    if(d.stage){j.options.onProgress?.(d.stage,d.value);return}
    if(d.pcm){cache.set(j.key,{pcm:d.pcm,rate:d.rate});while(cache.size>12)cache.delete(cache.keys().next().value);playPcm(j,d.pcm,d.rate)}
   };
   worker.onerror=e=>{const j=active;if(j)fail(j,e.message||'Audio engine loading failed');else{worker?.terminate();worker=null}};
   return worker
  }
  function play(o){
   stop();
   if(!Context||!WorkerClass){o.onError?.('unavailable');return false}
   const lang=o.voice.modelLang,key=JSON.stringify([o.voice.mode,o.voice.gender||'male',lang,o.rate,o.text]),job=active={id:++seq,key,options:o,source:null,waiting:false,timeout:0};
   // Resume audio inside the original click gesture, before asynchronous model download.
   let resume;try{resume=ready()}catch(e){fail(job,e.message);return false}
   Promise.resolve(resume).then(()=>{
    if(active!==job)return;
    if(ctx.state!=='running')throw Error('Tap speaker to enable audio');
    const cached=cache.get(key);
    if(cached){playPcm(job,cached.pcm,cached.rate);return}
    job.waiting=true;job.timeout=setTimeout(()=>fail(job,'model-timeout'),180000);
    o.onProgress?.('loading');getWorker().postMessage({id:job.id,text:o.text,rate:o.rate,lang,mode:o.voice.mode,gender:o.voice.gender||'male'});
   }).catch(e=>fail(job,String(e.message||e)));
   return true
  }
  return {play,cancel:stop,unlock:ready,get active(){return !!active}}
 }
 root.ProdriveBuffered={available,candidates,naturalCandidates,femaleCandidates,femaleNaturalCandidates,voicesFor,createBuffered};
 if(root.prodriveReader&&available()){
  const native=root.prodriveReader,buff=createBuffered();
  root.prodriveReader={
   play(o){native.cancel();buff.cancel();return o.voice?.buffered?buff.play(o):native.play(o)},
   cancel(){native.cancel();buff.cancel()},
   unlock(){return buff.unlock()},
   get active(){return native.active||buff.active}
  }
 }

})(window);
