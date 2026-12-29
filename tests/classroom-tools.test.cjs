const test=require('node:test');
const assert=require('node:assert/strict');
let api;try{api=require('../studia/vf/classroom-tools-20261229.js')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;api={}}
test('attendance combines repeated visits, excludes teacher and exports safe CSV',()=>{
 assert.equal(typeof api.Attendance,'function','missing attendance ledger');
 const a=new api.Attendance('teacher');
 a.reconcile(new Map([['teacher',{name:'Teacher'}],['a',{name:'=Student, A'}]]),1000);
 a.reconcile(new Map([['teacher',{name:'Teacher'}]]),6000);
 a.reconcile(new Map([['teacher',{name:'Teacher'}],['a',{name:'=Student, A'}]]),10000);
 const row=a.report(14000)[0];
 assert.equal(row.first,1000);assert.equal(row.duration,9000);assert.equal(row.visits,2);assert.equal(row.active,true);
 a.reconcile(new Map([['teacher',{name:'Teacher'}]]),15000);
 assert.equal(a.report(17000)[0].duration,10000);
 const restored=new api.Attendance('teacher',a.serialize());
 assert.equal(restored.report(20000)[0].duration,10000);
 assert.match(api.attendanceCSV(restored.report(20000)),/"'=Student, A"/);
});
test('private chat accepts only an admitted participant or the authenticated teacher',()=>{
 assert.equal(typeof api.privateAllowed,'function','missing private chat guard');
 const people=new Map([['teacher',{}],['a',{}],['b',{}]]);
 assert.equal(api.privateAllowed({host:true,id:'teacher',lead:'teacher',people,allowed:new Set(['a'])},'a',{type:'private',text:'Question'}),true);
 assert.equal(api.privateAllowed({host:true,id:'teacher',people,allowed:new Set(['a'])},'b',{type:'private',text:'Question'}),false);
 assert.equal(api.privateAllowed({host:false,id:'a',lead:'teacher',people},'b',{type:'private',text:'Question'}),false);
 assert.equal(api.privateAllowed({host:false,id:'a',lead:'teacher',people},'teacher',{type:'private',text:'x'.repeat(301)}),false);
});
test('removal denies the identity, installs a new key and distributes only to remaining students',async()=>{
 assert.equal(typeof api.removeParticipant,'function','missing protected removal');
 const r={host:true,id:'teacher',people:new Map([['teacher',{}],['a',{}],['b',{}]]),allowed:new Set(['a','b','c']),denied:new Set(),waiting:new Map(),pairs:new Map([['a',{id:'a'}],['b',{id:'b'}],['c',{id:'c'}]]),key:'old',secret:'old'};
 const notices=[];assert.equal(await api.removeParticipant(r,'a',{freshKey:async()=>({key:'new-key',secret:'new-secret'}),notify:async(p,kind)=>notices.push([p.id,kind]),changed:()=>{}}),true);
 assert.equal(r.people.has('a'),false);assert.equal(r.allowed.has('a'),false);assert.equal(r.denied.has('a'),true);assert.equal(r.secret,'new-secret');
 assert.deepEqual(notices.sort(),[['a','removed'],['b','rekey']]);assert.equal(await api.removeParticipant(r,'teacher',{}),false);
});
test('recording only includes display video and opted-in own voice',()=>{
 assert.equal(typeof api.recordingTracks,'function','missing recording track policy');
 const v={kind:'video'},systemAudio={kind:'audio'},voice={kind:'audio'};
 assert.deepEqual(api.recordingTracks({getVideoTracks:()=>[v],getAudioTracks:()=>[systemAudio]},voice),[v,voice]);
 assert.deepEqual(api.recordingTracks({getVideoTracks:()=>[v],getAudioTracks:()=>[systemAudio]},null),[v]);
});
