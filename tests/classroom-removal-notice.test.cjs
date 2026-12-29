
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(process.argv[2]||require('node:path').join(__dirname,'../studia/vf/room-cd-20261229-tools.js'),'utf8');
const body=src.slice(src.indexOf(' function departure('),src.indexOf(' function endGuest('));
const node={innerHTML:'',classList:{add(){},remove(){}}},ctx=vm.createContext({root:node,pop:{open:false},render(){},document:{body:node},window:{scrollTo(){}},$(q){return q==='#rBackStudy'?{}:null},tr:s=>s.split('|')[1],esc:s=>s,groupEnded:()=> 'The class has ended',notAvailable:()=> 'Class unavailable'});
vm.runInContext(body+'\ndeparture("a",true,false,true);',ctx);
assert.match(node.innerHTML,/You were removed from the class/);
assert.match(node.innerHTML,/teacher approval/);
console.log('PASS: removed student sees accurate notice');

