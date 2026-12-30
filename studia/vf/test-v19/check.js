'use strict';
// On-demand, local diagnostics. No camera/microphone permissions, recordings,
// participant content, addresses, credentials or SDP are displayed or logged.
window.ProdriveMediaCheck=(()=>{
 function relayServers(servers){
  return (Array.isArray(servers)?servers:[]).flatMap(s=>{
   const urls=[s?.urls].flat().filter(u=>typeof u==='string'&&/^turns?:/i.test(u))
   return urls.length&&typeof s.username==='string'&&s.username&&typeof s.credential==='string'&&s.credential?[{urls,username:s.username,credential:s.credential}]:[]
  })
 }
 function loopback({servers=[],relay=false,signal,timeout=10000}={}){
  if(typeof window.RTCPeerConnection!=='function')return Promise.resolve('unsupported')
  const iceServers=relay?relayServers(servers):[]
  if(relay&&!iceServers.length)return Promise.resolve('not-configured')
  if(signal?.aborted)return Promise.resolve('cancelled')
  return new Promise(resolve=>{
   let a,b,finished=false,timer,dc,remoteChannel
   const end=result=>{
    if(finished)return
    finished=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel)
    for(const c of [dc,remoteChannel])try{c?.close()}catch{}
    for(const pc of [a,b])try{pc?.close()}catch{}
    resolve(result)
   }
   const cancel=()=>end('cancelled')
   // Queue trickle ICE until the receiving description is installed.
   function wire(from,to){
    const waiting=[];let ready=false,flushing=false
    async function flush(){
     if(!ready||flushing||finished)return
     flushing=true
     try{while(waiting.length&&!finished){try{await to.addIceCandidate(waiting.shift())}catch{}}}finally{flushing=false}
    }
    from.onicecandidate=e=>{if(e.candidate&&!finished){waiting.push(e.candidate);void flush()}}
    return ()=>{ready=true;void flush()}
   }
   try{
    const options={iceServers,iceTransportPolicy:relay?'relay':'all',bundlePolicy:'max-bundle'}
    a=new RTCPeerConnection(options);b=new RTCPeerConnection(options)
    signal?.addEventListener('abort',cancel,{once:true})
    if(signal?.aborted){end('cancelled');return}
    timer=setTimeout(()=>end('failed'),Math.max(1000,Math.min(15000,timeout)))
    const readyA=wire(b,a),readyB=wire(a,b)
    for(const pc of [a,b])pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')end('failed')}
    // The test only sends a constant internal challenge and response.
    b.ondatachannel=e=>{
     if(finished)return
     remoteChannel=e.channel
     remoteChannel.onmessage=event=>{if(event.data==='prodrive-check'){try{remoteChannel.send('prodrive-ok')}catch{end('failed')}}}
    }
    dc=a.createDataChannel('prodrive-check')
    dc.onopen=()=>{if(!finished)try{dc.send('prodrive-check')}catch{end('failed')}}
    dc.onmessage=event=>{if(event.data==='prodrive-ok')end('passed')}
    ;(async()=>{
     await a.setLocalDescription(await a.createOffer());if(finished)return
     await b.setRemoteDescription(a.localDescription);if(finished)return
     readyB()
     await b.setLocalDescription(await b.createAnswer());if(finished)return
     await a.setRemoteDescription(b.localDescription);if(finished)return
     readyA()
    })().catch(()=>end('failed'))
   }catch{end('failed')}
  })
 }
 function parseStats(report){
  const traffic=new Map(),reports=new Map()
  if(!report?.forEach)return {traffic,relay:false}
  report.forEach(s=>reports.set(s.id,s))
  let relay=false,selectedKnown=false,legacyRelay=false
  for(const s of reports.values()){
   if(s.type==='transport'&&s.selectedCandidatePairId){
    const pair=reports.get(s.selectedCandidatePairId)
    if(pair)selectedKnown=true
    relay=relay||reports.get(pair?.localCandidateId)?.candidateType==='relay'||reports.get(pair?.remoteCandidateId)?.candidateType==='relay'
   }else if(s.type==='candidate-pair'&&s.nominated&&s.state==='succeeded'){
    legacyRelay=legacyRelay||reports.get(s.localCandidateId)?.candidateType==='relay'||reports.get(s.remoteCandidateId)?.candidateType==='relay'
   }
   if(s.type!=='inbound-rtp'&&s.type!=='outbound-rtp')continue
   const kind=s.kind||s.mediaType,dir=s.type==='inbound-rtp'?'rx':'tx'
   if(!['audio','video'].includes(kind))continue
   const bytes=s[dir==='rx'?'bytesReceived':'bytesSent']
   if(Number.isFinite(bytes)&&bytes>=0)traffic.set(s.id,{kind,dir,bytes})
  }
  return {traffic,relay:selectedKnown?relay:legacyRelay}
 }
 async function collect(entries,signal){
  const tasks=entries.map(async([id,pc])=>{
   if(signal?.aborted||!pc?.getStats)return null
   try{return [id,parseStats(await pc.getStats())]}catch{return null}
  })
  // Some browser implementations can leave getStats unresolved during a teardown.
  let timer,abortListener
  const stop=new Promise(resolve=>{
   timer=setTimeout(()=>resolve([]),3000)
   abortListener=()=>resolve([])
   signal?.addEventListener('abort',abortListener,{once:true})
   if(signal?.aborted)resolve([])
  })
  try{return new Map((await Promise.race([Promise.all(tasks),stop])).filter(Boolean))}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abortListener)}
 }
 async function traffic(entries,{signal,sampleMs=1400}={}){
  const linked=entries.filter(([,pc])=>['connected','completed'].includes(pc?.iceConnectionState))
  const result={linked:linked.length,sampled:0,relay:0,audioTx:0,audioRx:0,videoTx:0,videoRx:0}
  if(!linked.length||signal?.aborted)return result
  const before=await collect(linked,signal)
  await new Promise(resolve=>{
   let t;const done=()=>{clearTimeout(t);signal?.removeEventListener('abort',done);resolve()}
   t=setTimeout(done,Math.min(3000,Math.max(200,sampleMs)));signal?.addEventListener('abort',done,{once:true});if(signal?.aborted)done()
  })
  if(signal?.aborted)return result
  const after=await collect(linked,signal)
  for(const [id,b] of after){
   const a=before.get(id);if(!a)continue
   result.sampled++;if(b.relay)result.relay++
   const seen=new Set()
   for(const [key,item] of b.traffic){
    const prev=a.traffic.get(key)
    if(prev&&prev.kind===item.kind&&prev.dir===item.dir&&item.bytes>prev.bytes)seen.add(item.kind+(item.dir==='tx'?'Tx':'Rx'))
   }
   for(const k of seen)result[k]++
  }
  return result
 }
 return Object.freeze({loopback,traffic,relayServers})
})();