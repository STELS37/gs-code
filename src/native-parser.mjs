// Execute the GS-owned expression grammar with explicit continuations.
// The host supplies lexical facts, cursor operations and typed node allocation.
// No host recursion is needed for groups, operator operands or call arguments.
import {nativeFunctions as kernel} from "../scripts/legacy-archive/generated/native-parser.mjs";
import {nativePrefix,nativeFollowing} from "./native-syntax.mjs";
import {nativePrimitives,iterationPrimitives,invocationSignature,nativeTypeName,nativeChoiceCases,nativeCaseType,nativeFieldType} from "./native-values.mjs";
import {nativeDefaultExpression} from "./native-constructive.mjs";
import {nativeReductionPlans,nativeReductionSeed,nativeReductionBody} from "./native-semantics.mjs";
const reduction=(name,scope,signatures)=>!scope.has(name)&&!signatures.has(name)&&nativeReductionPlans[name];

const atomTable=new Uint8Array(8*8),fixedAtoms=new Int8Array(8).fill(-1);
for(let head=0;head<8;head++){
  for(let paren=0;paren<2;paren++)for(let callable=0;callable<4;callable++)
    atomTable[head*8+paren*4+callable]=Number(kernel.parser_atom(BigInt(head),!!paren,BigInt(callable)));
  const row=atomTable.subarray(head*8,head*8+8);
  if(row.every(a=>a===row[0]))fixedAtoms[head]=row[0];
}
const argumentTable=Array.from({length:2},(_,state)=>Uint8Array.from({length:3},(_,next)=>
  Number(kernel.parser_argument(BigInt(state),BigInt(next)))));
const callPlans=[kernel.parser_call_iteration(),kernel.parser_call_primitive(),kernel.parser_call_direct()].map(values=>{
  const [restriction,target,openFirst,initial,binding,inline=0,trailing=0]=values.map(Number);
  return Object.freeze({restriction,target,openFirst:!!openFirst,initial,binding,inline:!!inline,trailing:!!trailing});
});
const [groupBinding,groupClose,...groupSteps]=kernel.parser_group().map(Number);
const group=Object.freeze({right:groupBinding,delimiter:String.fromCharCode(groupClose),
  construction:Object.freeze({initial:0,finish:false,origin:false,steps:Object.freeze(groupSteps)})});
const maximumBinding=Math.max(groupBinding,...Object.values(nativePrefix).map(r=>r.right),
  ...Object.values(nativeFollowing).map(r=>Math.max(r.left,r.right)),...callPlans.map(p=>p.binding));
const tails=Array.from({length:2},(_,finished)=>Array.from({length:maximumBinding+1},(_,minimum)=>{
  const rules=Object.create(null);
  for(const [token,rule] of Object.entries(nativeFollowing))
    if(kernel.parser_continue(!!finished,kernel.parser_follow(BigInt(minimum),BigInt(rule.left))))rules[token]=rule;
  return Object.freeze(rules);
}));
const heads=Object.assign(Object.create(null),{"(":1,int:5,true:6,false:6});
for(const token of Object.keys(nativePrefix))heads[token]=2;
Object.freeze(heads);
function atom(s,peek,scope,signatures){
  let head=s==="let"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(peek())&&peek(1)==="="?7:heads[s];
  if(head===undefined){
    const c=s.charCodeAt(0);
    head=c>=48&&c<=57?3:c===34?4:0;
  }
  const fixed=fixedAtoms[head];
  if(fixed>=0)return fixed;
  const paren=peek()==="(";
  let callable=0;
  if(paren&&head===0){
    const shadowed=(s==="map"||s==="filter")&&(scope.has(s)||signatures.has(s));
    callable=shadowed?3:Object.hasOwn(iterationPrimitives,s)||reduction(s,scope,signatures)?1:Object.hasOwn(nativePrimitives,s)||s==="match"&&!scope.has(s)&&!signatures.has(s)?2:
      /^[A-Za-z_][A-Za-z_0-9]*$/.test(s)?3:0;
  }
  return atomTable[head*8+(paren?4:0)+callable];
}
function startProduction(f,rule,left,operatorPos){
  f.rule=rule;
  const continuing=rule.chain&&f.chainRight!==undefined;
  f.chainPrefix=continuing?left:undefined;
  f.args=rule.construction.initial?[continuing?f.chainRight:left]:[];
  f.chainRight=undefined;
  f.operatorPos=operatorPos;f.pc=0;
}
export function createNativeExpressionParser({peek,take,match,need,ident,type,peekPosition,signatures,variableName,
  checked,checkedInvocation,int,bool,text,fail,noteBinding,inlineStep,deferReturns=false,bindingTrace}){
  // Frames belong to this source cursor and are recycled at each depth.
  // Returned nodes are owned by the semantic tree, not retained by the pool.
  const frames=[];let parameterSerial=0;
  const cloneScope=scope=>{
    const next=scope.cloneObservedScope?scope.cloneObservedScope():new Map(scope);
    return bindingTrace?bindingTrace.clone(scope,next):next;
  };
  function enter(level,minimum,scope){
    const f=frames[level]??(frames[level]={minimum:0,tail:null,origin:undefined,left:undefined,
      rule:null,call:null,args:null,operatorPos:0,pc:0,state:0,op:null,callee:null,signature:null});
    f.minimum=minimum;f.tail=tails[0][minimum];f.origin=undefined;f.scope=scope;f.binding=null;
    f.chainRight=undefined;f.chainPrefix=undefined;f.inline=undefined;f.trailing=undefined;f.reduction=undefined;f.choiceMatch=undefined;f.memberPositions=undefined;
    return f;
  }
  function clearProduction(f){
    f.rule=null;f.call=null;f.args=null;f.op=null;f.callee=null;f.signature=null;f.binding=null;f.inline=undefined;f.trailing=undefined;f.reduction=undefined;f.choiceMatch=undefined;f.memberPositions=undefined;
  }
  function readInline(f,env,expected){
    if(!inlineStep)fail("inline iteration step requires a function declaration context",f.operatorPos);
    take();need("(");
    const scope=cloneScope(env),parameters=[],names=new Set();
    if(peek()!==")")do{
      const pos=peekPosition(),name=ident(),index=parameters.length;
      const t=match(":")?type():expected?.[index];
      if(!t)fail("expected inline parameter type",peekPosition());
      if(expected&&t!==expected[index])fail("inline parameter type differs from operand type",peekPosition());
      if(names.has(name))fail("duplicate inline parameter "+name,f.operatorPos);
      names.add(name);
      // Temporary lexical identities prevent capture of an outer variable
      // referenced through an alias with the same user-visible name.
      const variable={op:"var",name:"$inline_"+parameterSerial++,type:t};
      parameters.push(variable);scope.set(name,variable);bindingTrace?.declare(scope,name,pos,"inline",t);
    }while(match(","));
    need(")");need("=>");
    if(expected)while(parameters.length<expected.length){
      // Omitted trailing parameters occupy their original ABI slots, but
      // introduce no lexical bindings. Names and types remain canonical.
      parameters.push({op:"var",name:"$inline_"+parameterSerial++,type:expected[parameters.length]});
    }
    return {scope,parameters,body:undefined,pending:true,trailing:expected!==undefined};
  }
  function beginCall(f,mode,token,env,allowCalls){
    const plan=callPlans[mode-7];
    if(plan.restriction&&!allowCalls)
      fail(plan.restriction===1?"iteration in contracts is not implemented in this fragment":
        "function calls in contracts are not implemented in this fragment",token.pos);
    if(plan.openFirst)need("(");
    const form=plan.trailing&&reduction(token.s,env,signatures);
    if(form){
      f.call=plan;f.op=token.s;f.args=[];f.state=0;f.operatorPos=token.pos;
      f.trailing={};f.reduction=form;return;
    }
    if(plan.inline&&peek()==="fn"){
      f.call=plan;f.op=token.s;f.args=[];f.state=plan.initial;f.operatorPos=token.pos;
      f.inline=readInline(f,env);return;
    }
    // A bare, unshadowed callable in the first slot retains the original
    // named-step grammar. An actual operand opens the input-first form.
    // Its final inline step obtains its types from the parsed operands.
    if(plan.trailing){
      const first=peek(),named=/^[A-Za-z_][A-Za-z_0-9]*$/.test(first)&&
        first!=="true"&&first!=="false"&&peek(1)===","&&!env.has(first);
      if(!named){
        f.call=plan;f.op=token.s;f.args=[];f.state=0;f.operatorPos=token.pos;
        f.trailing={shadowed:env.has(first)&&peek(1)===","?first:undefined};return;
      }
    }
    let callee,signature;
    if(plan.target){
      callee=plan.target===2?ident():token.s;
      if(env.has(callee))fail("parameter is not callable "+callee,token.pos);
      signature=signatures.get(callee);
      if(!signature)fail("unknown function "+callee,token.pos);
    }
    if(!plan.openFirst)need("(");
    f.call=plan;f.op=plan.target===1?"call":token.s;f.callee=callee;f.signature=signature;
    f.args=[];f.state=plan.initial;f.operatorPos=token.pos;
    if(f.op==="seq"||f.op==="variant"){f.args.push(text(type()));f.state=1;}
    if(f.op==="match")f.choiceMatch=[];
    if(bindingTrace&&f.op==="record")f.memberPositions=[];
  }
  function reductionArgs(form,args){
    return args.length?[args[0],nativeReductionSeed(form),...args.slice(1)]:[];
  }
  function finishReduction(f,locals,value,args){
    const form=f.reduction,pos=f.operatorPos,seed=nativeReductionSeed(form);
    if(value.type!==nativeTypeName(form.projectionType))
      fail("projection type differs from "+f.op+" result contract",pos);
    const a={op:"var",name:"$inline_"+parameterSerial++,type:seed.type};
    const node=(op,...args)=>checked(op,args,pos);
    const body=nativeReductionBody(form,a,locals[0],value,node,locals[1]);
    return inlineStep("fold",[a,...locals],body,reductionArgs(form,args),pos);
  }
  return function expr(env,min=0,depth=0,allowCalls=false,paused){
    let level=paused?.level??0,current=paused?.current??enter(0,min,env);
    for(;;){
      if(current.origin===undefined){
        // Preserve the existing source-depth contract independently of the
        // native tree-depth check; parentheses do not add semantic nodes.
        if(depth+level>384)fail("source expression nesting exceeds 384",peekPosition());
        const token=take(),s=token.s;
        current.origin=token.pos;
        const mode=atom(s,peek,current.scope,signatures);
        switch(mode){
          case 1:startProduction(current,group,undefined,token.pos);break;
          case 2:startProduction(current,nativePrefix[s],undefined,token.pos);break;
          case 3:current.left=int(s);break;
          case 4:current.left=text(token.value);break;
          case 5:{
            need("(");const negative=match("-"),digits=take();
            if(!/^\d+$/.test(digits.s))fail("expected integer literal",digits.pos);
            need(")");current.left=int((negative?"-":"")+digits.s);break;
          }
          case 6:current.left=bool(s==="true");break;
          case 7:case 8:case 9:beginCall(current,mode,token,current.scope,allowCalls);break;
          case 10:
            noteBinding?.();
            current.binding={pos:peekPosition(),name:ident(),scope:cloneScope(current.scope),body:false};need("=");current.args=[];break;
          default:
            if(current.scope.has(s)){
              const value=current.scope.get(s);
              bindingTrace?.use(current.scope,s,token.pos);
              current.left=typeof value==="string"?{op:"var",type:value,name:variableName?variableName(s):s}:value;
            }
            else if(s.includes(".")){
              // Qualified bindings (row.x, before.result) retain precedence.
              // A longer qualified spelling projects static record fields
              // from the longest admitted binding in the current scope.
              const parts=s.split(".");let count=parts.length-1;
              while(count>0&&!current.scope.has(parts.slice(0,count).join(".")))count--;
              if(!count)fail("unknown expression or variable "+JSON.stringify(s),token.pos);
              const name=parts.slice(0,count).join("."),value=current.scope.get(name);
              bindingTrace?.use(current.scope,name,token.pos);
              let result=typeof value==="string"?{op:"var",type:value,name:variableName?variableName(name):name}:value;
              let offset=token.pos+name.length+1;
              for(const field of parts.slice(count)){
                const ownerType=result.type;
                result=checked("field",[result,text(field)],token.pos);
                bindingTrace?.member?.(ownerType,field,"record-field",result.type,offset);
                offset+=field.length+1;
              }
              current.left=result;
            }
            else fail("unknown expression or variable "+JSON.stringify(s),token.pos);
        }
      }
      if(current.call||current.rule||current.binding){
        let binding,scope=current.scope;
        if(current.binding){
          const definition=current.binding;scope=definition.scope;
          if(!current.args.length)binding=groupBinding;
          else if(!definition.body){
            const value=current.args.pop();definition.scope.set(definition.name,value);
            bindingTrace?.declare(definition.scope,definition.name,definition.pos,"let",value.type);
            if(match(",")){definition.pos=peekPosition();definition.name=ident();need("=");}
            else {need("in");definition.body=true;}
            binding=groupBinding;
          }else{
            current.left=current.args[0];current.tail=tails[1][current.minimum];
          }
        }else if(current.call){
          const inline=current.inline;
          if(inline?.pending){
            inline.pending=false;binding=current.call.binding;scope=inline.scope;
          }else if(inline?.trailing){
            const body=current.args.pop();need(")");
            current.left=current.reduction?finishReduction(current,inline.parameters,body,current.args):
              inlineStep(current.op,inline.parameters,body,current.args,current.operatorPos);
          }else{
            if(inline&&!inline.body)inline.body=current.args.pop();
            const next=peek(),action=argumentTable[current.state][next===")"?1:next===","?2:0];
            if(action){
              if(action===2)need(",");
              current.state=1;binding=current.call.binding;
              if(current.op==="record"){
                const pos=peekPosition(),label=ident(true);need(":");current.args.push(text(label));
                current.memberPositions?.push({name:label,pos});
              }
              if(current.choiceMatch&&current.args.length){
                const subject=current.args[0],posTag=peekPosition(),tag=ident(true),payload=nativeCaseType(subject.type,tag);
                if(!payload||current.choiceMatch.includes(tag))fail("invalid or duplicate match case "+tag,current.operatorPos);
                bindingTrace?.member?.(subject.type,tag,"choice-case",payload,posTag);
                need("(");const pos=peekPosition(),name=ident();need(")");need(":");
                current.choiceMatch.push(tag);scope=cloneScope(current.scope);
                scope.set(name,checked("case_get",[subject,text(tag),nativeDefaultExpression(payload)],current.operatorPos));
                bindingTrace?.declare(scope,name,pos,"case",payload);
                noteBinding?.();
              }
              if(current.trailing&&peek()==="fn"){
                const form=current.reduction,shape=form?invocationSignature("fold",reductionArgs(form,current.args)):
                  invocationSignature(current.op,current.args);
                if(!shape)fail("inline iteration operands do not match "+current.op,current.operatorPos);
                const step=current.inline=readInline(current,current.scope,form?shape.parameters.slice(1):shape.parameters);
                step.pending=false;scope=step.scope;
              }
            }else{
              // During return inference, keep the exact operand and cursor
              // continuations while a forward signature is being resolved.
              // Ordinary typed parsing never suspends here.
              if(current.signature&&current.signature.resultType===undefined){
                if(!deferReturns)fail("unresolved result type of "+current.callee,current.operatorPos);
                return {dependency:current.callee,resume:()=>expr(env,min,depth,allowCalls,{level,current})};
              }
              need(")");
              if(current.trailing)fail(current.trailing.shadowed?"parameter is not callable "+current.trailing.shadowed:
                "expected trailing inline step for "+current.op,current.operatorPos);
              if(current.choiceMatch){
                const [subject,...branches]=current.args,cases=nativeChoiceCases(subject?.type),tags=current.choiceMatch;
                if(!cases||tags.length!==cases.length||branches.some(b=>b.type!==branches[0].type))
                  fail("match must cover every case with one result type",current.operatorPos);
                // A case binding is a typed projection in the original DAG.
                // Only the selected branch executes. Even a one-case match
                // admits the subject before entering its branch.
                const body=tag=>branches[tags.indexOf(tag)],test=tag=>checked("is_case",[subject,text(tag)],current.operatorPos);
                let result=body(cases.at(-1).name);
                if(cases.length===1)result=checked("if",[test(cases[0].name),result,result],current.operatorPos);
                else for(let i=cases.length-2;i>=0;i--)result=checked("if",[test(cases[i].name),body(cases[i].name),result],current.operatorPos);
                current.left=result;
              }else current.left=inline?inlineStep(current.op,inline.parameters,inline.body,current.args,current.operatorPos):
                current.signature?checkedInvocation(current.op,current.callee,current.args,current.signature,current.operatorPos):
                checked(current.op,current.args,current.operatorPos);
              if(current.memberPositions){
                const ownerType=current.left.type;
                for(const {name,pos} of current.memberPositions)bindingTrace.member?.(ownerType,name,"record-field",nativeFieldType(ownerType,name),pos);
              }
            }
          }
        }else{
          const rule=current.rule,plan=rule.construction;
          while(current.pc<plan.steps.length){
            const step=plan.steps[current.pc++];
            if(step===1){binding=rule.right;break;}
            if(step===2)need(rule.delimiter);
            else fail("unknown native construction instruction",current.operatorPos);
          }
          if(binding===undefined){
            current.left=rule.op===undefined?current.args[0]:
              checked(rule.op,current.args,plan.origin?current.origin:current.operatorPos);
            if(rule.chain){
              if(current.chainPrefix!==undefined)
                current.left=checked("and",[current.chainPrefix,current.left],current.operatorPos);
              current.chainRight=current.args[1];
            }
            current.chainPrefix=undefined;
            if(plan.finish)current.tail=tails[1][current.minimum];
          }
        }
        if(binding!==undefined){
          current=enter(++level,binding,scope);continue;
        }
        clearProduction(current);
      }
      const rule=current.tail[peek()];
      if(rule){
        startProduction(current,rule,current.left,take().pos);
        continue;
      }
      const value=current.left;
      current.left=undefined;current.scope=undefined;current.chainRight=undefined;current.chainPrefix=undefined;
      if(!level)return value;
      current=frames[--level];current.args.push(value);
    }
  };
}
