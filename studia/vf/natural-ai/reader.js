/* PRODRIVE Natural AI: Nicola and Sara only. Local, complete buffered audio. */
(function(root){
 'use strict';
 const script=document.currentScript.src, cacheName='prodrive-natural-audio-v22';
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
  const cache=new Map();
  function unlock(){if(!Context)return Promise.reject(Error('AudioContext unavailable'));if(!ctx||ctx.state==='closed')ctx=new Context();return Promise.resolve(ctx.resume()).catch(e=>{throw e})}
  function stop(){
   const old=job;job=null;if(!old)return;
   clearTimeout(old.timeout);
   if(old.source){old.source.onended=null;try{old.source.stop()}catch{}}
   if(old.waiting&&worker)try{worker.postMessage({type:'cancel',id:old.id})}catch{}
  }
  function fail(j,message){if(job!==j)return;stop();j.o.onError?.(String(message))}
  function remember(key,value){cache.set(key,value);while(cache.size>12)cache.delete(cache.keys().next().value)}
  async function diskKey(key){
   if(!root.caches||!root.crypto?.subtle)return null;
   try{const hash=new Uint8Array(await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)));return new URL('pcm-cache/'+Array.from(hash,x=>x.toString(16).padStart(2,'0')).join(''),script).href}catch{return null}
  }
  async function getDisk(url){
   if(!url)return null;try{const c=await caches.open(cacheName),r=await c.match(url);if(!r)return null;
   const rate=Number(r.headers.get('x-pd-sample-rate')),pcm=new Float32Array(await r.arrayBuffer());return pcm.length&&rate>=8000&&rate<=48000?{pcm,rate}:null}catch{return null}
  }
  async function putDisk(url,value){
   if(!url)return;try{const c=await caches.open(cacheName);await c.put(url,new Response(value.pcm.slice().buffer,{headers:{'content-type':'application/octet-stream','x-pd-sample-rate':String(value.rate)}}));const keys=await c.keys();for(const k of keys.slice(0,Math.max(0,keys.length-24)))await c.delete(k)}catch{}
  }
  async function playPcm(j,value){
   if(job!==j)return;
   j.waiting=false;clearTimeout(j.timeout);
   try{
    if(!(value.pcm instanceof Float32Array)||!value.pcm.length)throw Error('Empty generated audio');
    // Keep the prepared clip so a blocked automatic classroom start can be retried by a tap.
    if(!ctx||ctx.state!=='running'){
     const attempt=unlock();await Promise.race([attempt,new Promise(resolve=>setTimeout(resolve,1500))]);
    }
    if(job!==j)return;
    if(ctx.state!=='running')throw Error('audio-locked');
    const buf=ctx.createBuffer(1,value.pcm.length,value.rate);buf.copyToChannel(value.pcm,0);
    const source=j.source=ctx.createBufferSource();source.buffer=buf;source.connect(ctx.destination);
    source.onended=()=>{if(job!==j)return;job=null;clearTimeout(j.timeout);j.o.onEnd?.()};
    source.start();j.o.onStart?.();j.timeout=setTimeout(()=>fail(j,'playback-timeout'),Math.ceil(buf.duration*1000)+15000)
   }catch(e){fail(j,e.message||e)}
  }
  function getWorker(){
   if(worker)return worker;
   worker=new WorkerClass(new URL('worker.js?v=22',script),{type:'module'});
   worker.onmessage=e=>{
    const d=e.data||{},j=job;if(!j||d.id!==j.id)return;
    if(d.error){fail(j,d.error);return}if(d.stage){j.o.onProgress?.(d.stage,d.value);return}
    if(d.pcm){const value={pcm:d.pcm,rate:d.rate};remember(j.key,value);void putDisk(j.url,value);void playPcm(j,value)}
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
   const key=JSON.stringify([lang,gender,rate,text]),j=job={id:++seq,key,o,waiting:false,source:null,url:null,timeout:0};
   // Resume synchronously in the original speaker click (important on phones).
   try{void unlock().catch(()=>{})}catch{}
   j.timeout=setTimeout(()=>fail(j,'model-timeout'),300000);
   o.onProgress?.('loading');
   (async()=>{
    const mem=cache.get(key);if(mem){await playPcm(j,mem);return}
    j.url=await diskKey(key);if(job!==j)return;
    const disk=await getDisk(j.url);if(job!==j)return;
    if(disk){remember(key,disk);await playPcm(j,disk);return}
    j.waiting=true;getWorker().postMessage({id:j.id,text,lang,gender,rate})
   })().catch(e=>fail(j,e.message||e));
   return true
  }
  return {play,cancel:stop,unlock,get active(){return !!job}}
 }
 const api={voices,selected,prefs,save,createReader,available:()=>!!(root.Worker&&(root.AudioContext||root.webkitAudioContext))};
 root.ProdriveNatural=api;root.prodriveReader=createReader();
})(window);
