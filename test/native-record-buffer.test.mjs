import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {variants,reservedRecords} from "../src/generated/native-storage-tree.mjs";

const scalarFields=[{base:0,stride:4,offset:0,kind:"u32"},{base:4,stride:1,offset:0,kind:"u8"}];
function instance(code,minimum=1){
  const memory=new WebAssembly.Memory({initial:minimum});
  return {memory,run:new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}}).exports};
}
test("record lowering preserves old-version operands, out-of-range access and counted recurrence",()=>{
  const p=compileNative([
    "fn update(s:ints,x:int)->ints=ints_set(ints_set(s,0,x),2,ints_get(s,0,0));",
    "fn read(s:ints,n:int,d:int)->int=ints_get(s,2*n,d);",
    "fn inc(s:ints,i:int)->ints=ints_set(s,0,ints_get(s,0,0)+i+1);",
    "fn loop(s:ints,n:int)->ints=iterate(inc,n,s);",
    "fn idle(s:ints,i:int)->ints=ints_get(s,0,0)>=7?s:ints_set(s,0,ints_get(s,0,0)+1);",
    "fn settle(s:ints,n:int)->ints=iterate(idle,n,s);",
    "fn next(n:int,i:int)->int=n==0?1:n==1?2:n==2?3:n==3?4:5;",
    "fn scalar_loop(n:int)->int=iterate(next,n,0);",
    "fn write(s:ints,n:int,v:int)->ints=ints_set(s,2*n+1,v);",
    "fn choose(s:ints,b:bool)->ints=b?ints_set(s,0,1):s;"
  ].join("\n"));
  const code=compileNativeRecordBuffer(p,{fields:scalarFields,minimumRecords:2});
  const {memory,run}=instance(code),cap=4,words=new Uint32Array(memory.buffer,0,cap),small=new Uint8Array(memory.buffer,4*cap,cap);
  const snapshot=()=>Array.from({length:cap},(_,i)=>[BigInt(words[i]),BigInt(small[i])]).flat();
  const check=(name,args,params)=>{
    const expected=runNativeProgram(p,name,{s:snapshot(),...params});run[name](cap,...args);
    assert.deepEqual(snapshot(),expected,name);
  };
  words[0]=9;words[1]=4;
  check("update",[5n],{x:5n});assert.equal(words[1],9);
  assert.equal(run.read(cap,-1n,123n),123n);
  assert.equal(run.read(cap,4n,123n),123n);
  assert.equal(run.read(cap,0n,123n),5n);
  check("loop",[4n],{n:4n});assert.equal(words[0],15);
  words[0]=0;check("settle",[100n],{n:100n});assert.equal(words[0],7);
  assert.equal(run.scalar_loop(cap,100n),5n);
  check("write",[-1n,256n],{n:-1n,v:256n});
  check("write",[2n,255n],{n:2n,v:255n});
  const before=snapshot();
  for(const attempt of [
    ()=>run.write(cap,2n,256n),
    ()=>run.update(1,5n),
    ()=>run.update(20000,5n),
    ()=>run.update(cap,9007199254740992n),
    ()=>run.choose(cap,2)
  ])assert.throws(attempt,WebAssembly.RuntimeError);
  assert.deepEqual(snapshot(),before);
  assert.throws(()=>compileNativeRecordBuffer(compileNative("fn product(a:int,b:int)->int=a*b;"),{fields:scalarFields}),/exact i64 range/);
  assert.throws(()=>compileNativeRecordBuffer(compileNative("fn f(s:ints,n:int)->int=ints_get(s,n,0);"),{fields:scalarFields}),/statically separated/);
});

test("packed AVL projections preserve mathematical collection semantics and independent tree invariants",()=>{
  const source=readFileSync(new URL("../src/selfhost/storage-tree.gs",import.meta.url),"utf8"),p=compileNative(source);
  const target=bootstrapTargets.find(t=>t.source==="selfhost/storage-tree.gs");
  assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const cap=128;
  for(const width of [4,8])for(const bySize of [false,true]){
    const {memory,run}=instance({bytes:Buffer.from(variants[width].hex,"hex")}),Coordinate=width===4?Uint32Array:Float64Array;
    const offsets=new Coordinate(memory.buffer,0,cap),lengths=new Coordinate(memory.buffer,width*cap,cap),
      maximums=new Coordinate(memory.buffer,2*width*cap,cap),links=new Uint32Array(memory.buffer,3*width*cap,2*cap),
      heights=new Uint8Array(memory.buffer,(3*width+8)*cap,cap);
    const data=()=>Array.from({length:cap},(_,id)=>[offsets[id],lengths[id],maximums[id],links[2*id],links[2*id+1],heights[id]].map(BigInt)).flat();
    let root=0,seed=0x6bd4a985,checked=0;
    const rng=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
    const live=new Map(),prefix=width===8?2**45:0;
    const compare=(a,b)=>(bySize?a.length-b.length:0)||a.offset-b.offset;
    function invariant(){
      const seen=new Set(),order=[];
      function inspect(id){
        if(!id)return {height:0,max:0};
        assert.ok(live.has(id)&&!seen.has(id),"invalid live reference");seen.add(id);
        const l=inspect(links[2*id]);order.push(id);const r=inspect(links[2*id+1]),row=live.get(id);
        assert.equal(offsets[id],row.offset);assert.equal(lengths[id],row.length);
        assert.ok(Math.abs(l.height-r.height)<=1);
        const height=1+Math.max(l.height,r.height),max=Math.max(row.length,l.max,r.max);
        assert.equal(heights[id],height);assert.equal(maximums[id],max);
        return {height,max};
      }
      inspect(root);assert.equal(seen.size,live.size);
      assert.deepEqual(order,[...live.keys()].sort((a,b)=>compare(live.get(a),live.get(b))));
      for(const need of [1,15,33,64,1000]){
        const want=order.find(id=>live.get(id).length>=need)??0;
        assert.equal(Number(run.avl_find(cap,BigInt(root),BigInt(need),BigInt(heights[root]+1))),want);
      }
    }
    function apply(name,id,row,round){
      const limit=BigInt(heights[root]+1),args={s:undefined,root:BigInt(root),id:BigInt(id),limit};
      let actual=[cap,BigInt(root),BigInt(id)];
      if(row){
        args.offset=BigInt(row.offset);args.length=BigInt(row.length);actual.push(args.offset,args.length);
      }
      if(name!=="avl_resize"){args.by_size=bySize;actual.push(bySize?1:0);}
      actual.push(limit);
      if(round%11===0){args.s=data();const expected=runNativeProgram(p,name,args);run[name](...actual);assert.deepEqual(data(),expected,name);checked++;}
      else run[name](...actual);
      root=links[3];
    }
    for(let i=0;i<360;i++){
      const id=reservedRecords+rng(cap-reservedRecords),old=live.get(id),offset=prefix+id*128+rng(32),length=1+rng(96);
      if(!old){
        offsets[id]=offset;lengths[id]=maximums[id]=length;heights[id]=1;links[2*id]=links[2*id+1]=0;
        apply("avl_insert",id,undefined,i);live.set(id,{offset,length});
      }else if(rng(3)===0){apply("avl_remove",id,undefined,i);live.delete(id);}
      else{apply(bySize?"avl_rekey":"avl_resize",id,{offset,length},i);live.set(id,{offset,length});}
      invariant();
    }
    for(const id of [...live.keys()]){apply("avl_remove",id,undefined,1);live.delete(id);invariant();}
    assert.equal(root,0);assert.ok(checked>=30);
  }
});
