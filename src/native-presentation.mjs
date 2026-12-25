// Portable, typed presentation projection of the existing application model.
// The contract contains no platform widget, DOM reference or duplicated
// transition logic. Renderers may implement the same semantic tree.
import {hashObject} from "./snapshot.mjs";
import {gridDefaults,layoutKernelHash} from "./native-layout.mjs";
import {compileNativeComposition} from "./native-visual-composition.mjs";
import {vectorCoordinateKeys,vectorKinds,vectorKernelHash} from "./native-vector.mjs";
import {semanticHash as curveKernelHash} from "../scripts/legacy-archive/generated/native-curve.mjs";
import {semanticHash as pathKernelHash} from "../scripts/legacy-archive/generated/native-path.mjs";
import {pathFillRules} from "./native-path.mjs";
import {motionEasings,motionKernelHash} from "./native-motion.mjs";
import {affineSlots,affineKernelHash} from "./native-affine.mjs";
import {gradientSlots,materialKernelHash,rgbColor} from "./native-material.mjs";
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const own=(x,k)=>Object.hasOwn(x,k);
const name=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const fail=m=>{throw new Error("GS presentation "+m);};
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
function shape(x,required,optional=[]){
  if(!object(x)||required.some(k=>!own(x,k))||Object.keys(x).some(k=>!required.includes(k)&&!optional.includes(k)))
    fail("invalid declaration");
}
const label=(x,kind)=>{if(typeof x!=="string"||!x.trim())fail("expected "+kind+" text");return x;};
function defaultLayout(state,graph){
  const values=(fields,scope)=>fields.map(f=>({kind:"value",id:scope+"_"+f.name,label:f.name+" · "+f.type,binding:scope+"."+f.name}));
  return {title:"GS Code application",description:"Live state and verified operations",children:[
    {kind:"grid",id:"layout_state",label:"Current state",columns:3,children:values(state.fields,"state")},
    ...(graph.views.length?[{kind:"grid",id:"layout_views",label:"Derived values",columns:3,children:values(graph.views,"view")}]:[]),
    {kind:"grid",id:"layout_operations",label:"Operations",columns:2,children:state.operations.map(o=>({kind:"action",id:"operation_"+o.name,label:o.name,operation:o.name}))}
  ]};
}
export function compileNativePresentation(state,graph,input){
  const spec=input===undefined?defaultLayout(state,graph):input;
  shape(spec,["title","children"],["description","accent"]);
  const title=label(spec.title,"screen title");
  const description=own(spec,"description")?label(spec.description,"description"):"";
  const accent=own(spec,"accent")?spec.accent:"#0f766e";
  if(typeof accent!=="string"||!/^#[0-9a-fA-F]{6}$/.test(accent))fail("expected RGB accent color");
  const fields=new Map([...state.fields.map(f=>["state."+f.name,f.type]),...graph.views.map(v=>["view."+v.name,v.type])]);
  const operations=new Map(state.operations.map(o=>[o.name,o]));
  const ids=new Set(),consumers=new Map();let hasVector=false,hasMotion=false,hasAffine=false,hasMaterial=false,hasCurve=false,hasPath=false;
  function identity(id){
    if(!name(id)||ids.has(id))fail("invalid or duplicate node "+id);
    ids.add(id);
  }
  const positive=n=>Number.isSafeInteger(n)&&n>=1;
  function vector(item,repeat){
    if(!object(item)||!vectorKinds.includes(item.kind))fail("unknown vector shape");
    const {kind,id}=item;
    shape(item,["kind","id","coordinates",...(kind==="path"?["segments"]:[])],["color","gradient","opacity","when","motion","transform",...(kind==="line"?["stroke"]:[]),...(kind==="path"?["fill"]:[])]);
    identity(id);
    if(own(item,"color")===own(item,"gradient"))fail("expected exactly one vector material");
    function component(value,key){
      if(object(value)&&own(value,"binding")){
        shape(value,["binding"]);link(value.binding,id,key,"int",repeat);return {binding:value.binding};
      }
      shape(value,["literal"]);
      if(typeof value.literal!=="string"||!/^(0|-?[1-9][0-9]*)$/.test(value.literal))fail("expected exact vector coordinate");
      return {literal:value.literal};
    }
    function components(input,keys){
      shape(input,keys);
      return Object.fromEntries(keys.map(key=>[key,component(input[key],key)]));
    }
    const node={kind,id,coordinates:components(item.coordinates,vectorCoordinateKeys(kind,item.segments))};
    if(kind==="path"){
      const fill=own(item,"fill")?item.fill:"evenodd";
      if(!pathFillRules.includes(fill))fail("unknown path fill rule");
      node.segments=[...item.segments];node.fill=fill;hasPath=true;
    }
    if(kind==="path"||kind==="bezier"||kind==="ellipse"&&own(item,"transform"))hasCurve=true;
    if(own(item,"gradient")){
      const g=item.gradient;
      shape(g,[...gradientSlots,"from","to"]);
      if(!rgbColor(g.from)||!rgbColor(g.to))fail("expected gradient RGB colors");
      node.gradient={...Object.fromEntries(gradientSlots.map(key=>[key,component(g[key],key)])),from:g.from.toLowerCase(),to:g.to.toLowerCase()};
      hasMaterial=true;
    }else{
      if(!rgbColor(item.color))fail("expected vector RGB color");
      node.color=item.color.toLowerCase();
    }
    if(own(item,"opacity")){node.opacity=component(item.opacity,"opacity");hasMaterial=true;}
    if(own(item,"transform")){node.transform=components(item.transform,affineSlots);hasAffine=true;}
    if(kind==="line"){
      const stroke=own(item,"stroke")?item.stroke:2;
      if(!positive(stroke))fail("invalid vector stroke width");
      node.stroke=stroke;
    }
    if(own(item,"when")){link(item.when,id,"visible","bool",repeat);node.when=item.when;}
    if(own(item,"motion")){
      shape(item.motion,["duration","easing"]);
      if(!positive(item.motion.duration)||!motionEasings.includes(item.motion.easing))fail("invalid vector motion policy");
      node.motion={duration:item.motion.duration,easing:item.motion.easing};hasMotion=true;
    }
    return node;
  }
  function link(binding,id,slot,type,repeat){
    if(binding==="item.key"){
      if(!repeat||type&&type!=="int")fail("invalid item key binding");
      return "int";
    }
    if(!fields.has(binding))fail("unknown binding "+binding);
    const actual=fields.get(binding);
    if(type&&actual!==type)fail("binding "+binding+" must be "+type);
    if(!consumers.has(binding))consumers.set(binding,[]);
    consumers.get(binding).push({id,slot,...(repeat?{repeat}:{})});
    return actual;
  }
  function children(items,depth,parentColumns,parentComposition=false,repeat){
    if(!Array.isArray(items)||depth>128)fail("invalid layout children");
    return items.map(item=>{
      if(!object(item))fail("invalid node");
      const {kind,id}=item;
      const specifics=kind==="repeat"?["binding","children"]:kind==="grid"?["columns","children"]:(kind==="section"||kind==="compose")?["children"]:kind==="scene"?["width","height","children"]:kind==="value"?["binding"]:kind==="action"?["operation"]:kind==="text"?[]:null;
      if(!specifics)fail("unknown node kind "+kind);
      shape(item,["kind","id","label",...specifics],["when","tone",...(kind==="action"?["bound"]:[]),...(kind==="repeat"?["gap","viewport","estimate"]:[]),...(kind==="grid"?["minWidth","gap"]:kind==="compose"?["gap","arrangements"]:[]),...(parentColumns!==undefined?["span"]:[]),...(parentComposition?["layer"]:[])]);
      identity(id);
      const node={kind,id,label:label(item.label,"node label")};
      if(own(item,"when")){link(item.when,id,"visible","bool",repeat);node.when=item.when;}
      const tone=item.tone??"normal";
      if(!["normal","hero","subtle","bare"].includes(tone))fail("unknown tone "+tone);
      node.tone=tone;
      if(own(item,"layer")){
        if(!Number.isSafeInteger(item.layer)||item.layer<0)fail("invalid composition layer");
        node.layer=item.layer;
      }
      if(own(item,"span")){
        if(!Number.isSafeInteger(item.span)||item.span<1||item.span>parentColumns)fail("invalid grid span");
        if(item.span!==1)node.span=item.span;
      }
      if(kind==="grid"){
        if(!Number.isSafeInteger(item.columns)||item.columns<1)fail("invalid grid column count");
        node.columns=item.columns;
        const minWidth=own(item,"minWidth")?item.minWidth:gridDefaults.minWidth,gap=own(item,"gap")?item.gap:gridDefaults.gap;
        if(!Number.isSafeInteger(minWidth)||minWidth<1||!Number.isSafeInteger(gap)||gap<0)fail("invalid grid geometry");
        node.minWidth=minWidth;node.gap=gap;
      }
      if(kind==="repeat"){
        if(repeat)fail("nested keyed projections are not implemented");
        node.binding=item.binding;link(item.binding,id,"items","ints");
        node.gap=item.gap??gridDefaults.gap;
        if(!Number.isSafeInteger(node.gap)||node.gap<0)fail("invalid collection gap");
        if(own(item,"viewport")){
          if(!positive(item.viewport)||own(item,"estimate")&&!positive(item.estimate))fail("invalid viewport geometry");
          node.viewport=item.viewport;node.estimate=item.estimate??128;
        }else if(own(item,"estimate"))fail("viewport estimate requires viewport");
      }
      if(kind==="grid"||kind==="section"||kind==="compose"||kind==="repeat")node.children=children(item.children,depth+1,kind==="grid"?node.columns:undefined,kind==="compose",kind==="repeat"?id:repeat);
      if(kind==="compose")node.composition=compileNativeComposition(node.children,item.arrangements??[],item.gap??gridDefaults.gap);
      if(kind==="scene"){
        if(!positive(item.width)||!positive(item.height)||!Array.isArray(item.children))fail("invalid scene dimensions or children");
        hasVector=true;node.width=item.width;node.height=item.height;node.children=item.children.map(shape=>vector(shape,repeat));
      }
      if(kind==="value"){node.binding=item.binding;node.type=link(item.binding,id,"value",undefined,repeat);}
      if(kind==="action"){
        if(!operations.has(item.operation))fail("unknown operation "+item.operation);
        node.operation=item.operation;
        if(own(item,"bound")){
          if(!object(item.bound))fail("invalid bound parameters");
          const params=new Map(operations.get(item.operation).parameters.map(p=>[p.name,p.type]));
          const bound=Object.entries(item.bound);
          for(const [parameter,binding] of bound)
            if(!repeat||binding!=="item.key"||params.get(parameter)!=="int")fail("invalid bound parameter "+parameter);
          node.bound=Object.fromEntries(bound.sort(([a],[b])=>a<b?-1:a>b?1:0));
        }
      }
      return node;
    });
  }
  const layout=children(spec.children,0);
  const body={schema:"gs-code/native-presentation-v1",title,description,accent:accent.toLowerCase(),layoutKernel:layoutKernelHash,...(hasVector?{vectorKernel:vectorKernelHash}:{}),...(hasMotion?{motionKernel:motionKernelHash}:{}),...(hasAffine?{affineKernel:affineKernelHash}:{}),...(hasMaterial?{materialKernel:materialKernelHash}:{}),...(hasCurve?{curveKernel:curveKernelHash}:{}),...(hasPath?{pathKernel:pathKernelHash}:{}),children:layout,
    bindings:[...consumers].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([binding,targets])=>({binding,targets}))};
  return freeze({...body,presentationHash:hashObject(body)});
}
