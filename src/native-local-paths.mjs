import path from "node:path";
import {homedir} from "node:os";
// Common per-user location for portable research and private local receipts.
export function defaultEvolutionDirectory(env=process.env,platform=process.platform,home=homedir()){
  if(env.GS_CODE_EVOLUTION_STORE)return path.resolve(env.GS_CODE_EVOLUTION_STORE);
  const base=platform==="win32"?(env.LOCALAPPDATA||path.join(home,"AppData","Local")):
    platform==="darwin"?path.join(home,"Library","Application Support"):
    env.XDG_DATA_HOME&&path.isAbsolute(env.XDG_DATA_HOME)?env.XDG_DATA_HOME:path.join(home,".local","share");
  return path.join(base,"gs-code","evolution");
}
