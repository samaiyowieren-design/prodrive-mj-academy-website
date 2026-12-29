'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(process.argv[2]||path.join(__dirname,'../studia/vf/call-cd-20261229.js'),'utf8');
class Element {
 constructor(){this.children=[];this.nodes=new Map();this.classList={toggle(){},remove(){}};this.srcObject=null;this.hidden=false;this.paused=true;this.isConnected=true;}
 querySelector(s){if(!this.nodes.has(s))this.nodes.set(s,new Element());return this.nodes.get(s)}
 querySelectorAll(){return []}
 closest(){return null}
 insertAdjacentHTML(){}
 setAttribute(k,v){this[k]=v}
 removeAttribute(k){delete this[k]}
 getAttribute(k){return this[k]??null}
 append(n){this.children.push(n)}
 get lastChild(){return this.children.at(-1)}
 play(){this.paused=false;return Promise.resolve()}
}
function fixture(){
 const instances=[],outbound=[],roomEl=new Element();
 class Peer {
  constructor(){this.iceGatheringState='complete';this.remoteDescription=null;this.candidates=[];this.slots=['audio','video','video'].map(kind=>({receiver:{track:{kind}},sender:{track:null,replaceTrack:async()=>{}},direction:'sendrecv'}));instances.push(this)}
  async setRemoteDescription(d){this.remoteDescription=d}
  getTransceivers(){return this.slots}
  async createAnswer(){return {type:'answer',sdp:'answer'}}
  async setLocalDescription(d){this.localDescription=d}
  async addIceCandidate(c){assert.ok(this.remoteDescription,'ICE must follow remote description');this.candidates.push(c.candidate)}
  close(){}
 }
 const people=new Map([['a',{name:'Host'}],['b',{name:'Student'}]]);
 const context={window:{},RTCPeerConnection:Peer,Audio:Element,document:{createElement:()=>new Element(),querySelector:()=>null},$:()=>roomEl,tr:s=>s.split('|')[0],ic:()=>'',setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},console};
 vm.runInNewContext(src,context);
 const call=context.window.createClassCall({host:false,id:'b',lead:'a',people,audioVideo:true,ready:true,firstCall:true},{send:async m=>{outbound.push(m)},sync(){},leave(){}});
 const state={id:'a',op:'state',rev:1,pub:'p'.repeat(87),visible:['a','b'],on:true,cam:true,light:true};
 call.receive(state);
 const offer=tag=>call.receive({id:'a',to:'b',op:'offer',tag,sdp:'offer'});
 const ice=(tag,list)=>call.receive({id:'a',to:'b',op:'ice',tag,list});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 return {call,instances,outbound,offer,ice,settle};
}
const candidate=(suffix)=>({candidate:'candidate:'+suffix,sdpMid:'0',sdpMLineIndex:0});
(async()=>{
 const f=fixture();
 f.ice(99,[candidate('obsolete')]);
 f.ice(100,[candidate('early')]);
 f.offer(100);
 await f.settle();
 assert.equal(f.instances.length,1);
 assert.deepEqual(f.instances[0].candidates,['candidate:early'],'candidate arriving before offer must be applied to matching connection only');
 assert.equal(f.outbound.filter(m=>m.op==='answer').length,1,'answer still sent');
 f.ice(100,[candidate('late')]);
 await f.settle();
 assert.deepEqual(f.instances[0].candidates,['candidate:early','candidate:late'],'late ICE is still applied');
 f.ice(100,[candidate('early'),candidate('late')]);
 await f.settle();
 assert.deepEqual(f.instances[0].candidates,['candidate:early','candidate:late'],'retry duplicates do not inflate candidate queue');
 f.ice(101,[candidate('next'),{candidate:'x'.repeat(2000)}]);
 f.offer(101);
 await f.settle();
 assert.equal(f.instances.length,2);
 assert.deepEqual(f.instances[1].candidates,['candidate:next'],'future ICE survives previous connection, malformed candidate rejected');
 console.log('PASS: early, late, duplicate, stale and future ICE candidate delivery; answer generation');
})().catch(err=>{console.error(err);process.exitCode=1});
