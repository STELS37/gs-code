// Browser target for the portable GS presentation graph. Business semantics
// and argument types are supplied by the application contract.
import {createNativeAppReplica} from "/app-client.mjs";
const $=id=>document.getElementById(id);
let contract,replica,busy=false,ready=false;
const targets=new Map();
function node(tag,text,className){
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=String(text);
  if(className)e.className=className;
  return e;
}
async function fetchJSON(path,options={}){
  const response=await fetch(path,{cache:"no-store",...options});
  return {httpStatus:response.status,body:await response.json()};
}
function required(result){
  if(result.httpStatus!==200)throw new Error(result.body.message??"Request failed");
  return result.body;
}
function revisionView(){
  $("revision").textContent="Revision "+replica.revision()+" · "+contract.modelHash.slice(0,12);
}
function updateText(element,value){
  const text=String(value);
  if(element.textContent!==text)element.textContent=text;
}
function updateSlots(updates){
  for(const {id,slot,value} of updates){
    const target=targets.get(id);
    if(slot==="visible")target.root.hidden=!value;
    else if(slot==="value")updateText(target.value,value);
  }
}
function setBusy(value){
  busy=value;
  for(const button of document.querySelectorAll("button[data-mode],#refresh"))
    button.disabled=value||(!ready&&button.id!=="refresh");
  $("presentation").setAttribute("aria-busy",String(value));
}
function report(status,result){
  $("status").textContent=status;
  $("result").textContent=JSON.stringify(result,null,2);
}
function error(e){report("Request failed",{message:String(e?.message??e)});}
async function invoke(mode,operation,controls){
  if(busy||!ready)return;
  setBusy(true);
  try{
    const args=Object.fromEntries(controls.map(({parameter,input})=>[parameter.name,parameter.type==="bool"?input.checked:input.value]));
    const payload=replica.request(operation.name,args,mode);
    const {httpStatus,body}=await fetchJSON("/api/"+mode,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if(httpStatus===200&&mode==="apply"&&body.status==="applied"){
      updateSlots(replica.applyDelta(body));revisionView();
    }
    if(httpStatus===409)ready=false;
    report(httpStatus===409?"State or model changed. Refresh before retrying.":
      httpStatus===422?"Operation rejected; saved state unchanged.":
      httpStatus===200?(mode==="preview"?"Preview only; saved state unchanged.":"Applied successfully."):"Request rejected.",body);
  }catch(e){ready=false;error(e);}finally{setBusy(false);}
}
function operationForm(spec,operation,proven){
  const form=node("form",undefined,"surface operation");
  form.dataset.operation=operation.name;
  form.append(node("h3",spec.label),node("small",proven.has(operation.name)?"Compile-time guarantees proven":"Runtime guarantees checked","proof-label"));
  const controls=operation.parameters.map(parameter=>{
    const label=node("label",parameter.name+" ("+parameter.type+")"),input=node("input");
    input.name=parameter.name;
    if(parameter.type==="bool")input.type="checkbox";
    else if(parameter.type==="int"){input.type="text";input.inputMode="numeric";input.required=true;input.value="0";}
    else{input.type="text";input.value="";}
    label.append(input);form.append(label);return {parameter,input};
  });
  const actions=node("div",undefined,"actions");
  const preview=node("button","Preview","secondary");preview.type="button";preview.dataset.mode="preview";
  preview.addEventListener("click",()=>{if(form.reportValidity())void invoke("preview",operation,controls);});
  const apply=node("button","Apply","primary");apply.type="submit";apply.dataset.mode="apply";
  form.addEventListener("submit",event=>{event.preventDefault();void invoke("apply",operation,controls);});
  actions.append(preview,apply);form.append(actions);return form;
}
function buildPresentation(){
  targets.clear();
  const presentation=contract.presentation;
  document.title=presentation.title;
  $("title").textContent=presentation.title;
  $("description").textContent=presentation.description;
  document.documentElement.style.setProperty("--accent",presentation.accent);
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const proven=new Set(contract.optimization.provenOperations);
  function render(spec,level=2){
    let root,value;
    if(spec.kind==="section"||spec.kind==="grid"){
      root=node("section",undefined,"layout "+spec.kind);
      const heading=node("h"+Math.min(6,level),spec.label);
      heading.id="heading-"+spec.id;root.setAttribute("aria-labelledby",heading.id);
      const content=node("div",undefined,"layout-content");
      if(spec.kind==="grid")content.style.setProperty("--columns",String(spec.columns));
      content.append(...spec.children.map(child=>render(child,level+1)));
      root.append(heading,content);
    }else if(spec.kind==="value"){
      root=node("div",undefined,"surface field");
      const [scope,name]=spec.binding.split(".");
      root.dataset[scope==="state"?"field":"view"]=name;
      value=node("span",replica.value(spec.binding),"value");
      root.append(node("small",spec.label,"value-label"),value);
    }else if(spec.kind==="action"){
      root=operationForm(spec,operations.get(spec.operation),proven);
    }else if(spec.kind==="text"){
      root=node("p",spec.label,"surface note");
    }else throw new Error("Unknown presentation node "+spec.kind);
    root.dataset.node=spec.id;root.dataset.tone=spec.tone;
    if(spec.when!==undefined)root.hidden=!replica.value(spec.when);
    targets.set(spec.id,{root,value});
    return root;
  }
  $("presentation").replaceChildren(...presentation.children.map(spec=>render(spec)));
}
async function refresh(){
  if(busy)return;
  setBusy(true);
  try{
    const [nextContract,next]=await Promise.all([fetchJSON("/api/contract"),fetchJSON("/api/state")]).then(results=>results.map(required));
    if(next.modelHash!==nextContract.modelHash||next.contractHash!==nextContract.contractHash)
      throw new Error("Model changed during refresh");
    const rebuild=contract?.contractHash!==nextContract.contractHash;
    if(rebuild){
      const nextReplica=createNativeAppReplica(nextContract,next);
      contract=nextContract;replica=nextReplica;
      try{buildPresentation();}catch(error){contract=undefined;throw error;}
    }else updateSlots(replica.replace(next));
    ready=true;revisionView();
    report("Application loaded",{contractHash:contract.contractHash,revision:replica.revision()});
  }catch(e){ready=false;error(e);}finally{setBusy(false);}
}
$("refresh").addEventListener("click",()=>void refresh());
void refresh();
