const test=require('node:test'),assert=require('node:assert/strict');
let L;try{L=require('../studia/vf/learning-tools-20261229.js')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;L={}}
test('live answers are authenticated, tied to the active question, and immutable after acknowledgement',()=>{
 assert.equal(typeof L.QuizBook,'function','missing individual answer tracker');
 const b=new L.QuizBook(),p={id:'round-one',question:101,open:true};
 const state={poll:p,question:101,correct:true,topic:'Brake systems',teacher:'host',admitted:new Map([['a','Alice'],['b','Bob']])};
 assert.equal(b.submit(state,'unapproved',{round:p.id,question:101,answer:true}).status,'rejected');
 assert.equal(b.submit(state,'a',{round:p.id,question:102,answer:true}).status,'rejected');
 assert.equal(b.submit(state,'a',{round:p.id,question:101,answer:true}).status,'accepted');
 assert.equal(b.submit(state,'a',{round:p.id,question:101,answer:false}).status,'duplicate');
 assert.equal(b.submit(state,'b',{round:p.id,question:101,answer:false}).status,'accepted');
 assert.equal(b.submit({...state,poll:{...p,open:false}},'b',{round:p.id,question:101,answer:false}).status,'duplicate');
 assert.equal(b.submit({...state,poll:{...p,open:false}},'c',{round:p.id,question:101,answer:true}).status,'rejected');
 const report=b.report();assert.equal(report.length,2);assert.equal(report[0].correct,1);assert.equal(report[1].correct,0);
 assert.equal(report[1].topics[0].wrong,1);assert.equal(b.results(p.id).length,2);
 assert.deepEqual(new L.QuizBook(b.serialize()).report(),report);
});
test('homework validates course, selected questions and real date; generated links stay on the course',()=>{
 assert.equal(typeof L.assignment,'function','missing homework validation');
 const input={id:'assignment-1',course:'C',title:'Brakes',due:'2027-01-09',ids:[1,2,2,3],at:2000};
 const item=L.assignment(input,id=>id<=3);assert.deepEqual(item.ids,[1,2,3]);
 assert.equal(L.assignment({...input,course:'B'},()=>true),null);
 assert.equal(L.assignment({...input,due:'2027-02-31'},()=>true),null);
 assert.equal(L.assignment({...input,ids:[999]},id=>id<4),null);
 assert.equal(L.homeworkHref(item,'en'),'C-flow-preview.html?lang=en&action=classReview&ids=1,2,3');
});
test('class timetable entries are valid local calendar dates and sorted chronologically',()=>{
 assert.equal(typeof L.scheduleEntry,'function','missing timetable');
 const base={id:'lesson1',course:'D',title:'Bus theory',date:'2027-01-10',time:'19:30',minutes:90};
 assert.equal(L.scheduleEntry({...base,time:'24:00'}),null);assert.equal(L.scheduleEntry({...base,date:'2027-02-30'}),null);
 assert.equal(L.scheduleEntry({...base,minutes:0}),null);assert.equal(L.scheduleEntry(base).minutes,90);
 assert.deepEqual(L.sortSchedule([base,{...base,id:'lesson2',date:'2027-01-09'}]).map(x=>x.id),['lesson2','lesson1']);
});
test('local report CSV does not execute spreadsheet formulas and preserves per-topic performance',()=>{
 assert.equal(typeof L.performanceCSV,'function','missing result export');
 const csv=L.performanceCSV([{name:'=Name, A',correct:1,total:2,topics:[{name:'Brakes',seen:2,wrong:1}]}]);
 assert.match(csv,/"'=Name, A"/);assert.match(csv,/"Brakes","2","1"/);
});
test('dashboard ignores unrelated classroom writes while editing timetable',()=>{
 assert.equal(L.storageAffects('teacher','schedule',L.keys.assignments),false);
 assert.equal(L.storageAffects('teacher','schedule',L.keys.reports),false);
 assert.equal(L.storageAffects('teacher','schedule',L.keys.schedule),true);
 assert.equal(L.storageAffects('student','homework',L.keys.homework),true);
 assert.equal(L.storageAffects('teacher','overview',L.keys.reports),true);
 assert.equal(L.storageAffects('student','schedule',L.keys.studentSchedule),true);
 assert.equal(L.storageAffects('teacher','schedule',null),false);
});
