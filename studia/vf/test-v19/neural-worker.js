/* PRODRIVE buffered TTS: Kokoro-82M (Apache-2.0), Transformers.js and eSpeak-ng phonemizer.
 * Text is processed only in this worker; remote URLs are fixed model/dependency assets. */
const MODEL='onnx-community/Kokoro-82M-v1.0-ONNX';
const BASE='https://huggingface.co/'+MODEL+'/resolve/main/voices/';
const TRANSFORMERS='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/transformers.min.js';
const SPELL='https://cdn.jsdelivr.net/npm/@spelling-creator/spellophone@0.2.1/dist/browser.js';
const PHONEMIZER='https://cdn.jsdelivr.net/npm/phonemizer@1.2.1/dist/phonemizer.js';
const configs={it:{male:'im_nicola',female:'if_sara',phonemes:'it'},en:{male:'bm_george',female:'bf_emma',phonemes:'en'},pcm:{male:'bm_george',female:'bf_emma',phonemes:'en'}};
let spell=null;
async function getSpell(){
 if(!spell)spell=import(SPELL).then(async m=>({m,engine:await m.createEspeak({cdn:'jsdelivr',languages:['en','it']})})).catch(e=>{spell=null;throw e});
 return spell;
}
async function fast(id,text,lang,rate,gender){
 postMessage({id,stage:'loading'});
 const {m,engine}=await getSpell();const base=lang==='it'?'it':'en-gb';await engine.loadVoice(base);if(gender==='female')engine.setVoice(base+'+f3');
 postMessage({id,stage:'generating'});
 const result=engine.synthesize(text,{rate:Math.round(165*rate),pitch:gender==='female'?50:45,range:40,volume:100,endPause:true});
 const pcm=m.toFloat32(result.samples);
 if(!pcm.length)throw Error('Empty generated audio');
 postMessage({id,pcm,rate:result.sampleRate},[pcm.buffer]);
}
let loaded=null;const weights=new Map();
async function load(progress){
 if(!loaded)loaded=(async()=>{
  progress('loading');
  const [tf,phon]=await Promise.all([import(TRANSFORMERS),import(PHONEMIZER)]);
  tf.env.allowLocalModels=false;tf.env.useBrowserCache=true;
  // GitHub Pages does not require cross-origin isolation; a single WASM thread works there.
  tf.env.backends.onnx.wasm.numThreads=1;
  const [model,tokenizer]=await Promise.all([
   tf.StyleTextToSpeech2Model.from_pretrained(MODEL,{device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress'&&p.file?.endsWith('.onnx'))progress('download',Math.round(p.progress||0))}}),
   tf.AutoTokenizer.from_pretrained(MODEL)
  ]);
  return {model,tokenizer,Tensor:tf.Tensor,phonemize:phon.phonemize};
 })().catch(e=>{loaded=null;throw e});
 return loaded;
}
async function weight(voice){
 if(!weights.has(voice))weights.set(voice,(async()=>{
  const url=BASE+voice+'.bin';let cache;
  try{cache=await caches.open('prodrive-voice-weights-v1')}catch{}
  let response=await cache?.match(url);
  if(!response){response=await fetch(url);if(!response.ok)throw Error('voice download');try{await cache?.put(url,response.clone())}catch{}}
  const a=new Float32Array(await response.arrayBuffer());
  if(a.length<510*256)throw Error('Incomplete voice file');return a;
 })().catch(e=>{weights.delete(voice);throw e}));
 return weights.get(voice)
}
// Keep punctuation and spaces, and use Italian phonemes for Italian instead of English G2P.
async function pronounce(text,language,phonemize){
 const sections=text.split(/([;:,.!?…—“”"()])/u);
 const out=[];
 for(const s of sections){
  if(!s.trim()||/^[;:,.!?…—“”"()]$/u.test(s)){out.push(s);continue}
  let p;
  if(language==='it'){const {engine}=await getSpell();await engine.loadVoice('it');p=engine.phonemes(s.trim()).replace(/\n/gu,' ')}
  else p=(await phonemize(s.trim(),language)).join(' ');
  out.push((/^\s/u.test(s)?' ':'')+p+(/\s$/u.test(s)?' ':''));
 }
 let result=out.join('').replace(/\s+/gu,' ').trim().replace(/ʲ/g,'j');
 if(language==='en')result=result.replace(/r/g,'ɹ').replace(/x/g,'k').replace(/ɬ/g,'l');
 return result;
}
async function synth(id,text,lang,rate,gender){
 const progress=(stage,value)=>postMessage({id,stage,value});
 const config=configs[lang];if(!config)throw Error('Unsupported language');
 const tf=await load(progress);const w=await weight(config[gender]);progress('generating');
 // Short chunks prevent token truncation. Concatenate PCM before playback, not while speaking.
 const chunks=[];let rest=text.replace(/\s+/gu,' ').trim();
 while(rest.length>190){let i=rest.lastIndexOf(' ',190);if(i<1)i=190;chunks.push(rest.slice(0,i));rest=rest.slice(i).trim()}
 if(rest)chunks.push(rest);
 const clips=[];
 async function make(chunk){
  const phones=await pronounce(chunk,config.phonemes,tf.phonemize);
  const {input_ids}=tf.tokenizer(phones,{truncation:false});
  const count=input_ids.dims.at(-1)-2;
  if(count>509){let i=chunk.lastIndexOf(' ',Math.ceil(chunk.length/2));if(i<1)throw Error('Text too long');await make(chunk.slice(0,i));await make(chunk.slice(i).trim());return}
  if(count<1)throw Error('No speech tokens');
  const style=w.slice(count*256,count*256+256);
  const result=await tf.model({input_ids,style:new tf.Tensor('float32',style,[1,256]),speed:new tf.Tensor('float32',[rate],[1])});
  const pcm=new Float32Array(result.waveform.data);
  if(pcm.length<2400||(chunk.length>35&&pcm.length<24000))throw Error('Audio unexpectedly short');
  clips.push(pcm);
 }
 for(const chunk of chunks)await make(chunk);
 const gap=1920,len=clips.reduce((n,a)=>n+a.length,0)+gap*Math.max(0,clips.length-1);
 const pcm=new Float32Array(len);let pos=0;
 for(const clip of clips){pcm.set(clip,pos);pos+=clip.length+gap}
 postMessage({id,pcm,rate:24000},[pcm.buffer]);
}
let serial=Promise.resolve();
self.onmessage=e=>{
 const {id,text,lang,rate,mode,gender}=e.data||{};
 if(!Number.isSafeInteger(id)||typeof text!=='string'||!text.trim()||text.length>9000)return;
 serial=serial.then(()=>{const speed=Math.max(.7,Math.min(1.2,Number(rate)||1));const voiceGender=gender==='female'?'female':'male';return mode==='fast'?fast(id,text,lang,speed,voiceGender):synth(id,text,lang,speed,voiceGender)}).catch(err=>postMessage({id,error:String(err?.message||err).slice(0,180)}));
};
