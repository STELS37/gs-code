// Source-coordinate declaration projection. Type construction and complete
// expression semantics still belong to the canonical validator. The index
// preserves the original source spans for every header and clause.
import {nativeFunctions as gs} from "./generated/native-module-index.mjs";
import {nativeExpressionTokenBuffer,nativeExpressionWorkspace,readNativeFrontendOutput,
  parseNativeExpressionWindow} from "./native-parser-graph.mjs";

const fail=m=>{throw new Error("GS module index: "+m);};
const clauseKinds=Object.freeze({13:"requires",14:"ensures",15:"body"});
export function decodeNativeModuleIndex(source,tokenBuffer,workspace,{compact=false}={}){
  const n=Number(tokenBuffer[1]),status=Number(workspace[0]),count=Number(workspace[3]),total=Number(workspace[5]);
  if(Number(tokenBuffer[0])!==1)fail("lexical diagnostic at offset "+tokenBuffer[4]);
  if(status!==1)fail("declaration diagnostic at token "+Number(workspace[6]));
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(count)||count<0||count>2*n||
    !Number.isSafeInteger(total)||total<0||total>count||Number(workspace[1])!==n||
    tokenBuffer.length<8+7*(n+1)||(compact?workspace.length!==8+5*count:
      workspace.length<Number(gs.dm_capacity(BigInt(n)))))fail("invalid index geometry");
  const declarations=[],byId=new Map();
  function spelling(i){
    if(!Number.isInteger(i)||i<0||i>=n)fail("invalid token coordinate");
    const at=8+7*i,start=Number(tokenBuffer[at+5]),end=Number(tokenBuffer[at+6]);
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>source.length)fail("invalid token span");
    return source.slice(start,end);
  }
  function range(a,b){
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<=a||b>n)fail("invalid declaration range");
    const start=Number(tokenBuffer[8+7*a+5]),end=Number(tokenBuffer[8+7*(b-1)+6]);
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>source.length)fail("invalid source range");
    return {start:a,end:b,sourceStart:start,sourceEnd:end};
  }
  let previous=-1;
  for(let id=1;id<=count;id++){
    const at=compact?8+5*(id-1):Number(gs.pg_address(BigInt(n),BigInt(id)));
    const [kind,token,a,b,c]=Array.from(workspace.slice(at,at+5),Number);
    if(kind===10){
      if(token!==previous+1||spelling(token)!=="fn"||a!==token+1||spelling(token+2)!=="("||
        !Number.isInteger(b)||b<=token+2||b>c||spelling(c)!==";")fail("invalid declaration header");
      const row={id,name:spelling(a),nameToken:a,start:token,signatureEnd:b,end:c+1,parameters:[],clauses:[]};
      declarations.push(row);byId.set(id,row);previous=c;
    }else{
      const owner=byId.get(c);
      if(!owner||owner!==declarations.at(-1)||token<owner.start||a<=token||b>owner.end-1)fail("invalid declaration owner");
      const span=range(a,b);
      if(kind===11){
        if(b>=owner.signatureEnd||a!==token+2||spelling(token+1)!==":")fail("invalid parameter range");
        owner.parameters.push({name:spelling(token),nameToken:token,type:span});
      }else if(kind===12){
        if(owner.resultType||spelling(token)!=="->"||a!==token+1||b!==owner.signatureEnd)fail("invalid result range");
        owner.resultType=span;
      }else if(Object.hasOwn(clauseKinds,kind)){
        const expected=kind===15?"=":clauseKinds[kind];
        if(token<owner.signatureEnd||spelling(token)!==expected||a!==token+1)fail("invalid clause range");
        if(owner.clauses.length&&token!==owner.clauses.at(-1).end)fail("noncontiguous clauses");
        owner.clauses.push({kind:clauseKinds[kind],token,...span});
      }else fail("unknown record kind "+kind);
    }
  }
  if(declarations.length!==total||previous!==n-1||Number(workspace[4])!==(total?1:0))fail("incomplete declaration inventory");
  for(const row of declarations){
    if(row.clauses.length){
      if(row.clauses[0].token!==row.signatureEnd||row.clauses.at(-1).end!==row.end-1)fail("incomplete clauses");
    }else if(row.signatureEnd!==row.end-1)fail("incomplete signature");
  }
  return {declarations,tokenCount:n,recordCount:count};
}
export function indexNativeModule(source,tokenBuffer=nativeExpressionTokenBuffer(source)){
  const units=Array.from({length:source.length},(_,i)=>BigInt(source.charCodeAt(i)));
  const work=nativeExpressionWorkspace(tokenBuffer).map(BigInt);
  const result=gs.dm_index(work,tokenBuffer.map(BigInt),units);
  return decodeNativeModuleIndex(source,tokenBuffer,result);
}
export function decodeNativeModuleOutput(source,bytes){
  const {tokenBuffer,workspace,symbols,symbolNodes,lookup}=readNativeFrontendOutput(source,bytes,{mode:"module"});
  const index=decodeNativeModuleIndex(source,tokenBuffer,workspace,{compact:true});
  if(lookup[0]===2)fail("duplicate or invalid declaration name at token "+lookup[7]);
  if(lookup[2]!==index.declarations.length)fail("incomplete declaration lookup");
  return {...index,tokenBuffer,symbols,symbolNodes};
}
export function parseNativeIndexedClause(source,tokenBuffer,clause){
  return parseNativeExpressionWindow(source,tokenBuffer,clause.start,clause.end);
}
