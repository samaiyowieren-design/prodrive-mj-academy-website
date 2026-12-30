/* PRODRIVE Natural AI: Nicola and Sara only. Local, complete buffered audio. */
(function(root){
 'use strict';
 const script=document.currentScript.src, cacheName='prodrive-natural-audio-v22';
 const remoteBase='https://raw.githubusercontent.com/samaiyowieren-design/prodrive-mj-academy-website/natural-ai-audio-v23/audio/';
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
 // Deterministic recording URL; works immediately during the original speaker tap.
 function hashText(input) {
  const bytes=new TextEncoder().encode(input),n=bytes.length,L=Math.ceil((n+9)/64)*64;
  const data=new Uint8Array(L);data.set(bytes);data[n]=128;
  const view=new DataView(data.buffer);view.setUint32(L-4,n*8);
  const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const H=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),W=new Uint32Array(64),ror=(x,n)=>(x>>>n)|(x<<(32-n));
  for(let off=0;off<L;off+=64){
   for(let i=0;i<16;i++)W[i]=view.getUint32(off+4*i);
   for(let i=16;i<64;i++){const a=W[i-15],b=W[i-2];W[i]=W[i-16]+(ror(a,7)^ror(a,18)^(a>>>3))+W[i-7]+(ror(b,17)^ror(b,19)^(b>>>10))}
   let [a,b,c,d,e,f,g,h]=H;
   for(let i=0;i<64;i++){const t1=(h+(ror(e,6)^ror(e,11)^ror(e,25))+((e&f)^(~e&g))+K[i]+W[i])>>>0,t2=((ror(a,2)^ror(a,13)^ror(a,22))+((a&b)^(a&c)^(b&c)))>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0}
   const r=[a,b,c,d,e,f,g,h];for(let i=0;i<8;i++)H[i]+=r[i]
  }
  return Array.from(H,x=>x.toString(16).padStart(8,'0')).join('')
 }
 function recordingKey(lang,gender,text){return hashText(JSON.stringify([lang,gender,text.trim()]))}
 function deadline(p,ms,fallback){let t;return Promise.race([Promise.resolve(p),new Promise(resolve=>{t=setTimeout(()=>resolve(fallback),ms)})]).finally(()=>clearTimeout(t))}
 function createReader(options={}){
  const Context=options.Context||root.AudioContext||root.webkitAudioContext,WorkerClass=options.WorkerClass||root.Worker,AudioClass=options.AudioClass||root.Audio;
  let ctx,worker,job,seq=0;
  const missing=new Set();
  const cache=new Map();
  function unlock(){if(!Context)return Promise.reject(Error('AudioContext unavailable'));if(!ctx||ctx.state==='closed')ctx=new Context();return Promise.resolve(ctx.resume()).catch(e=>{throw e})}
  function stop(){
   const old=job;job=null;if(!old)return;
   clearTimeout(old.timeout);
   disposeMedia(old);
   if(old.source){old.source.onended=null;try{old.source.stop()}catch{}}
   if(old.waiting&&worker)try{worker.postMessage({type:'cancel',id:old.id})}catch{}
  }
  function disposeMedia(j){
   if(!j.media)return;
   const a=j.media;j.media=null;
   a.onplaying=a.onended=a.onerror=a.onstalled=a.onwaiting=null;
   try{a.pause();a.removeAttribute('src');a.load()}catch{}
  }
  function arm(j,ms,reason,kill=false){
   clearTimeout(j.timeout);
   j.timeout=setTimeout(()=>{if(job!==j)return;if(kill&&worker){try{worker.terminate()}catch{}worker=null;j.waiting=false}fail(j,reason)},ms)
  }
  function finish(j){if(job!==j)return;clearTimeout(j.timeout);job=null;disposeMedia(j);j.o.onEnd?.()}
  function fail(j,message){if(job!==j)return;stop();j.o.onError?.(String(message))}
  function remember(key,value){cache.set(key,value);while(cache.size>12)cache.delete(cache.keys().next().value)}
  async function diskKey(key){
   if(!root.caches||!root.crypto?.subtle)return null;
   try{const hash=new Uint8Array(await deadline(root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)),1500,new ArrayBuffer(0)));if(!hash.length)return null;return new URL('pcm-cache/'+Array.from(hash,x=>x.toString(16).padStart(2,'0')).join(''),script).href}catch{return null}
  }
  async function getDisk(url){
   if(!url)return null;try{const c=await deadline(caches.open(cacheName),1500,null);if(!c)return null;const r=await deadline(c.match(url),1500,null);if(!r)return null;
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
   worker=new WorkerClass(new URL('worker.js?v=23',script),{type:'module'});
   worker.onmessage=e=>{
    const d=e.data||{},j=job;if(!j||d.id!==j.id)return;
    if(d.error){fail(j,d.error);return}if(d.stage){arm(j,d.stage==='generating'?150000:45000,d.stage==='generating'?'model-timeout':'model-loading-timeout',true);j.o.onProgress?.(d.stage,d.value);return}
    if(d.pcm){const value={pcm:d.pcm,rate:d.rate};remember(j.key,value);void putDisk(j.url,value);void playPcm(j,value)}
   };
   worker.onerror=e=>{const j=job;worker?.terminate();worker=null;if(j)fail(j,e.message||'Audio engine loading failed')};
   return worker
  }
  function local(j){
   if(job!==j)return;
   disposeMedia(j);
   if(!Context||!WorkerClass){fail(j,'Natural AI recording unavailable; browser cannot generate it');return}
   arm(j,45000,'model-loading-timeout',true);
   j.o.onProgress?.('loading');
   (async()=>{
    const mem=cache.get(j.key);if(mem){await playPcm(j,mem);return}
    j.url=await diskKey(j.key);if(job!==j)return;
    const disk=await getDisk(j.url);if(job!==j)return;
    if(disk){remember(j.key,disk);await playPcm(j,disk);return}
    j.waiting=true;getWorker().postMessage({id:j.id,text:j.text,lang:j.lang,gender:j.gender,rate:j.rate})
   })().catch(e=>fail(j,e.message||e));
  }
  function tryRecording(j){
   if(job!==j)return;
   if(!AudioClass||!j.hash){local(j);return}
   // Prepared clips are ordinary MP3s. No model, worker, or PCM synthesis is needed.
   const hosted=(root.PRODRIVE_PREPARED_AUDIO||[]).includes(j.hash);
   const retry=missing.has(j.hash)?'?retry='+Date.now():'';
   const url=hosted&&!j.remoteTried?new URL('recordings/'+j.hash+'.mp3'+retry,script).href:remoteBase+j.hash+'.mp3'+retry;
   let a;
   try{a=new AudioClass();j.media=a;a.preload='auto';a.playbackRate=j.rate;a.preservesPitch=true;a.src=url}catch{local(j);return}
   let began=false;
   const fallback=()=>{if(job!==j||j.media!==a)return;if(hosted&&!j.remoteTried){disposeMedia(j);j.remoteTried=true;tryRecording(j);return}if(a.error?.code===4)missing.add(j.hash);local(j)};
   a.onplaying=()=>{if(job!==j||j.media!==a)return;clearTimeout(j.timeout);missing.delete(j.hash);if(!began){began=true;j.o.onStart?.()}arm(j,Math.max(30000,(Number.isFinite(a.duration)?a.duration:30)*1000/j.rate+15000),'playback-timeout')};
   a.onended=()=>{if(job===j&&j.media===a)finish(j)};
   a.onerror=fallback;
   j.o.onProgress?.('recording');
   clearTimeout(j.timeout);j.timeout=setTimeout(fallback,10000);
   try{const playing=a.play();if(playing?.catch)playing.catch(e=>{if(job!==j||j.media!==a)return;if(e?.name==='NotAllowedError'){fail(j,'audio-locked')}else fallback()})}catch{fallback()}
  }
  function play(o){
   stop();
   if(!AudioClass&&(!Context||!WorkerClass)){o.onError?.('Browser cannot run Natural AI audio');return false}
   const text=String(o.text||'').trim();if(!text){o.onError?.('No text to read');return false}
   const lang=o.voice?.modelLang||langs[o.lang]||'it',gender=o.voice?.gender==='female'?'female':'male';
   const rate=Number.isFinite(o.rate)?Math.max(.7,Math.min(1.2,o.rate)):1;
   let hash;try{hash=recordingKey(lang,gender,text)}catch{}
   const key=JSON.stringify([lang,gender,rate,text]),j=job={id:++seq,key,o,text,lang,gender,rate,hash,waiting:false,source:null,media:null,url:null,timeout:0};
   // Unlock both pathways directly in the original speaker gesture.
   try{void unlock().catch(()=>{})}catch{}
   const mem=cache.get(key);if(mem)void playPcm(j,mem);else tryRecording(j);
   return true
  }
  return {play,cancel:stop,unlock,get active(){return !!job}}
 }
 const api={voices,selected,prefs,save,createReader,recordingKey,available:()=>!!(root.Audio||(root.Worker&&(root.AudioContext||root.webkitAudioContext)))};
 root.ProdriveNatural=api;root.prodriveReader=createReader();
})(window);
