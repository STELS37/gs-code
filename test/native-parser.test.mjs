import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,compileNativeDelta,runNativeProgram,nativeDependencies,nativeFunctionTotal} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {renderNativeSource,renderNativeDeclaration} from "../src/native-source.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {nativeFunctions as parser} from "../scripts/legacy-archive/generated/native-parser.mjs";

test("native parser decisions cover all finite lexical and continuation states",()=>{
  for(let head=0;head<8;head++)for(const paren of [false,true])for(let call=0;call<4;call++){
    const expected=head===7?10:head>=1&&head<=4?head:head===5&&paren?5:head===6?6:paren&&call?call+6:0;
    assert.equal(parser.parser_atom(BigInt(head),paren,BigInt(call)),BigInt(expected));
  }
  for(let state=0;state<2;state++)for(let next=0;next<3;next++){
    const expected=state===0?(next===1?0:1):next===2?2:0;
    assert.equal(parser.parser_argument(BigInt(state),BigInt(next)),BigInt(expected));
  }
  for(let a=0;a<8;a++)for(let b=0;b<8;b++)
    assert.equal(parser.parser_follow(BigInt(a),BigInt(b)),b>=a);
  for(const finished of [false,true])for(const next of [false,true])
    assert.equal(parser.parser_continue(finished,next),!finished&&next);
});

// Generate the semantic tree independently of the parser, including all
// value types, nested invocations, ternaries, and mixed binding powers.
function generator(){
  let seed=0x9165dba1;
  const choose=xs=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return xs[(seed>>>16)%xs.length];};
  const types=["int","bool","text","ints"];
  const variable=(type,name)=>({source:name,ir:{op:"var",type,name}});
  const literal=(type,value,source)=>({source,ir:{op:"literal",type,value}});
  const atoms={
    int:[variable("int","x"),variable("int","y"),literal("int","0","0"),literal("int","-19","int(-19)")],
    bool:[variable("bool","b"),literal("bool",true,"true"),literal("bool",false,"false")],
    text:[variable("text","s"),literal("text","",JSON.stringify("")),literal("text","a\uD800\n",JSON.stringify("a\uD800\n"))],
    ints:[variable("ints","v"),{source:"ints()",ir:{op:"ints",type:"ints",args:[]}}]
  };
  const node=(op,type,args,source,callee)=>({source,ir:{op,type,...(callee?{callee}:{}),args:args.map(a=>a.ir)}});
  function gen(type,depth){
    if(depth===0)return choose(atoms[type]);
    const child=t=>gen(t,depth-1);
    const infix=(op,token,t)=>{
      const a=child(t),b=child(t);
      return node(op,type,[a,b],"("+a.source+token+b.source+")");
    };
    const invoke=(op,types,callee)=>{
      const args=types.map(child);
      const head=callee&&op==="call"?callee:op;
      return node(op,type,args,head+"("+[...(callee&&op!=="call"?[callee]:[]),...args.map(a=>a.source)].join(",")+")",callee);
    };
    const conditional=()=>{
      const b=child("bool"),a=child(type),c=child(type);
      return node("if",type,[b,a,c],"("+b.source+"?"+a.source+":"+c.source+")");
    };
    const prefix=(op,token)=>{
      const a=child(type);return node(op,type,[a],token+"("+a.source+")");
    };
    const common=[()=>choose(atoms[type]),conditional];
    const specific={
      int:[()=>infix("add","+","int"),()=>infix("sub","-","int"),()=>infix("mul","*","int"),()=>prefix("neg","-"),
        ()=>invoke("call",["int","int"],"combine"),()=>invoke("call",[],"zero"),
        ()=>invoke("iterate",["int","int","int"],"iter"),()=>invoke("fold",["ints","int"],"acc"),
        ()=>invoke("fold",["text","int"],"acc"),()=>invoke("ints_get",["ints","int","int"]),
        ()=>invoke("ints_len",["ints"]),()=>invoke("text_at",["text","int"]),()=>invoke("text_len",["text"])],
      bool:[()=>prefix("not","!"),()=>infix("and","&&","bool"),()=>infix("or","||","bool"),
        ()=>infix("eq","==",choose(types)),()=>infix("ne","!=",choose(types)),
        ()=>infix("lt","<","int"),()=>infix("lte","<=","int"),()=>infix("gt",">","int"),()=>infix("gte",">=","int")],
      text:[()=>invoke("text_concat",["text","text"]),()=>invoke("text_slice",["text","int","int"])],
      ints:[()=>invoke("ints",["int","int"]),()=>invoke("ints_concat",["ints","ints"]),()=>invoke("map_ints",["ints"],"step")]
    };
    return choose([...common,...specific[type]])();
  }
  return gen;
}

test("native continuation parser preserves independently generated typed trees and minimal source",()=>{
  const gen=generator(),expressions=[];
  const helpers=[
    "fn step(v:int,i:int)->int=v+i;",
    "fn acc(a:int,v:int,i:int)->int=a+v+i;",
    "fn iter(a:int,i:int,c:int)->int=a+i+c;",
    "fn combine(a:int,b:int)->int=a+b;",
    "fn zero()->int=0;"
  ];
  for(let i=0;i<320;i++){
    const type=["int","bool","text","ints"][i%4],value=gen(type,1+i%5);
    expressions.push({name:"tree"+i,type,...value});
  }
  const source=[...helpers,...expressions.map(({name,type,source})=>
    "fn "+name+"(x:int,y:int,b:bool,s:text,v:ints)->"+type+"="+source+";")].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),byName=new Map(p.functions.map(f=>[f.name,f]));
    for(const {name,ir} of expressions)assert.deepEqual(byName.get(name).body,ir,name);
    const roundTrip=compileNative(renderNativeSource(p),{schema});
    assert.deepEqual(roundTrip,p);
  }
});

test("parser reuses continuations across siblings and contracts without changing diagnostics",()=>{
  const source=[
    "fn f(x:int,y:int)->int requires (x+1)>0 ensures result==x-y-x=x-y-x;",
    "fn g(x:int,y:int)->int=x-(y-x);",
    "fn h(x:int)->int="+"(".repeat(384)+"x"+")".repeat(384)+";"
  ].join("\n");
  const p=compileNative(source),[f,g,h]=p.functions;
  assert.equal(f.body.args[0].op,"sub");
  assert.equal(g.body.args[1].op,"sub");
  assert.deepEqual(h.body,{op:"var",type:"int",name:"x"});
  const malformed=[
    ["fn f(x:int)->int="+"(".repeat(385)+"x"+")".repeat(385)+";",/source expression nesting exceeds 384/],
    ["fn f(x:int)->int=ints_len(ints(x,));",/unknown expression or variable "\)"/],
    ["fn f(x:int)->int=int(--1);",/expected integer literal/],
    ["fn f(x:int)->int=(x;",/expected "\)", got ";"/],
    ["fn f(b:bool)->int=b?1;",/expected ":", got ";"/],
    ["fn f(x:int)->int=x(1);",/parameter is not callable x/],
    ["fn f(x:int)->int=unknown(x);",/unknown function unknown/],
    ["fn f(x:int)->int=x+true;",/incompatible operands for add/],
    ["fn f(x:int)->int=fold(x,ints(),0);",/parameter is not callable x/],
    ["fn f(x:int)->int requires f(x)>0=x;",/function calls in contracts are not implemented/]
  ];
  for(const [s,pattern] of malformed)assert.throws(()=>compileNative(s),pattern,s);
});

test("the live continuation parser compiles and verifies its own GS control module",async()=>{
  const p=compileNative(readFileSync(new URL("../src/selfhost/parser.gs",import.meta.url),"utf8"));
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const report=await verifier.checkProgram(p);
    assert.equal(report.status,"proven");
    assert.equal(report.functions.length,8);
    assert.ok(report.functions.every(f=>f.status==="proven"));
  }finally{await verifier.close();}
});

test("ordered relation chains share operands and preserve the canonical typed graph",async()=>{
  const relations=["<","<=",">",">="];
  const chained=[],expanded=[];
  for(const [i,a] of relations.entries())for(const [j,b] of relations.entries()){
    const head="fn cmp"+i+j+"(x:int,y:int,z:int)->bool=";
    chained.push(head+"x"+a+"y"+b+"z;");
    expanded.push(head+"x"+a+"y && y"+b+"z;");
  }
  chained.push(
    "fn bounds(x:int,lo:int,hi:int)->int requires lo<=hi ensures lo<=result<=hi = x<lo?lo:x>hi?hi:x;",
    "fn mix(x:int)->bool=0<=x<10>=x;",
    "fn grouping(x:int)->bool=(0<=x<=10)==true;",
    "fn precedence(x:int)->bool=x<0 || 0<=x<=10 && x!=5;",
    "fn right_group(x:int)->bool=0<=x && (x<=10 && 10>=x);",
    "fn partial(x:int)->int requires x>=0 ensures result==x=x;",
    "fn guard(x:int)->bool ensures true = 0<=x<=partial(x);",
    "fn middle(x:int)->bool requires x>=0 ensures true = 0<=partial(x)<=10;",
    "fn let_chain(x:int)->bool=let v=x*x in 0<=v<100;"
  );
  expanded.push(
    "fn bounds(x:int,lo:int,hi:int)->int requires lo<=hi ensures lo<=result && result<=hi = x<lo?lo:x>hi?hi:x;",
    "fn mix(x:int)->bool=0<=x && x<10 && 10>=x;",
    "fn grouping(x:int)->bool=(0<=x && x<=10)==true;",
    "fn precedence(x:int)->bool=x<0 || 0<=x && x<=10 && x!=5;",
    "fn right_group(x:int)->bool=0<=x && (x<=10 && 10>=x);",
    "fn partial(x:int)->int requires x>=0 ensures result==x=x;",
    "fn guard(x:int)->bool ensures true = 0<=x && x<=partial(x);",
    "fn middle(x:int)->bool requires x>=0 ensures true = 0<=partial(x) && partial(x)<=10;",
    "fn let_chain(x:int)->bool=let v=x*x in 0<=v && v<100;"
  );
  const compare=(op,a,b)=>op==="<"?a<b:op==="<="?a<=b:op===">"?a>b:a>=b;
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(chained.join("\n"),{schema}),q=compileNative(expanded.join("\n"),{schema});
    assert.equal(p.semanticHash,q.semanticHash);
    const rendered=renderNativeSource(p);
    assert.match(rendered,/lo <= result <= hi/);
    assert.match(rendered,/0 <= x < 10 >= x/);
    assert.equal(compileNative(rendered,{schema}).semanticHash,p.semanticHash);
    const values=[-100000000000000000001n,-1n,0n,1n,100000000000000000001n];
    for(const [i,a] of relations.entries())for(const [j,b] of relations.entries())
      for(const x of values)for(const y of values)for(const z of values)
        assert.equal(runNativeProgram(p,"cmp"+i+j,{x:x.toString(),y:y.toString(),z:z.toString()}),compare(a,x,y)&&compare(b,y,z));
    assert.equal(runNativeProgram(p,"guard",{x:-1}),false);
    assert.equal(runNativeProgram(p,"guard",{x:1}),true);
    assert.equal(runNativeProgram(p,"middle",{x:11}),false);
    assert.equal(compileNativeDelta(p,"mix = 0<=x<10>=x;").semanticHash,p.semanticHash);
    const verifier=await createNativeVerifier({solver:"native"});
    try{
      const report=await verifier.checkProgram(p);
      for(const name of ["bounds","guard","middle"])
        assert.equal(report.functions.find(f=>f.name===name).status,"proven");
    }finally{await verifier.close();}
  }
  for(const bad of ["(0<=x)<=10","0<=true<=10","0<=x<","0<=x && x<=10<=true"])
    assert.throws(()=>compileNative("fn f(x:int)->bool="+bad+";"),/GS /);
});


test("inline iteration steps capture lexical values and reuse canonical declarations",async()=>{
  const source=[
    "fn times(xs:ints,rate:int)->ints ensures ints_len(result)==ints_len(xs)=map_ints(fn(v:int,i:int)=>v*rate+i,xs);",
    "fn scaled(ys:ints,k:int)->ints ensures true=map_ints(fn(item:int,index:int)=>item*k+index,ys);",
    "fn explicit(xs:ints,k:int)->ints ensures true=map_ints(fn(v:int,i:int,q:int)=>v*q+i,xs,k);",
    "fn total(xs:ints,rate:int)->int ensures true=fold(fn(a:int,v:int,i:int)=>a+v*rate,xs,0);",
    "fn count(n:int)->int ensures true=iterate(fn(a:int,i:int)=>a+i,n,0);",
    "fn text_sum(s:text)->int ensures true=fold(fn(a:int,v:int,i:int)=>a+v,s,0);",
    "fn nested(xs:ints,n:int)->int ensures true=iterate(fn(a:int,i:int)=>a+fold(fn(b:int,v:int,j:int)=>b+v*i,xs,0),n,0);",
    "fn vector(xs:ints,k:int)->ints ensures true=fold(fn(a:ints,v:int,i:int)=>ints(ints_get(a,0,0)+v*k,ints_get(a,1,0)+i),xs,ints(0,0));",
    "fn shadow(xs:ints,k:int)->ints ensures true=let old=k in map_ints(fn(k:int,i:int)=>k+old,xs);"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),byName=new Map(p.functions.map(f=>[f.name,f]));
    const step=byName.get("times").body.callee;
    assert.match(step,/^gs_step_[a-f0-9]{24}$/);
    assert.equal(byName.get("scaled").body.callee,step);
    assert.equal(byName.get("explicit").body.callee,step);
    assert.deepEqual(byName.get(step).parameters.map(p=>p.type),["int","int","int"]);
    assert.deepEqual(byName.get("times").body.args.map(a=>a.name),["xs","rate"]);
    assert.equal(compileNative(renderNativeSource(p),{schema}).semanticHash,p.semanticHash);
    const changed=compileNativeDelta(p,"times=map_ints(fn(item:int,index:int)=>item*rate+index,xs);");
    assert.equal(changed.semanticHash,p.semanticHash);
    const [optimized,plain]=await Promise.all([{}, {collections:false}].map(async options=>
      (await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p,options).source))).nativeFunctions));
    for(const xs of [[],[0n],[1n,-3n,10n**70n]])for(const k of [-2n,0n,5n]){
      const sum=xs.reduce((a,b)=>a+b,0n),mapped=xs.map((v,i)=>v*k+BigInt(i));
      for(const [name,args,values,expected] of [
        ["times",{xs,rate:k},[xs,k],mapped],["scaled",{ys:xs,k},[xs,k],mapped],
        ["explicit",{xs,k},[xs,k],mapped],["total",{xs,rate:k},[xs,k],sum*k],
        ["nested",{xs,n:4n},[xs,4n],sum*6n],
        ["vector",{xs,k},[xs,k],[sum*k,BigInt(xs.length*(xs.length-1)/2)]],
        ["shadow",{xs,k},[xs,k],xs.map(v=>v+k)]
      ]){
        assert.deepEqual(runNativeProgram(p,name,args),expected,name);
        assert.deepEqual(optimized[name](...values),expected,name);
        assert.deepEqual(plain[name](...values),expected,name);
      }
    }
    for(const n of [-1n,0n,1n,7n,100n]){
      const expected=n>0n?n*(n-1n)/2n:0n;
      assert.equal(runNativeProgram(p,"count",{n}),expected);
      assert.equal(optimized.count(n),expected);assert.equal(plain.count(n),expected);
    }
    for(const s of ["","A","A\\ud83d\\ude00"]){
      const expected=s.split("").reduce((n,c)=>n+BigInt(c.charCodeAt(0)),0n);
      assert.equal(runNativeProgram(p,"text_sum",{s}),expected);
      assert.equal(optimized.text_sum(s),expected);assert.equal(plain.text_sum(s),expected);
    }
    const v=await createNativeVerifier({solver:"native"});
    try{
      const report=await v.checkProgram(p);
      assert.equal(report.functions.find(f=>f.name===step).status,"proven");
      assert.equal(report.functions.find(f=>f.name==="times").status,"proven");
    }finally{await v.close();}
    const dead=compileNative("fn f(x:int)->int=let unused=iterate(fn(a:int,i:int)=>a*2+i,5,0) in x;",{schema});
    assert.equal(dead.semanticHash,compileNative("fn f(x:int)->int=x;",{schema}).semanticHash);
    const original=byName.get("total").body.callee;
    const edited=compileNativeDelta(p,original+"=gs_arg_0+gs_arg_1; total=fold(fn(a:int,v:int,i:int)=>a+v*rate,xs,0);");
    assert.notEqual(edited.functions.find(f=>f.name==="total").body.callee,original);
    assert.equal(runNativeProgram(edited,"total",{xs:[1n,2n],rate:5n}),15n);
  }
});

test("input-first iteration derives step types and captures from ordinary operands",async()=>{
  const typed=[
    "fn map_values(xs:ints,k:int)->ints=map_ints(fn(v:int,i:int)=>v*k+i,xs);",
    "fn sum_values(xs:ints,k:int)->int=fold(fn(a:int,v:int,i:int)=>a+v*k,xs,0);",
    "fn all_positive(xs:ints)->bool=fold(fn(a:bool,v:int,i:int)=>a&&v>0,xs,true);",
    'fn labels(xs:ints,p:text)->text=fold(fn(a:text,v:int,i:int)=>text_concat(a,p),xs,"");',
    "fn collect(xs:ints)->ints=fold(fn(a:ints,v:int,i:int)=>ints_concat(a,ints(v+i)),xs,ints());",
    "fn counted(n:int)->int=iterate(fn(a:int,i:int)=>a+i,n,0);",
    "fn explicit(xs:ints,k:int)->int=fold(fn(a:int,v:int,i:int,c:int)=>a+v*c,xs,0,k);",
    "fn shadow(xs:ints,k:int)->int=let old=k in fold(fn(a:int,k:int,i:int)=>a+k*old,xs,0);"
  ].join("\n");
  const short=[
    "fn map_values(xs:ints,k:int)=map_ints(xs,fn(v,i)=>v*k+i);",
    "fn sum_values(xs:ints,k:int)=fold(xs,0,fn(a,v,i)=>a+v*k);",
    "fn all_positive(xs:ints)=fold(xs,true,fn(a,v,i)=>a&&v>0);",
    'fn labels(xs:ints,p:text)=fold(xs,"",fn(a,v,i)=>text_concat(a,p));',
    "fn collect(xs:ints)=fold(xs,ints(),fn(a,v,i)=>ints_concat(a,ints(v+i)));",
    "fn counted(n:int)=iterate(n,0,fn(a,i)=>a+i);",
    "fn explicit(xs:ints,k:int)=fold(xs,0,k,fn(a:int,v,i:int,c)=>a+v*c);",
    "fn shadow(xs:ints,k:int)=let old=k in fold(xs,0,fn(a,k,i)=>a+k*old);"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(short,{schema}),q=compileNative(typed,{schema});
    assert.equal(p.semanticHash,q.semanticHash);
    const projected=renderNativeSource(p);
    assert.equal(compileNative(projected,{schema}).semanticHash,p.semanticHash);
    const js=(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p).source))).nativeFunctions;
    const samples=[
      ["map_values",{xs:[2n,-3n,7n],k:4n},[2n,-3n,7n].map((v,i)=>v*4n+BigInt(i))],
      ["sum_values",{xs:[2n,-3n,7n],k:4n},24n],
      ["all_positive",{xs:[2n,-3n,7n]},false],
      ["labels",{xs:[2n,-3n,7n],p:"x"},"xxx"],
      ["collect",{xs:[2n,-3n,7n]},[2n,-2n,9n]],
      ["counted",{n:10n},45n],
      ["explicit",{xs:[2n,-3n,7n],k:4n},24n],
      ["shadow",{xs:[2n,-3n,7n],k:4n},24n]
    ];
    for(const [name,args,expected] of samples){
      assert.deepEqual(runNativeProgram(p,name,args),expected);
      assert.deepEqual(js[name](...Object.values(args)),expected);
    }
  }
  for(const bad of [
    "fn f(xs:ints)=map_ints(xs,fn(v,i,j)=>v);",
    "fn f(xs:ints)=map_ints(xs,fn(v:bool,i)=>1);",
    "fn f(xs:ints)=fold(xs,0,fn(a,v,i)=>true);",
    "fn f(xs:ints)=map_ints(xs,fn(v,v)=>v);",
    "fn f(xs:ints)=fold(xs,fn(a,v,i)=>a);",
    "fn f(xs:ints)=map_ints(xs,fn(v,i)=>v,0);"
  ])assert.throws(()=>compileNative(bad),/GS /,bad);
});

test("result inference combines contracts with exact suspended forward dependencies",async()=>{
  const short=[
    "fn forward(x:int)=add(x)+twice(x);",
    "fn add(x:int)=twice(x)+1;",
    "fn twice(x:int) ensures result==2*x;",
    "fn balance(gross:int,fee:int) requires fee>=0 ensures result+fee==gross;",
    "fn eligible(x:int) ensures result==(x>0);",
    'fn label(s:text) ensures result==text_concat(s,"!");',
    "fn pair(x:int) ensures result==ints(x,x+1);",
    "fn checked(x:int) requires x>=0 ensures result>=x = add(x) ensures result>=0;",
    "fn body_only(xs:ints)=fold(xs,0,fn(a,v,i)=>a+later(v));",
    "fn later(v:int)=v*v;",
    "fn via_step(xs:ints)=fold(step,xs,0);",
    "fn step(a:int,v:int,i:int)=a+v;",
    "fn dead(x:int) ensures result==x = let unused=dead(x) in x;"
  ].join("\n");
  const explicit=[
    "fn forward(x:int)->int=add(x)+twice(x);",
    "fn add(x:int)->int=twice(x)+1;",
    "fn twice(x:int)->int ensures result==2*x;",
    "fn balance(gross:int,fee:int)->int requires fee>=0 ensures result+fee==gross;",
    "fn eligible(x:int)->bool ensures result==(x>0);",
    'fn label(s:text)->text ensures result==text_concat(s,"!");',
    "fn pair(x:int)->ints ensures result==ints(x,x+1);",
    "fn checked(x:int)->int requires x>=0 ensures result>=x ensures result>=0 = add(x);",
    "fn body_only(xs:ints)->int=fold(fn(a:int,v:int,i:int)=>a+later(v),xs,0);",
    "fn later(v:int)->int=v*v;",
    "fn via_step(xs:ints)->int=fold(step,xs,0);",
    "fn step(a:int,v:int,i:int)->int=a+v;",
    "fn dead(x:int)->int ensures result==x = let unused=dead(x) in x;"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(short,{schema}),q=compileNative(explicit,{schema});
    assert.equal(p.semanticHash,q.semanticHash);
    assert.equal(compileNative(renderNativeSource(p),{schema}).semanticHash,p.semanticHash);
    assert.equal(runNativeProgram(p,"forward",{x:5}),21n);
    assert.equal(runNativeProgram(p,"balance",{gross:17,fee:2}),15n);
    assert.equal(runNativeProgram(p,"eligible",{x:-1}),false);
    assert.equal(runNativeProgram(p,"label",{s:"GS"}),"GS!");
    assert.deepEqual(runNativeProgram(p,"pair",{x:7}),[7n,8n]);
    assert.equal(runNativeProgram(p,"body_only",{xs:[2n,-3n,7n]}),62n);
    assert.equal(runNativeProgram(p,"via_step",{xs:[2n,-3n,7n]}),6n);
    const constructive=p.functions.slice(2,7);
    const projection=constructive.map(f=>renderNativeDeclaration(f,{compact:true})).join("\n");
    assert.doesNotMatch(projection,/->|\n  = /);
    const repro=compileNative(projection,{schema});
    assert.deepEqual(repro.functions.map(f=>f.semanticHash),constructive.map(f=>f.semanticHash));
    const delta="forward = inferred(x); fn inferred(x:int) ensures result==3*x;";
    const updated=compileNativeDelta(p,delta);
    assert.equal(runNativeProgram(updated,"forward",{x:9}),27n);
  }
  const n=160;
  const chain=Array.from({length:n},(_,i)=>"fn f"+i+"(x:int)="+(i===n-1?"x":"f"+(i+1)+"(x)+1")+";").join("\n");
  const p=compileNative(chain,{schema:nativeGraphSchema});
  assert.equal(p.functions.length,n);assert.equal(p.functions[0].resultType,"int");
  function balanced(values){
    if(values.length===1)return values[0];
    const mid=Math.floor(values.length/2);
    return "("+balanced(values.slice(0,mid))+"+"+balanced(values.slice(mid))+")";
  }
  const fanout="fn root(x:int)="+balanced(Array.from({length:n},(_,i)=>"g"+i+"(x)"))+";"+
    Array.from({length:n},(_,i)=>"fn g"+i+"(x:int)=x+"+i+";").join("\n");
  const q=compileNative(fanout,{schema:nativeGraphSchema});
  assert.equal(runNativeProgram(q,"root",{x:2}),BigInt(n*2+n*(n-1)/2));
  for(const [bad,message] of [
    ["fn f(x:int) ensures true;",/ambiguous result type/],
    ["fn f(x:int) ensures result==result;",/ambiguous result type/],
    ["fn f(x:int) ensures result==true=x;",/body type/],
    ["fn f(x:int) ensures result==x && result==true;",/incompatible operands/],
    ["fn f(x:int)=g(x);fn g(x:int)=f(x);",/recursive function dependency/],
    ["fn f(x:int) requires result>=0=x;",/unknown expression or variable/],
    ["fn f(x:int)=x ensures result;",/must be bool/]
  ])assert.throws(()=>compileNative(bad),message,bad);
});

test("inline step source projection stays compact and preserves explicit dependencies",async()=>{
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative("fn total(xs:ints,rate:int)->int=fold(fn(a:int,v:int,i:int)=>a+v*rate,xs,0);",{schema});
    const explicit=p.functions.map(f=>renderNativeDeclaration(f)).join("\n\n")+"\n";
    const compact=renderNativeSource(p);
    assert.match(compact,/sum\(xs, fn\(v\)=>v \* rate\)/);
    assert.doesNotMatch(compact,/->/);
    assert.doesNotMatch(compact,/gs_step_/);
    assert.ok(compact.length<explicit.length);
    assert.equal(compileNative(compact,{schema}).semanticHash,p.semanticHash);
    const step=p.functions[0].body.callee;
    const extended=compileNativeDelta(p,"fn direct(a:int,v:int,i:int,r:int)->int="+step+"(a,v,i,r);");
    const exported=renderNativeSource(extended);
    assert.match(exported,/gs_step_/);
    assert.equal(compileNative(exported,{schema}).semanticHash,extended.semanticHash);
    const pipeline=compileNative("fn f(xs:ints,k:int)->int=fold(fn(a:int,v:int,i:int)=>a+v,map_ints(fn(v:int,i:int)=>v*k+i,xs),0);",{schema});
    const compiled=compileNativeModule(pipeline);
    assert.ok(compiled.optimization.changes.some(r=>r.function==="f"&&r.method==="collection-demand"&&r.removedMaterializations>0));
    const m=(await import("data:text/javascript,"+encodeURIComponent(compiled.source))).nativeFunctions;
    assert.equal(m.f([2n,-3n,7n],4n),27n);
  }
});

test("inline steps preserve lazy aliases and do not fuse partial calls unsafely",async()=>{
  const p=compileNative([
    "fn partial(x:int)->int requires x>=0 ensures result==x=x;",
    "fn f(xs:ints,x:int)->int=let q=partial(x) in fold(fn(a:int,v:int,i:int)=>a+(v==0?q:v),xs,0);",
    "fn g(xs:ints,x:int)->int=ints_len(map_ints(fn(v:int,i:int)=>partial(v+x),xs));",
    "fn explicit(xs:ints,x:int)->ints=map_ints(fn(v:int,i:int,c:int)=>v+c,xs,partial(x));"
  ].join("\n"));
  const generated=p.functions.find(f=>f.name===p.functions.find(f=>f.name==="f").body.callee);
  assert.ok(nativeDependencies(generated).includes("partial"));
  assert.equal(nativeFunctionTotal(p,generated.name),false);
  for(const options of [{},{collections:false}]){
    const compiled=compileNativeModule(p,options);
    const m=(await import("data:text/javascript,"+encodeURIComponent(compiled.source))).nativeFunctions;
    assert.equal(m.f([],-1n),0n);assert.equal(m.f([1n,2n],-1n),3n);
    assert.throws(()=>m.f([0n],-1n),e=>e.callee==="partial");
    assert.throws(()=>m.g([-2n],1n),e=>e.callee==="partial");
    assert.throws(()=>m.explicit([],-1n),e=>e.callee==="partial");
    assert.equal(runNativeProgram(p,"f",{xs:[1n,2n],x:-1n}),3n);
    assert.throws(()=>runNativeProgram(p,"f",{xs:[0n],x:-1n}),e=>e.callee==="partial");
  }
  for(const body of [
    "map_ints(fn(v:int,v:int)=>v,xs)",
    "map_ints(fn(v:bool,i:int)=>v,xs)",
    "map_ints(fn(v:int)=>v,xs)",
    "fold(fn(a:int,v:int,i:int)=>true,xs,0)",
    "map_ints(fn(v:int,i:int)=>missing,xs)",
    "map_ints(fn(v:int,i:int)=>v)",
    "map_ints(fn(v:int,i:int)=>v,xs,0)"
  ])assert.throws(()=>compileNative("fn f(xs:ints)->ints="+body+";"),/GS /,body);
});

test("lexical definitions preserve the canonical typed program, scopes and lazy branches",async()=>{
  const source=[
    "fn let(in:int)->int=in+1;",
    "fn partial(x:int)->int requires x>=0 ensures result==x = x;",
    "fn f(x:int)->int requires let a=x+1 in a>0 ensures result>=0 = let q=x*x, t=q+1 in t+q;",
    "fn guarded(x:int)->int ensures result>=0 = let v=partial(x) in x>=0?v:0;",
    "fn unsafe(x:int)->int = let v=partial(x) in x>=0?v:v;",
    "fn shadow(x:int)->int = let x=x+1, x=x*2 in x;",
    "fn keyword(let:int)->int = let a=let in a+1;",
    "fn use(x:int)->int=let(x);"
  ].join("\n");
  const expanded=[
    "fn let(in:int)->int=in+1;",
    "fn partial(x:int)->int requires x>=0 ensures result==x = x;",
    "fn f(x:int)->int requires x+1>0 ensures result>=0 = x*x+1+x*x;",
    "fn guarded(x:int)->int ensures result>=0 = x>=0?partial(x):0;",
    "fn unsafe(x:int)->int = x>=0?partial(x):partial(x);",
    "fn shadow(x:int)->int = (x+1)*2;",
    "fn keyword(let:int)->int = let+1;",
    "fn use(x:int)->int=let(x);"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(source,{schema}),q=compileNative(expanded,{schema});
    assert.equal(p.semanticHash,q.semanticHash);
    assert.equal(runNativeProgram(p,"f",{x:3}),19n);
    assert.equal(runNativeProgram(p,"guarded",{x:-1}),0n);
    assert.throws(()=>runNativeProgram(p,"unsafe",{x:-1}),/precondition failed/);
    assert.equal(runNativeProgram(p,"shadow",{x:3}),8n);
    assert.equal(runNativeProgram(p,"keyword",{let:7}),8n);
    assert.equal(runNativeProgram(p,"use",{x:5}),6n);
    const edited=compileNativeDelta(p,"shadow = let a=x+1 in a*2;");
    assert.equal(edited.semanticHash,p.semanticHash);
    const verifier=await createNativeVerifier({solver:"native"});
    try{
      const proof=await verifier.checkProgram(p);
      assert.equal(proof.functions.find(f=>f.name==="guarded").status,"proven");
      assert.equal(proof.functions.find(f=>f.name==="unsafe").status,"failed");
    }finally{await verifier.close();}
  }
  for(const bad of ["let a=a in a","let a=1","let a=1,b=a in true","let a=1 in a(2)"])
    assert.throws(()=>compileNative("fn f(x:int)->int="+bad+";"),/GS /);
});

test("flat source definitions round-trip highly shared graphs without expanded trees",()=>{
  const source="fn f(x:int)->int=let "+Array.from({length:80},(_,i)=>{
    const prior=i?"a"+(i-1):"x";return "a"+i+"="+prior+"+"+prior;
  }).join(",")+" in a79;";
  const p=compileNative(source,{schema:nativeGraphSchema});
  const compact=renderNativeSource(p);
  assert.match(compact,/let v/);
  assert.ok(compact.length<2000,compact.length);
  assert.equal(compileNative(compact,{schema:nativeGraphSchema}).semanticHash,p.semanticHash);
  assert.equal(runNativeProgram(p,"f",{x:3}),3n*(1n<<80n));
  assert.throws(()=>compileNative(source),/native-v1 graph schema/);
  const many="fn f(x:int)->int=let "+Array.from({length:500},(_,i)=>"a"+i+"=x").join(",")+" in a499;";
  assert.equal(compileNative(many).semanticHash,compileNative("fn f(x:int)->int=x;").semanticHash);
});

test("collection reductions and omitted parameters lower to identical typed fold declarations",async()=>{
  const short=[
    "fn total(xs:ints,k:int)=sum(xs,fn(v)=>v*k);",
    "fn occurrences(xs:ints,k:int)=count(xs,fn(v)=>v==k);",
    "fn valid(xs:ints)=all(xs,fn(v)=>v>=0);",
    "fn any_valid(xs:ints)=any(xs,fn(v)=>v>=0);",
    "fn chosen(xs:ints)=filter_ints(xs,fn(v,i)=>v>i);",
    "fn constant(xs:ints)=sum(xs,fn()=>3);",
    "fn indexed(xs:ints)=map_ints(xs,fn(v)=>2*v);",
    "fn nested(xs:ints)=sum(filter_ints(xs,fn(v)=>v>0),fn(v,i)=>v+i);",
    "fn chars(s:text)=filter_ints(s,fn(v)=>v>64);"
  ].join("\n");
  const expanded=[
    "fn total(xs:ints,k:int)->int=fold(xs,0,fn(a:int,v:int,i:int)=>a+v*k);",
    "fn occurrences(xs:ints,k:int)->int=fold(xs,0,fn(a:int,v:int,i:int)=>a+(v==k?1:0));",
    "fn valid(xs:ints)->bool=fold(xs,true,fn(a:bool,v:int,i:int)=>a&&v>=0);",
    "fn any_valid(xs:ints)->bool=fold(xs,false,fn(a:bool,v:int,i:int)=>a||v>=0);",
    "fn chosen(xs:ints)->ints=fold(xs,ints(),fn(a:ints,v:int,i:int)=>v>i?ints_concat(a,ints(v)):a);",
    "fn constant(xs:ints)->int=fold(xs,0,fn(a:int,v:int,i:int)=>a+3);",
    "fn indexed(xs:ints)->ints=map_ints(xs,fn(v:int,i:int)=>2*v);",
    "fn nested(xs:ints)->int=fold(fold(xs,ints(),fn(a:ints,v:int,i:int)=>v>0?ints_concat(a,ints(v)):a),0,fn(a:int,v:int,i:int)=>a+(v+i));",
    "fn chars(s:text)->ints=fold(s,ints(),fn(a:ints,v:int,i:int)=>v>64?ints_concat(a,ints(v)):a);"
  ].join("\n");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const p=compileNative(short,{schema}),q=compileNative(expanded,{schema});
    assert.equal(p.semanticHash,q.semanticHash);
    const text=renderNativeSource(p);
    for(const name of ["sum","count","all","any","filter_ints"])assert.ok(text.includes(name+"("),text);
    assert.equal(compileNative(text,{schema}).semanticHash,p.semanticHash);
    const js=(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p).source))).nativeFunctions;
    for(const xs of [[],[0n],[-8n,2n,3n,0n,10n**80n]]){
      const k=2n,expected=[
        ["total",{xs,k},xs.reduce((a,v)=>a+v*k,0n)],
        ["occurrences",{xs,k},BigInt(xs.filter(v=>v===k).length)],
        ["valid",{xs},xs.every(v=>v>=0n)],
        ["any_valid",{xs},xs.some(v=>v>=0n)],
        ["chosen",{xs},xs.filter((v,i)=>v>BigInt(i))],
        ["constant",{xs},3n*BigInt(xs.length)],
        ["indexed",{xs},xs.map(v=>2n*v)],
        ["nested",{xs},xs.filter(v=>v>0n).reduce((a,v,i)=>a+v+BigInt(i),0n)]
      ];
      for(const [name,args,value] of expected){
        assert.deepEqual(runNativeProgram(p,name,args),value,name);
        assert.deepEqual(js[name](...Object.values(args)),value,name);
      }
    }
    for(const s of ["","aZ!\ud83d\ude00","\u0000\ud800"]){
      const expected=s.split("").map(v=>BigInt(v.charCodeAt(0))).filter(v=>v>64n);
      assert.deepEqual(js.chars(s),expected);
      assert.deepEqual(runNativeProgram(p,"chars",{s}),expected);
    }
    assert.equal(compileNativeDelta(p,"total=sum(xs,fn(v,i)=>v*k);").semanticHash,p.semanticHash);
    const contextual=compileNative("fn sum(x:int)=x+1; fn use(x:int)=sum(x); fn own(all:int)=all+1;",{schema});
    assert.equal(runNativeProgram(contextual,"use",{x:7}),8n);
    assert.equal(runNativeProgram(contextual,"own",{all:7}),8n);
  }
  for(const source of [
    "fn f(xs:ints)=sum(xs,fn(v)=>true);",
    "fn f(xs:ints)=count(xs,fn(v)=>v);",
    "fn f(xs:ints)=all(xs,fn(v)=>v);",
    "fn f(xs:ints)=any(xs,fn(v:bool)=>v);",
    "fn f(xs:ints)=filter_ints(xs,fn(v)=>v);",
    "fn f(xs:ints)=sum(xs,fn(v,i,k)=>v);",
    "fn f(xs:ints)=sum(xs);",
    "fn f(x:int)=sum(x,fn(v)=>v);"
  ])assert.throws(()=>compileNative(source),/GS /,source);
});
