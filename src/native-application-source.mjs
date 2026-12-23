// Resolve explicit application imports once at the authoring boundary.
// The portable model contains captured sources, not live file references;
// the publication journal can recover it without consulting those files.
import {readFileSync,realpathSync} from "node:fs";
import path from "node:path";
import {lexNative} from "./native-lexer.mjs";
import {parseNativeCompositionSource} from "./native-language.mjs";
import {linkNativeApplicationComposition} from "./native-application-composition.mjs";

export function readNativeApplicationSource(file){
  const active=new Set(),captured=new Map();
  function read(filename){
    const absolute=realpathSync(filename);
    if(active.has(absolute))throw new Error("GS application import cycle: "+absolute);
    if(captured.has(absolute))return captured.get(absolute);
    active.add(absolute);
    try{
      const source=readFileSync(absolute,"utf8");
      const value=!source.trimStart().startsWith("{")&&lexNative(source)[0]?.s==="compose"?
        parseNativeCompositionSource(source,{
          resolve:relative=>read(path.resolve(path.dirname(absolute),relative)),
          describe:base=>linkNativeApplicationComposition(base).model
        }):source;
      captured.set(absolute,value);return value;
    }finally{active.delete(absolute);}
  }
  return read(file);
}
