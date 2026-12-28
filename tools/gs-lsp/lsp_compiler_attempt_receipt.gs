import "tools/gs-lsp/lsp_diagnostic_publication_plan.gs"

// Local compiler ATTEMPT result receipt, not a compiler-consumed inventory,
// authenticated hosted proof or publication authority. The caller-certified
// fixed local fixture runner captures actual argv/environment, normal exit,
// exact stdout/stderr/artifact and reads every declared source and pinned
// compiler/stage byte file before/after. Equality of sampled pre/post bytes
// does NOT prove no transient change, actual consumed bytes, or graph edges.
// This library performs no file/process/editor/network operations.
//
// Input4096 slots: schema,attempt ID,exit,flags(1 fixed no-cache local),
// argv ptr/len,env ptr/len,stdout ptr/len,stderr ptr/len,artifact ptr/len,
// seed pre ptr/len,seed post ptr/len,stage manifest pre ptr/len,post ptr/len,
// exact executable path ptr/len,artifact path ptr/len,source count,stage
// count(7),artifact absent before(1),signal(0),capture complete(1),reserved.
// Source rows+256 stride64 pre/post ptr/len,exact declared path ptr/len,
// reserved zero. Stage rows+512 stride64 pre/post ptr/len,reserved zero.
// Receipt8192 header: schema,outcome(1 exact success/2 mapped diagnostic
// failure/3 unknown failure),attempt,session,barrier gen,compile id,count,
// exit,argv/env/stdout/stderr/artifact lengths,diagnostic status,module,
// actual_consumed_graph(always0),capture scope(1),stage count(7).
// +256 manifest seal,+288 seed SHA,+320 stage manifest SHA,+352 argv SHA,
// +384 env SHA,+416 stdout SHA,+448 stderr SHA,+480 artifact SHA,
// +512 receipt seal,+544 executable path SHA,+576 artifact path SHA.
// Source rows+1024 stride128 idx/raw len/version/epoch, raw SHA+32,ticket
// seal+64,path SHA+96. Stage rows+2048 stride64 index/length/digest+32.
// Typed diagnostic receipt+4096 and projected POINT/null+5120 only on
// normal failure. Unknown never invents location. Work840000, all distinct.
// 0 exact local capture receipt, 19 stale, 20 invalid, 21 unsupported
// process outcome. No result authorizes editor mutation or clear by itself.

/// Return fixed caller-owned compiler attempt receipt storage.
fn ldat_receipt_bytes()->int = 8192;
/// Return bounded distinct work arena bytes.
fn ldat_work_bytes()->int = 840000;
/// Locate one fixed source capture row.
fn ldat_source_row(input:int,i:int)->int = input+256+i*64;
/// Locate one fixed stage capture row.
fn ldat_stage_row(input:int,i:int)->int = input+512+i*64;
/// Hash exact bounded raw bytes using reusable caller arena.
effect(mmap) fn ldat_sha(p:int,n:int,w:int,out:int)->int =
  n<0 || n>1048576 || (n>0 && p<=0) ? 0 :
  s256f_digest_buf_arena(s256f_arena_init(w+805000),n==0 ? w+781000 : p,n,out)==0 ? 1 : 0;
/// Clear incomplete receipt entirely.
fn ldat_drop(r:int,code:int)->int = code+(iterate(ldp_zero_step,1024,0,r)&0);
/// Require exact canonical locally captured before/after byte equality.
fn ldat_pair(a:int,n:int,b:int,m:int)->int =
  n<0 || n>1048576 || n!=m || (n>0 && (a<=0 || b<=0)) ? 0 :
  n==0 ? 1 : lsc_equal(a,b,n);
/// Scan to the first literal byte within a checked half-open interval.
fn ldat_find_step(pos:int,i:int,b:int,hi:int,d:int)->int = pos<hi && buf_byte(b,pos)!=d ? pos+1 : pos;
/// Find one separator or end without unbounded scan.
fn ldat_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(ldat_find_step,hi-lo,lo,b,hi,d);
/// Return known exact stage filename bytes at caller scratch.
fn ldat_stage_name(t:int,i:int)->int =
  i==0 ? 18+((buf_set_u64(t,0,7164793118483510119)+buf_set_u64(t,8,7290820304978470248)+buf_set_u64(t,16,26220))&0) :
  i==1 ? 34+((buf_set_u64(t,0,8227343653525545326)+buf_set_u64(t,8,7810699038183875429)+buf_set_u64(t,16,8243112814930832742)+buf_set_u64(t,24,7290897292518321197)+buf_set_u64(t,32,26220))&0) :
  i==2 ? 31+((buf_set_u64(t,0,8227343653525545326)+buf_set_u64(t,8,7882756632221803365)+buf_set_u64(t,16,7596496640818836585)+buf_set_u64(t,24,28829629451629934))&0) :
  i==3 ? 35+((buf_set_u64(t,0,8227343653525545326)+buf_set_u64(t,8,7955940126166573925)+buf_set_u64(t,16,8028075781285639283)+buf_set_u64(t,24,3347126066503298414)+buf_set_u64(t,32,3289971))&0) :
  i==4 ? 33+((buf_set_u64(t,0,8227343653525545326)+buf_set_u64(t,8,8246140827155260261)+buf_set_u64(t,16,3274802424726252143)+buf_set_u64(t,24,7810700223645116780)+buf_set_u64(t,32,102))&0) :
  i==5 ? 41+((buf_set_u64(t,0,8299401247563473262)+buf_set_u64(t,8,7955940130210084207)+buf_set_u64(t,16,3276776026909074806)+buf_set_u64(t,24,3274791361041757538)+buf_set_u64(t,32,7810700223645116780)+buf_set_u64(t,40,102))&0) :
  i==6 ? 42+((buf_set_u64(t,0,8299401247563473262)+buf_set_u64(t,8,7955940130210084207)+buf_set_u64(t,16,3276776026909074806)+buf_set_u64(t,24,8243124901069940082)+buf_set_u64(t,32,7290897292518321197)+buf_set_u64(t,40,26220))&0) :
  0;
/// Decode canonical lowercase hexadecimal stage digest byte.
fn ldat_hex(c:int)->int = c>=48 && c<=57 ? c-48 : c>=97 && c<=102 ? c-87 : -1;
/// Decode one exact stage-manifest SHA byte, rejecting invalid characters.
fn ldat_hex_step(ok:int,i:int,p:int,out:int)->int =
  ok==0 ? 0 : let a=ldat_hex(buf_byte(p,i*2)),b=ldat_hex(buf_byte(p,i*2+1)) in
  a<0 || b<0 ? 0 : 1+(buf_set_byte(out,i,a*16+b)&0);
/// Validate each exact before/after stage artifact against canonical manifest line.
effect(mmap) fn ldat_stage_step(pos:int,i:int,input:int,r:int,w:int)->int =
  pos<0 ? -1 :
  let b=ldp_get(input,18),n=ldp_get(input,19),t=w+781000,row=ldat_stage_row(input,i),dst=r+2048+i*64 in
  let len=ldat_stage_name(t,i),a=ldp_get(row,0),an=ldp_get(row,1),z=ldp_get(row,2),zn=ldp_get(row,3),end=pos+66+len in
  len<=0 || end>=n || buf_byte(b,pos+64)!=32 || buf_byte(b,pos+65)!=32 || buf_byte(b,end)!=10 ||
    lsc_equal(b+pos+66,t,len)!=1 || iterate(ldat_hex_step,32,1,b+pos,t+128)!=1 ||
    an<=0 || ldat_pair(a,an,z,zn)!=1 || iterate(ldm_zero_byte_step,32,1,row+32)!=1 ? -1 :
  ldat_sha(a,an,w,dst+32)!=1 || lsc_equal(dst+32,t+128,32)!=1 ? -1 :
  end+1+((buf_set_u64(dst,0,i)+buf_set_u64(dst,8,an))&0);
/// Validate exact declared member source bytes and path identity in both local reads.
effect(mmap) fn ldat_source_step(ok:int,i:int,input:int,m:int,r:int,w:int)->int =
  ok!=1 ? 0 : let row=ldat_source_row(input,i),t=ldm_ticket(m,i),dst=r+1024+i*128 in
  let a=ldp_get(row,0),an=ldp_get(row,1),b=ldp_get(row,2),bn=ldp_get(row,3),p=ldp_get(row,4),pn=ldp_get(row,5) in
  an!=ldp_get(t,5) || pn!=ldp_get(t,7) || ldat_path(p,pn,w)!=1 || lsc_equal(p,t+1280,pn)!=1 ||
    ldat_pair(a,an,b,bn)!=1 || iterate(ldm_zero_byte_step,16,1,row+48)!=1 ? 0 :
  ldat_sha(a,an,w,dst+32)!=1 || lsc_equal(dst+32,t+128,32)!=1 || ldat_sha(p,pn,w,dst+96)!=1 ? 0 :
  1+((buf_set_u64(dst,0,i)+buf_set_u64(dst,8,an)+buf_set_u64(dst,16,ldp_get(t,4))+
    buf_set_u64(dst,24,ldp_get(t,3))+buf_copy(dst+64,t+192,32))&0);
/// Emit exact fixed argv token and length for the local benign CLI capture contract.
fn ldat_arg_literal(t:int,i:int)->int =
  i==1 ? 13+((buf_set_u64(t,0,8026308938844876077)+buf_set_u64(t,8,435610546285))&0) :
  i==4 ? 5+((buf_set_u64(t,0,452790005037))&0) :
  i==5 ? 9+((buf_set_u64(t,0,7957694959391485229)+buf_set_u64(t,8,115))&0) :
  i==6 ? 1+((buf_set_u64(t,0,48))&0) :
  i==7 ? 9+((buf_set_u64(t,0,8241987958600838445)+buf_set_u64(t,8,115))&0) :
  i==8 ? 1+((buf_set_u64(t,0,48))&0) :
  0;
/// Match all nine actual NUL-terminated argv fields to the fixed command shape.
fn ldat_arg_step(pos:int,i:int,input:int,m:int,w:int)->int =
  pos<0 ? -1 : let b=ldp_get(input,4),n=ldp_get(input,5),root=ldm_ticket(m,ldp_get(m,2)),t=w+781000 in
  let p=i==0 ? ldp_get(input,22) : i==2 ? root+1280 : i==3 ? ldp_get(input,24) : t,
    len=i==0 ? ldp_get(input,23) : i==2 ? ldp_get(root,7) : i==3 ? ldp_get(input,25) : ldat_arg_literal(t,i) in
  len<=0 || pos+len>=n || buf_byte(b,pos+len)!=0 || lsc_equal(b+pos,p,len)!=1 ? -1 : pos+len+1;
/// Validate exact local no-cache environment and no extra variables in capture.
fn ldat_env(p:int,n:int,t:int)->int =
  let z=buf_set_u64(t,0,6000765291700961616)+buf_set_u64(t,8,6867794127536278623)+buf_set_u64(t,16,13859641633227075) in n==24 && lsc_equal(p,t+(z&0),n)==1 ? 1 : 0;
/// Require exact native normal FAILURE stdout from the fixed det-compile command.
fn ldat_failure_stdout(p:int,n:int,t:int)->int =
  let z=buf_set_u64(t,0,4189022085448540795)+buf_set_u64(t,8,7885630519426507810)+buf_set_u64(t,16,8296241989811988848)+buf_set_u64(t,24,2466321625225912692)+buf_set_u64(t,32,7071262890745479494)+buf_set_u64(t,40,3184108856190268537)+buf_set_u64(t,48,3184108856207041570)+buf_set_u64(t,56,7596551603732445730)+buf_set_u64(t,64,8296242049215259490)+buf_set_u64(t,72,2466321362154840424)+buf_set_u64(t,80,687394) in n==83 && lsc_equal(p,t+(z&0),n)==1 ? 1 : 0;
/// Check normalized absolute lexical path segments; do not infer physical aliases.
fn ldat_path_step(ok:int,i:int,p:int,n:int)->int =
  ok==0 ? 0 : let c=buf_byte(p,i),prev=i==0 ? 0 : buf_byte(p,i-1) in
  (c==47 && i>0 && prev==47) ||
  (c==46 && i>0 && prev==47 && (i+1==n || buf_byte(p,i+1)==47 ||
    (buf_byte(p,i+1)==46 && (i+2==n || buf_byte(p,i+2)==47)))) ? 0 : 1;
/// Validate exact normalized absolute lexical path without filesystem lookups.
effect(mmap) fn ldat_path(p:int,n:int,w:int)->int =
  p<=0 || n<=1 || n>1024 || buf_byte(p,0)!=47 || buf_byte(p,n-1)==47 ||
    iterate(ldat_path_step,n,1,p,n)!=1 ? 0 : ldp_text_valid(p,n,w+524320);
/// Reject capture output path aliasing any declared source path.
fn ldat_path_alias(v:int,i:int,m:int,p:int,n:int)->int =
  v!=0 ? v : let t=ldm_ticket(m,i) in ldp_get(t,7)==n && lsc_equal(t+1280,p,n)==1 ? 1 : 0;
/// Validate exact current seed and stage stack capture; no actual execution identity claim.
effect(mmap) fn ldat_stack(input:int,m:int,r:int,w:int)->int =
  let a=ldp_get(input,14),n=ldp_get(input,15),b=ldp_get(input,16),bn=ldp_get(input,17),
    s=ldp_get(input,18),sn=ldp_get(input,19),t=ldp_get(input,20),tn=ldp_get(input,21) in
  n<=0 || sn<=0 || sn>4096 || ldat_pair(a,n,b,bn)!=1 || ldat_pair(s,sn,t,tn)!=1 ? 0 :
  ldat_sha(a,n,w,r+288)!=1 || lsc_equal(r+288,m+128,32)!=1 || ldat_sha(s,sn,w,r+320)!=1 ? 0 :
  iterate(ldat_stage_step,7,0,input,r,w)==sn ? 1 : 0;
/// Classify exact local outcome; unknown diagnostic failure cannot invent a location.
effect(mmap) fn ldat_outcome(bar:int,cache:int,m:int,input:int,r:int,w:int)->int =
  let code=ldp_get(input,2),log=ldp_get(input,8),n=ldp_get(input,9),err=ldp_get(input,10),en=ldp_get(input,11),
    art=ldp_get(input,12),an=ldp_get(input,13),tmp=w+780000,succ=w+780128,dr=r+4096,point=r+5120 in
  code==0 ?
    (en!=0 || art<=0 || an<64 ? 0 :
      let z=buf_set_u64(tmp,0,log)+buf_set_u64(tmp,8,n)+buf_set_u64(tmp,16,art)+buf_set_u64(tmp,24,an)+buf_set_u64(tmp,32,0) in
      ldq_success(m,tmp+(z&0),succ,w)!=1 ? 0 : 1+(buf_set_u64(r,112,-1)&0)) :
  code!=1 || art!=0 || an!=0 || ldat_failure_stdout(log,n,w+781000)!=1 ? 0 :
  en==0 ? (let z=ldm_no_range(point,20) in 3+((buf_set_u64(r,104,20)+buf_set_u64(r,112,-1)+z)&0)) :
  let rc=ldm_receipt(m,err,en,dr,w) in
  rc==201 ? 0 :
  let p=ldm_project(bar,cache,m,dr,err,en,w,point) in
  p==19 || p==201 ? 0 :
  (p==17 ? 2 : 3)+((buf_set_u64(r,104,p)+buf_set_u64(r,112,p==17 ? ldp_get(point,7) : -1))&0);
/// Recompute exact receipt seal with the fixed seal field zero.
effect(mmap) fn ldat_digest(r:int,w:int,out:int)->int =
  let t=w+808000,z=buf_copy(t,r,8192),q=iterate(ldp_zero_step,4,0,t+512+(z&0)) in ldat_sha(t+(q&0),8192,w,out);
/// Build exact bounded caller-certified local compiler attempt receipt.
effect(mmap) fn ldat_bind(bar:int,cache:int,m:int,input:int,r:int,w:int)->int =
  r<=0 || w<=0 ? 201 : let clear=iterate(ldp_zero_step,1024,0,r) in
  input<=0 || ldm_shape(m,w)!=1 ? 20+(clear&0) : ldm_current(bar,cache,m,w)!=1 ? 19 :
  let count=ldp_get(m,1),argv=ldp_get(input,4),al=ldp_get(input,5),env=ldp_get(input,6),el=ldp_get(input,7),
    out=ldp_get(input,8),ol=ldp_get(input,9),err=ldp_get(input,10),en=ldp_get(input,11),art=ldp_get(input,12),an=ldp_get(input,13),
    exe=ldp_get(input,22),xl=ldp_get(input,23),dest=ldp_get(input,24),dl=ldp_get(input,25) in
  ldp_get(input,0)!=1 || ldp_get(input,1)<=0 || ldp_get(input,3)!=1 || ldp_get(input,26)!=count ||
    ldp_get(input,27)!=7 || ldp_get(input,28)!=1 || ldp_get(input,30)!=1 || ldp_get(input,31)!=0 ? 20 :
  ldp_get(input,29)!=0 || (ldp_get(input,2)!=0 && ldp_get(input,2)!=1) ? 21 :
  argv<=0 || al<=0 || al>8192 || env<=0 || el<=0 || el>1024 || out<=0 || ol<=0 || ol>4096 ||
    en<0 || en>65536 || (en>0 && err<=0) || an<0 || an>1048576 || (an>0 && art<=0) ||
    ldat_path(exe,xl,w)!=1 || ldat_path(dest,dl,w)!=1 ||
    (xl==dl && lsc_equal(exe,dest,xl)==1) || iterate(ldat_path_alias,count,0,m,dest,dl)!=0 ||
    iterate(ldat_arg_step,9,0,input,m,w)!=al || ldat_env(env,el,w+781000)!=1 ? 20 :
  ldat_stack(input,m,r,w)!=1 || iterate(ldat_source_step,count,1,input,m,r,w)!=1 ? ldat_drop(r,20) :
  let outcome=ldat_outcome(bar,cache,m,input,r,w) in outcome==0 ? ldat_drop(r,20) :
  ldat_sha(argv,al,w,r+352)!=1 || ldat_sha(env,el,w,r+384)!=1 || ldat_sha(out,ol,w,r+416)!=1 ||
    ldat_sha(err,en,w,r+448)!=1 || ldat_sha(art,an,w,r+480)!=1 ||
    ldat_sha(exe,xl,w,r+544)!=1 || ldat_sha(dest,dl,w,r+576)!=1 ? ldat_drop(r,20) :
  let z=buf_set_u64(r,0,1)+buf_set_u64(r,8,outcome)+buf_set_u64(r,16,ldp_get(input,1))+
    buf_set_u64(r,24,ldp_get(m,4))+buf_set_u64(r,32,ldp_get(m,5))+buf_set_u64(r,40,ldp_get(m,3))+
    buf_set_u64(r,48,count)+buf_set_u64(r,56,ldp_get(input,2))+buf_set_u64(r,64,al)+buf_set_u64(r,72,el)+
    buf_set_u64(r,80,ol)+buf_set_u64(r,88,en)+buf_set_u64(r,96,an)+buf_set_u64(r,128,1)+buf_set_u64(r,136,7)+
    buf_copy(r+256,m+160,32) in
  ldm_current(bar,cache,m,w)!=1 ? ldat_drop(r+(z&0),19) :
  ldat_digest(r+(z&0),w,w+816192)!=1 ? ldat_drop(r,20) : buf_copy(r+512,w+816192,32)&0;
/// Rebuild exact receipt against still-current declaration and same local capture.
effect(mmap) fn ldat_verify(bar:int,cache:int,m:int,input:int,r:int,w:int)->int =
  r<=0 || w<=0 || ldp_get(r,0)!=1 || ldp_get(r,15)!=0 ? 20 : let tmp=w+820000 in
  let rc=ldat_bind(bar,cache,m,input,tmp,w) in rc!=0 ? rc : lsc_equal(r,tmp,8192)==1 ? 0 : 20;
