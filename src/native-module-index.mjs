// Source-coordinate declaration projection. Type construction and complete
// expression semantics still belong to the canonical validator. The index
// preserves the original source spans for every header and clause.
import {nativeFunctions as gs} from "../scripts/legacy-archive/generated/native-module-index.mjs";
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
function indexNativeModuleLinear(source,tokenBuffer){
  const n=Number(tokenBuffer[1]);
  if(Number(tokenBuffer[0])!==1)fail("lexical diagnostic at offset "+tokenBuffer[4]);
  if(!Number.isSafeInteger(n)||n<0||tokenBuffer.length<8+7*(n+1))fail("invalid index geometry");
  const tokStart=i=>Number(tokenBuffer[8+7*i+5]);
  const tokEnd=i=>Number(tokenBuffer[8+7*i+6]);
  const spelling=i=>{
    const s=tokStart(i),e=tokEnd(i);
    if(!Number.isInteger(s)||!Number.isInteger(e)||s<0||e<=s||e>source.length)fail("invalid token span");
    return source.slice(s,e);
  };
  const range=(a,b)=>({start:a,end:b,sourceStart:tokStart(a),sourceEnd:tokEnd(b-1)});
  const declarations=[];
  let recordCount=0,i=0;
  while(i<n){
    if(spelling(i)!=="fn")return null;
    const fnTok=i,nameTok=i+1;
    if(nameTok+1>=n||spelling(nameTok+1)!=="(")return null;
    const id=++recordCount;
    const row={id,name:spelling(nameTok),nameToken:nameTok,start:fnTok,signatureEnd:-1,end:-1,parameters:[],clauses:[]};
    let j=nameTok+2,paren=1;
    while(j<n&&paren>0){
      const sp=spelling(j);
      if(sp==="(")paren++;
      else if(sp===")")paren--;
      if(paren>0)j++;
    }
    if(paren!==0||j>=n)return null;
    const closeParen=j;
    let p=nameTok+2;
    while(p<closeParen){
      if(spelling(p)===","){p++;continue;}
      if(p+2>=closeParen||spelling(p+1)!==":")return null;
      const pNameTok=p,tStart=p+2;
      let tEnd=tStart,d=0;
      while(tEnd<closeParen){
        const sp=spelling(tEnd);
        if(sp==="("||sp==="{"||sp==="[")d++;
        else if(sp===")"||sp==="}"||sp==="]")d--;
        else if(d===0&&sp===",")break;
        tEnd++;
      }
      if(tEnd<=tStart)return null;
      recordCount++;
      row.parameters.push({name:spelling(pNameTok),nameToken:pNameTok,type:range(tStart,tEnd)});
      p=tEnd<closeParen&&spelling(tEnd)===","?tEnd+1:tEnd;
    }
    j=closeParen+1;
    if(j<n&&spelling(j)==="->"){
      const arrowTok=j,rStart=j+1;
      let rEnd=rStart,d=0;
      while(rEnd<n){
        const sp=spelling(rEnd);
        if(sp==="("||sp==="{"||sp==="[")d++;
        else if(sp===")"||sp==="}"||sp==="]")d--;
        else if(d===0&&(sp==="requires"||sp==="ensures"||sp==="="||sp===";"))break;
        rEnd++;
      }
      if(rEnd<=rStart)return null;
      recordCount++;
      row.resultType=range(rStart,rEnd);
      j=rEnd;
    }
    row.signatureEnd=j;
    while(j<n&&spelling(j)!==";"){
      const kw=spelling(j);
      const kind=kw==="requires"?"requires":kw==="ensures"?"ensures":kw==="="?"body":null;
      if(!kind)return null;
      const cTok=j,cStart=j+1;
      let cEnd=cStart,d=0;
      while(cEnd<n){
        const sp=spelling(cEnd);
        if(sp==="("||sp==="{"||sp==="[")d++;
        else if(sp===")"||sp==="}"||sp==="]")d--;
        else if(d===0&&(sp===";"||(kind!=="body"&&(sp==="requires"||sp==="ensures"||sp==="="))))break;
        cEnd++;
      }
      if(cEnd<=cStart)return null;
      recordCount++;
      row.clauses.push({kind,token:cTok,...range(cStart,cEnd)});
      j=cEnd;
    }
    if(j>=n||spelling(j)!==";")return null;
    row.end=j+1;
    declarations.push(row);
    i=j+1;
  }
  return {declarations,tokenCount:n,recordCount};
}
export function indexNativeModule(source,tokenBuffer=nativeExpressionTokenBuffer(source)){
  const n=Number(tokenBuffer[1]);
  if(Number(tokenBuffer[0])===1&&Number.isSafeInteger(n)&&n>128){
    const fast=indexNativeModuleLinear(source,tokenBuffer);
    if(fast)return fast;
  }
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
