// Execution-only continuation extraction for an observed private sequence.
// The source graph, contracts, semantic identity and public entry ABI remain
// unchanged. This is a conservative fallback for an otherwise rejected owned
// record projection, not permission to retain two physical array versions.
import {validateNativeProgram,nativeFunctionTotal} from './native-language.mjs';
import {shareNativeExpressionRoots,mapNativeExpressionGraph} from './native-expression-graph.mjs';
import {nativeLazyOperators} from './native-semantics.mjs';
import {ownedCaptureDemandIndex,ownedCaptureGuard} from './native-record-buffer.mjs';
const cache=new WeakMap();
const variable=p=>({op:'var',type:p.type,name:p.name});

// Captures and their old-state guards must be bounded and total. A capture
// is admitted only when demanded, or under its exact pre-transition guard.
// A post-state-dependent optional observation cannot be evaluated eagerly.
const cheapOps=new Set(['var','literal','call','if','and','or','not','ints_get','ints_len',
  'add','sub','mul','neg','eq','ne','lt','lte','gt','gte',
  'u32','u32_add','u32_sub','u32_mul','u32_and','u32_or','u32_xor','u32_not','u32_shl','u32_shr','u32_rotl','u32_rotr']);
function cheapScalar(root,byName){
  let budget=64;const pending=[root];
  while(pending.length){
    const node=pending.pop();if(--budget<0||!cheapOps.has(node.op))return false;
    if(node.type==='ints'&&node.op!=='var')return false;
    if(node.op==='call'){
      const fn=byName.get(node.callee);
      if(!fn||fn.requires.length||!['int','bool'].includes(fn.resultType))return false;
      pending.push(fn.body);
    }
    pending.push(...(node.args??[]));
  }
  return true;
}
function cutOf(fn,byName){
  if(fn.resultType!=='ints'||fn.requires.length)return;
  const owner=fn.parameters.find(p=>p.type==='ints');
  if(!owner)return;
  const root=shareNativeExpressionRoots([fn.body])[0],seen=new Set(),pending=[root],candidates=[];
  while(pending.length){
    const node=pending.pop();if(seen.has(node))continue;seen.add(node);
    // Intrinsic read-over-write is already handled by the existing backend.
    // Only ordinary helper observations need this additional ownership cut.
    if(node.op==='call'&&(node.type==='int'||node.type==='bool'))
      for(const arg of node.args)if(arg.type==='ints'&&arg.op!=='var'&&arg!==root)candidates.push(arg);
    for(const arg of node.args??[])pending.push(arg);
  }
  for(const producer of new Set(candidates)){
    let usesOwner=false;
    mapNativeExpressionGraph([producer],node=>{if(node.op==='var'&&node.name===owner.name)usesOwner=true;return node;});
    if(!usesOwner)continue;
    const flags=new Map();
    mapNativeExpressionGraph([root],(node,args)=>{
      const value=node===producer?2:node.op==='var'&&node.name===owner.name?1:(args??[]).reduce((v,n)=>v|n,0);
      flags.set(node,value);return value;
    });
    const captures=[],captured=new Map(),walked=new Set(),work=[root],used=new Set(fn.parameters.map(p=>p.name));
    let valid=true;
    while(work.length){
      const node=work.pop();if(node===producer||walked.has(node))continue;walked.add(node);
      if(flags.get(node)===1&&['int','bool'].includes(node.type)&&(node.args??[]).some(a=>a.type==='ints')){
        if(!cheapScalar(node,byName)){valid=false;break;}
        let name='gs_before_'+captures.length;while(used.has(name))name+='_';used.add(name);
        const parameter={name,type:node.type};captures.push({parameter,expression:node});captured.set(node,variable(parameter));continue;
      }
      if(node.op==='var'&&node.name===owner.name){valid=false;break;}
      work.push(...(node.args??[]));
    }
    if(!valid)continue;
    // A producer must be demanded on every lazy alternative. In particular,
    // observing a version in just one optional branch never hoists its work.
    const required=new Map([[producer,1n],...captures.map((c,i)=>[c.expression,1n<<BigInt(i+1)])]);
    const mandatory=mapNativeExpressionGraph([root],(node,args)=>{
      const own=required.get(node)??0n;
      if(!args?.length)return own;
      const select=nativeLazyOperators[node.op];
      return select?own|args[0]|(args[select[0]]&args[select[1]]):args.reduce((a,b)=>a|b,own);
    })[0];
    if(!(mandatory&1n))continue;
    let demandIndex;
    for(let i=0;i<captures.length;i++){
      if(mandatory&(1n<<BigInt(i+1)))continue;
      demandIndex??=ownedCaptureDemandIndex(root,producer,captured,flags);
      const capture=captures[i],guard=ownedCaptureGuard(root,capture.expression,demandIndex,flags);
      if(!guard||!cheapScalar(guard,byName)){valid=false;break;}
      captures[i]={...capture,guarded:true,expression:{op:'if',type:capture.parameter.type,args:[guard,capture.expression,
        {op:'literal',type:capture.parameter.type,value:capture.parameter.type==='bool'?false:'0'}]}};
    }
    if(!valid)continue;
    const body=mapNativeExpressionGraph([root],(node,args)=>node===producer?variable(owner):captured.has(node)?captured.get(node):args?{...node,args}:node)[0];
    return {owner,producer,body,captures};
  }
}

export function specializeNativeRecordContinuations(input){
  if(cache.has(input))return cache.get(input);
  const declarations=[...input.functions],names=new Set(declarations.map(f=>f.name)),projected=[],cuts=[],byName=new Map(declarations.map(f=>[f.name,f]));
  const total=new Set(input.functions.filter(fn=>fn.resultType==='ints'&&!fn.requires.length&&nativeFunctionTotal(input,fn.name)).map(fn=>fn.name));
  // Work inside individual collection branches; never lift a producer out of
  // a guard that rejects malformed input before the producer is evaluated.
  // Each cut removes an observed producer from its own consumer subtree.
  for(let i=0;i<declarations.length;i++){
    const fn=declarations[i];
    if(!total.has(fn.name)){projected.push(fn);continue;}
    let changed=false;
    const body=mapNativeExpressionGraph(shareNativeExpressionRoots([fn.body]),(node,args)=>{
      const current=args?{...node,args}:node;
      if(current.type!=='ints'||current.op==='var')return current;
      const cut=cutOf({...fn,body:current},byName);
      if(!cut)return current;
      let name='gs_record_continue_'+cuts.length;while(names.has(name))name+='_';names.add(name);
      const helper={name,parameters:[...fn.parameters,...cut.captures.map(c=>c.parameter)],resultType:'ints',requires:[],ensures:[],body:cut.body};
      declarations.push(helper);byName.set(name,helper);
      total.add(name);changed=true;
      const operands=[...fn.parameters.map(p=>p.name===cut.owner.name?cut.producer:variable(p)),...cut.captures.map(c=>c.expression)];
      cuts.push(Object.freeze({functionName:fn.name,continuation:name,owner:cut.owner.name,scalarCaptures:cut.captures.length}));
      return {op:'call',type:'ints',callee:name,args:operands};
    })[0];
    projected.push(changed?{name:fn.name,parameters:fn.parameters,resultType:fn.resultType,requires:fn.requires,ensures:fn.ensures,body}:fn);
  }
  const result=Object.freeze({program:cuts.length?validateNativeProgram({schema:input.schema,functions:projected}):input,cuts:Object.freeze(cuts)});
  cache.set(input,result);return result;
}
