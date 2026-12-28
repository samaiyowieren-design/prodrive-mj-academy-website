/* App-aligned data staging. Only flow previews load this file. */
(function(){
  'use strict';
  const course=BUNDLE.course, plan=window.PRODRIVE_APP_PATCH;
  const counts={C:[89,212,285,47,136,31,238,54,85,120,685,159,309,220,238,217,76],D:[89,212,132,34,136,35,187,46,157,103,685,159,309,220,238,226]};
  const need=counts[course];
  if(!need||!plan||plan.course!==course||plan.changes.length!==({C:693,D:472})[course])throw Error('Incomplete app-aligned staging patch');
  const next=BUNDLE.bank[course].map(rows=>new Map(rows.map(q=>[q.ref,{...q}])));
  const seen=new Set(), pending='qa-figure-pending.svg';
  const placeholder='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="120" viewBox="0 0 300 120"><rect width="300" height="120" rx="8" fill="#f3f5f8"/><rect x="11" y="11" width="278" height="98" rx="6" fill="none" stroke="#71819a" stroke-dasharray="6 4"/><text x="150" y="52" font-family="Arial" font-size="16" text-anchor="middle" fill="#092744">Figura da verificare</text><text x="150" y="77" font-family="Arial" font-size="13" text-anchor="middle" fill="#52647b">Original figure pending</text></svg>');
  for(const item of plan.changes){
    const t=Number(item.ref.split('.')[0])-1;
    if(!next[t]||seen.has(item.ref))throw Error('Invalid reconciliation reference: '+item.ref);
    seen.add(item.ref);
    if(item.mode==='record'){next[t].set(item.ref,{...item.record});}
    else if(item.mode==='figure'&&next[t].has(item.ref)){const {ref,mode,...data}=item;Object.assign(next[t].get(ref),data);}
    else throw Error('Invalid patch mode');
  }
  const bank=next.map((rows,t)=>Array.from({length:need[t]},(_,i)=>rows.get((t+1)+'.'+(i+1))));
  const ids=new Set();
  for(let t=0;t<bank.length;t++){
    if(next[t].size!==need[t]||plan.sheets[t].reduce((n,s)=>n+s[0],0)!==need[t])throw Error('Topic count mismatch '+(t+1));
    for(const q of bank[t]){
      if(!q||!Number.isInteger(q.id)||ids.has(q.id)||typeof q.a!=='boolean'||[q.q,q.e,q.x].some(a=>!Array.isArray(a)||a.length!==3||a.some(v=>typeof v!=='string'||!v.trim())))throw Error('Invalid question data in topic '+(t+1));
      ids.add(q.id);
      if(q.qaMissingFigure)q.sign=pending;
      if(q.sign&&q.sign!==pending&&!BUNDLE.pics[q.sign])throw Error('Unresolved linked figure '+q.sign);
    }
  }
  BUNDLE.pics[pending]=placeholder;
  BUNDLE.bank[course]=bank;
  BUNDLE.nativeSheets=plan.sheets;
  window.PRODRIVE_APP_QA={course,counts:need.slice(),records:ids.size,missingFigures:bank.flat().filter(q=>q.qaMissingFigure).length,missingCards:bank.flat().filter(q=>q.qaMissingCard).length};
})();
