/* PRODRIVE live Natural AI: Nicola and Sara. Speech is generated on demand.
 * Italian phoneme conversion follows Kokoro's language-specific eSpeak G2P.
 * No generated question audio is fetched from or uploaded to a recording service. */
const MODEL='onnx-community/Kokoro-82M-v1.0-ONNX';
const BASE='https://huggingface.co/'+MODEL+'/resolve/main/voices/';
const CONFIG='https://huggingface.co/hexgrad/Kokoro-82M/resolve/main/config.json';
const TRANSFORMERS='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/transformers.min.js';
const SPELL='https://cdn.jsdelivr.net/npm/@spelling-creator/spellophone@0.2.1/dist/browser.js';
const locale={it:'it',en:'en-gb',pcm:'en-gb'};
const voiceFile={male:'im_nicola',female:'if_sara'};
let loaded,spell,vocabPromise;const weights=new Map();
let latest=0,serial=Promise.resolve(),loadDetail={stage:'loading'};
function notify(id,stage,value){if(latest===id)postMessage({id,stage,value})}
function modelProgress(stage,value){loadDetail={stage,value};notify(latest,stage,value)}
function getSpell(){
 if(!spell)spell=import(SPELL).then(m=>m.createEspeak({cdn:'jsdelivr',languages:['en','it']})).catch(e=>{spell=null;throw e});
 return spell;
}
function getVocab(){
 if(!vocabPromise)vocabPromise=fetch(CONFIG).then(async r=>{if(!r.ok)throw Error('AI vocabulary download failed');const cfg=await r.json();if(!cfg.vocab||!Number.isInteger(cfg.vocab[' ']))throw Error('Invalid AI vocabulary');return cfg.vocab}).catch(e=>{vocabPromise=null;throw e});
 return vocabPromise;
}
async function gpuAvailable(){
 if(!navigator.gpu||navigator.connection?.saveData)return false;
 const mobile=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent||'');
 // Full precision GPU is best on a capable computer; avoid a 300+ MB download on constrained phones.
 if(mobile||navigator.deviceMemory&&navigator.deviceMemory<4)return false;
 try{
  const a=await Promise.race([navigator.gpu.requestAdapter({powerPreference:'high-performance'}),new Promise(resolve=>setTimeout(()=>resolve(null),2500))]);
  if(!a||a.isFallbackAdapter||a.info?.isFallbackAdapter||/swiftshader|llvmpipe|software/i.test([a.info?.vendor,a.info?.architecture,a.info?.description].join(' ')))return false;
  return true
 }catch{return false}
}
async function modelFor(tf,backend){
 const isGpu=backend==='webgpu';
 return tf.StyleTextToSpeech2Model.from_pretrained(MODEL,{device:backend,dtype:isGpu?'fp32':'q8',progress_callback:p=>{
   if(p.status==='progress'&&p.file?.endsWith('.onnx'))modelProgress('download',Math.round(p.progress||0));
 }})
}
async function load(id){
 if(!loaded)loaded=(async()=>{
  modelProgress('loading');
  const tf=await import(TRANSFORMERS);
  tf.env.allowLocalModels=false;tf.env.useBrowserCache=true;
  // Use multiple WASM threads only when the hosting origin already supports isolation.
  tf.env.backends.onnx.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||1):1;
  let backend=await gpuAvailable()?'webgpu':'wasm';
  const details=Promise.all([getVocab(),getSpell()]);details.catch(()=>{});
  let model;
  try{model=await modelFor(tf,backend)}
  catch(e){if(backend!=='webgpu')throw e;backend='wasm';modelProgress('loading');model=await modelFor(tf,backend)}
  const [vocab,engine]=await details;
  loadDetail={stage:'generating',value:backend};
  return {model,vocab,engine,Tensor:tf.Tensor,tf,backend};
 })().catch(e=>{loaded=null;throw e});
 else notify(id,loadDetail.stage,loadDetail.value);
 return loaded;
}
async function cpuFallback(bundle,id){
 if(bundle.backend!=='webgpu')return false;
 try{await bundle.model.dispose?.()}catch{}
 bundle.backend='wasm';modelProgress('loading');
 bundle.model=await modelFor(bundle.tf,'wasm');
 notify(id,'generating','wasm');
 return true
}
async function weight(voice){
 if(!weights.has(voice))weights.set(voice,(async()=>{
  const url=BASE+voice+'.bin';let cache;
  try{cache=await caches.open('prodrive-voice-weights-v1')}catch{}
  let response=await cache?.match(url);
  if(!response){response=await fetch(url);if(!response.ok)throw Error('Voice model download failed');try{await cache?.put(url,response.clone())}catch{}}
  const a=new Float32Array(await response.arrayBuffer());
  if(a.length<510*256)throw Error('Incomplete voice model');return a;
 })().catch(e=>{weights.delete(voice);throw e}));
 return weights.get(voice)
}
// Match Kokoro's IPA vocabulary: tied affricates and diphthongs each use a single trained symbol.
const ipaMap=[['a^ɪ','I'],['a^ʊ','W'],['d^z','ʣ'],['d^ʒ','ʤ'],['e^ɪ','A'],['o^ʊ','O'],['ə^ʊ','Q'],['s^s','S'],['t^s','ʦ'],['t^ʃ','ʧ'],['ɔ^ɪ','Y']];
const punctuation=/^(?:[;:,.!?…—“”"()])$/u;
function spokenText(text,lang){
 let s=text.normalize('NFC').replace(/[’‘]/gu,"'").replace(/[«»]/gu,'"').replace(/\s+/gu,' ').trim();
 if(lang==='it'){
  s=s.replace(/\bkm\s*\/\s*h\b/giu,"chilometri all'ora").replace(/\bkm\b/giu,'chilometri').replace(/\bkg\b/giu,'chilogrammi')
    .replace(/\b(CQC|ABS|ADR|UE|CE|ESP|ASR|EBS)\b/gu,m=>m.split('').join(' '))
    .replace(/(?<=\d)\s*\/\s*(?=\d|[A-Z])/gu,' barra ');
 }
 return s
}
function ipaNormalize(raw,lang){
 let s=raw.replace(/\([a-z]{2}(?:-[a-z]+)?\)/giu,'').replace(/[͜͡]/gu,'^').replace(/\u200d/gu,'^').replace(/_/gu,'');
 for(const [a,b] of ipaMap)s=s.split(a).join(b);
 // eSpeak without the tie option can still output these Italian affricates.
 if(lang==='it')s=s.replace(/dʒ/gu,'ʤ').replace(/tʃ/gu,'ʧ').replace(/dz/gu,'ʣ').replace(/ts/gu,'ʦ');
 else s=s.replace(/dʒ/gu,'ʤ').replace(/tʃ/gu,'ʧ').replace(/aɪ/gu,'I').replace(/aʊ/gu,'W').replace(/eɪ/gu,'A').replace(/əʊ/gu,'Q').replace(/ɔɪ/gu,'Y').replace(/r/gu,'ɹ').replace(/x|ç/gu,'k').replace(/ɬ/gu,'l').replace(/ɚ/gu,'əɹ');
 return s.replace(/\^/gu,'').replace(/ʲ/gu,'j').replace(/[\u0329\u032a\u0303]/gu,'').replace(/-/gu,'').replace(/\s+/gu,' ').trim()
}
// Common Nigerian Pidgin words with stable pronunciations. The rest uses English G2P.
// These are pronunciation hints only; the displayed question and its words stay unchanged.
const pidginIPA={wetin:'wɛtɪn',una:'una',dey:'deɪ',wey:'weɪ',dem:'dɛm',sabi:'sabi',pikin:'pikɪn',abi:'abi',na:'na',don:'dɔn'};
function phonemize(raw,lang,langCode,engine){
 if(!raw.trim())return raw;
 const p=engine.phonemes(raw.trim(),{voice:langCode,ipa:true,tie:true,separator:'^'});
 if(!p.trim()&&/[\p{L}\p{N}]/u.test(raw))throw Error('A word could not be pronounced');
 return (/^\s/u.test(raw)?' ':'')+ipaNormalize(p,lang)+( /\s$/u.test(raw)?' ':'');
}
async function pronounce(text,lang,engine){
 const langCode=locale[lang];await engine.loadVoice(langCode);engine.setVoice(langCode);
 // Decimal points and commas between digits must stay with their numbers.
 const sections=text.split(/([;:!?…—“”"()]|(?<!\d)[.,]|[.,](?!\d))/u),out=[];
 for(const raw of sections){
  if(!raw.trim()||punctuation.test(raw)){out.push(raw);continue}
  if(lang==='pcm'){
   // Keep all non-lexicon text in the English phonemizer, with original word boundaries.
   const parts=raw.split(/(\b(?:wetin|una|dey|wey|dem|sabi|pikin|abi|na|don)\b)/giu);
   out.push(parts.map(part=>pidginIPA[part.toLowerCase()]?ipaNormalize(pidginIPA[part.toLowerCase()],lang):phonemize(part,lang,langCode,engine)).join(''));
  }else out.push(phonemize(raw,lang,langCode,engine));
 }
 return out.join('').replace(/\s+/gu,' ').trim()
}
function tokensFor(phones,vocab){
 const ids=[];for(let ch of phones){
  if(!(ch in vocab)){
   if(ch==='ɡ'&&'g' in vocab)ch='g';
   else if(ch==='g'&&'ɡ' in vocab)ch='ɡ';
   else if(ch==='ɾ'&&'r' in vocab)ch='r';
   else if(ch==='ɐ'&&'a' in vocab)ch='a';
   else if(ch==='ʔ'&&'t' in vocab)ch='t';
   else if(ch==='–'||ch==='-')ch=' ';
   else if(ch==='\n'||/\p{M}/u.test(ch))continue;
   else if(/[\p{P}\p{S}]/u.test(ch)&&!/\p{L}/u.test(ch))continue;
  }
  if(!(ch in vocab))throw Error('Unsupported phoneme '+ch);
  ids.push(vocab[ch])
 }
 return ids
}
function splitAtWord(text,max=145){
 const out=[];let rest=text.trim();while(rest.length>max){
  let i=rest.lastIndexOf(' ',max);
  if(i<1){i=rest.indexOf(' ',max);if(i<1){out.push(rest);return out}}
  // Choose a natural clause ending if it is close to the desired split.
  const part=rest.slice(0,i);const ends=[part.lastIndexOf('; '),part.lastIndexOf(', '),part.lastIndexOf('. '),part.lastIndexOf(': ')];
  const p=Math.max(...ends);if(p>Math.floor(max*.55))i=p+1;
  out.push(rest.slice(0,i).trim());rest=rest.slice(i).trim()
 }
 if(rest)out.push(rest);return out
}
// Preserve normal phrasing, but cap only unusually long low-energy gaps in the
// synthesized waveform. Never remove an audible word or normal punctuation pause.
function compactSilence(pcm,rate=24000){
 const win=Math.round(rate*.02),minRun=Math.round(rate*.8),edgeKeep=Math.round(rate*.10),middleKeep=Math.round(rate*.32);
 const cuts=[];let start=-1;
 function finish(end){
  if(start<0)return;
  const length=end-start,edge=start===0||end===pcm.length;
  if((edge&&length>rate*.25)||(!edge&&length>=minRun)){
   const keep=edge?edgeKeep:middleKeep;
   if(length>keep){
    if(start===0)cuts.push([0,end-keep]);
    else if(end===pcm.length)cuts.push([start+keep,end]);
    else{const spare=Math.floor(keep/2);cuts.push([start+spare,end-(keep-spare)])}
   }
  }start=-1;
 }
 for(let i=0;i<pcm.length;i+=win){
  const end=Math.min(pcm.length,i+win);let peak=0,sum=0;
  for(let n=i;n<end;n++){const v=pcm[n];peak=Math.max(peak,Math.abs(v));sum+=v*v}
  const quiet=peak<.004&&Math.sqrt(sum/Math.max(1,end-i))<.0016;
  if(quiet){if(start<0)start=i}else finish(i);
 }
 finish(pcm.length);
 if(!cuts.length)return pcm;
 const size=pcm.length-cuts.reduce((n,[x,y])=>n+y-x,0);
 if(size<rate*.1)return pcm;
 const out=new Float32Array(size);let from=0,pos=0;
 for(const [x,y] of cuts){out.set(pcm.subarray(from,x),pos);pos+=x-from;from=y}
 out.set(pcm.subarray(from),pos);return out
}
function validatedPCM(value,count,rate){
 const pcm=new Float32Array(value);let peak=0,sum=0;
 for(const n of pcm){if(!Number.isFinite(n))throw Error('Invalid AI waveform');peak=Math.max(peak,Math.abs(n));sum+=n*n}
 if(pcm.length<Math.max(2400,Math.floor(count*.022*24000/rate))||peak<.004||peak>5||Math.sqrt(sum/Math.max(1,pcm.length))<.001)throw Error('Incomplete AI waveform');
 if(peak>.96){const gain=.96/peak;for(let i=0;i<pcm.length;i++)pcm[i]*=gain}
 return compactSilence(pcm)
}
async function synth(id,text,lang,rate,gender){
 if(!locale[lang])throw Error('Unsupported reading language');
 const tf=await load(id);if(latest!==id)return;
 const w=await weight(voiceFile[gender]);if(latest!==id)return;
 notify(id,'generating',tf.backend);
 const chunks=splitAtWord(spokenText(text,lang),tf.backend==='webgpu'?210:105);const clips=[];
 async function make(chunk){
  if(latest!==id)return;
  const phones=await pronounce(chunk,lang,tf.engine);const ids=tokensFor(phones,tf.vocab),count=ids.length;
  if(!count)throw Error('Empty phoneme sequence');
  const divide=async()=>{
   let pos=chunk.lastIndexOf(' ',Math.ceil(chunk.length/2));
   if(pos<1)pos=chunk.indexOf(' ',Math.ceil(chunk.length/2));if(pos<1)throw Error('Could not generate complete natural speech');
   await make(chunk.slice(0,pos).trim());await make(chunk.slice(pos).trim())
  };
  if(count>240){await divide();return}
  const style=w.slice((count-1)*256,count*256),input_ids=new tf.Tensor('int64',BigInt64Array.from([0,...ids,0],BigInt),[1,count+2]);
  if(latest!==id)return;
  try{
   const result=await tf.model({input_ids,style:new tf.Tensor('float32',style,[1,256]),speed:new tf.Tensor('float32',new Float32Array([rate]),[1])});
   if(latest!==id)return;
   clips.push(validatedPCM(result.waveform.data,count,rate))
  }catch(e){if(latest!==id)return;if(await cpuFallback(tf,id)){if(latest===id)await make(chunk);return}if(chunk.split(/\s+/u).length<3)throw e;await divide()}
 }
 for(const chunk of chunks){if(latest!==id)return;await make(chunk)}
 if(latest!==id)return;if(!clips.length)throw Error('No speech generated');
 const gap=960,len=clips.reduce((n,a)=>n+a.length,0)+gap*(clips.length-1),pcm=new Float32Array(len);let pos=0;
 for(const clip of clips){pcm.set(clip,pos);pos+=clip.length+gap}
 postMessage({id,pcm,rate:24000},[pcm.buffer])
}
self.onmessage=e=>{
 const {id,text,lang,rate,gender,type}=e.data||{};
 if(type==='cancel'){if(latest===id)latest=0;return}
 if(!Number.isSafeInteger(id)||typeof text!=='string'||!text.trim()||text.length>9000)return;
 latest=id;
 serial=serial.then(()=>{if(latest===id)return synth(id,text,lang,Math.max(.7,Math.min(1.2,Number(rate)||1)),gender==='female'?'female':'male')})
 .catch(err=>{if(latest===id)postMessage({id,error:String(err?.message||err).slice(0,240)})})
};

