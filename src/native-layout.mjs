// Portable incremental placement over the exact GS geometry primitives.
// Width is a measured logical integer; height/text measurement stays native.
import {nativeFunctions as k,semanticHash} from "../scripts/legacy-archive/generated/native-layout.mjs";
export const layoutKernelHash=semanticHash;
export const gridDefaults=Object.freeze({minWidth:Number(k.grid_minimum()),gap:Number(k.grid_gap())});
const integer=(n,min)=>Number.isSafeInteger(n)&&n>=min;
export function createNativeGridLayout({columns,minWidth=gridDefaults.minWidth,gap=gridDefaults.gap},children){
  if(!integer(columns,1)||!integer(minWidth,1)||!integer(gap,0)||!Array.isArray(children))throw new Error("Invalid grid policy");
  const items=new Map(),ordered=[],dirty=new Set();let weight=0n,current=0;
  for(const {id,span=1,visible=true} of children){
    if(typeof id!=="string"||items.has(id)||!integer(span,1)||span>columns||typeof visible!=="boolean")throw new Error("Invalid grid child");
    const item={id,index:ordered.length,span:BigInt(span),visible};
    items.set(id,item);ordered.push(item);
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
      item.visible=value;weight+=value?item.span:-item.span;
      if(item.committed===value)dirty.delete(item.index);else dirty.add(item.index);
      return true;
    },
    reflow(width){
      if(!integer(width,0))throw new Error("Invalid grid width");
      const selected=select(width),tracksChanged=current!==selected;
      if(!tracksChanged&&!dirty.size)return {columns:current,tracksChanged:false,placements:[],removed:[],visited:0};
      const pending=tracksChanged?[]:[...dirty].sort((a,b)=>a-b),placements=[],removed=[];
      let i=tracksChanged?0:pending[0],row=tracksChanged?0:ordered[i].beforeRow,
        col=tracksChanged?0:ordered[i].beforeCol,p=0,visited=0;
      const c=BigInt(selected);
      while(i<ordered.length){
        let item=ordered[i];
        if(!tracksChanged){
          while(p<pending.length&&pending[p]<i)p++;
          // Placement is a deterministic transition of the incoming
          // cursor. At an exact unchanged cursor, every untouched
          // successor has its committed result until the next edit.
          if(pending[p]!==i&&row===item.beforeRow&&col===item.beforeCol){
            if(p===pending.length)break;
            i=pending[p];item=ordered[i];row=item.beforeRow;col=item.beforeCol;
          }
        }
        visited++;item.beforeRow=row;item.beforeCol=col;item.committed=item.visible;
        if(item.visible){
          const span=Number(k.grid_span(item.span,c));
          if(k.grid_skip(BigInt(col),BigInt(span),c)!==0n){row++;col=0;}
          const old=item.place;
          if(!old||old.row!==row||old.column!==col||old.span!==span){
            item.place=Object.freeze({id:item.id,row,column:col,span});placements.push(item.place);
          }
          col+=span;if(col===selected){row++;col=0;}
        }else if(item.place){removed.push(item.id);item.place=undefined;}
        i++;
      }
      current=selected;dirty.clear();
      return {columns:selected,tracksChanged,placements,removed,visited};
    },
    snapshot:()=>ordered.filter(i=>i.place).map(i=>({...i.place}))
  });
}
