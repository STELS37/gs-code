// Exact, time-indexed motion independent of render frequency. All intermediate
// coordinates are fixed-point logical units, never persisted application state.
import {nativeFunctions as k,semanticHash} from "../scripts/legacy-archive/generated/native-motion.mjs";
import {vectorGeometryVisible} from "./native-vector.mjs";
export const motionKernelHash=semanticHash;
export const motionEasings=Object.freeze(["linear","smooth"]);
const unit=1024n,den=unit**3n;
const same=(a,b)=>a.every((x,i)=>x===b[i]);
const fixed=command=>command.coords.map(x=>BigInt(x)*unit);
const clock=now=>{if(!Number.isSafeInteger(now)||now<0)throw new Error("Invalid motion time");return now;};
export function createNativeMotion(spec,initial,enabled=true){
  const {duration,easing}=spec.motion;
  if(!Number.isSafeInteger(duration)||duration<=0||!motionEasings.includes(easing))throw new Error("Invalid motion policy");
  const weight=easing==="linear"?k.motion_linear:k.motion_smooth;
  let end=fixed(initial),current=end,from=end,start=0,lastTime=0,running=false,last=initial,phase=-1n;
  function advance(now,reduced){
    now=Math.max(lastTime,clock(now));lastTime=now;
    if(!running)return now;
    const elapsed=now-start;
    if(reduced||elapsed>=duration){
      current=end;running=false;
    }else{
      const nextPhase=BigInt(elapsed)*unit/BigInt(duration);
      if(nextPhase===phase)return now;
      phase=nextPhase;
      const w=weight(phase);
      current=from.map((a,i)=>a===end[i]?a:(k.motion_mix(a,end[i],w)+den/2n)/den);
    }
    return now;
  }
  function publish(){
    const coords=current.map(x=>Number(x)/Number(unit));
    const visible=enabled&&vectorGeometryVisible(spec.kind,coords);
    if(last.visible===visible&&same(last.coords,coords))return null;
    return last=Object.freeze({coords:Object.freeze(coords),visible});
  }
  return Object.freeze({
    active:()=>running,
    sample(now,reduced=false){
      const wasRunning=running;advance(now,reduced);return wasRunning?publish():null;
    },
    retarget(command,nextEnabled,now,reduced=false){
      now=advance(now,reduced);
      const next=fixed(command);
      if(reduced||!enabled||!nextEnabled){
        current=end=from=next;running=false;
      }else if(!same(end,next)){
        from=current;end=next;start=now;phase=-1n;running=!same(from,end);
      }
      enabled=nextEnabled;
      return publish();
    }
  });
}
// An index of active timelines, not a traversal of the scene. A completed
// or hidden animation drops out immediately.
export function createNativeMotionIndex(){
  const active=new Map();
  return Object.freeze({
    size:()=>active.size,
    track(id,motion){if(motion.active())active.set(id,motion);else active.delete(id);},
    remove(id){active.delete(id);},
    clear(){active.clear();},
    tick(now,reduced=false){
      const changed=[];
      for(const [id,motion] of active){
        const command=motion.sample(now,reduced);
        if(command)changed.push({id,command});
        if(!motion.active())active.delete(id);
      }
      return changed;
    }
  });
}
