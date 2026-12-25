import {kernelHex} from "../scripts/legacy-archive/generated/native-source-dictionary.mjs";
import { lexNative, lexNativeRevision, nativeUnicodeIdentifierClass, nativeUnicodeIdentifier, nativeUnicodeIdentifierKey } from './native-parser-graph.mjs';
import { compileNative, traceNativeSourceBindings, parseNativeStateSource, parseNativeRelationsSource, parseNativePhysicalSource, createNativeModelExpressionAnalysis, createNativeModelSourceTrace } from './native-language.mjs';
import { mapNativeExpressionGraph } from './evolution.mjs';
import { nativeRecordFields, nativeChoiceCases, nativeSequenceElementType, nativeSequenceValue } from './evolution.mjs';
import { nativeFunctions as nfcKernel } from '../scripts/legacy-archive/generated/native-unicode-nfc.mjs';
import { nativeFunctions as sourceViewKernel } from '../scripts/legacy-archive/generated/native-source-view.mjs';
import { isDeepStrictEqual } from 'node:util';
import { compileNativeState, nativeStateSourceCompilationStats } from './cli.mjs';
import { compileNativeApplicationModel, nativeApplicationSourceCompilationStats } from './mcp-stdio.mjs';
import { compileNativeRelations } from './evolution.mjs';
import { compileNativePhysical } from './cli.mjs';
import { compileNativeTensor, createNativeTensorSourceAnalysis } from './mcp-stdio.mjs';
import { hashObject } from './snapshot.mjs';

// A language view is a lossless projection of the canonical GS source.
// It does not introduce another expression grammar or runtime semantics.
// The existing GS lexer decides token boundaries, including dotted names,
// comments and literals, directly on the original UTF-16 source.
export {nativeUnicodeIdentifierClass} from "./native-parser-graph.mjs";

const canonicalName=/^[A-Za-z_][A-Za-z_0-9]*$/;
const identifier=nativeUnicodeIdentifier;
const pathName=value=>value.split(".").every(identifier);
// Project the immutable vocabulary defined in GS, not a host copy.
const builtin=Object.create(null);
{
  const rows=sourceViewKernel.source_view_builtin_vocabulary().values;
  for(let i=0;i<rows.length;i+=3){
    const locale=rows[i],key=rows[i+1],label=rows[i+2];
    (builtin[locale]??=Object.create(null))[key]=label;
  }
  for(const words of Object.values(builtin))Object.freeze(words);
  Object.freeze(builtin);
}

const fail=message=>{throw new Error("GS source view: "+message);};
function localeTag(value){
  if(typeof value!=="string"||!value.trim())fail("expected locale tag");
  if(/^x(?:-[a-z0-9]{1,8})+$/i.test(value))return value.toLowerCase();
  try{return Intl.getCanonicalLocales(value)[0];}catch{fail("invalid locale tag "+value);}
}
function localeKeys(tag){
  if(tag.startsWith("x-"))return [tag];
  const locale=new Intl.Locale(tag),script=locale.script??locale.maximize().script;
  return [...new Set([locale.language,...(script?[locale.language+"-"+script]:[]),
    ...(locale.region?[locale.language+"-"+locale.region]:[]),locale.baseName,tag])];
}
function localeProfiles(options){
  const profiles=new Map();
  if(options.profiles===undefined)return profiles;
  if(!options.profiles||typeof options.profiles!=="object"||Array.isArray(options.profiles))fail("expected locale profiles");
  for(const [tag,profile] of Object.entries(options.profiles)){
    const name=localeTag(tag);
    if(profiles.has(name)||!profile||typeof profile!=="object"||Array.isArray(profile))fail("invalid locale profile "+name);
    profiles.set(name,profile);
  }
  return profiles;
}
// Explicit choice wins. Otherwise negotiate the editor's ordered language
// preferences against built-in and project-provided vocabularies, then
// fall back to the requested spelling with the canonical vocabulary.
export function nativeSourceLocale(options={}){
  const {locale,preferredLocales=[],systemLocale}=options;
  if(locale&&locale!=="auto")return localeTag(locale);
  if(!Array.isArray(preferredLocales))fail("expected preferredLocales array");
  const profiles=localeProfiles(options),supported=new Set(["en",...Object.keys(builtin),...profiles.keys()]);
  const candidates=[...preferredLocales,systemLocale??Intl.DateTimeFormat().resolvedOptions().locale]
    .filter(tag=>typeof tag==="string"&&tag&&tag!=="auto").map(localeTag);
  if(options.vocabulary!==undefined)return candidates[0]??"und";
  const flags=candidates.map(tag=>localeKeys(tag).some(key=>supported.has(key))?1n:0n);
  return candidates[Number(sourceViewKernel.source_view_preference(flags))]??"und";
}
export function nativeSourceLocales(options={}){
  return Object.freeze([...new Set(["en",...Object.keys(builtin),...localeProfiles(options).keys()])]);
}

// Unicode scalar conversion is only a representation boundary. NFC data,
// canonical ordering and composition execute the GS-owned kernel.
export function normalizeNativeUnicode(value){
  if(typeof value!=="string")fail("expected Unicode text");
  if(/^[\x00-\x7f]*$/.test(value))return value;
  const scalars=Array.from(value,c=>BigInt(c.codePointAt(0)));
  return nfcKernel.unicode_nfc(scalars).map(cp=>String.fromCodePoint(Number(cp))).join("");
}
function normalizedName(value){
  if(typeof value==="string"&&canonicalName.test(value))return value;
  if(!identifier(value))
    fail("invalid identifier "+JSON.stringify(value));
  const name=normalizeNativeUnicode(value);
  if(!identifier(name))fail("invalid normalized identifier "+JSON.stringify(value));
  return name;
}
function unicodeName(name){
  // Stable and reversible ASCII spelling for new Unicode names. Existing
  // ASCII names have priority; a collision is resolved against the supplied
  // program namespace, not by silently aliasing an existing declaration.
  return nativeUnicodeIdentifierKey(name);
}
// This dictionary contains only the finite built-in vocabulary. User
// names are memoized in the short-lived exact projection session.
const normalizedBuiltin=new Map();
function builtinWords(locale){
  if(!builtin[locale])return undefined;
  if(!normalizedBuiltin.has(locale))
    normalizedBuiltin.set(locale,readAliases(builtin[locale]));
  return normalizedBuiltin.get(locale);
}
const preparedNames=Symbol("GS normalized source spellings");
function nameNormalizer(){
  const known=new Map();
  return value=>{
    if(known.has(value))return known.get(value);
    const name=normalizedName(value);known.set(value,name);return name;
  };
}
function readAliases(entries,target=new Map(),normalize=normalizedName){
  if(entries===undefined)return target;
  if(!entries||typeof entries!=="object"||Array.isArray(entries))fail("expected alias dictionary");
  for(const [key,value] of Object.entries(entries)){
    if(!canonicalName.test(key))fail("invalid canonical name "+JSON.stringify(key));
    const label=normalize(value);
    if(Array.isArray(target))target.push([key,label]);else target.set(key,label);
  }
  return target;
}
const preparedDictionary=Symbol("GS exact resolved dictionary");
function viewWords(options){
  const cached=options[preparedDictionary];
  // A prepared dictionary is read-only. Canonical import detaches its
  // three mutable maps only when it actually allocates an authored name.
  // Normalization of new source text remains local to the current call.
  if(cached&&!cached.orderSensitive){
    const normalize=options[preparedNames]??nameNormalizer();
    // Every stored label has already passed the GS identifier and NFC
    // predicates. Exact equality needs neither normalization nor a new
    // memo entry; only previously unseen spellings reach the kernel.
    return {...cached,normalize:value=>cached.reverse.has(value)?value:normalize(value)};
  }
  const locale=nativeSourceLocale(options),keys=localeKeys(locale),profiles=localeProfiles(options);
  const explicit=[],authored=new Map(),scopeRows=new Map(),normalize=options[preparedNames]??nameNormalizer();
  const addScopes=entries=>{
    if(entries===undefined)return;
    if(!entries||typeof entries!=="object"||Array.isArray(entries))fail("expected declaration alias dictionaries");
    for(const [name,aliases] of Object.entries(entries)){
      if(!canonicalName.test(name))fail("invalid canonical declaration "+JSON.stringify(name));
      scopeRows.set(name,readAliases(aliases,scopeRows.get(name)??[],normalize));
    }
  };
  for(const key of keys)for(const pair of builtinWords(key)??[])explicit.push(pair);
  for(const key of keys){
    const profile=profiles.get(key);
    if(profile){
      readAliases(profile.vocabulary,explicit,normalize);readAliases(profile.aliases,explicit,normalize);addScopes(profile.scopeAliases);
    }
  }
  readAliases(options.vocabulary,explicit,normalize);readAliases(options.aliases,explicit,normalize);
  addScopes(options.scopeAliases);readAliases(options.authoredNames,authored,normalize);
  const {explicitWords,words,reverse,orderSensitive}=resolveNativeSourceDictionary(explicit,[...authored]),scopes=new Map(),scopeReverses=new Map();
  for(const [name,rows] of scopeRows){
    const resolved=resolveNativeSourceDictionary(rows);
    scopes.set(name,resolved.words);scopeReverses.set(name,resolved.reverse);
  }
  const view={locale,words,reverse,authored,scopes,scopeReverses,explicitWords,normalize,orderSensitive};
  for(const name of scopes.keys())scopedWords(view,name);
  return view;
}
function tokens(source,lexical){
  if(typeof source!=="string")fail("expected source text");
  const checked=new Map();
  return (lexical??lexNative(source,{unicodeIdentifiers:true})).slice(0,-1).map(t=>{
    const s=t.s;
    if(s[0]==='"')return {s,pos:t.pos,kind:"literal"};
    let kind=checked.get(s);
    if(kind===undefined){
      kind=nativeUnicodeIdentifierClass(s.codePointAt(0))===2?"name":"other";
      if(kind==="name"&&!pathName(s))fail("invalid identifier at offset "+t.pos);
      checked.set(s,kind);
    }
    return {s,pos:t.pos,kind};
  });
}
// Preserve the public token-coordinate ABI, but materialize source text
// from the sparse GS edit tape. Untouched gaps and tokens are never copied
// into an intermediate chunk list. The private index lives with the spans.
const sourceOffsetIndexes=new WeakMap();
function rewrite(source,ts,transform,{includeSpans=true}={}){
  const positions=[],values=[],changed=[],spans=includeSpans?[]:changed;let delta=0;
  for(const [index,t] of ts.entries()){
    const outputStart=t.pos+delta,text=transform(t,index,outputStart),differs=text!==t.s;
    if(!includeSpans&&!differs)continue;
    const span={inputStart:t.pos,inputEnd:t.pos+t.s.length,outputStart,outputEnd:outputStart+text.length};
    if(includeSpans)spans.push(span);
    if(differs){
      positions.push(BigInt(span.inputStart),BigInt(span.inputEnd));values.push(text);
      changed.push(span);delta+=text.length-t.s.length;
    }
  }
  const result=values.length?sourceViewKernel.source_view_splice(source,positions,nativeSequenceValue("seq(text)",values)):source;
  if(result.length!==source.length+delta)fail("source rewrite extent differs");
  sourceOffsetIndexes.set(spans,{changed,complete:includeSpans});
  return {source:result,spans};
}
function namespace(ts){
  const names=new Set();
  for(const t of ts)if(t.kind==="name")for(const part of t.s.split("."))names.add(part);
  return names;
}
const preparedSource=Symbol("GS exact source lexical facts"),pieceBoundaries=Symbol("GS selected declaration boundaries");
function sourceFacts(source,options={},lexical){
  const cached=options[preparedSource];
  if(cached?.source===source)return cached;
  const ts=tokens(source,lexical);
  return {source,ts,names:namespace(ts)};
}
// Non-function GS frontends use the same reversible spelling view;
// only the typed binding trace is specific to native function source.
export function nativeSourceFamily(source){
  const first=tokens(source)[0]?.s;
  return first==="fn"?"functions":"lexical";
}
export function nativeSourceIdentifiers(source){
  return [...namespace(tokens(source))].sort();
}
function aliasObject(words){return Object.fromEntries([...words].sort(([a],[b])=>a<b?-1:a>b?1:0));}
function scopeObject(scopes){return aliasObject([...scopes].map(([key,value])=>[key,aliasObject(value)]));}
function scopeNamesObject(scopes){return aliasObject([...scopes].map(([key,value])=>[key,[...value].sort()]));}
function readScopeNames(value){
  const scopes=new Map();
  if(value===undefined)return scopes;
  if(!value||typeof value!=="object"||Array.isArray(value))fail("expected declaration name index");
  for(const [name,names] of Object.entries(value)){
    if(!canonicalName.test(name)||!Array.isArray(names)||names.some(n=>typeof n!=="string"||!canonicalName.test(n)))
      fail("invalid declaration name index "+JSON.stringify(name));
    scopes.set(name,new Set(names));
  }
  return scopes;
}
// Binding-specific labels are separate from declaration-wide spelling
// aliases. A label carries its original canonical binding name, so the
// inverse can be checked against the actual lexical binding after parsing.
function bindingLabels(options){
  const entries=new Map(),scopeReverse=new Map(),normalize=options[preparedNames]??nameNormalizer();
  const add=value=>{
    if(value===undefined)return;
    if(!value||typeof value!=="object"||Array.isArray(value))fail("expected binding alias dictionary");
    for(const [id,entry] of Object.entries(value)){
      const match=/^([A-Za-z_][A-Za-z_0-9]*):(parameter|let|inline|case):(.+)$/.exec(id);
      if(!match||!entry||!canonicalName.test(entry.name??""))fail("invalid binding alias "+id);
      entries.set(id,{name:entry.name,label:normalize(entry.label),declaration:match[1]});
    }
  };
  const profiles=localeProfiles(options);
  for(const key of localeKeys(nativeSourceLocale(options)))add(profiles.get(key)?.bindingAliases);
  add(options.bindingAliases);
  for(const [id,entry] of entries){
    if(!scopeReverse.has(entry.declaration))scopeReverse.set(entry.declaration,new Map());
    const reverse=scopeReverse.get(entry.declaration),previous=reverse.get(entry.label);
    if(previous&&previous.name!==entry.name)fail("ambiguous binding label "+JSON.stringify(entry.label));
    if(previous)previous.ids.add(id);
    else reverse.set(entry.label,{name:entry.name,ids:new Set([id])});
  }
  return {entries,scopeReverse};
}
function bindingLabelObject(labels){
  return aliasObject([...labels.entries].map(([id,{name,label}])=>[id,{name,label}]));
}
// A complete source trace can migrate old function-wide ordinals to the
// stable section-local identity without guessing about omitted sections.
function currentBindingLabels(labels,trace){
  const entries=new Map(labels.entries);
  for(const binding of trace?.bindings??[]){
    if(!binding.legacyId||!entries.has(binding.legacyId)||entries.has(binding.id))continue;
    entries.set(binding.id,entries.get(binding.legacyId));entries.delete(binding.legacyId);
  }
  return bindingLabelObject({entries});
}
function modelLabels(options,source){
  const entries=new Map(),reverse=new Map(),normalize=options[preparedNames]??nameNormalizer();
  const add=value=>{
    if(value===undefined)return;
    if(!value||typeof value!=="object"||Array.isArray(value))fail("expected model alias dictionary");
    for(const [id,entry] of Object.entries(value)){
      if(!id.includes(":")||!entry||!canonicalName.test(entry.name??""))fail("invalid model alias "+id);
      entries.set(id,{name:entry.name,label:normalize(entry.label)});
    }
  };
  const profiles=localeProfiles(options);
  for(const key of localeKeys(nativeSourceLocale(options)))add(profiles.get(key)?.modelAliases);
  add(options.modelAliases);
  let trace;
  if(source!==undefined&&entries.size){
    if(nativeModelSourceKind(source)||nativeSourceFamily(source)==="functions"||options.baseline){
      trace=modelTraceView(source,options);
      const active=new Set(trace.bindings.map(b=>b.id));
      if(typeof options.previousSource==="string"&&options.previousSource!==source){
        const continuity=structuralContinuity(options.previousSource,source,options,trace);
        for(const [id,old] of continuity)
          if(!entries.has(id)&&entries.has(old.id))entries.set(id,entries.get(old.id));
      }
      for(const id of entries.keys())if(!active.has(id))entries.delete(id);
    }else entries.clear();
  }
  for(const [id,entry] of entries){
    const previous=reverse.get(entry.label);
    if(previous&&previous.name!==entry.name)fail("ambiguous model label "+JSON.stringify(entry.label));
    if(previous)previous.ids.add(id);
    else reverse.set(entry.label,{name:entry.name,ids:new Set([id])});
  }
  return {entries,reverse,trace};
}
function bindingOccurrences(trace){
  const occurrences=new Map();
  for(const binding of trace.bindings){
    if(binding.start!==undefined)occurrences.set(binding.start,binding);
    for(const reference of binding.references)occurrences.set(reference.start,binding);
  }
  return occurrences;
}
// An exact-source projection session can reuse the parser's authoritative
// binding facts. The private symbol is never serialized in a profile and
// a changed canonical source always goes through the ordinary parser.
const projectionTrace=Symbol("GS exact source binding trace");
const modelProjectionTrace=Symbol("GS exact model source trace");
function modelTraceView(source,options){
  const cached=options[modelProjectionTrace];
  const trace=cached?.source===source?cached.trace:
    nativeSourceFamily(source)==="functions"||options.baseline?
      {bindings:traceView(source,options).bindings.filter(binding=>binding.presentation==="model")}:
      inspectNativeModelSource(source,{analysis:options.modelAnalysis});
  if(!trace)fail("model aliases require a recognized GS model source");
  return trace;
}
export function createNativeModelSourceProjector(source,options={}){
  const trace=modelTraceView(source,options),facts=sourceFacts(source,options),normalize=nameNormalizer();
  return {...trace,bindings:structuredClone(trace.bindings),
    project:profile=>projectNativeSource(source,{...options,...profile,[modelProjectionTrace]:{source,trace},[preparedSource]:facts,[preparedNames]:normalize})};
}
export function nativeSourceUnboundIdentifiers(source,bindings){
  const bound=bindingOccurrences({bindings}),names=new Set();
  for(const token of tokens(source))if(token.kind==="name"){
    let offset=token.pos;
    for(const name of token.s.split(".")){
      if(!bound.has(offset))names.add(name);
      offset+=name.length+1;
    }
  }
  return [...names].sort();
}
function traceView(source,options){
  const cached=options[projectionTrace];
  if(cached&&cached.source===source&&cached.schema===options.schema&&cached.baseline===options.baseline)return cached.trace;
  return traceNativeSourceBindings(source,{baseline:options.baseline,schema:options.schema,analysis:options.analysis});
}
function traceCache(source,options,trace){
  return {source,schema:options.schema,baseline:options.baseline,trace};
}
export function createNativeSourceProjector(source,options={}){
  const trace=traceView(source,options),schema=trace.program.schema,baseline=options.baseline;
  const cached=traceCache(source,{schema,baseline},trace),facts=sourceFacts(source,options),normalize=nameNormalizer();
  return {program:trace.program,bindings:structuredClone(trace.bindings),
    project:profile=>projectNativeSource(source,{...options,...profile,schema,baseline,[projectionTrace]:cached,[preparedSource]:facts,[preparedNames]:normalize})};
}
// A structural owner hash describes an exact type. Evolution is separate
// from equality: an existing localized member can follow an explicitly
// edited owner, using unchanged source coordinates as continuity evidence.
// Neither spelling similarity nor a newly encountered unrelated type is
// sufficient evidence of continuity.
function structuralEvolution(before,after,memo=new Map()){
  if(before===after)return true;
  const key=JSON.stringify([before,after]);
  if(memo.has(key))return memo.get(key);
  const a=nativeRecordFields(before),b=nativeRecordFields(after),
    ca=nativeChoiceCases(before),cb=nativeChoiceCases(after);
  let compatible=false;
  if(a&&b||ca&&cb){
    const left=a??ca,right=b??cb,other=new Map(right.map(f=>[f.name,f.type]));
    const common=left.filter(f=>other.has(f.name));
    compatible=common.length>0&&common.every(f=>structuralEvolution(f.type,other.get(f.name),memo));
  }else{
    const x=nativeSequenceElementType(before),y=nativeSequenceElementType(after);
    if(x!==undefined&&y!==undefined)compatible=structuralEvolution(x,y,memo);
  }
  memo.set(key,compatible);return compatible;
}
function unchangedCoordinate(before,after){
  // GS computes the exact UTF-16 extents; the host adapts coordinates.
  const [prefix,suffix]=sourceViewKernel.source_view_unchanged(before,after).map(Number);
  const tail=after.length-suffix,delta=before.length-after.length;
  return (pos,length)=>pos+length<=prefix?pos:pos>=tail?pos+delta:undefined;
}
function structuralContinuity(before,canonical,options,trace){
  if(typeof before!=="string"||before===canonical)return new Map();
  // The prior saved base is evidence for continuity, not the new
  // editor analysis generation. Do not evict the current draft receipt.
  const prior=modelTraceView(before,{...options,analysis:undefined,modelAnalysis:undefined}),oldById=new Map(prior.bindings.map(b=>[b.id,b])),
    oldAt=bindingOccurrences(prior),newAt=bindingOccurrences(trace),coordinate=unchangedCoordinate(before,canonical),
    owners=new Map(),compatibility=new Map(),oldMembers=new Map();
  for(const binding of prior.bindings)if(binding.ownerType)
    oldMembers.set(JSON.stringify([binding.ownerType,binding.kind,binding.name]),binding);
  // Establish candidate owner correspondence only from an unchanged
  // observed occurrence in the exact old source. A split may have
  // multiple new owners; each must have its own continuity evidence.
  for(const [at,current] of newAt){
    if(!current.ownerType||oldById.has(current.id))continue;
    const previous=oldAt.get(coordinate(at,current.name.length));
    if(!previous?.ownerType||previous.name!==current.name||previous.kind!==current.kind)continue;
    if(!structuralEvolution(previous.ownerType,current.ownerType,compatibility))continue;
    if(!owners.has(current.ownerType))owners.set(current.ownerType,new Set());
    owners.get(current.ownerType).add(previous.ownerType);
  }
  const continuity=new Map();
  for(const current of trace.bindings){
    if(!current.ownerType||oldById.has(current.id))continue;
    const predecessors=owners.get(current.ownerType);
    if(predecessors?.size!==1)continue;
    const [owner]=predecessors,previous=oldMembers.get(JSON.stringify([owner,current.kind,current.name]));
    if(previous&&structuralEvolution(previous.type,current.type,compatibility))continuity.set(current.id,previous);
  }
  return continuity;
}
function evolveModelClaims(canonical,mismatches,options,trace,entries){
  const continuity=structuralContinuity(options.previousSource,canonical,options,trace);
  const accepted=new Set(),proposed=new Map();
  for(const mismatch of mismatches){
    const {claim,binding}=mismatch,previous=continuity.get(binding?.id);
    if(!previous||!claim.ids.has(previous.id))continue;
    const entry=entries.get(previous.id),existing=entries.get(binding.id)??proposed.get(binding.id);
    if(!entry||existing&&(existing.name!==entry.name||existing.label!==entry.label))continue;
    proposed.set(binding.id,entry);accepted.add(mismatch);
  }
  // Admission is transactional: no partially migrated dictionary escapes
  // if another claim in the same edited source cannot be established.
  if(accepted.size===mismatches.length)
    for(const [id,entry] of proposed)entries.set(id,entry);
  return accepted;
}
function checkBindingClaims(source,localized,claims,options,resolve=traceView,entries){
  if(!claims.size)return;
  let trace;
  try{trace=resolve(localized.source,options);}
  catch(error){throw remapNativeSourceError(error,localized,source.length);}
  const occurrences=bindingOccurrences(trace),mismatches=[];
  // Coordinates are captured at the substitution itself, not reconstructed
  // by rescanning every token and splitting the two finished sources.
  for(const [input,{claim,output}] of claims){
    const binding=occurrences.get(output);
    if(!claim.ids.has(binding?.id)&&!claim.ids.has(binding?.legacyId))mismatches.push({input,output,claim,binding});
  }
  if(!mismatches.length)return;
  const migrated=entries?evolveModelClaims(localized.source,mismatches,options,trace,entries):new Set();
  for(const mismatch of mismatches)
    if(!migrated.has(mismatch))fail("binding label does not refer to its original lexical binding at offset "+mismatch.input);
}
// Evaluate the finite GS-owned ownership relation once. The hot lookup
// still uses the shared sparse index; no per-token kernel call is needed.
const overlayConflicts=Array.from({length:8},(_,i)=>sourceViewKernel.source_view_overlay_conflict(!!(i&4),!!(i&2),!!(i&1)));
function scopedWords(view,name){
  const aliases=view.scopes.get(name);
  if(!aliases)return view;
  const localReverse=view.scopeReverses.get(name);
  // A declaration only shadows its own names. Consult the shared global
  // dictionary instead of materializing another copy for every function.
  for(const [visible,key] of localReverse){
    const prior=view.reverse.get(visible);
    const facts=(prior!==undefined?4:0)|(prior===key?2:0)|(aliases.has(prior)?1:0);
    if(overlayConflicts[facts])fail("ambiguous alias "+JSON.stringify(visible));
  }
  const get=visible=>{
    if(localReverse.has(visible))return localReverse.get(visible);
    const key=view.reverse.get(visible);
    return aliases.has(key)?undefined:key;
  };
  return {words:{get:key=>aliases.has(key)?aliases.get(key):view.words.get(key)},reverse:{get,has:visible=>get(visible)!==undefined}};
}
// Native source declarations and source deltas share the compiler's
// top-level semicolon boundary. The declaration head is always global;
// its remaining lexemes may have a declaration-specific reversible name.
// No expression grammar or scope inference is duplicated here.
// Materialize the GS-owned four-class transition relation once. No
// per-token cross-boundary calls or secondary declaration grammar.
const sourceScopeStages=Array.from({length:3},(_,stage)=>Uint8Array.from({length:4},(_,kind)=>
  Number(sourceViewKernel.source_view_scope_stage(BigInt(stage),BigInt(kind)))));
function declarationRewrite(source,ts,view,scopeNames,transform,{project=false,boundaries,includeSpans=true}={}){
  let stage=0,scope,local=view;
  return rewrite(source,ts,(t,index,outputStart)=>{
    if(boundaries?.has(index)){stage=sourceScopeStages[stage][1];scope=undefined;local=view;}
    if(t.kind!=="name"){
      if(t.kind==="other"&&t.s===";"){stage=sourceScopeStages[stage][1];scope=undefined;local=view;}
      return t.s;
    }
    if(stage===0||stage===1){
      let position=t.pos,output=outputStart;
      const mapped=t.s.split(".").map(spelling=>{
        const at=position;position+=spelling.length+1;
        const text=transform(spelling,view,at,undefined,output);
        output+=text.length+1;return text;
      }).join(".");
      const canonical=project?t.s:mapped,text=mapped;
      stage=sourceScopeStages[stage][canonical==="fn"?3:2];
      if(stage===1)return text;
      // Application/layout and relation statements can begin with a
      // qualified name. Only actual identifier heads define alias scopes.
      scope=canonicalName.test(canonical)?canonical:undefined;
      local=scopedWords(view,scope);
      if(scope!==undefined){
        if(!scopeNames.has(scope))scopeNames.set(scope,new Set());
        checkNamespace(scopeNames.get(scope),local.words,local.reverse);
      }
      return text;
    }
    const names=scopeNames.get(scope);
    let offset=t.pos,output=outputStart;
    return t.s.split(".").map(spelling=>{
      const position=offset;offset+=spelling.length+1;
      const key=project?spelling:transform(spelling,local,position,scope,output);
      if(project)checkNamespace([key],local.words,local.reverse);
      names?.add(key);
      const text=project?transform(spelling,local,position,scope,output):key;
      output+=text.length+1;return text;
    }).join(".");
  },{includeSpans});
}
function checkNamespace(occupied,words,reverse){
  for(const key of occupied){
    if(typeof key!=="string"||!canonicalName.test(key))fail("invalid canonical name "+JSON.stringify(key));
    const visible=words.get(key)??key;
    if(reverse.has(visible)&&reverse.get(visible)!==key)
      fail("alias conflicts with canonical name "+JSON.stringify(key));
  }
}
// Discover existing canonical names directly from the typed graph, without
// rendering unrelated source or expanding a shared expression tree.
export function nativeProgramSourceNames(program){
  const names=new Set(),add=value=>{
    if(typeof value!=="string")return;
    for(const m of value.matchAll(/[A-Za-z_][A-Za-z_0-9]*/g))names.add(m[0]);
  };
  const roots=[];
  for(const f of program.functions){
    add(f.name);add(f.resultType);
    for(const p of f.parameters){add(p.name);add(p.type);}
    roots.push(f.body,...f.requires,...f.ensures);
  }
  mapNativeExpressionGraph(roots,e=>{
    add(e.name);add(e.callee);add(e.type);
    // Record/choice field names are text values in the typed graph. Only
    // encoded names can collide with an allocated Unicode identity.
    if(e.op==="literal"&&e.type==="text"&&canonicalName.test(e.value)&&e.value.startsWith("gs_unicode_"))add(e.value);
  });
  return [...names].sort();
}
export function nativeProgramSourceScopes(program,options={}){
  const scopeAliases=scopeObject(viewWords(options).scopes);
  const selected=new Set(Object.keys(scopeAliases??{})),scopes={};
  if(!selected.size)return scopes;
  const globals=program.functions.map(f=>f.name);
  for(const f of program.functions)if(selected.has(f.name)){
    const names=nativeProgramSourceNames({functions:[f]});
    Object.defineProperty(scopes,f.name,{enumerable:true,value:[...new Set([...names,...globals])].sort()});
  }
  return scopes;
}
export function mergeNativeSourceScopeNames(...indexes){
  const merged=new Map();
  for(const index of indexes)for(const [key,names] of readScopeNames(index)){
    if(!merged.has(key))merged.set(key,new Set());
    for(const name of names)merged.get(key).add(name);
  }
  return scopeNamesObject(merged);
}
export function nativeSourceViewProfile(view){
  return {locale:view.locale,aliases:view.aliases,authoredNames:view.authoredNames,occupied:view.occupied,
    ...(view.scopeAliases?{scopeAliases:view.scopeAliases}:{}),...(view.scopeOccupied?{scopeOccupied:view.scopeOccupied}:{}),
    ...(view.bindingAliases?{bindingAliases:view.bindingAliases}:{}),
    ...(view.modelAliases?{modelAliases:view.modelAliases}:{})};
}
export function remapNativeSourceError(error,view,inputLength){
  const m=/ at offset (\d+)$/.exec(error?.message??"");
  if(!m)return error;
  const offset=BigInt(m[1]);
  let index=sourceOffsetIndexes.get(view.spans);
  if(!index){index={changed:view.spans};sourceOffsetIndexes.set(view.spans,index);}
  index.ranges??=index.changed.flatMap(span=>[span.inputStart,span.inputEnd,span.outputStart,span.outputEnd].map(BigInt));
  const original=sourceViewKernel.source_view_original_offset(index.ranges,BigInt(index.changed.length),offset,BigInt(inputLength));
  return new Error(error.message.slice(0,m.index)+" at offset "+original,{cause:error});
}

// One canonical source can be displayed with many locale profiles. Existing
// comments and literals are byte-preserved; translating natural language
// is a separate, optional operation, not a compiler transformation.
export function projectNativeSource(source,options={}){
  options={...options,[preparedNames]:options[preparedNames]??nameNormalizer()};
  const facts=sourceFacts(source,options),{ts,names:occupied}=facts,
    view=viewWords(options),{locale,words,reverse,authored,scopes,explicitWords}=view;
  checkNamespace(occupied,words,reverse);
  const scopeNames=readScopeNames(options.scopeOccupied);
  const labels=options.baseline||ts[0]?.s==="fn"?bindingLabels(options):bindingLabels({});
  const trace=labels.entries.size?traceView(source,options):undefined,
    model=modelLabels(trace?{...options,[projectionTrace]:traceCache(source,options,trace)}:options,source);
  const modelTrace=model.entries.size?model.trace:undefined;
  const occurrences=trace?bindingOccurrences(trace):new Map(),modelOccurrences=modelTrace?bindingOccurrences(modelTrace):new Map();
  const projected=declarationRewrite(source,ts,view,scopeNames,(key,local,pos)=>{
    const binding=occurrences.get(pos)??modelOccurrences.get(pos),entry=binding&&
      (labels.entries.get(binding.id)??labels.entries.get(binding.legacyId)??model.entries.get(binding.id));
    if(entry&&entry.name!==key)fail("binding alias no longer identifies "+binding.id);
    return entry?.label??local.words.get(key)??key;
  },{project:true,boundaries:options[pieceBoundaries],includeSpans:options.includeSpans!==false});
  const profile={locale,aliases:aliasObject(explicitWords),authoredNames:aliasObject(authored),occupied:[...occupied].sort(),
    ...(scopes.size?{scopeAliases:scopeObject(scopes),scopeOccupied:scopeNamesObject(scopeNames)}:{}),
    ...(labels.entries.size?{bindingAliases:currentBindingLabels(labels,trace)}:{}),
    ...(model.entries.size?{modelAliases:aliasObject(model.entries)}:{})};
  const roundtrip=canonicalizeNativeSourceView(projected.source,{...profile,baseline:options.baseline,schema:options.schema,includeSpans:false,
    [pieceBoundaries]:options[pieceBoundaries],[preparedNames]:options[preparedNames],
    [preparedDictionary]:view,...(projected.source===source?{[preparedSource]:facts}:{}),
    ...(trace?{[projectionTrace]:traceCache(source,options,trace)}:{}),
    ...(modelTrace?{[modelProjectionTrace]:{source,trace:modelTrace}}:{})});
  if(roundtrip.source!==source)fail("source projection round-trip differs");
  return {...projected,...profile};
}

// Import a localized edit into the canonical language. Unknown Unicode names
// become stable internal names and are returned as persistent aliases.
// The caller retains the alias dictionary and uses the ordinary revision /
// verification path for publication. There are no duplicate code versions.
export function canonicalizeNativeSourceView(source,options={}){
  options={...options,[preparedNames]:options[preparedNames]??nameNormalizer()};
  const {ts,names:raw}=sourceFacts(source,options),
    view=viewWords(options),{locale,scopes,explicitWords,normalize}=view;
  let {words,reverse,authored}=view,detached=false;
  if(options.occupied!==undefined&&!Array.isArray(options.occupied))fail("expected occupied name array");
  const occupied=new Set(options.occupied??[]),scopeNames=readScopeNames(options.scopeOccupied);
  checkNamespace(occupied,words,reverse);
  for(const [name,names] of scopeNames){
    const local=scopedWords(view,name);
    checkNamespace(names,local.words,local.reverse);
  }
  for(const spelling of raw){
    const key=normalize(spelling);
    if(canonicalName.test(key)&&!reverse.has(key))occupied.add(key);
  }
  for(const key of words.keys())occupied.add(key);
  for(const aliases of scopes.values())for(const key of aliases.keys())occupied.add(key);
  for(const names of scopeNames.values())for(const key of names)occupied.add(key);
  const labels=bindingLabels(options),claims=new Map(),model=modelLabels(options),modelClaims=new Map();
  const result=declarationRewrite(source,ts,view,scopeNames,(spelling,local,pos,scope,output)=>{
    const visible=normalize(spelling),claim=labels.scopeReverse.get(scope)?.get(visible),modelClaim=model.reverse.get(visible);
    if(claim){claims.set(pos,{claim,output});return claim.name;}
    if(modelClaim){modelClaims.set(pos,{claim:modelClaim,output});return modelClaim.name;}
    if(local.reverse.has(visible))return local.reverse.get(visible);
    if(canonicalName.test(visible)){occupied.add(visible);return visible;}
    // A globally allocated spelling may have appeared in this declaration
    // after its local table was derived. Its explicit local override wins.
    if(reverse.has(visible))return reverse.get(visible);
    let key=unicodeName(visible);
    while(occupied.has(key))key+="_";
    // Unicode authored names are globally reusable unless a declaration
    // deliberately supplies its own spelling for this identity.
    if(!detached){
      // Local scope overlays read through this operation's view object.
      // Detach once, not once per name and never mutate a prepared profile.
      words=new Map(words);reverse=new Map(reverse);authored=new Map(authored);
      Object.assign(view,{words,reverse,authored});detached=true;
    }
    occupied.add(key);words.set(key,visible);reverse.set(visible,key);authored.set(key,visible);
    return key;
  },{boundaries:options[pieceBoundaries],includeSpans:options.includeSpans!==false});
  checkBindingClaims(source,result,claims,options);
  checkBindingClaims(source,result,modelClaims,options,modelTraceView,model.entries);
  return {locale,...result,aliases:aliasObject(explicitWords),authoredNames:aliasObject(authored),occupied:[...occupied].sort(),
    ...(scopes.size?{scopeAliases:scopeObject(scopes),scopeOccupied:scopeNamesObject(scopeNames)}:{}),
    ...(labels.entries.size?{bindingAliases:bindingLabelObject(labels)}:{}),
    ...(model.entries.size?{modelAliases:aliasObject(model.entries)}:{})};
}

// A language generation owns a detached immutable profile. Reuse the
// dictionary across source revisions; lexical reuse requires the exact
// unchanged extent and observed delimiter receipts of the common lexer.
// No process-wide user-profile cache.
export function createNativeSourceViewSession(profile={}){
  const fixed=structuredClone(profile);
  fixed.locale=nativeSourceLocale(fixed);
  const {normalize:initialNormalization,...dictionary}=viewWords(fixed);
  // The public profile may contain competing authored spellings. Keep
  // ordinary resolution for that case, preserving its serialization test.
  const options=(context={})=>({...fixed,...context,[preparedDictionary]:dictionary});
  // Context contributes only analysis evidence, not dictionary overrides.
  const analysis=({schema,baseline,previousSource,includeSpans,analysis,modelAnalysis}={})=>({
    ...(schema===undefined?{}:{schema}),...(baseline===undefined?{}:{baseline}),
    ...(previousSource===undefined?{}:{previousSource}),...(includeSpans===undefined?{}:{includeSpans}),
    ...(analysis===undefined?{}:{analysis}),...(modelAnalysis===undefined?{}:{modelAnalysis})});
  let lastImport,lastProjection;
  function observe(source,context,project){
    if(typeof source!=="string")fail("expected source text");
    const lexical=lexNativeRevision(source,project?lastProjection:lastImport,{unicodeIdentifiers:true});
    const facts=sourceFacts(source,{},lexical.tokens),opts={...options(analysis(context)),[preparedSource]:facts};
    const result=project?projectNativeSource(source,opts):canonicalizeNativeSourceView(source,opts);
    // A failed import cannot replace the last admitted observation.
    if(project)lastProjection=lexical;else lastImport=lexical;
    return result;
  }
  return Object.freeze({
    locale:fixed.locale,
    project:(source,context)=>observe(source,context,true),
    canonicalize:(source,context)=>observe(source,context,false)
  });
}
// Preserve the private sparse diagnostic index when returning an isolated
// cached source result to an editor client.
export function cloneNativeSourceView(view,{fullSource}={}){
  const result=structuredClone(view),index=sourceOffsetIndexes.get(view.spans);
  if(!index)return result;
  const changed=structuredClone(index.changed);
  let complete=index.complete;
  if(fullSource!==undefined&&complete===false){
    // Reconstruct unchanged token coordinates only for a client that
    // explicitly needs the complete map. No dictionary or typed parse.
    const spans=[];let delta=0,i=0;
    for(const token of tokens(fullSource)){
      const next=changed[i],inputEnd=token.pos+token.s.length;
      if(next?.inputStart===token.pos){
        if(next.inputEnd!==inputEnd)fail("source coordinate receipt differs");
        spans.push(next);delta=next.outputEnd-next.inputEnd;i++;
      }else{
        const outputStart=token.pos+delta;
        spans.push({inputStart:token.pos,inputEnd,outputStart,outputEnd:inputEnd+delta});
      }
    }
    if(i!==changed.length||fullSource.length+delta!==view.source.length)fail("source coordinate extent differs");
    result.spans=spans;complete=true;
  }
  sourceOffsetIndexes.set(result.spans,{changed,complete});
  return result;
}

// Context declarations may be signatures or contracts, with no semicolon.
// Preserve their known boundaries instead of treating them as a second grammar.
export function nativeSourceViewNeedsTrace(options={}){
  const profiles=localeProfiles(options),keys=localeKeys(nativeSourceLocale(options));
  const has=profile=>Object.keys(profile?.bindingAliases??{}).length||Object.keys(profile?.modelAliases??{}).length;
  return !!(has(options)||keys.some(key=>has(profiles.get(key))));
}
function mergeContextTraces(pieces,traces){
  const merged=new Map();let offset=0;
  for(const [i,piece] of pieces.entries()){
    for(const b of traces[i].bindings){
      const {start,end,references,...facts}=b;
      let entry=merged.get(b.id);
      if(!entry){entry={...facts,references:[]};merged.set(b.id,entry);}
      else if(entry.name!==b.name||entry.type!==b.type||entry.kind!==b.kind)fail("inconsistent context binding "+b.id);
      const add=span=>entry.references.push({start:span.start+offset,end:span.end+offset});
      if(start!==undefined){
        if(entry.start===undefined){entry.start=start+offset;entry.end=end+offset;}
        else add({start,end});
      }
      for(const span of references)add(span);
    }
    offset+=piece.length+2;
  }
  return {bindings:[...merged.values()]};
}
// A selection profile describes the source that was actually returned.
// Preserve all aliases needed for the selected scope's inverse mapping,
// including explicit overrides of the locale's default vocabulary.
function compactContextProfile(view,source,options,names,cache){
  const profile=nativeSourceViewProfile(view),occupied=new Set(view.occupied),declarations=new Set(names);
  const scopeAliases=Object.fromEntries(Object.entries(profile.scopeAliases??{}).filter(([name])=>declarations.has(name)));
  const scopeOccupied=Object.fromEntries(Object.entries(profile.scopeOccupied??{}).filter(([name])=>declarations.has(name))
    .map(([name,values])=>[name,values.filter(value=>occupied.has(value))]));
  const needed=new Set(occupied);
  for(const aliases of Object.values(scopeAliases))for(const name of Object.keys(aliases))needed.add(name);
  const defaults=viewWords({locale:view.locale}).explicitWords;
  const aliases=Object.fromEntries(Object.entries(profile.aliases??{}).filter(([name,label])=>
    (needed.has(name)||defaults.has(name))&&defaults.get(name)!==label));
  const authoredNames=Object.fromEntries(Object.entries(profile.authoredNames??{}).filter(([name])=>needed.has(name)));
  const {scopeAliases:allScopes,scopeOccupied:allScopeNames,...rest}=profile;
  const candidate={...rest,aliases,authoredNames,...(Object.keys(scopeAliases).length?{scopeAliases,scopeOccupied}:{})};
  try{
    // Even if an unused alias had suppressed an authored fallback, the
    // exact inverse must still reproduce the selected canonical fragment.
    const roundtrip=canonicalizeNativeSourceView(view.source,{...candidate,schema:options.schema,...cache,includeSpans:false});
    if(roundtrip.source===source)return {...view,...candidate,scopeAliases:candidate.scopeAliases,scopeOccupied:candidate.scopeOccupied,profileScope:"selection"};
  }catch(error){
    // Some dictionaries have a wider inverse dependency closure. Retain
    // the full supplied profile instead of silently changing a spelling.
    if(!(error instanceof Error))throw error;
  }
  return {...view,profileScope:"full"};
}
export function projectNativeSourcePieces(pieces,options={},context){
  options={...options,[preparedNames]:options[preparedNames]??nameNormalizer()};
  if(!Array.isArray(pieces)||pieces.some(s=>typeof s!=="string"))fail("expected source pieces");
  const labels=bindingLabels(options),models=modelLabels(options),
    profiles=Object.fromEntries([...localeProfiles(options)].map(([key,{bindingAliases,modelAliases,...profile}])=>[key,profile]));
  const lexicalOptions={...options,profiles,bindingAliases:undefined,modelAliases:undefined};
  const observed=context?.traces?mergeContextTraces(pieces,context.traces):undefined;
  const ids=observed?new Set(observed.bindings.map(b=>b.id)):undefined;
  const selectedBindings=ids?aliasObject([...labels.entries].filter(([id])=>ids.has(id)).map(([id,{name,label}])=>[id,{name,label}])):undefined;
  const selectedModels=ids?aliasObject([...models.entries].filter(([id])=>ids.has(id))):undefined;
  // Join once and use token-ordinal boundaries, which are unchanged
  // by spelling substitution even when UTF-16 lengths differ. This also
  // preserves independently selected signatures without semicolons.
  const source=pieces.join("\n\n"),facts=sourceFacts(source),boundaries=new Set();
  let at=0,ordinal=0;
  for(const piece of pieces){
    while(ordinal<facts.ts.length&&facts.ts[ordinal].pos<at)ordinal++;
    boundaries.add(ordinal);
    at+=piece.length+2;
  }
  const schema=context?.schema??options.schema;
  const cache={[pieceBoundaries]:boundaries,[preparedNames]:options[preparedNames],...(observed?{[projectionTrace]:traceCache(source,{schema},observed)}:{})};
  const view=projectNativeSource(source,{...lexicalOptions,schema,
    ...(observed?{bindingAliases:selectedBindings,modelAliases:selectedModels}:{}),
    [preparedSource]:facts,...cache});
  const compact=context&&options.profileMode!=="full";
  let result=compact?compactContextProfile(view,source,{schema},context.names,cache):{...view,...(context?{profileScope:"full"}:{})};
  if(observed&&options.profileMode==="full"){
    const candidate={...result,...(labels.entries.size?{bindingAliases:bindingLabelObject(labels)}:{}),
      ...(models.entries.size?{modelAliases:aliasObject(models.entries)}:{})};
    try{
      const inverse=canonicalizeNativeSourceView(candidate.source,{...nativeSourceViewProfile(candidate),schema,...cache,includeSpans:false});
      if(inverse.source===source)result=candidate;
      else result={...result,profileScope:"selection"};
    }catch(error){if(!(error instanceof Error))throw error;result={...result,profileScope:"selection"};}
  }
  return {...result,
    ...(!observed&&labels.entries.size?{...(!compact?{bindingAliases:bindingLabelObject(labels)}:{}),bindingLabelsProjected:false}:{}),
    ...(!observed&&models.entries.size?{...(!compact?{modelAliases:aliasObject(models.entries)}:{}),modelLabelsProjected:false}:{}),
    ...(observed&&labels.entries.size?{bindingLabelsProjected:true}:{}),
    ...(observed&&models.entries.size?{modelLabelsProjected:true}:{})};
}
export function switchNativeSourceView(source,current,next={}){
  const canonical=canonicalizeNativeSourceView(source,current);
  const authoredNames=aliasObject(new Map([...Object.entries(canonical.authoredNames),...Object.entries(next.authoredNames??{})]));
  return projectNativeSource(canonical.source,{...next,authoredNames});
}
export function compileNativeSourceView(source,{schema,...options}={}){
  const view=canonicalizeNativeSourceView(source,{...options,schema});
  try{return {...view,program:compileNative(view.source,{schema})};}
  catch(error){throw remapNativeSourceError(error,view,source.length);}
}

// --- Merged from src/native-source-view.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Unified model inspection: one semantic identity per existing GS compiler.
// This is a projection of the actual parser/compiled model, not a second
// implementation of any GS grammar.

export function nativeModelSourceKind(source){
  return modelKindFromToken(lexNative(source)[0]?.s);
}
function modelKindFromToken(first){
  if(first==="state")return "state";
  if(["relation","derive","group","join","assert","reference","action"].includes(first))return "relations";
  if(["cell","arena","local","physical"].includes(first))return "physical";
  if(["input","let","output"].includes(first))return "tensor";
  return undefined;
}
// A document retains exactly one admitted model inspection. Its tensor
// frontend reuses unchanged computations; the other families share
// the ordinary typed expression parser's incremental receipts.
const modelSourceAnalyses=new WeakMap();
export function createNativeModelSourceAnalysis(){
  const state={generation:undefined,tensor:undefined,expressions:undefined,inspections:0,exactReuses:0,modelReuses:0,modelCompilations:0};
  const analysis=Object.freeze({
    inspect:source=>inspectNativeModelSource(source,{analysis}),
    stats:()=>({inspections:state.inspections,exactReuses:state.exactReuses,
      modelReuses:state.modelReuses,modelCompilations:state.modelCompilations,
      ...(state.generation?{modelKind:state.generation.result.modelKind}:{}),
      ...(state.tensor?{tensor:state.tensor.stats()}:{}),
      ...(state.expressions?{expressions:state.expressions.stats()}:{}),
      ...(state.generation?.stateCompilation?{stateCompilation:{...state.generation.stateCompilation}}:{}),
      ...(state.generation?.applicationCompilation?{applicationCompilation:{...state.generation.applicationCompilation}}:{})})
  });
  modelSourceAnalyses.set(analysis,state);return analysis;
}
export function inspectNativeModelSource(source,{analysis}={}){
  const state=modelSourceAnalyses.get(analysis);
  if(state?.generation&&state.generation.source===source){
    state.exactReuses++;return structuredClone(state.generation.result);
  }
  // Classification is not validation: the chosen ordinary compiler
  // checks the complete lexical tape. Avoid a second full scan here.
  const kind=state?(modelKindFromToken(lexNative(source,{firstTokenOnly:true})[0]?.s)??nativeModelSourceKind(source)):
    nativeModelSourceKind(source);
  if(!kind)return undefined;
  const trace=createNativeModelSourceTrace(kind);
  let tensor,expressions,parsedModel,compiledModel,stateCompilation,applicationCompilation,reusedModel=false;
  function finish(parsed){
  parsedModel=parsed;
  let model,modelKind=kind,semanticHash,components;
  const prior=state?.generation,priorCompiled=prior?.kind===kind?prior.compiled:undefined;
  // The complete typed model is the receipt. No hash-only equality or
  // per-family guess about which changes affect global compilation.
  if(parsed&&prior?.kind===kind&&isDeepStrictEqual(prior.parsed,parsed)){
    ({modelKind,semanticHash,components}=prior.result);model=priorCompiled;reusedModel=true;
  }else if(kind==="state"){
    if(parsed.views.length||parsed.presentation){
      modelKind="application";
      model=compileNativeApplicationModel(parsed,{prior:priorCompiled,retainSource:!!state});
      components={state:model.state.modelHash,projection:hashObject(model.graph),presentation:model.presentation.presentationHash};
      semanticHash=hashObject(["gs-code/application-source-identity-v1",components]);
    }else{
      const {views,...stateInput}=parsed;
      model=compileNativeState(state?Object.freeze(stateInput):stateInput,
        {prior:priorCompiled?.state??priorCompiled,retainSource:!!state});semanticHash=model.modelHash;
    }
  }else if(kind==="relations"){
    model=compileNativeRelations(parsed);semanticHash=model.modelHash;
  }else if(kind==="physical"){
    model=compileNativePhysical(parsed);semanticHash=model.semanticHash;
  }else{
    if(state)tensor=state.tensor??createNativeTensorSourceAnalysis();
    model=compileNativeTensor(source,{modelTrace:trace,analysis:tensor});semanticHash=model.semanticHash;
  }
  if(state&&kind==="state"){
    compiledModel=model;
    const current=modelKind==="application"?model.state:model,
      previous=priorCompiled?.state??priorCompiled;
    stateCompilation=current===previous?
      {operationsCompiled:0,operationsReused:current.operations.length,runtimeReused:current.operations.length}:
      nativeStateSourceCompilationStats(current);
    if(modelKind==="application")applicationCompilation=reusedModel?
      {stateReused:true,graphReused:true,presentationReused:true}:nativeApplicationSourceCompilationStats(model);
  }
  if(typeof semanticHash!=="string")throw Error("GS source model missing canonical identity "+kind);
  const bindings=trace.records(source),positions=new Map();
  for(const binding of bindings)for(const span of [...(binding.start===undefined?[]:[binding]),...binding.references]){
    const previous=positions.get(span.start);
    if(previous&&previous.id!==binding.id)throw Error("GS source model ambiguous observed identity at "+span.start+": "+previous.id+" / "+binding.id);
    positions.set(span.start,binding);
  }
  return {modelKind,semanticHash,components,bindings};
  }
  let result;
  if(kind==="tensor")result=finish();
  else if(state){
    expressions=state.expressions??createNativeModelExpressionAnalysis();
    result=expressions.analyze(source,kind,trace,finish);
  }else result=finish(kind==="state"?parseNativeStateSource(source,{withViews:true,modelTrace:trace}):
    kind==="relations"?parseNativeRelationsSource(source,{modelTrace:trace}):parseNativePhysicalSource(source,{modelTrace:trace}));
  if(state){
    state.generation={source,kind,result,parsed:parsedModel,compiled:compiledModel,stateCompilation,applicationCompilation};
    state.tensor=tensor;state.expressions=expressions;state.inspections++;
    if(reusedModel||tensor?.stats().graphReused)state.modelReuses++;else state.modelCompilations++;
    return structuredClone(result);
  }
  return result;
}

// === MERGED FROM src/native-source-dictionary.mjs ===
// Representation adapter for the GS dictionary sd__arena. String interning
// establishes exact equality; priority and collision decisions execute
// in the same native GS kernel on every source-view entry path.
let sd__module,sd__small;
const sd__fail=message=>{throw Error("GS source view: "+message);};
function sd__arena(words){
  const pages=Math.max(1,Math.ceil(words*4/65536));
  sd__module??=new WebAssembly.Module(Buffer.from(kernelHex,"hex"));
  // Keep only a sd__small reusable physical scratch region. Larger profiles
  // borrow a correctly sized sd__arena that can be reclaimed after projection.
  if(pages===1&&sd__small)return sd__small;
  const memory=new WebAssembly.Memory({initial:pages}),run=new WebAssembly.Instance(sd__module,{env:{memory}}).exports.source_dictionary_resolve;
  const result={memory,run};
  if(pages===1)sd__small=result;
  return result;
}
export function resolveNativeSourceDictionary(explicit,authored=[]){
  const atoms=new Map(),rows=[...explicit,...authored],encoded=new Uint32Array(rows.length*2);
  const intern=value=>{
    let id=atoms.get(value);
    if(id===undefined){id=atoms.size+1;atoms.set(value,id);}
    return id;
  };
  for(let i=0;i<rows.length;i++){
    const [key,label]=rows[i];encoded[2*i]=intern(key);encoded[2*i+1]=intern(label);
  }
  const a=atoms.size,e=explicit.length,n=rows.length,base=4+2*a,length=base+encoded.length;
  // This is the capacity of the existing 32-bit physical buffer ABI,
  // not an additional language or locale constraint.
  if(length>0x3fffffff)sd__fail("dictionary exceeds native buffer extent");
  const {memory,run}=sd__arena(length),s=new Uint32Array(memory.buffer,0,length);
  s.set(encoded,base);
  if(run(length,0,BigInt(a),BigInt(e),BigInt(n))!==1)sd__fail("invalid dictionary resolution receipt");
  if(s[0]===1)sd__fail("ambiguous alias "+JSON.stringify(rows[s[1]-1][1]));
  if(s[0]!==0)sd__fail("invalid dictionary coordinates");
  const explicitWords=new Map(),words=new Map(),reverse=new Map();
  // Preserve the original insertion order of canonical keys; the GS
  // forward table identifies the effective row for each key.
  for(let i=0;i<n;i++){
    const key=encoded[2*i],selected=s[2+key];
    if(!selected||words.has(rows[i][0]))continue;
    const [name,label]=rows[selected-1];
    words.set(name,label);reverse.set(label,name);
    if(selected<=e)explicitWords.set(name,label);
  }
  // On success the second header word records order-dependent authored
  // competition. An exact projection may reuse its dictionary only when
  // canonical serialization cannot change that fallback winner.
  return {explicitWords,words,reverse,orderSensitive:s[1]!==0};
}
