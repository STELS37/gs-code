// Exact rational expression transport inside the integer machine model.
// A record n/d represents an integer-valued source expression; positivity
// of d preserves ordering. All expressions remain ordinary typed GS DAGs.
import {reduceRecurrenceScale} from "./native-recurrence.mjs";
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
  if(args.some(a=>!a))return undefined;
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
export function scaledRecurrenceExpression(recurrence,args,parameters){
  const [count,seed,...captures]=args;
  const env=new Map([[recurrence.parameters[recurrence.index],count],
    ...recurrence.parameters.slice(recurrence.index+1).map((name,i)=>[name,captures[i]])]);
  const sum=mapNativeExpressionGraph([recurrence.numerator],(e,children)=>{
    if(e.op==="var")return env.get(e.name);
    if(e.op==="literal")return plain(e);
    return combine(e.op,children,e.type);
  })[0];
  if(!sum)return;
  const exact=reduce({root:sum.root,scale:sum.scale*recurrence.denominator},parameters);
  if(!exact)return;
  const added=reduce(combine("add",[seed,exact],"int"),parameters);
  if(!added)return;
  return combine("if",[plain(make("gte",[count.root,lit(0)],"bool")),added,seed],"int");
}
export function lowerScaledRecurrences(root,parameters,resolve){
  return mapNativeExpressionGraph([root],(e,args)=>{
    if(!["int","bool"].includes(e.type))return undefined;
    if(e.op==="var"||e.op==="literal")return plain(e);
    if(!args||args.some(a=>!a))return undefined;
    if(e.op==="iterate"){
      if(e.type!=="int"||e.args.some(a=>a.type!=="int"))return undefined;
      const recurrence=resolve(e);
      return recurrence?scaledRecurrenceExpression(recurrence,args,parameters):undefined;
    }
    const r=combine(e.op,args,e.type);
    if(r&&args.every((a,i)=>a.scale===1n&&a.root===e.args[i]))return plain(e);
    return r&&e.type==="int"?reduce(r,parameters):r;
  })[0];
}
