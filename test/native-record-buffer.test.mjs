import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {variants,reservedRecords} from "../scripts/legacy-archive/generated/native-storage-tree.mjs";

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

test("range-specialized records preserve signedness, exact wide results and raw-word ABI",()=>{
  const source=[
    "fn sub(a:int,b:int)->int=a-b;",
    "fn add(a:int,b:int)->int=a+b;",
    "fn lt(a:int,b:int)->bool=a<b;",
    "fn neg(a:int)->int= -a;",
    "fn small(a:int)->int=a+1;",
    "fn read(s:ints,n:int)->int=ints_get(s,2*n,0);",
    "fn derived(s:ints,n:int)->int=read(s,n)+1;",
    "fn use(s:ints,n:int,b:bool)->int=(b?derived(s,n):read(s,n))+derived(s,n);",
    "fn step(n:int,i:int)->int=n==0?256:-1;",
    "fn recurrence(n:int)->int=iterate(step,n,0);",
    "fn assign(s:ints,a:int)->ints=ints_set(s,0,a);",
    "fn change(s:ints,b:bool)->ints=ints_set(ints_set(s,0,9),2,b?read(s,0):read(s,0)+1);"
  ].join("\n"),p=compileNative(source),u=4294967295n,slo=-2147483648n,shi=2147483647n;
  const entryDomains={
    sub:{a:[0n,u],b:[0n,u]},add:{a:[0n,u],b:[0n,u]},lt:{a:[slo,shi],b:[0n,u]},
    neg:{a:[slo,shi]},small:{a:[0,254]},read:{n:[slo,shi]},derived:{n:[0,u]},
    use:{n:[0,u]},recurrence:{n:[-20,20]},assign:{a:[0n,u]}
  };
  const options={fields:scalarFields,entryDomains,wordABI:true};
  const narrow=compileNativeRecordBuffer(p,options),wide=compileNativeRecordBuffer(p,{...options,specialize:false});
  assert.ok(narrow.optimization.narrowParameters>0);
  assert.ok(narrow.optimization.narrowArithmetic>0);
  assert.ok(narrow.optimization.narrowComparisons>0);
  assert.equal(wide.optimization.narrowParameters,0);
  const a=instance(narrow),b=instance(wide),cap=4;
  const av=new Uint32Array(a.memory.buffer,0,cap),bv=new Uint32Array(b.memory.buffer,0,cap);
  av.set([Number(u),2147483648,17,0]);bv.set(av);
  function snapshot(){return Array.from(av,(v)=>[BigInt(v),0n]).flat();}
  function check(name,args,parameters){
    const mathematical=runNativeProgram(p,name,parameters);
    const expected=typeof mathematical==="boolean"?Number(mathematical):mathematical;
    assert.equal(a.run[name](cap,...args),expected,name);
    assert.equal(b.run[name](cap,...args),expected,name);
    const signature=narrow.wordSignatures[name],wordArgs=args.map((v,i)=>signature.parameters[i]==="i64"?BigInt(v):Number(v));
    let result=a.run[name+"$word"](cap,...wordArgs);
    if(signature.result==="u32")result=BigInt(result>>>0);
    if(signature.result==="s32")result=BigInt(result);
    assert.equal(result,expected,name+" raw word");
  }
  for(const x of [0n,1n,2147483647n,2147483648n,u])for(const y of [0n,1n,2147483648n,u]){
    for(const name of ["sub","add"])check(name,[x,y],{a:x,b:y});
  }
  for(const x of [slo,-1n,0n,1n,shi]){
    check("neg",[x],{a:x});
    for(const y of [0n,2147483648n,u])check("lt",[x,y],{a:x,b:y});
  }
  for(const n of [-20n,-1n,0n,1n,2n,3n,20n])check("recurrence",[n],{n});
  for(const n of [slo,-1n,0n,1n,4n,shi])check("read",[n],{s:snapshot(),n});
  for(const n of [0n,1n,4n,u]){
    check("derived",[n],{s:snapshot(),n});
    for(const flag of [false,true])check("use",[n,Number(flag)],{s:snapshot(),n,b:flag});
  }
  check("small",[254n],{a:254n});
  for(const invalid of [()=>a.run.small(cap,255n),()=>a.run.small$word(cap,255),
    ()=>a.run.assign(cap,-1n),()=>a.run.assign(cap,u+1n),()=>a.run.lt(cap,slo-1n,0n)])
    assert.throws(invalid,WebAssembly.RuntimeError);
  for(const n of [0n,2147483648n,u]){
    a.run.assign$word(cap,Number(n));b.run.assign(cap,n);
    assert.equal(BigInt(av[0]),n);assert.deepEqual(av,bv);
    const expected=runNativeProgram(p,"change",{s:snapshot(),b:true});
    a.run.change$word(cap,1);b.run.change(cap,1);
    assert.deepEqual(snapshot(),expected);assert.deepEqual(av,bv);
  }
  assert.throws(()=>compileNativeRecordBuffer(p,{...options,fields:[{base:0,stride:4,offset:0,kind:"constructor"}]}),/invalid field layout/);
});

test("record specialization shares identical physical functions and does not leak locals across conditional branches",()=>{
  const p=compileNative([
    "fn equal_a(x:int)->int=x+1;",
    "fn equal_b(x:int)->int=x+1;",
    "fn read(s:ints,n:int)->int=ints_get(s,2*n,0);",
    "fn select(s:ints,n:int,b:bool)->int=(b?read(s,n)+read(s,n):0)+read(s,n);",
    "fn other(s:ints,n:int,b:bool)->int=(b?0:read(s,n)+read(s,n))+read(s,n);",
    "fn both(s:ints,n:int,b:bool)->int=(b?read(s,n):read(s,n+1))+read(s,n);",
    "fn change(s:ints,n:int)->ints=ints_set(ints_set(s,0,1),2,read(s,n)+read(s,n));"
  ].join("\n"));
  const domains={equal_a:{x:[0,10]},equal_b:{x:[0,10]},select:{n:[0,2]},other:{n:[0,2]},both:{n:[0,2]},change:{n:[0,2]}};
  const c=compileNativeRecordBuffer(p,{fields:scalarFields,entryDomains:domains,wordABI:true});
  assert.ok(c.optimization.identicalBodies>0);
  assert.ok(c.optimization.sharedScalarReads>0);
  const {memory,run}=instance(c),v=new Uint32Array(memory.buffer,0,4);v.set([7,8,9,10]);
  const state=()=>Array.from(v,x=>[BigInt(x),0n]).flat();
  for(const n of [0n,1n,2n])for(const flag of [false,true])for(const name of ["select","other","both"]){
    assert.equal(run[name](4,n,Number(flag)),runNativeProgram(p,name,{s:state(),n,b:flag}));
  }
  assert.equal(run.equal_a(4,10n),11n);assert.equal(run.equal_b(4,10n),11n);
  const expected=runNativeProgram(p,"change",{s:state(),n:0n});
  run.change(4,0n);assert.deepEqual(state(),expected);
});


test("a fused GS transition takes an extent and executes a dependent region without host roots",()=>{
  const p=compileNative(readFileSync(new URL("../src/selfhost/storage-tree.gs",import.meta.url),"utf8"));
  for(const width of [4,8])for(const bySize of [false,true]){
    const cap=112,start=96,count=12,flag=bySize?1:0,Coord=width===4?Uint32Array:Float64Array;
    const {memory,run}=instance({bytes:Buffer.from(variants[width].hex,"hex")});
    const offsets=new Coord(memory.buffer,0,cap),lengths=new Coord(memory.buffer,width*cap,cap),
      maximums=new Coord(memory.buffer,2*width*cap,cap),links=new Uint32Array(memory.buffer,3*width*cap,2*cap),
      heights=new Uint8Array(memory.buffer,(3*width+8)*cap,cap),
      bytes=new Uint8Array(memory.buffer,0,cap*(3*width+9));
    const snapshot=()=>Array.from({length:cap},(_,id)=>[offsets[id],lengths[id],maximums[id],links[2*id],links[2*id+1],heights[id]].map(BigInt)).flat();
    const prefix=width===4?2**31:2**45;
    let root=0;
    for(let id=reservedRecords;id<start;id++){
      offsets[id]=prefix+256*id;lengths[id]=maximums[id]=20+id%13;heights[id]=1;
      run.avl_insert(cap,BigInt(root),BigInt(id),flag,BigInt(heights[root]+1));root=links[3];
    }
    const initial=Buffer.from(bytes),initialRoot=root;
    for(const need of [8,20,200]){
      bytes.set(initial);root=initialRoot;
      const limit=BigInt(heights[root]+1),n=Number(run.avl_find(cap,BigInt(root),BigInt(need),limit));
      const offset=offsets[n],length=lengths[n];
      const original=snapshot(),expected=runNativeProgram(p,"avl_take",{s:original,root:BigInt(root),need:BigInt(need),by_size:bySize,limit});
      run.avl_take(cap,BigInt(root),BigInt(need),flag,limit);
      assert.deepEqual(snapshot(),expected);
      assert.equal(links[5],n);
      if(n){
        assert.equal(offsets[2],offset);assert.equal(lengths[2],length);
        if(length!==need){assert.equal(offsets[n],offset+need);assert.equal(lengths[n],length-need);}
      }else assert.equal(links[3],root);
      assert.equal(links[0],0);assert.equal(heights[0],0);
    }
    bytes.set(initial);root=initialRoot;
    for(let i=0;i<count;i++){
      const row=start+i;heights[row]=i%2?2:1;
      lengths[row]=i%2?11+i:24+i;
      if(i%2){const id=reservedRecords+i;links[2*row]=id;offsets[row]=prefix+256*id+7;}
    }
    const commands=Buffer.from(bytes),mathematical=runNativeProgram(p,"avl_region",{s:snapshot(),root:BigInt(root),start:BigInt(start),count:BigInt(count),by_size:bySize});
    for(let i=0;i<count;i++){
      const row=start+i,limit=BigInt(heights[root]+1);
      if(heights[row]===1)links[2*row+1]=Number(run.avl_find(cap,BigInt(root),BigInt(lengths[row]),limit));
      else{
        const args=[cap,BigInt(root),BigInt(links[2*row]),BigInt(offsets[row]),BigInt(lengths[row])];
        if(bySize)run.avl_rekey(...args,flag,limit);else run.avl_resize(...args,limit);
        root=links[3];
      }
    }
    const expected=Buffer.from(bytes);assert.deepEqual(snapshot(),mathematical);
    bytes.set(commands);
    run.avl_region(cap,BigInt(initialRoot),BigInt(start),BigInt(count),flag);
    assert.deepEqual(Buffer.from(bytes),expected);
    bytes.set(commands);
    run.avl_region(cap,BigInt(initialRoot),BigInt(start),5n,flag);
    run.avl_region(cap,BigInt(links[3]),BigInt(start+5),BigInt(count-5),flag);
    assert.deepEqual(Buffer.from(bytes),expected,"chunked region");
    for(const [base,n] of [[0,1],[start,cap-start+1],[start,0]]){
      const before=Buffer.from(bytes);run.avl_region(cap,BigInt(links[3]),BigInt(base),BigInt(n),flag);
      assert.deepEqual(Buffer.from(bytes),before);
    }
  }
});


test("internal record arithmetic may exceed the host integer range without losing exactness",()=>{
  const p=compileNative([
    "fn bump(x:int)->int=x+1;",
    "fn identity(x:int)->int=bump(x)-1;",
    "fn total(x:int,y:int)->int=identity(x+y);",
    "fn save(s:ints,x:int,y:int)->ints=ints_set(s,0,identity(x+y));"
  ].join("\n"));
  const fields=[{base:0,stride:8,offset:0,kind:"exact64"}],
    c=compileNativeRecordBuffer(p,{fields,entries:["total","save"]}),
    {memory,run}=instance(c),max=9007199254740991n;
  assert.equal(run.total(1,max,max),2n*max);
  assert.equal(run.total(1,-max,-max),-2n*max);
  assert.throws(()=>run.total(1,max+1n,0n),WebAssembly.RuntimeError);
  run.save(1,max,-1n);
  assert.equal(new Float64Array(memory.buffer)[0],Number(max-1n));
  assert.throws(()=>run.save(1,max,1n),WebAssembly.RuntimeError);
  assert.equal(new Float64Array(memory.buffer)[0],Number(max-1n));
});

test("relocated record entries guard the entire logical span before memory effects",()=>{
  const p=compileNative("fn write(s:ints,i:int,v:int)->ints=ints_set(s,i,v); fn read(s:ints,i:int)->int=ints_get(s,i,-1);");
  const c=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"s32"}],
    entries:["write","read"],relocatable:true,wordABI:true});
  const {memory,run}=instance(c),a=new Int32Array(memory.buffer);
  a.fill(-10);
  run.write(4,32,0n,11n);run.write(4,64,3n,22n);
  assert.equal(run.read(4,32,0n),11n);assert.equal(run.read(4,64,3n),22n);
  assert.equal(run.read(4,32,4n),-1n);
  assert.equal(a[7],-10);assert.equal(a[12],-10);
  const before=Buffer.from(memory.buffer).slice();
  for(const args of [[4,a.byteLength-4,0n,1n],[4,0xfffffffc,0n,1n],[4,-1,0n,1n],[0xffffffff,0,0n,1n]])
    assert.throws(()=>run.write(...args),WebAssembly.RuntimeError);
  assert.deepEqual(Buffer.from(memory.buffer),before);
});


test("multiple record regions have independent lengths and reject writable aliases before stores",()=>{
  const p=compileNative([
    "fn step(s:ints,i:int,t:ints,u:ints)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0)-ints_get(u,i,0));",
    "fn mix(t:ints,n:int,s:ints,u:ints)->ints=iterate(step,n,t,s,u);",
    "fn read(a:ints,b:ints,i:int)->int=ints_get(a,i,100)+ints_get(b,i,200)+ints_len(a)-ints_len(b);"
  ].join("\n")),c=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"s32"}],
    entries:["mix","read"],entryDomains:{mix:{n:[0,16]},read:{i:[-1,16]}},relocatable:true,multiRegion:true,wordABI:true});
  const {memory,run}=instance(c),words=new Int32Array(memory.buffer);
  words.fill(-99);words.set([1,2,3,4],0);words.set([10,20],8);words.set([5,7,9],16);
  run.mix(4,0,2,32,3,64,4n);
  assert.deepEqual([...words.slice(0,4)],[6,15,-6,4]);
  assert.deepEqual([...words.slice(8,10)],[10,20]);
  assert.deepEqual([...words.slice(16,19)],[5,7,9]);
  assert.equal(run.read(4,0,2,32,3n),206n);
  assert.equal(run.read(4,0,2,0,0n),14n);
  const before=Buffer.from(memory.buffer).slice();
  run.mix(4,0,2,32,2,32,4n);
  assert.deepEqual(Buffer.from(memory.buffer),before);
  for(const args of [[4,0,2,4,3,64,4n],[4,0,2,32,3,12,4n],
    [4,0,2,32,3,words.byteLength-4,4n],[4,0,2,0xfffffffc,3,64,4n]])
    assert.throws(()=>run.mix(...args),WebAssembly.RuntimeError);
  assert.deepEqual(Buffer.from(memory.buffer),before);
  assert.equal(c.wordSignatures.mix.regions,3);
  assert.equal(c.wordSignatures.read.regions,2);
});
