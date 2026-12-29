'use strict';
/* The teacher is the only credential issuer. No long-term key is persisted. */
window.ProdriveTurn=(()=>{
 const endpoint='https://prodrive-turn.prodrivemjacademy.workers.dev/ice';
 const allowedURL=/^(?:stun:stun\.cloudflare\.com:(?:3478|443)|turn:turn\.cloudflare\.com:(?:3478|443|80)\?transport=(?:udp|tcp)|turns:turn\.cloudflare\.com:(?:5349|443)\?transport=tcp)$/;
 function grant(value,now=Date.now()){
  if(!value||!Number.isSafeInteger(value.expiresAt)||value.expiresAt<=now+30000||value.expiresAt>now+10860000||!Array.isArray(value.iceServers)||value.iceServers.length>8)return null;
  const iceServers=[];
  for(const s of value.iceServers){
   const urls=Array.isArray(s?.urls)?s.urls:[s?.urls];
   if(!urls.length||urls.length>12||!urls.every(u=>typeof u==='string'&&allowedURL.test(u)))continue;
   const turn=urls.some(u=>u.startsWith('turn'));
   if(turn){
    if(!urls.every(u=>u.startsWith('turn'))||typeof s.username!=='string'||!s.username||s.username.length>256||typeof s.credential!=='string'||!s.credential||s.credential.length>256)continue;
    iceServers.push({urls,username:s.username,credential:s.credential});
   }else iceServers.push({urls});
  }
  return iceServers.some(s=>s.username)?{iceServers,expiresAt:value.expiresAt}:null;
 }
 function issuer(password){
  let key=typeof password==='string'?password.trim():'',count=0,closed=false;
  const cache=new Map(),pending=new Map();
  async function issue(id){
   if(closed||!key||!(/^[a-f0-9]{24}$/).test(id))throw Error('relay unavailable');
   const old=grant(cache.get(id));
   if(old)return old;
   if(pending.has(id))return pending.get(id);
   if(count>=61)throw Error('relay session limit');
   count++;
   const promise=(async()=>{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
    try{
     const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+key},cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
     if(!response.ok)throw Error('relay unavailable');
     const data=await response.json();
     const ttl=Number(data.ttl);
     if(!Number.isInteger(ttl)||ttl<60||ttl>10800)throw Error('invalid relay lifetime');
     const result=grant({iceServers:data.iceServers,expiresAt:Date.now()+ttl*1000});
     if(!result||closed)throw Error('invalid relay grant');
     cache.set(id,result);return result;
    }finally{clearTimeout(timer)}
   })();
   pending.set(id,promise);
   try{return await promise}finally{pending.delete(id)}
  }
  return {issue,dispose(){closed=true;key='';cache.clear();pending.clear()}};
 }
 return Object.freeze({issuer,grant,iceServers:value=>grant(value)?.iceServers||[]});
})();