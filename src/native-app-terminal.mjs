// A second target for the presentation graph. It uses the same application
// replica and transaction contract as the browser, without an HTTP or DOM layer.
import {createNativeAppReplica} from "./native-app-client.mjs";
import {createInterface} from "node:readline";
const safe=value=>String(value).replace(/[\u0000-\u001f\u007f-\u009f]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
export function createNativeTerminalSession(app){
  const {contract}=app,replica=createNativeAppReplica(contract,app.snapshot());
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  function render(){
    const lines=[safe(contract.presentation.title),"Revision "+replica.revision()];
    if(contract.presentation.description)lines.push(safe(contract.presentation.description));
    const actions=new Map();
    function visit(node,depth){
      if(node.when!==undefined&&!replica.value(node.when))return;
      const prefix="  ".repeat(depth),label=safe(node.label);
      if(node.kind==="grid"||node.kind==="section"){
        lines.push(prefix+label);
        for(const child of node.children)visit(child,depth+1);
      }else if(node.kind==="value")lines.push(prefix+label+": "+safe(replica.value(node.binding)));
      else if(node.kind==="text")lines.push(prefix+label);
      else if(node.kind==="action"){
        const operation=operations.get(node.operation);
        actions.set(node.id,operation);
        lines.push(prefix+"["+node.id+"] "+label+" ("+operation.parameters.map(p=>p.name+":"+p.type).join(", ")+")");
      }
    }
    for(const child of contract.presentation.children)visit(child,0);
    return {text:lines.join("\n"),actions};
  }
  return Object.freeze({
    render:()=>render().text,
    refresh(){replica.replace(app.snapshot());return render().text;},
    invoke(mode,id,args){
      if(!["preview","apply"].includes(mode))throw new Error("Unknown terminal operation mode");
      const operation=render().actions.get(id);
      if(!operation)throw new Error("Unknown or currently hidden action "+safe(id));
      const result=app.invoke(mode,replica.request(operation.name,args,mode));
      if(mode==="apply"&&result.status==="applied")replica.applyDelta(result);
      return result;
    }
  });
}
export async function runNativeTerminal(app,{input=process.stdin,output=process.stdout}={}){
  const session=createNativeTerminalSession(app),lines=createInterface({input,output,terminal:!!input.isTTY&&!!output.isTTY});
  const print=text=>output.write(text+"\n");
  print(session.render());
  print("Commands: preview <action-id> <JSON arguments>, apply <action-id> <JSON arguments>, refresh, quit");
  try{
    if(input.isTTY)lines.prompt();
    for await(const line of lines){
      const command=line.trim();
      if(command==="quit")break;
      try{
        if(command==="refresh")print(session.refresh());
        else if(command){
          const match=/^(preview|apply)\s+([A-Za-z_][A-Za-z_0-9]*)(?:\s+(.+))?$/.exec(command);
          if(!match)throw new Error("Unknown command");
          const result=session.invoke(match[1],match[2],JSON.parse(match[3]??"{}"));
          print(JSON.stringify(result));
          if(match[1]==="apply"&&result.status==="applied")print(session.render());
        }
      }catch(error){print("Request failed: "+safe(error.message));}
      if(input.isTTY)lines.prompt();
    }
  }finally{lines.close();}
}
