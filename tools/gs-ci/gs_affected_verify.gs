import "std/arena.gs"
import "std/slice.gs"

// Local affected verification v1: no Git hooks, no shell commands, no stale cache.
// Scope: explicit changed source paths and declared native zero-argument direct recipes.
// Other recipes fail closed, so this never claims complete repository coverage.
// First resolve downstream dependents, then add prerequisites, then order the closure.
/// Constant byte matcher; no allocation for manifest token literals.
effect(mmap) fn qv_const_step(ok:int,i:int,p:int,lo:int,hi:int)->int =
  let c=i<8?((lo>>(8*i))&255):((hi>>(8*(i-8)))&255) in
  ok==1&&buf_byte(p,i)==c?1:0;
/// Compare a bounded NUL-terminated token with a packed constant.
effect(mmap) fn qv_eq_const(p:int,lo:int,hi:int,n:int)->int =
  p<=0||n<1||n>16 ? 0 : iterate(qv_const_step,n,1,p,lo,hi)==1&&buf_byte(p,n)==0?1:0;
/// Materialize one short constant in a private writable mapped page.
effect(mmap) fn qv_literal(a:int,b:int,c:int,d:int,e:int)->int =
  let p=sys_mmap_rw(4096) in
  p<=0 ? 0 : p+((buf_set_u64(p,0,a)+buf_set_u64(p,8,b)+buf_set_u64(p,16,c)+buf_set_u64(p,24,d)+buf_set_u64(p,32,e))&0);
/// Compare byte at a known offset in bounded strings.
effect(mmap) fn qv_eq_step(ok:int,i:int,a:int,b:int)->int =
  ok==1 && buf_byte(a,i)==buf_byte(b,i) ? 1 : 0;
/// Equality requires exact byte lengths.
effect(mmap) fn qv_eqn(a:int,n:int,b:int,m:int)->int =
  a>0 && b>0 && n==m && n>0 ? iterate(qv_eq_step,n,1,a,b) : 0;
/// Compare NUL terminated manifest tokens.
effect(mmap) fn qv_eq(a:int,b:int)->int =
  a>0 && b>0 ? qv_eqn(a,bslice_cstr_len(a,4096),b,bslice_cstr_len(b,4096)) : 0;
/// Return one metadata row's address (a count followed by 32 field pointers).
fn qv_row(t:int,r:int)->int = t+64+r*264;
/// Return a manifest field pointer, or zero for an absent field.
effect(mmap) fn qv_field(t:int,r:int,c:int)->int =
  c>=0 && c<buf_u64(qv_row(t,r),0) ? buf_u64(qv_row(t,r),8+c*8) : 0;
/// Read one bounded chunk, preserving read errors rather than treating them as EOF.
effect(read,mmap) fn qv_read_step(n:int,i:int,fd:int,b:int)->int =
  n<0 ? n : buf_u64(b,2097152)!=0 ? n :
  let got=sys_read(fd,b+n,2097152-n) in
  got<0 ? 0-1 : got==0 ? n+(buf_set_u64(b,2097152,1)&0) :
  n+got>=2097152 ? 0-1 : n+got;
/// Read a local regular input candidate without following its leaf symlink.
effect(openat,read,close,mmap) fn qv_read(path:int,b:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in
  fd<0 ? 0-1 :
  let n=iterate(qv_read_step,512,0,fd,b) in
  let closed=sys_close(fd) in
  n>0 && buf_u64(b,2097152)==1 ? n+(closed&0) : 0-1;
/// Turn tab and LF delimiters into NUL and record exact row and field bounds.
effect(mmap) fn qv_parse_step(t:int,i:int,b:int)->int =
  buf_u64(t,24)!=0 ? t :
  let row=buf_u64(t,0) in let col=buf_u64(t,8) in let begin=buf_u64(t,16) in
  let c=buf_byte(b,i) in
  c==0 || c==13 ? t+(buf_set_u64(t,24,1)&0) :
  c!=9 && c!=10 ? t :
  row>=1024 || col>=32 || i==begin ? t+(buf_set_u64(t,24,1)&0) :
  let r=qv_row(t,row) in
  let w=buf_set_u64(r,8+col*8,b+begin)+buf_set_byte(b,i,0)+buf_set_u64(t,16,i+1) in
  let up=c==10 ? buf_set_u64(r,0,col+1)+buf_set_u64(t,0,row+1)+buf_set_u64(t,8,0) :
    buf_set_u64(t,8,col+1) in t+((w+up)&0);
/// Load a bounded TSV table and reject partial final records.
effect(openat,read,close,mmap) fn qv_table(path:int,t:int,b:int)->int =
  let n=qv_read(path,b) in n<=0 || buf_byte(b,n-1)!=10 ? 0 :
  let done=iterate(qv_parse_step,n,t,b) in
  buf_u64(done,24)==0 && buf_u64(done,0)>1 && buf_u64(done,16)==n ? 1 : 0;
/// Match a token in a comma separated dependency list.
effect(mmap) fn qv_token_step(hit:int,i:int,list:int,token:int,n:int)->int =
  hit==1 ? hit : (i==0 || buf_byte(list,i-1)==44) ?
  (qv_eqn(list+i,n,token,n)==1 && (buf_byte(list,i+n)==0||buf_byte(list,i+n)==44) ? 1 : 0) : 0;
/// Determine membership without substring matches.
effect(mmap) fn qv_token(list:int,token:int)->int =
  list<=0||token<=0 ? 0 :
  let m=bslice_cstr_len(list,4096) in let n=bslice_cstr_len(token,4096) in
  n>0&&m>=n&&m<4096&&n<4096 ? iterate(qv_token_step,m-n+1,0,list,token,n) : 0;
/// Match a declared input token exactly or as a directory boundary.
effect(mmap) fn qv_path_at(hit:int,i:int,inputs:int,path:int)->int =
  hit==1 ? 1 : (i==0 || buf_byte(inputs,i-1)==44) ?
  let m=bslice_cstr_len(inputs+i,4096) in let n=bslice_cstr_len(path,4096) in
  let z=bslice_find_byte(inputs+i,0,m,44) in let l=z<0?m:z in
  l>0 && l<=n && qv_eqn(inputs+i,l,path,l)==1 &&
    (l==n || buf_byte(path,l)==47) ? 1 : 0 : 0;
/// Check exact path and directory-boundary inputs for an affected file.
effect(mmap) fn qv_path(inputs:int,path:int)->int =
  inputs<=0||path<=0 ? 0 :
  let m=bslice_cstr_len(inputs,4096) in m<4096 ? iterate(qv_path_at,m,0,inputs,path) : 0;
/// Return true for simple repo-relative path bytes.
effect(mmap) fn qv_path_lex(ok:int,i:int,p:int)->int =
  let c=buf_byte(p,i) in let prev=i>0?buf_byte(p,i-1):0 in
  ok==1 && ((c>=48&&c<=57)||(c>=65&&c<=90)||(c>=97&&c<=122)||c==95||c==45||c==46||c==47) &&
  !(c==47&&prev==47) && !(c==46&&prev==46) ? 1 : 0;
/// A path must be bounded, relative, nonempty and free of traversal components.
effect(mmap) fn qv_rel(path:int)->int =
  path<=0 ? 0 : let n=bslice_cstr_len(path,4096) in
  n>0&&n<4096&&buf_byte(path,0)!=47&&buf_byte(path,0)!=45&&buf_byte(path,n-1)!=47 ?
  iterate(qv_path_lex,n,1,path) : 0;
/// Look up exact ID and reject duplicates by returning a negative value.
effect(mmap) fn qv_find_step(found:int,i:int,t:int,key:int)->int =
  i==0||qv_eq(qv_field(t,i,0),key)!=1 ? found : found==0 ? i : 0-1;
/// Resolve one manifest ID.
effect(mmap) fn qv_find(t:int,key:int)->int =
  iterate(qv_find_step,buf_u64(t,0),0,t,key);
/// Validate all canonical catalog rows and key uniqueness.
effect(mmap) fn qv_check_row(ok:int,i:int,t:int)->int =
  ok!=1||i==0 ? ok :
  buf_u64(qv_row(t,i),0)==8 && qv_find(t,qv_field(t,i,0))==i &&
  (qv_eq_const(qv_field(t,i,3),111559249781601,0,6)==1||qv_eq_const(qv_field(t,i,3),474147549799,0,5)==1) ? 1 : 0;
/// Validate basic recipe rows and duplicate IDs.
effect(mmap) fn qv_recipe_row(ok:int,i:int,t:int)->int =
  ok!=1||i==0 ? ok : buf_u64(qv_row(t,i),0)>=4 && qv_find(t,qv_field(t,i,0))==i ? 1 : 0;
/// Set directly affected rows for one input and count matching gates.
effect(mmap) fn qv_mark_row(n:int,i:int,t:int,flags:int,path:int)->int =
  i==0 ? n :
  qv_path(qv_field(t,i,4),path)==1 || qv_path(qv_field(t,i,5),path)==1 ?
  n+1+(buf_set_u64(flags,8*i,1)&0) : n;
/// Reject changed paths with no declared consumers.
effect(mmap) fn qv_mark_arg(ok:int,i:int,t:int,flags:int)->int =
  ok!=1 ? ok :
  let path=cli_argv_ptr(i+1) in
  qv_rel(path)!=1 ? 0 :
  iterate(qv_mark_row,buf_u64(t,0),0,t,flags,path)>0 ? 1 : 0;
/// Select every downstream gate that declares a selected gate as prerequisite.
effect(mmap) fn qv_down_hit(hit:int,i:int,t:int,flags:int,ds:int)->int =
  hit==1||i==0||buf_u64(flags,8*i)==0 ? hit :
  qv_token(ds,qv_field(t,i,0));
/// Propagate one downstream selection pass.
effect(mmap) fn qv_down_row(changes:int,i:int,t:int,flags:int)->int =
  i==0||buf_u64(flags,8*i)!=0 ? changes :
  iterate(qv_down_hit,buf_u64(t,0),0,t,flags,qv_field(t,i,6))==1 ?
  changes+1+(buf_set_u64(flags,8*i,1)&0) : changes;
/// Iterate to a downstream fixed point (at most N newly selected rows).
effect(mmap) fn qv_down_round(again:int,i:int,t:int,flags:int)->int =
  again==0 ? 0 : iterate(qv_down_row,buf_u64(t,0),0,t,flags);
/// Select prerequisites of selected gates without expanding unrelated consumers.
effect(mmap) fn qv_up_hit(hit:int,i:int,t:int,flags:int,key:int)->int =
  hit==1||i==0||buf_u64(flags,8*i)==0 ? hit : qv_token(qv_field(t,i,6),key);
/// Propagate one prerequisite pass.
effect(mmap) fn qv_up_row(changes:int,i:int,t:int,flags:int)->int =
  i==0||buf_u64(flags,8*i)!=0 ? changes :
  iterate(qv_up_hit,buf_u64(t,0),0,t,flags,qv_field(t,i,0))==1 ?
  changes+1+(buf_set_u64(flags,8*i,1)&0) : changes;
/// Iterate to a prerequisite fixed point.
effect(mmap) fn qv_up_round(again:int,i:int,t:int,flags:int)->int =
  again==0 ? 0 : iterate(qv_up_row,buf_u64(t,0),0,t,flags);
/// Count a dependency list's declared comma-separated tokens.
effect(mmap) fn qv_comma(n:int,i:int,p:int)->int = n+(buf_byte(p,i)==44?1:0);
/// Determine exact prerequisite count; '-' denotes none.
effect(mmap) fn qv_expected(p:int)->int =
  qv_eq_const(p,45,0,1)==1 ? 0 : 1+iterate(qv_comma,bslice_cstr_len(p,4096),0,p);
/// Count known completed prerequisites.
effect(mmap) fn qv_ready_hit(n:int,i:int,t:int,flags:int,p:int)->int =
  i==0||buf_u64(flags,8*i)!=2 ? n : n+qv_token(p,qv_field(t,i,0));
/// Pick the first stable ready selected gate, rejecting missing deps and cycles.
effect(mmap) fn qv_pick(found:int,i:int,t:int,flags:int)->int =
  found>0||i==0||buf_u64(flags,8*i)!=1 ? found :
  let ds=qv_field(t,i,6) in
  iterate(qv_ready_hit,buf_u64(t,0),0,t,flags,ds)==qv_expected(ds) ? i : 0;
/// Append one ready row to the plan; all flags become 2 only if plan complete.
effect(mmap) fn qv_order_step(n:int,i:int,t:int,flags:int,plan:int)->int =
  n<0 ? n : let item=iterate(qv_pick,buf_u64(t,0),0,t,flags) in
  item==0 ? n : n+1+((buf_set_u64(plan,8*n,item)+buf_set_u64(flags,8*item,2))&0);
/// Count selected, unplanned rows (remaining means missing dependency or cycle).
effect(mmap) fn qv_pending(n:int,i:int,flags:int)->int =
  n+(buf_u64(flags,8*i)==1?1:0);
/// Check a direct manifest target is a local CAS ELF path.
effect(mmap) fn qv_target(path:int)->int =
  qv_rel(path)!=1 ? 0 :
  let n=bslice_cstr_len(path,4096) in qv_eqn(path,14,qv_literal(7521962881231054638,52172601634661,0,0,0),14)==1&&n>18&&
  qv_eqn(path+n-4,4,qv_literal(1718379822,0,0,0,0),4)==1 ? 1 : 0;
/// Check that a declared local build input is readable before any test executes.
effect(openat,close) fn qv_exists(p:int)->int =
  let fd=sys_openat(0-100,p,655360,0) in fd<0?0:(sys_close(fd)==0?1:0);
/// Accept only the v1 explicit deterministic CLI recipe and declared dependency flags.
effect(mmap,openat,close) fn qv_recipe_arg(ok:int,i:int,b:int,r:int,t:int)->int =
  ok!=1 ? ok :
  let c=12+i in let p=qv_field(b,r,c) in i%2==0 ?
    (qv_eq_const(p,482737401133,0,5)==1?1:0) : (qv_rel(p)==1&&qv_path(t,p)==1&&qv_exists(p)==1?1:0);
/// Require a complete safe direct recipe for every selected gate before executing any.
effect(mmap,openat,close) fn qv_preflight(ok:int,j:int,plan:int,ctx:int)->int =
  ok!=1 ? ok :
  let cat=buf_u64(ctx,0) in let build=buf_u64(ctx,8) in let exec=buf_u64(ctx,16) in
  let row=buf_u64(plan,8*j) in let x=qv_find(exec,qv_field(cat,row,0)) in
  x<=0||qv_eq_const(qv_field(cat,row,7),5279449444302147404,13887241294398802,15)!=1 ? 0 :
  let target=qv_field(exec,x,3) in let b=qv_find(build,target) in
  b<=0||qv_target(target)!=1||buf_u64(qv_row(exec,x),0)!=4||
    qv_eq_const(qv_field(exec,x,1),32770348699510116,0,7)!=1||qv_eq_const(qv_field(exec,x,2),48,0,1)!=1 ? 0 :
  let nf=buf_u64(qv_row(build,b),0) in let src=qv_field(build,b,5) in
  nf<12||(nf-12)%2!=0||qv_eq_const(qv_field(build,b,1),32770348699510116,0,7)!=1||qv_eq_const(qv_field(build,b,2),48,0,1)!=1||
  qv_eq_const(qv_field(build,b,3),4919414392356030272,64,9)!=1||qv_eq_const(qv_field(build,b,4),8026308938844876077,435610546285,13)!=1||
  qv_rel(src)!=1||qv_exists(src)!=1||qv_eq(qv_field(build,b,6),target)!=1||
  qv_eq_const(qv_field(build,b,7),452790005037,0,5)!=1||qv_eq_const(qv_field(build,b,8),7957694959391485229,115,9)!=1||
  qv_eq_const(qv_field(build,b,9),48,0,1)!=1||qv_eq_const(qv_field(build,b,10),8241987958600838445,115,9)!=1||
  qv_eq_const(qv_field(build,b,11),48,0,1)!=1||qv_path(qv_field(cat,row,5),src)!=1 ? 0 :
  let pass=iterate(qv_recipe_arg,nf-12,1,build,b,qv_field(cat,row,5)) in
  pass!=1 ? 0 : 1+(buf_set_u64(ctx+64,8*j,b)&0);
/// Poll only the owned child with a bounded 15-second deadline.
effect(mmap,wait4,nanosleep) fn qv_wait(rc:int,i:int,pid:int,ctx:int)->int =
  rc!=256 ? rc :
  let p=sys_wait4(pid,ctx,1,0) in let s=buf_u64(ctx,0) in
  p==pid ? ((s&127)!=0?255:((s>>8)&255)) :
  p<0 ? 255 : let slept=sys_nanosleep(ctx+16,0) in 256+(slept&0);
/// Execute one explicit argv with empty environment; fail on signal, wait error or nonzero status.
effect(fork,execve,wait4,exit_group,mmap,kill,nanosleep) fn qv_exec(bin:int,argv:int,ctx:int)->int =
  let z=buf_set_u64(ctx,0,0)+buf_set_u64(ctx,8,0) in
  let pid=sys_fork()+(z&0) in pid<0 ? 255 :
  pid==0 ? sys_exit(127+(sys_execve(bin,argv,ctx+8)&0)) :
  let t=buf_set_u64(ctx,16,0)+buf_set_u64(ctx,24,10000000) in
  let got=iterate(qv_wait,1500,256+(t&0),pid,ctx) in
  got!=256 ? got : (let k=sys_kill(pid,9) in let w=sys_wait4(pid,ctx+(k&0),0,0) in 253+(w&0));
/// Populate an argv from a typed direct build recipe, replacing only seed and output.
effect(mmap) fn qv_build_arg(n:int,i:int,b:int,row:int,ctx:int)->int =
  let c=3+i in let v=c==3?buf_u64(ctx,32):c==6?buf_u64(ctx,40):qv_field(b,row,c) in
  n+1+(buf_set_u64(ctx+16384,i*8,v)&0);
/// Emit an exact selected gate identifier and a phase marker.
effect(write,mmap) fn qv_print(prefix:int,key:int)->int =
  sys_write(1,prefix,bslice_cstr_len(prefix,16))+sys_write(1,key,bslice_cstr_len(key,4096))+sys_write(1,"\n",1);
/// Print planned IDs to compare against actually executed IDs.
effect(write,mmap) fn qv_plan_print(acc:int,i:int,plan:int,cat:int)->int =
  acc+(qv_print(qv_literal(138751855696,0,0,0,0),qv_field(cat,buf_u64(plan,8*i),0))&0);
/// Run a fresh deterministic compile, verify ELF, run it and propagate its actual status.
effect(fs_rw,read,write,mmap,proc,exit_group) fn qv_run_step(ok:int,j:int,plan:int,ctx:int)->int =
  ok!=1 ? ok :
  let cat=buf_u64(ctx,0) in let b=buf_u64(ctx,8) in let row=buf_u64(ctx+64,8*j) in
  let src=qv_field(cat,buf_u64(plan,8*j),0) in
  let seed=buf_u64(ctx,32) in let out=buf_u64(ctx,40) in let argv=ctx+16384 in
  let n=iterate(qv_build_arg,buf_u64(qv_row(b,row),0)-3,0,b,row,ctx) in
  let z=buf_set_u64(argv,8*n,0) in let c=qv_exec(seed,argv+(z&0),ctx+32768) in
  c!=0 ? 0 :
  let ck=buf_set_u64(argv,0,seed)+buf_set_u64(argv,8,qv_literal(3272818841408974125,224250981477,0,0,0))+buf_set_u64(argv,16,out)+buf_set_u64(argv,24,0) in
  let check=qv_exec(seed,argv+(ck&0),ctx+32768) in
  let chmod=sys_chmod(out,448) in
  check!=0||chmod!=0 ? 0 :
  let av=buf_set_u64(argv,0,out)+buf_set_u64(argv,8,0) in
  let printed=qv_print(qv_literal(542004562,0,0,0,0),src) in
  let rc=qv_exec(out,argv+((av+printed)&0),ctx+32768) in
  let unlink=sys_unlinkat(0-100,out,0) in
  rc==0&&unlink==0?1:0;
/// Copy a literal C string to a mutable output buffer.
effect(mmap) fn qv_copy_step(p:int,i:int,s:int)->int = p+(buf_set_byte(p,i,buf_byte(s,i))&0);
/// Set a decimal process-specific scratch directory; mkdir must succeed exclusively.
effect(mmap,proc,fs_rw) fn qv_tmp(ctx:int)->int =
  let p=ctx+40000 in let pid=sys_getpid() in
  let a=iterate(qv_copy_step,20,p,qv_literal(3275074807475827759,3472328296181948785,808464432,0,0)) in
  let b=buf_set_byte(a,12,48+((pid/10000000)%10))+
    buf_set_byte(a,13,48+((pid/1000000)%10))+
    buf_set_byte(a,14,48+((pid/100000)%10))+
    buf_set_byte(a,15,48+((pid/10000)%10))+
    buf_set_byte(a,16,48+((pid/1000)%10))+
    buf_set_byte(a,17,48+((pid/100)%10))+
    buf_set_byte(a,18,48+((pid/10)%10))+
    buf_set_byte(a,19,48+(pid%10))+
    buf_set_byte(a,20,0) in
  let rc=sys_mkdirat(0-100,a+(b&0),448) in rc!=0 ? 0 :
  let out=ctx+40200 in
  let k=iterate(qv_copy_step,20,out,a) in
  let w=iterate(qv_copy_step,9,k+20,qv_literal(7810700142023108399,102,0,0,0)) in
  let z=w&0 in
  let e=buf_set_byte(out,29,0) in
  1+((buf_set_u64(ctx,40,out)+e+z)&0);
/// Fail with an explicit reason; never represent a partial run as successful.
effect(write,exit_group,mmap) fn qv_fail(msg:int)->int =
  sys_exit(1+((sys_write(2,"GS_VERIFY_AFFECTED=FAIL ",24)+sys_write(2,msg,bslice_cstr_len(msg,128))+sys_write(2, "ERR: \n", 6))&0));
/// Verify declared affected native recipes using explicit changed paths relative to cwd.
effect(mmap,fs_rw,read,write,proc,exit_group) fn main(x:int)->int =
  cli_argc()<2||cli_argc()>129 ? qv_fail(qv_literal(6998658028134298485,6873730481832420966,4332596322293146998,3270850724285737059,3327648020248682864)) :
  let cat=sys_mmap_rw(300000) in let build=sys_mmap_rw(300000) in let exec=sys_mmap_rw(300000) in
  let a=sys_mmap_rw(2101248) in let b=sys_mmap_rw(2101248) in let c=sys_mmap_rw(2101248) in
  let flags=sys_mmap_rw(8192) in let plan=sys_mmap_rw(8192) in let ctx=sys_mmap_rw(65536) in
  cat<=0||build<=0||exec<=0||a<=0||b<=0||c<=0||flags<=0||plan<=0||ctx<=0 ? qv_fail(qv_literal(7598805550979902561,28271,0,0,0)) :
  qv_table(qv_literal(7738140083767699811,508743134835,0,0,0),cat,a)!=1||qv_table(qv_literal(7162256579380603235,3342916023612484980,7762804,0,0),build,b)!=1||
  qv_table(qv_literal(7162256579380603235,8371738044791074164,30323,0,0),exec,c)!=1 ? qv_fail(qv_literal(6874584755391916397,8027222551537087087,8386093242497985906,1735355489,0)) :
  qv_eq_const(qv_field(cat,0,0),6580515,0,3)!=1||qv_eq_const(qv_field(build,0,0),6878234025876616227,6712421,11)!=1||
  qv_eq_const(qv_field(exec,0,0),6580515,0,3)!=1||
  iterate(qv_check_row,buf_u64(cat,0),1,cat)!=1||
  iterate(qv_recipe_row,buf_u64(build,0),1,build)!=1||
  iterate(qv_recipe_row,buf_u64(exec,0),1,exec)!=1 ? qv_fail(qv_literal(6874585867486519651,107122480669555,0,0,0)) :
  iterate(qv_mark_arg,cli_argc()-1,1,cat,flags)!=1 ? qv_fail(qv_literal(7234312004413779573,7022922067782823775,7953753192924473708,7526748012507587943,0)) :
  let down=iterate(qv_down_round,buf_u64(cat,0),1,cat,flags) in
  let up=iterate(qv_up_round,buf_u64(cat,0),1,cat,flags)+(down&0) in
  let n=iterate(qv_order_step,buf_u64(cat,0),0+(up&0),cat,flags,plan) in
  n<=0||iterate(qv_pending,buf_u64(cat,0),0,flags)>0 ? qv_fail(qv_literal(6874584755391916397,7599104626782466672,6877682036462872947,435610155363,0)) :
  let z=buf_set_u64(ctx,0,cat)+buf_set_u64(ctx,8,build)+buf_set_u64(ctx,16,exec)+buf_set_u64(ctx,32,qv_literal(8391178552680263470,8299416575328412018,6860733171171091813,112615740027958,0)) in
  iterate(qv_preflight,n,1+(z&0),plan,ctx)!=1 ? qv_fail(qv_literal(7308339910638005865,7959372861546653044,7310593918082512243,8386658473162858340,28552570589246047)) :
  qv_tmp(ctx)!=1 ? qv_fail(qv_literal(6874854182683304819,8245937412991248740,121,0,0)) :
  let p=iterate(qv_plan_print,n,0,plan,cat) in
  let ok=iterate(qv_run_step,n,1+(p&0),plan,ctx) in
  let u=sys_unlinkat(0-100,buf_u64(ctx,40),0)+sys_unlinkat(0-100,ctx+40000,512) in
  ok!=1 ? qv_fail(qv_literal(6874019606364516195,6878249410482893423,110386773320038,0,0)) :
  sys_exit((sys_write(1,"GS_VERIFY_AFFECTED=PASS direct_only=1\n",38)+u)&0);
