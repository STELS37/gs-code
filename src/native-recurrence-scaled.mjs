// Exact rational expression transport inside the integer machine model.
// A record n/d represents an integer-valued source expression; positivity
// of d preserves ordering. All expressions remain ordinary typed GS DAGs.
import {reduceRecurrenceScale} from "./native-recurrence.mjs";
import {polynomialStateRecurrence} from "./native-recurrence-state.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
const lit=n=>({op:"literal",type:"int",value:String(n)});
const make=(op,args,type="int")=>({op,type,args});
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a<0n?-a:a;};
const factor=(e,n)=>n===1n?e:make("mul",[e,lit(n)]);
const plain=root=>({root,scale:1n});
function align(a,b){
  const d=a.scale/gcd(a.scale,b.scale)*b.scale;
  return [factor(a.root,d/a.scale),factor(b.root,d/b.scale),d];
}
function combine(op,args,type){
  if(args.some(a=>!a?.root))return undefined;
  const [a,b,c]=args;
  if(op==="if"){
    const [y,n,scale]=align(b,c);return {root:make(op,[a.root,y,n],type),scale};
  }
  if(op==="add"||op==="sub"){
    const [x,y,scale]=align(a,b);return {root:make(op,[x,y]),scale};
  }
  if(op==="mul")return {root:make(op,[a.root,b.root]),scale:a.scale*b.scale};
  if(op==="neg")return {root:make(op,[a.root]),scale:a.scale};
  if(["lt","lte","gt","gte","eq","ne"].includes(op)){
    const [x,y]=align(a,b);return plain(make(op,[x,y],"bool"));
  }
  if(["and","or","not"].includes(op))return plain(make(op,args.map(x=>x.root),"bool"));
  return undefined;
}
// Reduce common integer coefficients when useful, without a separate
// rational proof kernel. The polynomial normal form is exact.
const reduce=(r,parameters)=>r&&r.scale.toString(2).length<=4096?reduceRecurrenceScale(r.root,r.scale,parameters):undefined;
function substituteScaled(root,env){
  return mapNativeExpressionGraph([root],(e,children)=>{
    if(e.op==="var")return env.get(e.name);
    if(e.op==="literal")return plain(e);
    return combine(e.op,children,e.type);
  })[0];
}
export function scaledRecurrenceExpression(recurrence,args,parameters){
  if(args.some(a=>!a?.root))return;
  const [count,seed,...captures]=args;
  const env=new Map([[recurrence.parameters[recurrence.index],count],
    ...recurrence.parameters.slice(recurrence.index+1).map((name,i)=>[name,captures[i]])]);
  const sum=substituteScaled(recurrence.numerator,env);
  if(!sum)return;
  const exact=reduce({root:sum.root,scale:sum.scale*recurrence.denominator},parameters);
  if(!exact)return;
  const added=reduce(combine("add",[seed,exact],"int"),parameters);
  if(!added)return;
  return combine("if",[plain(make("gte",[count.root,lit(0)],"bool")),added,seed],"int");
}
function scaledStateRecurrence(plan,args,parameters){
  const [count,seed,...captures]=args,initial=plan.vector?seed.items:[seed];
  if(!count.root||!initial||initial.length!==plan.width||
    [...initial,...captures].some(a=>!a.root))return;
  const form=polynomialStateRecurrence(plan);if(!form)return;
  const env=new Map([[form.countName,count],...form.seedNames.map((n,i)=>[n,initial[i]]),
    ...form.captureNames.map((n,i)=>[n,captures[i]])]);
  const guard=plain(make("gte",[count.root,lit(0)],"bool")),items=[];
  for(let i=0;i<form.components.length;i++){
    const {numerator,denominator}=form.components[i],sum=substituteScaled(numerator,env);
    if(!sum)return;
    const value=reduce({root:sum.root,scale:sum.scale*denominator},parameters);
    if(!value)return;
    items.push(combine("if",[guard,value,initial[i]],"int"));
  }
  return plan.vector?{items}:items[0];
}
function constantInteger(a){
  if(!a?.root)return;
  const e=a.root,n=e.op==="literal"&&e.type==="int"?BigInt(e.value):
    e.op==="neg"&&e.args[0].op==="literal"?-BigInt(e.args[0].value):undefined;
  return n!==undefined&&n%a.scale===0n?n/a.scale:undefined;
}
export function lowerScaledRecurrences(root,parameters,resolve){
  return mapNativeExpressionGraph([root],(e,args)=>{
    if(!["int","bool","ints"].includes(e.type))return undefined;
    if(e.op==="var"||e.op==="literal")return e.type==="ints"?undefined:plain(e);
    if(!args||args.some(a=>!a))return undefined;
    if(e.op==="ints"&&args.every(a=>a.root))return args.length<=128?{items:args}:undefined;
    if(e.op==="ints_concat"&&args.every(a=>a.items)){
      const n=args[0].items.length+args[1].items.length;
      return n<=128?{items:args[0].items.concat(args[1].items)}:undefined;
    }
    if(e.op==="ints_len"&&args[0].items)return plain(lit(args[0].items.length));
    if(e.op==="ints_get"&&args[0].items&&args[2].root){
      const i=constantInteger(args[1]);if(i===undefined)return;
      return i>=0n&&i<BigInt(args[0].items.length)?args[0].items[Number(i)]:args[2];
    }
    if(e.op==="if"&&e.type==="ints"&&args[0].root&&args[1].items&&args[2].items&&
      args[1].items.length===args[2].items.length)
      return {items:args[1].items.map((a,i)=>combine("if",[args[0],a,args[2].items[i]],"int"))};
    if(e.op==="iterate"){
      const recurrence=resolve(e);
      if(!recurrence)return;
      return recurrence.schema==="gs-code/affine-state-recurrence-v1"?
        scaledStateRecurrence(recurrence,args,parameters):scaledRecurrenceExpression(recurrence,args,parameters);
    }
    const r=combine(e.op,args,e.type);
    if(r&&args.every((a,i)=>a.scale===1n&&a.root===e.args[i]))return plain(e);
    return r&&e.type==="int"?reduce(r,parameters):r;
  })[0];
}
