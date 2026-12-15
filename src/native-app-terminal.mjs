// A second target for the presentation graph. It uses the same application
// replica and transaction contract as the browser, without an HTTP or DOM layer.
import {createNativeLocalAppSession} from "./native-app-session.mjs";
import {createNativeVectorShape} from "./native-vector.mjs";
import {createNativeAffineShape,createNativeAffineMatrix} from "./native-affine.mjs";
import {createNativeMaterial,hasNativeMaterial} from "./native-material.mjs";
import {createInterface} from "node:readline";
const safe=value=>String(value).replace(/[\u0000-\u001f\u007f-\u009f]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
export function createNativeTerminalSession(app){
  const {contract}=app,session=createNativeLocalAppSession(app);
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  function render(){
    const lines=[safe(contract.presentation.title),"Revision "+session.revision()];
    if(contract.presentation.description)lines.push(safe(contract.presentation.description));
    function visit(node,depth){
      if(node.when!==undefined&&!session.value(node.when))return;
      const prefix="  ".repeat(depth),label=safe(node.label);
      if(node.kind==="repeat"){
        const window=session.collectionWindow(node.id);
        lines.push(prefix+label+(window?" ["+(window.count?window.start+1:0)+"–"+Math.min(window.count,window.start+window.size)+" / "+window.count+"; window "+node.id+" <item-number>]":""));
        for(const instance of session.collectionInstances(node.id))for(const child of instance.children)visit(child,depth+1);
      }else if(node.kind==="grid"||node.kind==="section"||node.kind==="compose"){
        lines.push(prefix+label);
        for(const child of node.children)visit(child,depth+1);
      }else if(node.kind==="scene"){
        lines.push(prefix+label+" ("+node.width+" x "+node.height+")");
        for(const shape of node.children){
          let command=createNativeVectorShape(node,shape,session.value).resolve(),kind=shape.kind;
          const matrix=shape.transform&&(kind==="bezier"||kind==="path")?createNativeAffineMatrix(shape,session.value).current():null;
          if(shape.transform&&!matrix){
            command=createNativeAffineShape(node,shape,session.value).resolve(command);
            if(kind!=="line")kind="polygon";
          }
          if(command.visible){
            const paint=hasNativeMaterial(shape)?createNativeMaterial(node,shape,session.value).current():null;
            const description=paint?.gradient?"gradient "+paint.gradient.coords.join(" ")+" "+paint.gradient.from+" "+paint.gradient.to:shape.color;
            lines.push(prefix+"  "+safe(shape.id)+": "+kind+" "+(kind==="path"?shape.fill+" "+shape.segments.join(" ")+" ":"")+command.coords.join(" ")+ " "+description+(paint?" opacity "+paint.opacity:"")+(matrix?" transform "+matrix.join(" "):""));
          }
        }
      }else if(node.kind==="value")lines.push(prefix+label+": "+safe(Array.isArray(session.value(node.binding))?JSON.stringify(session.value(node.binding)):session.value(node.binding)));
      else if(node.kind==="text")lines.push(prefix+label);
      else if(node.kind==="action"){
        const operation=operations.get(node.operation);
        lines.push(prefix+"["+node.id+"] "+label+" ("+operation.parameters.filter(p=>!Object.hasOwn(node.bound??{},p.name)).map(p=>p.name+":"+p.type).join(", ")+")");
      }
    }
    for(const child of contract.presentation.children)visit(child,0);
    return lines.join("\n");
  }
  return Object.freeze({
    render,
    window(id,start){session.demandWindow(id,start);return render();},
    refresh(){session.refresh();return render();},
    invoke(mode,id,args){
      return session.invoke(mode,id,args).result;
    }
  });
}
export async function runNativeTerminal(app,{input=process.stdin,output=process.stdout}={}){
  const session=createNativeTerminalSession(app),lines=createInterface({input,output,terminal:!!input.isTTY&&!!output.isTTY});
  const print=text=>output.write(text+"\n");
  print(session.render());
  print("Commands: preview <action-id> <JSON arguments>, apply <action-id> <JSON arguments>, window <collection-id> <item-number>, refresh, quit");
  try{
    if(input.isTTY)lines.prompt();
    for await(const line of lines){
      const command=line.trim();
      if(command==="quit")break;
      try{
        if(command==="refresh")print(session.refresh());
        else if(command.startsWith("window ")){
          const target=/^window\s+([A-Za-z_][A-Za-z_0-9]*)\s+([1-9][0-9]*)$/.exec(command);
          if(!target)throw new Error("Expected window <collection-id> <item-number>");
          print(session.window(target[1],Number(target[2])-1));
        }else if(command){
          const match=/^(preview|apply)\s+([A-Za-z_][A-Za-z_0-9]*(?::-?(?:0|[1-9][0-9]*))?)(?:\s+(.+))?$/.exec(command);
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
