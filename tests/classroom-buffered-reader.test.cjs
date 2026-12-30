const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
class Context{
 constructor(){this.state='running';this.destination={}}
 resume(){return Promise.resolve()}
 createBuffer(n,len,rate){return {duration:len/rate,copyToChannel(a){assert.equal(a.length,len)}}}
 createBufferSource(){const s={connect(){},start(){Context.played++;Context.last=s},stop(){Context.stopped++}};return s}
}
Context.played=0;Context.stopped=0;
class W{
 constructor(){W.last=this}
 postMessage(x){this.job=x}
 terminate(){this.terminated=true}
}
const scope={window:{AudioContext:Context,Worker:W},document:{currentScript:{src:'https://example.test/studia/vf/test-v19/buffered-reader.js'}},URL,Float32Array,setTimeout,clearTimeout,Map,Promise};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../studia/vf/test-v19/buffered-reader.js'),'utf8'),scope);
const api=scope.window.ProdriveBuffered,b=api.createBuffered();assert(api.available());
for(let n=0;n<3;n++){
 const voices=api.voicesFor(n);
 assert.equal(voices.length,4);assert.equal(new Set(voices.map(v=>v.voiceURI)).size,4);
 assert.deepEqual(Array.from(voices.map(v=>v.gender)),['male','female','male','female']);
}
let started=0,ended=0,error=0;const o={text:'Italian question',voice:api.candidates[0],rate:1,onStart(){started++},onEnd(){ended++},onError(){error++}};
(async()=>{
 b.play(o);await new Promise(r=>setImmediate(r));assert.equal(W.last.job.lang,'it');
 let w=W.last;const id=w.job.id;
 w.onmessage({data:{id,pcm:new Float32Array(48000),rate:24000}});
 assert.equal(started,1);Context.last.onended();assert.equal(ended,1);
 b.play(o);await new Promise(r=>setImmediate(r));assert.equal(started,2);assert.equal(Context.played,2);assert.equal(W.last,w);Context.last.onended();
 b.play({...o,text:'new request'});await new Promise(r=>setImmediate(r));assert.equal(w.job.text,'new request');const stale=w.job.id;b.cancel();assert.equal(w.terminated,true);
 w.onmessage({data:{id:stale,pcm:new Float32Array(48000),rate:24000}});assert.equal(Context.played,2);
 b.play({...o,text:'failure'});await new Promise(r=>setImmediate(r));W.last.onmessage({data:{id:W.last.job.id,error:'network'}});assert.equal(error,1);assert(!b.active);
 const female={...o,voice:api.femaleCandidates[0]};
 b.play(female);await new Promise(r=>setImmediate(r));assert.equal(W.last.job.gender,'female');assert.equal(W.last.job.mode,'fast');
 W.last.onmessage({data:{id:W.last.job.id,pcm:new Float32Array(48000),rate:24000}});Context.last.onended();
 assert.equal(started,3);b.play(female);await new Promise(r=>setImmediate(r));assert.equal(started,4);Context.last.onended();
 b.play({...o,voice:api.femaleNaturalCandidates[2]});await new Promise(r=>setImmediate(r));assert.equal(W.last.job.gender,'female');assert.equal(W.last.job.lang,'pcm');assert.equal(W.last.job.mode,'natural');b.cancel();
 console.log('PASS six language/gender pairs, both engines, separate audio caches, cancellation, stale response, playback and failure');
})();
