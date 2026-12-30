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
  let ctx,worker,job,seq=0;
  function unlock(){if(!Context)return Promise.reject(Error('AudioContext unavailable'));if(!ctx||ctx.state==='closed')ctx=new Context();return Promise.resolve(ctx.resume())}
  function stop(){
   const old=job;job=null;if(!old)return;
   clearTimeout(old.timeout);
   if(old.source){old.source.onended=null;try{old.source.stop()}catch{}}
   if(old.waiting&&worker)try{worker.postMessage({type:'cancel',id:old.id})}catch{}
  }
  function arm(j,ms,reason,kill=false){
   clearTimeout(j.timeout);
   j.timeout=setTimeout(()=>{if(job!==j)return;if(kill&&worker){try{worker.terminate()}catch{}worker=null;j.waiting=false}fail(j,reason)},ms)
  }
  function fail(j,message){if(job!==j)return;stop();j.o.onError?.(String(message))}
  async function playPcm(j,value){
   if(job!==j)return;
   j.waiting=false;clearTimeout(j.timeout);
   try{
    if(!(value.pcm instanceof Float32Array)||value.pcm.length<2400)throw Error('Empty generated audio');
    if(!ctx||ctx.state!=='running')await Promise.race([unlock(),new Promise(resolve=>setTimeout(resolve,2000))]);
    if(job!==j)return;if(ctx.state!=='running')throw Error('audio-locked');
    const buf=ctx.createBuffer(1,value.pcm.length,value.rate);buf.copyToChannel(value.pcm,0);
    const source=j.source=ctx.createBufferSource();source.buffer=buf;source.connect(ctx.destination);
    source.onended=()=>{if(job!==j)return;job=null;clearTimeout(j.timeout);j.o.onEnd?.()};
    source.start();j.o.onStart?.();arm(j,Math.ceil(buf.duration*1000)+15000,'playback-timeout')
   }catch(e){fail(j,e.message||e)}
  }
  function getWorker(){
   if(worker)return worker;
   worker=new WorkerClass(new URL('worker.js?v=25',script),{type:'module'});
   worker.onmessage=e=>{
    const d=e.data||{},j=job;if(!j||d.id!==j.id)return;
    if(d.error){fail(j,d.error);return}
    if(d.stage){arm(j,d.stage==='generating'?180000:240000,d.stage==='generating'?'model-timeout':'model-loading-timeout',true);j.o.onProgress?.(d.stage,d.value);return}
    if(d.pcm)void playPcm(j,{pcm:d.pcm,rate:d.rate})
   };
   worker.onerror=e=>{const j=job;worker?.terminate();worker=null;if(j)fail(j,e.message||'Audio engine loading failed')};
   return worker
  }
  function play(o){
   stop();
   if(!Context||!WorkerClass){o.onError?.('Browser cannot run Natural AI audio');return false}
   const text=String(o.text||'').trim();if(!text){o.onError?.('No text to read');return false}
   const lang=o.voice?.modelLang||langs[o.lang]||'it',gender=o.voice?.gender==='female'?'female':'male';
   const rate=Number.isFinite(o.rate)?Math.max(.7,Math.min(1.2,o.rate)):1;
   const j=job={id:++seq,o,text,lang,gender,rate,waiting:true,source:null,timeout:0};
   try{void unlock().catch(()=>{})}catch{}
   try{
    arm(j,240000,'model-loading-timeout',true);j.o.onProgress?.('loading');
    getWorker().postMessage({id:j.id,text,lang,gender,rate})
   }catch(e){fail(j,e.message||e);return false}
   return true
  }
  return {play,cancel:stop,unlock,get active(){return !!job}}
 }
 const api={voices,selected,prefs,save,createReader,available:()=>!!(root.Worker&&(root.AudioContext||root.webkitAudioContext))};
 root.ProdriveNatural=api;root.prodriveReader=createReader();
})(window);
