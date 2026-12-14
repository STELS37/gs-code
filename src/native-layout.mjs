// Portable incremental placement over the exact GS geometry primitives.
// Width is a measured logical integer; height/text measurement stays native.
import {nativeFunctions as k,semanticHash} from "./generated/native-layout.mjs";
export const layoutKernelHash=semanticHash;
export const gridDefaults=Object.freeze({minWidth:Number(k.grid_minimum()),gap:Number(k.grid_gap())});
const integer=(n,min)=>Number.isSafeInteger(n)&&n>=min;
export function createNativeGridLayout({columns,minWidth=gridDefaults.minWidth,gap=gridDefaults.gap},children){
  if(!integer(columns,1)||!integer(minWidth,1)||!integer(gap,0)||!Array.isArray(children))throw new Error("Invalid grid policy");
  const items=new Map();let weight=0n,dirty=true,current=0,previous=new Map();
  for(const {id,span=1,visible=true} of children){
    if(typeof id!=="string"||items.has(id)||!integer(span,1)||span>columns||typeof visible!=="boolean")throw new Error("Invalid grid child");
    const item={id,span:BigInt(span),visible};items.set(id,item);
    if(visible)weight+=item.span;
  }
  const minimum=BigInt(minWidth),spacing=BigInt(gap),limit=BigInt(columns);
  function select(width){
    const available=BigInt(width);
    let low=1n,high=weight<limit?weight:limit;
    while(low<high){
      const mid=(low+high+1n)/2n;
      if(k.grid_required(mid,minimum,spacing)<=available)low=mid;else high=mid-1n;
    }
    return Number(low);
  }
  return Object.freeze({
    setVisible(id,value){
      const item=items.get(id);
      if(!item||typeof value!=="boolean")throw new Error("Invalid grid visibility");
      if(item.visible===value)return false;
      item.visible=value;weight+=value?item.span:-item.span;dirty=true;return true;
    },
    reflow(width){
      if(!integer(width,0))throw new Error("Invalid grid width");
      const selected=select(width),tracksChanged=current!==selected;
      if(!tracksChanged&&!dirty)return {columns:current,tracksChanged:false,placements:[],removed:[],visited:0};
      const next=new Map(),placements=[],removed=[];let row=0,col=0;
      const c=BigInt(selected);
      for(const item of items.values()){
        if(!item.visible)continue;
        const span=Number(k.grid_span(item.span,c));
        if(k.grid_skip(BigInt(col),BigInt(span),c)!==0n){row++;col=0;}
        const place=Object.freeze({id:item.id,row,column:col,span});next.set(item.id,place);
        const old=previous.get(item.id);
        if(!old||old.row!==row||old.column!==col||old.span!==span)placements.push(place);
        col+=span;if(col===selected){row++;col=0;}
      }
      for(const id of previous.keys())if(!next.has(id))removed.push(id);
      current=selected;previous=next;dirty=false;
      return {columns:selected,tracksChanged,placements,removed,visited:items.size};
    },
    snapshot:()=>[...previous.values()].map(p=>({...p}))
  });
}
