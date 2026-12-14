// Canonical path topology: each contour explicitly starts and closes.
// Coordinates are separate typed slots, so topology never changes at runtime.
export const pathFillRules=Object.freeze(["evenodd","nonzero"]);
const arity=Object.freeze({move:2,line:2,cubic:6,close:0});
export function pathSegmentArity(kind){
  if(typeof kind!=="string"||!Object.hasOwn(arity,kind))throw new Error("Invalid path segment "+kind);
  return arity[kind];
}
export function pathCoordinateKey(index){return "p"+Math.floor(index/2)+(index%2?"y":"x");}
export function nativePathTopology(segments){
  if(!Array.isArray(segments)||!segments.length)throw new Error("Expected nonempty path topology");
  let offset=0,open=false,drawing=false;
  const steps=[],keys=[];
  for(const kind of segments){
    const count=pathSegmentArity(kind);
    if(kind==="move"){
      if(open)throw new Error("Expected close before move");
      open=true;drawing=false;
    }else if(kind==="close"){
      if(!open||!drawing)throw new Error("Expected a nonempty contour before close");
      open=false;
    }else{
      if(!open)throw new Error("Expected move before "+kind);
      drawing=true;
    }
    steps.push({kind,offset,count});
    for(let i=0;i<count;i++)keys.push(pathCoordinateKey(offset+i));
    offset+=count;
  }
  if(open)throw new Error("Expected closed path contour");
  return {steps,keys};
}
