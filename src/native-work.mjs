// Local work coalescing without a daemon, database or persistent lock files.
// The kernel owns Linux abstract sockets / Windows named pipes and closes
// them on process death. Claims are scheduling hints, never proof evidence.
import net from "node:net";
import {availableParallelism,homedir} from "node:os";
import {createHash} from "node:crypto";
import {realpathSync} from "node:fs";
import {performance} from "node:perf_hooks";
import {setTimeout as delay} from "node:timers/promises";

const localClaims=new Map();
const digest=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const user=process.getuid?.()??homedir();
const mode=process.platform==="linux"?"abstract-ipc":process.platform==="win32"?"named-pipe":"process";
const address=key=>process.platform==="linux"?"\0gs-code-work-v1-"+key:"\\\\.\\pipe\\gs-code-work-v1-"+key;
const busy=error=>error?.code==="EADDRINUSE"||error?.code==="EEXIST";
function integer(value,name,min){
  if(!Number.isSafeInteger(value)||value<min)throw new Error("Invalid native work "+name);
  return value;
}
function localClaim(key){
  if(localClaims.has(key))return undefined;
  let release;
  const done=new Promise(resolve=>{release=resolve;});
  localClaims.set(key,done);
  return ()=>{if(localClaims.get(key)===done){localClaims.delete(key);release();}};
}
async function kernelClaim(key){
  const peers=new Set();
  let releasing=false;
  const server=net.createServer(socket=>{
    socket.on("error",()=>{});
    if(releasing){socket.destroy();return;}
    peers.add(socket);socket.once("close",()=>peers.delete(socket));
    // No request body, authentication token or proof is exchanged.
    // Destroy unexpected input; a legitimate waiter only waits for EOF.
    socket.on("data",()=>socket.destroy());
  });
  const acquired=await new Promise((resolve,reject)=>{
    const failed=error=>{server.removeListener("listening",ready);if(busy(error))resolve(false);else reject(error);};
    const ready=()=>{server.removeListener("error",failed);server.on("error",()=>{});resolve(true);};
    server.once("error",failed);server.once("listening",ready);
    server.listen({path:address(key),exclusive:true});
  });
  if(!acquired)return undefined;
  return async()=>{
    if(releasing)return;
    releasing=true;
    await new Promise(resolve=>{
      server.close(()=>resolve());
      for(const peer of peers)peer.destroy();
    });
  };
}
function waitPeer(key,ms){
  if(ms<=0)return Promise.resolve();
  if(mode==="process"){
    const owner=localClaims.get(key);
    if(!owner)return Promise.resolve();
    return new Promise(resolve=>{
      const timer=setTimeout(resolve,ms);
      owner.then(()=>{clearTimeout(timer);resolve();});
    });
  }
  return new Promise(resolve=>{
    let socket,timer,done=false;
    function finish(){
      if(done)return;
      done=true;clearTimeout(timer);socket?.destroy();resolve();
    }
    try{
      socket=net.createConnection({path:address(key)});
      socket.once("error",finish);socket.once("end",finish);socket.once("close",finish);
      timer=setTimeout(finish,ms);
    }catch{finish();}
  });
}
const defaultSlots=Math.max(1,availableParallelism());
export function createNativeWorkCoordinator(directory,options={}){
  const enabled=options!==false;
  if(enabled&&(!options||typeof options!=="object"||Array.isArray(options)))throw new Error("Invalid native work options");
  const slots=enabled?integer(options.maxConcurrent??defaultSlots,"maxConcurrent",1):1;
  const ioSlots=enabled?integer(options.maxConcurrentIO??Math.min(4,defaultSlots),"maxConcurrentIO",1):1;
  const waitMs=enabled?integer(options.waitMs??30000,"waitMs",0):0;
  let domain,domainError=false;
  if(enabled&&directory!==undefined){
    try{domain=digest(["gs-code/work-domain-v1",user,realpathSync(directory)]);}
    catch{domainError=true;}
  }
  // Preserve the established solver slot identities. Proof searches,
  // timing trials and ordered workers share this CPU permit domain even
  // across independent project caches. Cooperating agents use the same
  // slot settings. Claims are resource hints, not semantic evidence.
  const cpuDomain=digest(["gs-code/solver-cpu-v1",user]);
  // Speculative disk reads share an independent local storage namespace.
  // They never wait while holding CPU or memory resources.
  const ioDomain=digest(["gs-code/storage-io-v1",user]);
  const counters={claims:0,waits:0,waitMs:0,bypasses:0,errors:Number(domainError),solverClaims:0,solverWaits:0,ioClaims:0,publicationClaims:0,batchClaims:0,obligationClaims:0,nativeGroupClaims:0,formulaClaims:0,repairClaims:0,deferred:0};
  const lanes={
    cpu:{domain:cpuDomain,slots,claim:"solver",round:process.pid%slots,active:0,peak:0,kinds:Object.create(null)},
    io:{domain:ioDomain,slots:ioSlots,claim:"io",round:process.pid%ioSlots,active:0,peak:0,kinds:Object.create(null)}
  };
  function permitKeys(lane){
    const start=lane.round;lane.round=(start+1)%lane.slots;
    return Array.from({length:lane.slots},(_,i)=>digest([lane.domain,(start+i)%lane.slots]));
  }
  function kindStats(lane,kind){
    if(typeof kind!=="string"||!kind)throw new Error("Invalid work resource kind");
    return lane.kinds[kind]??={runs:0,deferred:0,requestedPermits:0,grantedPermits:0,elapsedMs:0,permitMs:0};
  }
  async function acquire(keys,kind,immediate=false){
    const start=performance.now(),deadline=start+waitMs;
    let waited=false,release;
    try{
      for(;;){
        for(const key of keys){
          release=mode==="process"?localClaim(key):await kernelClaim(key);
          if(release){
            counters.claims++;counters[kind+"Claims"]++;
            return {key,release};
          }
        }
        if(immediate){counters.deferred++;return null;}
        if(!waited){waited=true;counters.waits++;if(kind==="solver")counters.solverWaits++;}
        const remaining=deadline-performance.now();
        if(remaining<=0){counters.bypasses++;return undefined;}
        // A permit can be released at any slot. Probe all of them after a
        // short sleep, or after the selected owner signals completion.
        await waitPeer(keys[0],Math.min(remaining,keys.length>1?25:1000));
        // A disappearing owner and another contender can race the connect.
        // Yield rather than spinning when the address no longer exists.
        if(performance.now()<deadline)await delay(1);
      }
    }catch{
      counters.errors++;counters.bypasses++;return undefined;
    }finally{if(waited)counters.waitMs+=performance.now()-start;}
  }
  async function releaseClaim(release){
    if(release)try{await release.release();}catch{counters.errors++;}
  }
  async function run(keys,kind,fn){
    if(!enabled||!keys.length)return fn();
    const release=await acquire(keys,kind);
    try{return await fn();}finally{await releaseClaim(release);}
  }
  async function permitGroup(lane,count,fn,{kind="execution",optional=false}={}){
    integer(count,"requested permits",1);
    const stat=kindStats(lane,kind);
    stat.requestedPermits+=count;
    if(!enabled){
      stat.runs++;stat.grantedPermits+=count;
      return {ran:true,value:await fn(count,{requested:count,granted:count,coordinated:false})};
    }
    const keys=permitKeys(lane),claims=[];
    const first=await acquire(keys,lane.claim,optional);
    if(first)claims.push(first);
    else if(optional){stat.deferred++;return {ran:false,reason:lane===lanes.cpu?"compute-busy":"io-busy"};}
    // Acquire additional permits without waiting while holding the
    // first. Two competing groups can never deadlock waiting for each
    // other's partially acquired worker sets.
    try{
      if(first){
        keys.splice(keys.indexOf(first.key),1);
        while(claims.length<Math.min(count,lane.slots)&&keys.length){
          const next=await acquire(keys,lane.claim,true);
          if(!next)break;
          claims.push(next);keys.splice(keys.indexOf(next.key),1);
        }
      }
      const granted=claims.length||1,start=performance.now();
      lane.active+=claims.length;lane.peak=Math.max(lane.peak,lane.active);
      stat.runs++;stat.grantedPermits+=claims.length;
      try{return {ran:true,value:await fn(granted,{requested:count,granted:claims.length,coordinated:!!first})};}
      finally{
        const elapsed=performance.now()-start;
        stat.elapsedMs+=elapsed;stat.permitMs+=elapsed*claims.length;
        lane.active-=claims.length;
      }
    }finally{await Promise.all(claims.map(releaseClaim));}
  }
  const computeGroup=(count,fn,options)=>permitGroup(lanes.cpu,count,fn,options);
  const copyStats=lane=>Object.fromEntries(Object.entries(lane.kinds).map(([k,v])=>[k,{...v}]));
  return Object.freeze({
    exclusive(kind,key,fn){
      if(!["batch","obligation","publication","nativeGroup","formula","repair"].includes(kind))throw new Error("Unknown native work kind");
      return run(domain===undefined?[]:[digest([domain,kind,key])],kind,fn);
    },
    async tryExclusive(kind,key,fn){
      if(!["batch","obligation","publication","nativeGroup","formula","repair"].includes(kind))throw new Error("Unknown native work kind");
      if(!enabled||domain===undefined)return {ran:true,value:await fn(false)};
      const release=await acquire([digest([domain,kind,key])],kind,true);
      if(release===null)return {ran:false};
      try{return {ran:true,value:await fn(!!release)};}
      finally{await releaseClaim(release);}
    },
    async compute(fn){return (await computeGroup(1,()=>fn(),{kind:"proof"})).value;},
    computeGroup,
    tryCompute(fn){return computeGroup(1,fn,{kind:"optimization",optional:true});},
    tryIOGroup(count,fn,{kind="prefetch"}={}){return permitGroup(lanes.io,count,fn,{kind,optional:true});},
    stats(){return {enabled,mode:enabled?mode:"disabled",sharedCache:domain!==undefined,maxConcurrent:slots,maxConcurrentIO:ioSlots,waitBudgetMs:waitMs,...counters,
      activePermits:lanes.cpu.active,peakPermits:lanes.cpu.peak,computeKinds:copyStats(lanes.cpu),
      activeIOPermits:lanes.io.active,peakIOPermits:lanes.io.peak,ioKinds:copyStats(lanes.io)};}
  });
}
