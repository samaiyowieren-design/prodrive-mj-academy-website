const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
const dir='studia',docs='docs';
const source=JSON.parse(fs.readFileSync(docs+'/CQC_V36_MERCI_OFFICIAL_SOURCE_INDEX.json','utf8')),ref=new Map(source.questions.map(q=>[q.id,q]));assert.equal(ref.size,1758);
const report=JSON.parse(fs.readFileSync(docs+'/CQC_V49_MERCI_PROGRESS.json','utf8')),n=report.verifiedIllustratedSpecialist;
function load(v){const c=vm.createContext({});const script=(file)=>vm.runInContext(fs.readFileSync(dir+'/'+file,'utf8'),c);script('bank-QM.js');script('vf/cqc-v34-additions.js');script('vf/cqc-v35-reconcile.js');script('vf/cqc-v37-merci-additions.js');script('vf/cqc-v38-merci-additions.js');script('vf/cqc-v39-merci-additions.js');script('vf/cqc-v40-merci-additions.js');script('vf/cqc-v41-merci-additions.js');script('vf/cqc-v42-merci-additions.js');if(v>=43)script('vf/cqc-v43-merci-additions.js');if(v>=44)script('vf/cqc-v44-merci-additions.js');if(v>=45)script('vf/cqc-v45-merci-additions.js');if(v>=46)script('vf/cqc-v46-merci-additions.js');if(v>=47)script('vf/cqc-v47-merci-additions.js');if(v>=48)script('vf/cqc-v48-merci-additions.js');if(v===49)script('vf/cqc-v49-merci-additions.js');script('vf/cqc-v'+v+'-merci.js');vm.runInContext('globalThis.b=BUNDLE;globalThis.api=CQC29',c);return c;}
const before=load(48),after=load(49),b=after.b,api=after.api;
const prior=before.api.prepare('QM',before.b.bank.QM).flat(),rows=api.prepare('QM',b.bank.QM).flat(),byId=new Map(rows.map(q=>[q.id,q]));
assert.equal(rows.length,2010+n);assert.equal(rows.length,byId.size);assert.equal(b.bank.QM.length,25);assert.equal(b.titles.length,25);assert.equal(b.covers.length,25);assert.equal(api.profiles.QM.verified,1929+n);
const common=rows.filter(q=>q.cqcPart==='common'),verified=rows.filter(q=>q.cqcPart==='goods'&&q.verifiedOfficial),legacy=rows.filter(q=>q.cqcPart==='goods'&&q.practiceOnly);
assert.equal(common.length,1929);assert.equal(verified.length,n);assert.equal(legacy.length,81);
for(const q of prior){assert.equal(JSON.stringify(byId.get(q.id)),JSON.stringify(q),'previous question changed '+q.id);}
assert.equal(new Set(verified.map(q=>q.officialId)).size,n);assert.equal(b.bank.QM[11].length,16);assert.equal(b.bank.QM[12].length,16);assert.equal(b.bank.QM[13].length,16);assert.equal(b.bank.QM[14].length,16);assert.equal(b.bank.QM[15].length,16);assert.equal(b.bank.QM[16].length,16);assert.equal(b.bank.QM[17].length,16);assert.equal(b.bank.QM[18].length,16);assert.equal(b.bank.QM[19].length,16);assert.equal(b.bank.QM[20].length,16);assert.equal(b.bank.QM[21].length,16);assert.equal(b.bank.QM[22].length,16);assert.equal(b.bank.QM[23].length,n-192);assert.equal(b.bank.QM[24].length,81);
for(const q of verified){const o=ref.get(q.officialId);assert(o);assert.equal(q.officialId,q.sourceQuestionId);assert.equal(q.q[0],o.text);assert.equal(q.a,o.a);assert.equal(q.officialTopic,o.topic);assert.equal(q.officialGroup,o.group);for(const field of ['q','e','x'])assert(q[field].length===3&&q[field].every(x=>typeof x==='string'&&x.trim()));}
const seen=new Set(),cardPacks=new Map(),hashes=new Set();for(const f of fs.readdirSync(dir+'/cards').filter(x=>/^p360(?:0[0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-1])\.js$/.test(x))){const pack=fs.readFileSync(path.join(dir,'cards',f),'utf8').match(/^acceptCards\((\d+),(.*)\);\s*$/s);assert(pack);for(const [card,url] of Object.entries(JSON.parse(pack[2]))){assert(!seen.has(card));seen.add(card);cardPacks.set(card,+pack[1]);const buf=Buffer.from(url.split(',')[1],'base64'),h=crypto.createHash('sha256').update(buf).digest('hex');assert.equal(buf.toString('ascii',0,4),'RIFF');assert.equal(buf.toString('ascii',8,12),'WEBP');assert(!hashes.has(h));hashes.add(h);}}
assert.equal(seen.size,n);for(const q of verified)assert.equal(b.index[q.card],cardPacks.get(q.card));
const newSampled=new Set();for(let i=0;i<200;i++){const ids=api.examIds('QM',rows);if(n<30){assert.equal(ids.length,0);continue;}assert.equal(ids.length,70);assert.equal(new Set(ids).size,70);assert.equal(ids.filter(id=>byId.get(id).cqcPart==='common').length,40);assert.equal(ids.filter(id=>byId.get(id).cqcPart==='goods').length,30);assert(ids.every(id=>byId.get(id).verifiedOfficial&&!byId.get(id).practiceOnly));assert(api.valid('QM',{exam:true,ids,minutes:90},byId));assert(api.valid('QM',{exam:true,ids,minutes:0},byId));for(const id of ids)if(byId.get(id).officialGroup===7163)newSampled.add(id);}
if(n>=30)assert.equal(newSampled.size,n-192);
if(n>=30){
 const belowThreshold=[...common,...verified.slice(0,29),...legacy];
 for(let i=0;i<100;i++)assert.equal(api.examIds('QM',belowThreshold).length,0);
 const atThreshold=[...common,...verified.slice(0,30),...legacy];
 for(let i=0;i<100;i++){
   const ids=api.examIds('QM',atThreshold);assert.equal(ids.length,70);
   assert.equal(new Set(ids).size,70);assert.equal(ids.filter(id=>byId.get(id).cqcPart==='goods').length,30);
   assert(ids.every(id=>!byId.get(id).practiceOnly&&byId.get(id).verifiedOfficial));
   assert(!api.valid('QM',{exam:true,ids,minutes:50},byId));
   assert(!api.valid('QM',{exam:true,ids:[...ids.slice(0,69),ids[0]],minutes:90},byId));
 }
}

const fabricated=[...common.slice(0,40),...legacy.slice(0,30)].map(q=>q.id);assert(!api.valid('QM',{exam:true,ids:fabricated,minutes:90},byId));
const allSourceIDs=new Set();for(const file of ['CQC_V37_MERCI_GROUP_7151_TRILINGUAL.json','CQC_V38_MERCI_GROUP_7152_TRILINGUAL.json','CQC_V39_MERCI_GROUP_7153_TRILINGUAL.json','CQC_V40_MERCI_GROUP_7154_TRILINGUAL.json','CQC_V41_MERCI_GROUP_7155_TRILINGUAL.json','CQC_V42_MERCI_GROUP_7156_TRILINGUAL.json','CQC_V43_MERCI_GROUP_7157_TRILINGUAL.json','CQC_V44_MERCI_GROUP_7158_TRILINGUAL.json','CQC_V45_MERCI_GROUP_7159_TRILINGUAL.json','CQC_V46_MERCI_GROUP_7160_TRILINGUAL.json','CQC_V47_MERCI_GROUP_7161_TRILINGUAL.json','CQC_V48_MERCI_GROUP_7162_TRILINGUAL.json','CQC_V49_MERCI_GROUP_7163_TRILINGUAL.json','CQC_V49_MERCI_GROUP_7164_TRILINGUAL.json']){const d=JSON.parse(fs.readFileSync(docs+'/'+file));assert.equal(d.questions.length,16);for(const q of d.questions){assert(!allSourceIDs.has(q.sourceQuestionId));allSourceIDs.add(q.sourceQuestionId);const o=ref.get(q.sourceQuestionId);assert(o.text===q.question.it&&o.a===q.answer&&o.group===q.officialGroup);for(const lang of ['it','en','pcm'])for(const key of ['question','explanation','example'])assert(q[key][lang].trim());}}
assert.equal(allSourceIDs.size,224);assert.equal(report.examEnabled,n>=30);
Object.assign(report,{testResult:'PASS',sourceExactTextsAndKeys:1929+n,commonRecordsUnchanged:1929,legacyPracticeOnlyPreserved:81,uniqueWebPVerified:n,examSimulationsPassed:n>=30?200:0,insufficientVerifiedSpecialistExamBlockedTests:n<30?200:0,previousRowsConfirmedUnchanged:prior.length,trilingualSourceChecks:224,allNewGroupQuestionsSampled:n>=30?newSampled.size:0,legacyExamRejection:'PASS',examThreshold29BlockedTests:n>=30?100:0,examThreshold30PassedTests:n>=30?100:0,incorrectDurationAndDuplicateIDsRejected:n>=30?'PASS':'NOT YET APPLICABLE'});
console.log(JSON.stringify(report,null,2));
