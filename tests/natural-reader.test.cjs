const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../studia/vf/natural-ai/reader.js'),'utf8');
test('only two voices, persistent choice, generated audio, cancellation and clip reuse',async()=>{
 const saved=new Map(),workers=[],sources=[];
 class Worker{constructor(){workers.push(this);this.messages=[]}postMessage(m){this.messages.push(m)}terminate(){this.terminated=true}}
 class Context{constructor(){this.state='suspended';this.destination={}}resume(){this.state='running';return Promise.resolve()}createBuffer(c,n,r){return{duration:n/r,copyToChannel(){}}}createBufferSource(){const s={connect(){},start(){sources.push(this)},stop(){this.stopped=true}};return s}}
 const scope={document:{currentScript:{src:'https://example.test/studia/vf/natural-ai/reader.js'}},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},URL,Float32Array,setTimeout,clearTimeout,Worker,AudioContext:Context};scope.window=scope;
 vm.runInNewContext(src,scope);
 const api=scope.ProdriveNatural,reader=scope.prodriveReader;
 for(let l=0;l<3;l++){assert.deepEqual(Array.from(api.voices(l),v=>v.name),['Nicola','Sara']);assert.ok(api.voices(l).every(v=>v.mode==='natural'))}
 api.save('female',.9);assert.equal(api.selected(0).name,'Sara');assert.equal(api.selected(2).name,'Sara');assert.equal(api.prefs(1).rate,.9);
 const tick=()=>new Promise(setImmediate);let started=0,ended=0;
 const options={text:'test',voice:api.selected(0),rate:.9,onStart:()=>started++,onEnd:()=>ended++,onError:e=>assert.fail(e)};
 reader.play(options);await tick();const w=workers[0],j=w.messages[0];assert.equal(j.gender,'female');assert.equal(j.lang,'it');
 reader.cancel();assert.equal(w.messages.at(-1).type,'cancel');assert.ok(!w.terminated);
 reader.play(options);await tick();const next=w.messages.at(-1);assert.notEqual(next.id,j.id);
 w.onmessage({data:{id:j.id,pcm:new Float32Array(24000),rate:24000}});await tick();assert.equal(started,0);
 w.onmessage({data:{id:next.id,pcm:new Float32Array(24000),rate:24000}});await tick();assert.equal(started,1);
 sources.at(-1).onended();assert.equal(ended,1);
 reader.play(options);await tick();assert.equal(started,2);assert.equal(w.messages.at(-1).id,next.id);sources.at(-1).onended();
 api.save('male',1);reader.play({...options,voice:api.selected(1)});await tick();assert.equal(w.messages.at(-1).gender,'male');assert.equal(w.messages.at(-1).lang,'en');reader.cancel();
});
test('prepared Nicola and Sara MP3s play without loading the local model',async()=>{
 const hash=require('node:crypto').createHash('sha256');
 const text='Il regolamento 561/2006/CE prevede disposizioni relative ai tempi di guida e di riposo.';
 const expected=hash.update(JSON.stringify(['it','female',text])).digest('hex');
 const audio=[],events=[];
 class Audio{constructor(){audio.push(this);this.duration=2}play(){this.played=true;return Promise.resolve()}pause(){this.paused=true}removeAttribute(){this.src=''}load(){}}
 const scope={document:{currentScript:{src:'https://example.test/studia/vf/natural-ai/reader.js?v=23'}}, localStorage:{getItem:()=>null,setItem(){}},URL,TextEncoder,Float32Array,setTimeout,clearTimeout,Audio,PRODRIVE_PREPARED_AUDIO:[expected]};scope.window=scope;
 vm.runInNewContext(src,scope);
 const api=scope.ProdriveNatural,reader=scope.prodriveReader;
 assert.equal(api.recordingKey('it','female',text),expected);
 assert.equal(api.available(),true);
 reader.play({text,voice:api.voices(0)[1],rate:.9,onStart:()=>events.push('start'),onEnd:()=>events.push('end'),onError:e=>assert.fail(e)});
 assert.equal(audio[0].src,'https://example.test/studia/vf/natural-ai/recordings/'+expected+'.mp3');assert.equal(audio[0].playbackRate,.9);assert.ok(audio[0].played);
 audio[0].onplaying();audio[0].onended();assert.deepEqual(events,['start','end']);assert.equal(reader.active,false);
});
