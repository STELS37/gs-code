// Generic UI: no application-specific names, constraints or calculations.
const $=id=>document.getElementById(id);
let contract,snapshot,busy=false;
const fieldNodes=new Map(),viewNodes=new Map();
function node(tag,text){
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=String(text);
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
  $("revision").textContent="Revision "+snapshot.revision+" · "+contract.modelHash.slice(0,12);
}
function renderValues(target,definitions,values,nodes,kind,rebuild){
  if(rebuild){
    nodes.clear();
    $(target).replaceChildren(...definitions.map(field=>{
      const box=node("div");box.className="field";box.dataset[kind]=field.name;
      const value=node("span",values[field.name]);
      nodes.set(field.name,value);
      box.append(node("small",field.name+" · "+field.type),value);
      return box;
    }));
  }else for(const [name,value] of Object.entries(values)){
    const element=nodes.get(name),text=String(value);
    if(element.textContent!==text)element.textContent=text;
  }
}
function stateView(rebuild){
  revisionView();
  $("derived").hidden=!contract.views.length;
  renderValues("state",contract.fields,snapshot.state,fieldNodes,"field",rebuild);
  renderValues("views",contract.views,snapshot.views??{},viewNodes,"view",rebuild);
}
function applyDelta(body){
  if(body.contractHash!==contract.contractHash||body.modelHash!==contract.modelHash||
     body.baseRevision!==snapshot.revision||body.baseStateHash!==snapshot.stateHash||
     body.revision!==snapshot.revision+1||typeof body.stateHash!=="string")
    throw new Error("Delta does not match the current application snapshot");
  const state=body.delta?.state,views=body.delta?.views;
  const validate=(patch,nodes)=>{
    if(!patch||typeof patch!=="object"||Array.isArray(patch)||Object.keys(patch).some(name=>!nodes.has(name)))
      throw new Error("Delta contains an unknown field or view");
  };
  validate(state,fieldNodes);validate(views,viewNodes);
  // The base identity and both sets of keys are checked before any DOM mutation.
  for(const [name,value] of Object.entries(state)){
    snapshot.state[name]=value;
    const element=fieldNodes.get(name),text=String(value);
    if(element.textContent!==text)element.textContent=text;
  }
  for(const [name,value] of Object.entries(views)){
    snapshot.views[name]=value;
    const element=viewNodes.get(name),text=String(value);
    if(element.textContent!==text)element.textContent=text;
  }
  snapshot.revision=body.revision;snapshot.stateHash=body.stateHash;
  revisionView();
}
function setBusy(value){
  busy=value;
  for(const button of document.querySelectorAll("button"))
    button.disabled=value||(!snapshot&&button.id!=="refresh");
}
function report(status,result){
  $("status").textContent=status;
  $("result").textContent=JSON.stringify(result,null,2);
}
function error(e){report("Request failed",{message:String(e?.message??e)});}
async function invoke(mode,operation,controls){
  if(busy||!snapshot)return;
  setBusy(true);
  try{
    const args=Object.fromEntries(controls.map(({parameter,input})=>[parameter.name,parameter.type==="bool"?input.checked:input.value]));
    const payload={contractHash:contract.contractHash,expectedRevision:snapshot.revision,
      expectedStateHash:snapshot.stateHash,operation:operation.name,arguments:args,
      ...(mode==="apply"?{response:"delta"}:{})};
    const {httpStatus,body}=await fetchJSON("/api/"+mode,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if(httpStatus===200&&mode==="apply"&&body.status==="applied"){
      applyDelta(body);
    }
    if(httpStatus===409)snapshot=null;
    report(httpStatus===409?"State or model changed. Refresh before retrying.":
      httpStatus===422?"Operation rejected; saved state unchanged.":
      httpStatus===200?(mode==="preview"?"Preview only; saved state unchanged.":"Applied successfully."):"Request rejected.",body);
  }catch(e){snapshot=null;error(e);}finally{setBusy(false);}
}
function operationView(){
  const proven=new Set(contract.optimization.provenOperations);
  $("operations").replaceChildren(...contract.operations.map(operation=>{
    const form=node("form");form.dataset.operation=operation.name;
    form.append(node("h3",operation.name),node("small",proven.has(operation.name)?"Compile-time guarantees proven":"Runtime guarantees checked"));
    const controls=operation.parameters.map(parameter=>{
      const label=node("label",parameter.name+" ("+parameter.type+")"),input=node("input");
      input.name=parameter.name;
      if(parameter.type==="bool")input.type="checkbox";
      else if(parameter.type==="int"){input.type="text";input.inputMode="numeric";input.required=true;input.value="0";}
      else{input.type="text";input.value="";}
      label.append(input);form.append(label);return {parameter,input};
    });
    const actions=node("div");actions.className="actions";
    const preview=node("button","Preview");preview.type="button";preview.dataset.mode="preview";
    preview.addEventListener("click",()=>{if(form.reportValidity())void invoke("preview",operation,controls);});
    const apply=node("button","Apply");apply.type="submit";apply.dataset.mode="apply";
    form.addEventListener("submit",event=>{event.preventDefault();void invoke("apply",operation,controls);});
    actions.append(preview,apply);form.append(actions);return form;
  }));
}
async function refresh(){
  if(busy)return;
  setBusy(true);
  try{
    const [nextContract,next]=await Promise.all([fetchJSON("/api/contract"),fetchJSON("/api/state")]).then(results=>results.map(required));
    if(next.modelHash!==nextContract.modelHash||next.contractHash!==nextContract.contractHash)
      throw new Error("Model changed during refresh");
    const rebuild=contract?.contractHash!==nextContract.contractHash;
    contract=nextContract;snapshot={...next,views:next.views??{}};
    stateView(rebuild);if(rebuild)operationView();
    report("Application loaded",{contractHash:contract.contractHash,revision:snapshot.revision});
  }catch(e){snapshot=null;error(e);}finally{setBusy(false);}
}
$("refresh").addEventListener("click",()=>void refresh());
void refresh();
