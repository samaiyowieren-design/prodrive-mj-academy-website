/* New original after-answer artwork; link only to exact matching question. */
(function(){
'use strict';
const map={"C":{"16.120":{"name":"prodrive-new-C-16-120.webp","pack":95700,"id":91016120,"answer":false,"question":"È inutile sostituire le spazzole del tergicristallo danneggiate se nella giornata in cui si dovrà viaggiare le previsioni meteorologiche non prevedono precipitazioni"}},"D":{"15.183":{"name":"prodrive-new-D-15-183.webp","pack":95701,"id":92015183,"answer":false,"question":"Gli organi di sospensione possono essere sovraccaricati, ma non oltre il 20%."}}};
const k=BUNDLE.course,recovery=map[k],qa=window.PRODRIVE_APP_QA;
if(!recovery||!qa||!window.PRODRIVE_TOPIC_ARCHIVE_CARDS_READY)throw Error('Missing prior original card recovery');
const rows=new Map(BUNDLE.bank[k].flat().map(q=>[q.ref,q]));
for(const [ref,item] of Object.entries(recovery)){
 const q=rows.get(ref);
 if(!q||!q.qaMissingCard||q.id!==item.id||q.a!==item.answer||q.q[0]!==item.question||BUNDLE.index[item.name]!=null)throw Error('Generated card match failed: '+ref);
}
for(const [ref,item] of Object.entries(recovery)){const q=rows.get(ref);q.card=item.name;q.qaMissingCard=false;BUNDLE.index[item.name]=item.pack;}
qa.missingCards=BUNDLE.bank[k].flat().filter(q=>q.qaMissingCard).length;qa.recoveredCards+=Object.keys(recovery).length;
window.PRODRIVE_GENERATED_CARDS_READY=true;
})();
