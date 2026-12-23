// Share immutable, path-independent lexical traversal plans, never
// compiler-owned AST objects, binders, or checker symbols across projects.
import {createRequire} from "node:module";
let _ts;
const _tsRequire=createRequire(import.meta.url);
function _loadTs(){if(!_ts)_ts=_tsRequire("typescript");return _ts;}
const ts=new Proxy({},{get(_t,p){const m=_loadTs(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs();},ownKeys(){return Reflect.ownKeys(_loadTs());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs(),p);}});
import {performance} from "node:perf_hooks";
import {digest} from "../snapshot.mjs";
import {nativeResourceClient} from "../native-resources.mjs";
import {createTypeScriptHttpSyntax,observeTypeScriptHttpSyntax} from "./typescript-http.mjs";

const versions=new WeakMap(),caches=new WeakMap();
export function typeScriptSourceHash(sf){
  const known=versions.get(sf);
  if(known?.text===sf.text)return known.hash;
  const hash=digest(sf.text);versions.set(sf,{text:sf.text,hash});return hash;
}
function syntaxKey(sf){
  return JSON.stringify([ts.version,typeScriptSourceHash(sf),sf.text.length,sf.scriptKind,
    sf.languageVersion,sf.languageVariant,sf.impliedNodeFormat,sf.jsDocParsingMode,sf.isDeclarationFile,sf.flags]);
}
export function createTypeScriptLexicalCache(resources){
  const entries=new Map();
  let bytes=0,hits=0,misses=0,evictions=0,builds=0,rejections=0,closed=false;
  function remove(key){
    const old=entries.get(key);
    if(old){entries.delete(key);bytes-=old.bytes;return true;}
    return false;
  }
  const resource=nativeResourceClient(resources,"capture-lexical-plan",target=>{
    while(bytes>target&&entries.size){remove(entries.keys().next().value);evictions++;}
    return bytes;
  },{priority:1});
  const internal={
    get(key){
      if(closed)throw Error("Lexical cache closed");
      return resource.run(()=>{
        const entry=entries.get(key);
        if(!entry){misses++;return undefined;}
        hits++;entries.delete(key);entries.set(key,entry);
        resource.update(bytes);return entry.plan;
      });
    },
    put(key,plan){
      if(closed)throw Error("Lexical cache closed");
      resource.run(()=>{
        remove(key);builds++;
        // Count retained packed integers and a conservative object/key
        // allowance. This is a resource weight, not a V8 heap measurement.
        const weight=plan.words.length*4+key.length*2+256;
        entries.set(key,{plan,bytes:weight});bytes+=weight;
        resource.update(bytes);
      });
    },
    reject(key){
      if(closed)throw Error("Lexical cache closed");
      rejections++;remove(key);resource.update(bytes);
    }
  };
  const api=Object.freeze({
    stats:()=>({entries:entries.size,estimatedBytes:bytes,hits,misses,builds,evictions,rejections}),
    close(){if(!closed){closed=true;entries.clear();bytes=0;resource.close();}}
  });
  caches.set(api,internal);return api;
}
// One packed tree per file. Each retained branch is
// [childOrdinal, kind, pos, end, selected, subtreeWordCount, ...children].
// Branches with no declaration or HTTP syntax candidates do not exist in
// the plan. No absolute path, declaration ID, or compiler object is stored.
export function enumerateTypeScriptLexical(sf,rootId,visit,{declaration,label,cache,stats}){
  const start=performance.now();
  if(cache!==undefined){
    cache=caches.get(cache);
    if(!cache)throw Error("Expected a TypeScript lexical cache");
  }
  const key=cache?syntaxKey(sf):undefined;
  function run(plan,build){
    const declarations=[],ordinals=new Map(),httpSyntax=createTypeScriptHttpSyntax();
    let visited=0,retained=0;
    const words=[];
    function observe(n,owner){
      let selected=false;
      if(declaration(n)){
        const kind=ts.SyntaxKind[n.kind],name=label(n),key=JSON.stringify([owner,kind,name]);
        const ordinal=ordinals.get(key)??0;ordinals.set(key,ordinal+1);
        const id="decl:"+digest(JSON.stringify([owner,kind,name,ordinal]));
        declarations.push([n,{id,owner,kind,name,ordinal}]);owner=id;selected=true;
      }
      const before=httpSyntax.calls.length+httpSyntax.bindings.length+httpSyntax.assertions.length;
      observeTypeScriptHttpSyntax(httpSyntax,n,owner);
      if(before!==httpSyntax.calls.length+httpSyntax.bindings.length+httpSyntax.assertions.length)selected=true;
      return {owner,selected};
    }
    function scan(n,owner,index){
      visited++;
      const at=words.length,{owner:next,selected}=observe(n,owner);
      if(build)words.push(index,n.kind,n.pos,n.end,Number(selected),0);
      let i=0;
      ts.forEachChild(n,child=>{scan(child,next,i++);});
      if(build){
        if(!selected&&words.length===at+6)words.length=at;
        else{words[at+5]=words.length-at;retained++;}
      }
    }
    if(plan){
      const data=plan.words;
      function bind(n,owner,at){
        visited++;
        if(n.kind!==data[at+1]||n.pos!==data[at+2]||n.end!==data[at+3])throw Error("Lexical plan node mismatch");
        let next=owner;
        if(data[at+4]){
          const observed=observe(n,owner);
          if(!observed.selected)throw Error("Lexical plan selection mismatch");
          next=observed.owner;
        }
        let child=at+6,index=0;const end=at+data[at+5];
        if(child<end)ts.forEachChild(n,node=>{
          if(index++===data[child]){
            bind(node,next,child);child+=data[child+5];
            if(child===end)return true;
          }
        });
        if(child!==end)throw Error("Lexical plan child mismatch");
      }
      let at=0,index=0;
      if(data.length)ts.forEachChild(sf,n=>{
        if(index++===data[at]){
          bind(n,rootId,at);at+=data[at+5];
          if(at===data.length)return true;
        }
      });
      if(at!==data.length)throw Error("Lexical plan source mismatch");
    }else{
      let index=0;
      ts.forEachChild(sf,n=>{scan(n,rootId,index++);});
    }
    return {declarations,httpSyntax,visited,retained,words};
  }
  let prior=cache?.get(key),result;
  if(prior)try{
    result=run(prior,false);
  }catch{
    cache.reject(key);prior=undefined;
    if(stats)stats.lexicalPlanFallbacks++;
  }
  if(!result){
    result=run(undefined,!!cache);
    if(cache){
      // The typed array is private to this cache and never mutated by the
      // traversal. The plan is returned only to this internal extractor.
      cache.put(key,Object.freeze({words:Int32Array.from(result.words),visited:result.visited,retained:result.retained}));
    }
  }
  if(stats){
    stats.lexicalMs+=performance.now()-start;
    stats.lexicalNodesVisited+=result.visited;
    if(prior){stats.lexicalPlanHits++;stats.lexicalNodesAvoided+=prior.visited-result.visited;}
    else stats.lexicalPlanBuilds+=Number(!!cache);
  }
  for(const [n,identity] of result.declarations)visit(n,identity);
  return result.httpSyntax;
}
