// Independent state proof domains are a derived view of the existing
// deterministic relation. Coordinate incidence is exact, not a heuristic
// based on field names, runtime access statistics or authored modules.
import {validateNativeProgram} from "./native-language.mjs";
import {isNativeInvocation} from "./native-values.mjs";
import {mapNativeExpressionGraph,nativeExpressionObjectHash,shareNativeExpressionRoots,encodeNativeExpressionGraph,nativeExpressionGraphStats} from "./native-expression-graph.mjs";
import {planEffectComponents} from "./native-effect-schedule.mjs";

const schema="gs-code/native-v0",truth={op:"literal",value:true};
const fn=(name,parameters,requires,ensures)=>({name,parameters,resultType:"bool",requires,ensures,body:truth});
const variable=name=>({op:"var",name}),equal=(a,b)=>({op:"eq",args:[a,b]});
const compare=(a,b)=>a<b?-1:a>b?1:0;
const params=(items,prefix)=>items.map((f,i)=>({name:prefix+i,type:f.type}));
const slotParams=(fields,slots,prefix)=>slots.map(i=>({name:prefix+i,type:fields[i].type}));
function rewrite(roots,bindings){
  return shareNativeExpressionRoots(mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="var")return bindings.get(e.name)??e;
    return args===undefined?e:{...e,args};
  }));
}
function coordinates(roots){
  const slots=new Set();
  mapNativeExpressionGraph(roots,e=>{
    if(e.op==="var"&&/^[sn][0-9]+$/.test(e.name))slots.add(Number(e.name.slice(1)));
  });
  return slots;
}
function conjunction(terms){
  let level=terms.length?terms:[truth];
  while(level.length>1){
    const next=[];
    for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?{op:"and",args:[level[i],level[i+1]]}:level[i]);
    level=next;
  }
  return level[0];
}
export function stateExpressionInvokes(root){
  let invokes=false;
  mapNativeExpressionGraph([root],node=>{if(isNativeInvocation(node))invokes=true;});
  return invokes;
}
// Expose demanded scalar recurrence observations to the existing solver
// when the exact deterministic projection is economical. Only the chosen
// old-state coordinates are substituted; their original slot names remain
// available for witness reconstruction.
function deterministicProof(op,fields,slots,invariants){
  if(!op.locals?.some(l=>stateExpressionInvokes(l.expression))||!invariants.length&&!op.ensures.length)return;
  const values=new Map(),economical=roots=>{
    const s=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
    return s.depth<=96&&s.expandedBytes<=131072;
  };
  for(const local of op.locals){
    const value=rewrite([local.expression],values)[0];
    if(!economical([value]))return;
    values.set(local.name,value);
  }
  const guards=rewrite(op.requires,values),updates=new Map(op.updates.map(u=>[u.field,u.expression])),
    postBindings=new Map(values),invariantBindings=new Map();
  for(const i of slots){
    const expression=rewrite([updates.get(fields[i].name)??{op:"var",name:"s"+i,type:fields[i].type}],values)[0];
    postBindings.set("n"+i,expression);invariantBindings.set("s"+i,expression);
  }
  const post=[...rewrite(invariants,invariantBindings),...rewrite(op.ensures,postBindings)],
    admitted=guards.length?conjunction(guards):{...truth,type:"bool"};
  const obligations=guards.length?post.map(e=>({op:"or",type:"bool",args:[{op:"not",type:"bool",args:[admitted]},e]})):post;
  if(!economical(obligations))return;
  return fn(op.proofName,[...slotParams(fields,slots,"s"),...params(op.parameters,"a")],invariants,obligations);
}
function transitionProof(op,fields,slots,invariants,hasGlobalInvariants){
  const direct=deterministicProof(op,fields,slots,invariants);
  if(direct)return {function:direct,deterministic:true};
  const afterBindings=new Map(slots.map(i=>["s"+i,{op:"var",name:"n"+i,type:fields[i].type}])),
    updates=new Map(op.updates.map(u=>[u.field,u.expression])),
    locals=op.locals??[],pure=[],computed=[];
  for(const l of locals)(stateExpressionInvokes(l.expression)?computed:pure).push(equal(variable(l.name),l.expression));
  const relation=slots.map(i=>equal(variable("n"+i),updates.get(fields[i].name)??variable("s"+i))),
    post=[...rewrite(invariants,afterBindings),...op.ensures],
    definition=computed.length?conjunction(computed):undefined;
  // Every omitted invariant has an unchanged frame. That is a genuine
  // preservation obligation even when no local predicate remains.
  if(!post.length&&hasGlobalInvariants)post.push(truth);
  const parameters=[...slotParams(fields,slots,"s"),...params(op.parameters,"a"),
    ...slotParams(fields,slots,"n"),...locals.map(l=>({name:l.name,type:l.type}))];
  return {function:fn(op.proofName,parameters,[...invariants,...pure,...op.requires,...relation],
    definition?post.map(e=>({op:"or",args:[{op:"not",args:[definition]},e]})):post),deterministic:false};
}
// The same invariant product serves ordinary transitions and evolution.
// Slot ordering is independent of declaration order in either model.
export function compileNativeInvariantDomains(fields,invariants,used=new Set()){
  const ordered=[...fields.keys()].sort((a,b)=>compare(fields[a].name,fields[b].name)),
    order=new Map(ordered.map((f,i)=>[f,i])),sort=indices=>[...indices].sort((a,b)=>order.get(a)-order.get(b)),
    incidence=invariants.map(e=>coordinates([e]));
  // Reuse the verified resource-component graph on invariant incidence.
  // These edges describe shared mathematical variables, not runtime writes.
  const groups=planEffectComponents(incidence.map(refs=>({reads:[],writes:[...refs].map(String)}))).components,
    domainOf=new Map(),domains=[];
  for(const group of groups){
    const indices=group.map(i=>i-1),slots=sort(new Set(indices.flatMap(i=>[...incidence[i]]))),
      names=new Map(slots.map((s,i)=>["s"+s,"s"+i]));
    const canonical=mapNativeExpressionGraph(indices.map(i=>invariants[i]),(e,args)=>{
      if(e.op==="var")return {...e,name:names.get(e.name)};
      return args===undefined?e:{...e,args};
    });
    const terms=indices.map((i,j)=>({i,key:nativeExpressionObjectHash(canonical[j])}))
      .sort((a,b)=>compare(a.key,b.key)||a.i-b.i).map(t=>t.i);
    domains.push({slots,terms,key:JSON.stringify(slots.map(i=>fields[i].name))});
  }
  // An empty conjunction is inhabited by the unique empty product.
  if(!domains.length)domains.push({slots:[],terms:[],key:"[]"});
  domains.sort((a,b)=>compare(a.key,b.key));
  const domainFunctions=domains.map((d,i)=>{
    let name="state_domain_"+i;
    while(used.has(name))name+="_";
    used.add(name);d.name=name;
    for(const slot of d.slots)domainOf.set(slot,i);
    return fn(name,slotParams(fields,d.slots,"s"),d.terms.map(j=>invariants[j]),[truth]);
  });
  function close(slots){
    const touched=new Set();
    // Close through the entire connected invariant component. A chain
    // of overlapping invariants cannot be split by a local write set.
    for(const slot of slots){const domain=domainOf.get(slot);if(domain!==undefined)touched.add(domain);}
    for(const domain of touched)for(const slot of domains[domain].slots)slots.add(slot);
    const selected=sort(slots),selectedDomains=[...touched].sort((a,b)=>a-b);
    return {slots:selected,domains:selectedDomains,terms:selectedDomains.flatMap(d=>domains[d].terms)};
  }
  return {domains,domainFunctions,close};
}
export function compileNativeStateProofScopes(fields,invariants,operations,helpers){
  const positions=new Map(fields.map((f,i)=>[f.name,i])),
    {domains,domainFunctions,close}=compileNativeInvariantDomains(fields,invariants,
      new Set(["state_space",...operations.map(o=>o.proofName),...helpers.map(f=>f.name)]));
  const scopes=operations.map(op=>{
    const slots=coordinates([...op.requires,...op.ensures,...op.updates.map(u=>u.expression),...(op.locals??[]).map(l=>l.expression)]);
    for(const update of op.updates)slots.add(positions.get(update.field));
    const {slots:selected,domains:selectedDomains,terms}=close(slots),
      postIndices=[...terms.map(j=>j+1),...op.ensures.map((_,j)=>invariants.length+j+1)],
      proof=transitionProof(op,fields,selected,terms.map(j=>invariants[j]),invariants.length>0);
    if(!postIndices.length&&invariants.length)postIndices.push(0);
    return {name:op.name,slots:selected,domains:selectedDomains,terms,postIndices,...proof,
      fullParameters:(proof.deterministic?fields.length:2*fields.length+(op.locals?.length??0))+op.parameters.length,
      parameters:proof.function.parameters.length};
  });
  const program=validateNativeProgram({schema,functions:[...domainFunctions,...scopes.map(s=>s.function),...helpers]}),
    projected=new Set(scopes.filter(s=>s.deterministic).map(s=>s.name));
  return {program,domains,scopes,projected,summary:{
    strategy:"independent-invariant-domains-v1",domainCount:domains.length,stateFields:fields.length,
    // Reference parameter count for the same relation representations
    // without independent coordinates removed. No dense program exists
    // unless a fallback actually asks for it.
    fullParameters:fields.length+scopes.reduce((n,s)=>n+s.fullParameters,0),
    scopedParameters:program.functions.slice(0,domains.length+operations.length).reduce((n,f)=>n+f.parameters.length,0)},
    full(){
      // The rare fallback is disposable verification work, not resident
      // metadata for every compiled state or retained application version.
      const slots=[...fields.keys()],transitions=operations.map(op=>transitionProof(op,fields,slots,invariants,invariants.length>0));
      return {program:validateNativeProgram({schema,functions:[
        fn("state_space",slotParams(fields,slots,"s"),invariants,[truth]),...transitions.map(t=>t.function),...helpers]}),
        projected:new Set(operations.filter((_,i)=>transitions[i].deterministic).map(o=>o.name))};
    }};
}

// A schema transformation is a simultaneous total substitution. An
// identical pulled-back target invariant is a source fact, not a new
// solver obligation. Otherwise prove only the source coordinates that
// its target fields actually observe, including connected invariants.
export function compileNativeEvolutionProofScopes(from,to,updates){
  const {domains,domainFunctions,close}=compileNativeInvariantDomains(from.fields,from.invariants),
    sourceFacts=new Map(),next=updates.map(u=>u.expression),
    values=new Map(next.map((e,i)=>["s"+i,e])),
    targetSlots=[...to.fields.keys()].sort((a,b)=>compare(to.fields[a].name,to.fields[b].name)),
    targetOrder=new Map(targetSlots.map((s,i)=>[s,i]));
  from.invariants.forEach((e,i)=>{
    const key=nativeExpressionObjectHash(e);
    if(!sourceFacts.has(key))sourceFacts.set(key,i);
  });
  const targets=to.invariants.map((predicate,index)=>{
    const fields=[...coordinates([predicate])].sort((a,b)=>targetOrder.get(a)-targetOrder.get(b)),
      expressions=fields.map(i=>next[i]),scope=close(coordinates(expressions)),
      [pulled]=rewrite([predicate],values),inherited=sourceFacts.get(nativeExpressionObjectHash(pulled));
    if(inherited!==undefined)return {index,fields,...scope,inherited};
    const name="evolution_invariant_"+index,
      afterBindings=new Map(fields.map(i=>["s"+i,{op:"var",name:"n"+i,type:to.fields[i].type}])),
      conclusion=rewrite([predicate],afterBindings)[0],
      parameters=[...slotParams(from.fields,scope.slots,"s"),...slotParams(to.fields,fields,"n")],
      relation=fields.map(i=>equal(variable("n"+i),next[i]));
    return {index,fields,...scope,name,function:fn(name,parameters,
      [...scope.terms.map(i=>from.invariants[i]),...relation],[conclusion])};
  });
  const obligations=targets.filter(t=>t.function),
    program=validateNativeProgram({schema,functions:[...domainFunctions,...obligations.map(t=>t.function)]});
  return {program,domains,targets,obligations,summary:{
    strategy:"independent-evolution-domains-v1",sourceFields:from.fields.length,targetFields:to.fields.length,
    sourceDomains:domains.length,targetInvariants:targets.length,inheritedInvariants:targets.length-obligations.length,
    transitionObligations:obligations.length,
    fullParameters:2*from.fields.length+to.fields.length,
    scopedParameters:program.functions.reduce((n,f)=>n+f.parameters.length,0)}};
}
