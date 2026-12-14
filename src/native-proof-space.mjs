// A private per-user semantic space, shared by ordinary tools and durable
// projects. The existing authenticated, bounded pack store is its backend.
// Library callers can still choose an explicit isolated cache or no cache.
import path from "node:path";
import {homedir} from "node:os";

export function nativeProofSpaceDirectory(space=true,env=process.env){
  if(space===false)return undefined;
  if(typeof space==="string"){
    if(!path.isAbsolute(space))throw new Error("Expected an absolute native proof space path");
    return path.normalize(space);
  }
  if(space!==true)throw new Error("Invalid native proof space selection");
  if(env.GS_CODE_PROOF_SPACE!==undefined){
    if(!path.isAbsolute(env.GS_CODE_PROOF_SPACE))throw new Error("GS_CODE_PROOF_SPACE must be an absolute directory");
    return path.normalize(env.GS_CODE_PROOF_SPACE);
  }
  const base=process.platform==="win32"?env.LOCALAPPDATA:env.XDG_CACHE_HOME;
  return path.join(base&&path.isAbsolute(base)?base:path.join(homedir(),".cache"),"gs-code","proof-space-v1");
}
