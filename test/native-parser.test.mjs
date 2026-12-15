import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,compileNativeDelta,runNativeProgram} from "../src/native-language.mjs";
import {renderNativeSource} from "../src/native-source.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {nativeFunctions as parser} from "../src/generated/native-parser.mjs";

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
