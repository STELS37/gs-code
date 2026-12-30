import "tools/gs-canon/gs_direct_registry_core.gs"

// Fixed actual child observation helper extracted from the published finite-seven observer.
// Only closed reviewed local child paths; no shell, network, cache or generic authority.

// Materialize a bounded constant path/marker in a private page.
/// Return a fresh constant byte buffer.
effect(mmap) fn pov_lit(a:int,b:int,c:int,d:int)->int=
  let p=sys_mmap_rw(4096) in p<=0?0:
  p+((buf_set_u64(p,0,a)+buf_set_u64(p,8,b)+buf_set_u64(p,16,c)+buf_set_u64(p,24,d))&0);
/// Copy an exact observed byte into disjoint private output.
effect(mmap) fn pov_cp_step(d:int,i:int,s:int)->int=d+(buf_set_byte(d,i,buf_byte(s,i))&0);
/// Bounded actual file capture; only explicit EOF is complete.
effect(read,mmap) fn pov_read_step(n:int,i:int,fd:int,b:int,cap:int,st:int)->int=
  n<0||buf_u64(st,0)==1?n:
  n>cap?0-1:
  let g=sys_read(fd,b+n,cap+1-n) in
  g<0?0-1:g==0?n+(buf_set_u64(st,0,1)&0):n+g>cap?0-1:n+g;
/// Read private known path, disallow leaf symlink, reject over-bound or incomplete data.
effect(openat,read,close,mmap) fn pov_read(p:int,b:int,cap:int,st:int)->int=
  p<=0||b<=0||cap<0||st<=0?0-1:
  let z=buf_set_u64(st,0,0) in let fd=sys_openat(0-100,p+(z&0),655360,0) in
  fd<0?0-1:
  let got=iterate(pov_read_step,4096,0,fd,b,cap,st) in let cl=sys_close(fd) in
  got<0||cl!=0||buf_u64(st,0)!=1?0-1:got;
/// Preserve raw independent wait observation; no scalar sentinel pretending normal rc.
effect(mmap,wait4,nanosleep) fn pov_wait_step(e:int,i:int,pid:int,ctx:int)->int=
  e!=0?e:
  let got=sys_wait4(pid,ctx,1,0) in
  got==pid?1:got<0?3:let sl=sys_nanosleep(ctx+32,0) in 0+(sl&0);
/// Execute only the reviewed fixed artifact selected by the private pilot main.
effect(openat,close,dup2,write,execve,exit_group,mmap) fn pov_child(bin:int,out:int,err:int,ar:int,aw:int,ctx:int,av:int)->int=
  let np=pov_lit(7815273878500238383,108,0,0) in let nf=np<=0?0-1:sys_openat(0-100,np,131072,0) in
  let d0=nf<0?0-1:nf==0?0:sys_dup2(nf,0) in let c3=nf>0?sys_close(nf):0 in
  let c0=sys_close(ar) in let d1=sys_dup2(out+((c0+d0+c3)&0),1) in
  let d2=sys_dup2(err+(d1&0),2) in let c1=sys_close(out+(d2&0)) in let c2=sys_close(err+(c1&0)) in
  nf<0||d0!=0||c3!=0||c0!=0||d1<0||d2<0||c1!=0||c2!=0?
    (let w=sys_write(aw,ctx+56,1) in sys_exit(w==1?127:126)):
  let ex=sys_execve(bin+(c2&0),av,ctx+96) in
  let w=sys_write(aw+(ex&0),ctx+56,1) in sys_exit(w==1?127:126);
/// Observe launch ack and raw wait of one owned reviewed child with a bounded deadline.
effect(openat,close,pipe2,fork,dup2,write,read,execve,wait4,exit_group,mmap,kill,nanosleep) fn pov_execv(bin:int,av:int,op:int,ep:int,ctx:int)->int=
  let z=buf_set_u64(ctx,0,0)+buf_set_u64(ctx,8,0)+buf_set_u64(ctx,16,0)+buf_set_u64(ctx,24,0)+
    buf_set_u64(ctx,32,0)+buf_set_u64(ctx,40,10000000)+buf_set_u64(ctx,48,0)+buf_set_u64(ctx,56,1)+
    buf_set_u64(ctx,96,0) in
  let out=sys_openat(0-100,op+(z&0),655553,384) in out<=2?0:
  let err=sys_openat(0-100,ep,655553,384) in err<=2?(let co=sys_close(out) in 0+(co&0)):
  let p=sys_pipe2(ctx+48,524288) in p!=0?(let co=sys_close(out) in let ce=sys_close(err+(co&0)) in 0+(ce&0)):
  let ar=bslice_get_u32_le(ctx,48) in let aw=bslice_get_u32_le(ctx,52) in
  let pid=sys_fork() in
  pid<0?(let a=sys_close(out)+sys_close(err)+sys_close(ar)+sys_close(aw) in 0+(a&0)):
  pid==0?pov_child(bin,out,err,ar,aw,ctx,av):
  let co=sys_close(out)+sys_close(err)+sys_close(aw) in
  let e=iterate(pov_wait_step,1500,0+(co&0),pid,ctx) in
  let cleanup=e!=1?(let k=sys_kill(pid,9) in let w=sys_wait4(pid,ctx+(k&0),0,0) in (k+w)&0):0 in
  let ack=sys_read(ar+(cleanup&0),ctx+56,1) in let cl=sys_close(ar) in
  let launch=ack==0?1:ack==1&&buf_byte(ctx,56)==1?2:0 in
  let ev=e==0?2:e in
  let s=buf_set_u64(ctx,8,launch+(cl&0))+buf_set_u64(ctx,16,ev)+
    (ev==1?0:buf_set_u64(ctx,0,0-1)) in
  co!=0||cl!=0?0:1+(s&0);
/// Construct a reviewed fixed check/runtime argv, never external supplied arguments.
effect(openat,close,pipe2,fork,dup2,write,read,execve,wait4,exit_group,mmap,kill,nanosleep) fn pov_exec(bin:int,arg1:int,arg2:int,op:int,ep:int,ctx:int)->int=
  let z=buf_set_u64(ctx,64,bin)+buf_set_u64(ctx,72,arg1)+buf_set_u64(ctx,80,arg2)+buf_set_u64(ctx,88,0) in
  pov_execv(bin,ctx+64+(z&0),op,ep,ctx);
/// Capture independently observed child bytes and six-word terminal header.
effect(openat,read,close,mmap) fn pov_capture(op:int,ep:int,ctx:int,t:int,off:int,so:int,se:int)->int=
  off<0?0-1:
  let no=pov_read(op,so,65536,ctx+128) in let ne=pov_read(ep,se,65536,ctx+128) in
  no<0||ne!=0||off+48+no+ne>524288?0-1:
  let c=buf_set_u64(ctx,24,1)+buf_set_u64(ctx,160,no)+buf_set_u64(ctx,168,ne) in
  let lk=buf_u64(ctx,8) in let ev=buf_u64(ctx,16) in let raw=buf_u64(ctx,0) in
  ar_wait_match_normal(lk,ev,raw,1+(c&0),0)!=1?0-1:
  let w=buf_set_u64(t+off,0,lk)+buf_set_u64(t+off,8,ev)+buf_set_u64(t+off,16,raw)+
    buf_set_u64(t+off,24,1)+buf_set_u64(t+off,32,no)+buf_set_u64(t+off,40,ne) in
  let a=iterate(pov_cp_step,no,t+off+48+(w&0),so) in let b=iterate(pov_cp_step,ne,t+off+48+no+(a&0),se) in
  off+48+no+ne+(b&0);
/// Observe one reviewed fixed check/runtime child.
effect(openat,close,pipe2,fork,dup2,write,read,execve,wait4,exit_group,mmap,kill,nanosleep) fn pov_action(bin:int,a1:int,a2:int,op:int,ep:int,ctx:int,t:int,off:int,so:int,se:int)->int=
  off<0?0-1:pov_exec(bin,a1,a2,op,ep,ctx)!=1?0-1:pov_capture(op,ep,ctx,t,off,so,se);
/// Observe one privately constructed fixed compiler argv, with complete separate streams.
effect(openat,close,pipe2,fork,dup2,write,read,execve,wait4,exit_group,mmap,kill,nanosleep) fn pov_build_action(bin:int,av:int,op:int,ep:int,ctx:int,t:int,off:int,so:int,se:int)->int=
  off<0?0-1:pov_execv(bin,av,op,ep,ctx)!=1?0-1:pov_capture(op,ep,ctx,t,off,so,se);
/// Bind actual independently observed bytes/normal return to expected context and GSAR1 receipt.
effect(mmap) fn pov_bind(r:int,id:int,a:int,na:int,b:int,nb:int,p:int,np:int,t:int,nt:int,so:int,no:int,expected:int,obs:int,h:int)->int=
  let z=buf_set_u64(obs,0,4)+buf_set_u64(obs,8,buf_u64(id,0))+buf_set_u64(obs,16,0)+buf_set_u64(obs,24,0)+
    buf_set_u64(obs,32,1)+buf_set_u64(obs,40,31)+buf_set_u64(obs,48,na)+buf_set_u64(obs,56,nb)+
    buf_set_u64(obs,64,np)+buf_set_u64(obs,72,nt)+buf_set_u64(obs,80,a)+buf_set_u64(obs,88,b)+
    buf_set_u64(obs,96,p)+buf_set_u64(obs,104,t)+buf_set_u64(obs,112,1)+buf_set_u64(obs,120,no)+
    buf_set_u64(obs,128,no)+buf_set_u64(obs,136,expected)+buf_set_u64(obs,144,so)+buf_set_u64(obs,152,0) in
  let v=iterate(pov_cp_step,256,obs+160+(z&0),id+8) in
  ar_issue(r,640,obs+(v&0),416,h);
/// Publish one validated pilot evidence file exclusively inside the private test fixture.
effect(openat,write,close) fn pov_emit(path:int,p:int,n:int)->int=
  path<=0||p<=0||n<=0?0:
  let fd=sys_openat(0-100,path,655553,384) in fd<0?0:
  let w=sys_write(fd,p,n) in let c=sys_close(fd) in w==n&&c==0?1:0;
/// Independently match fixed recipe ID and exact compiled-in certificate digest.
effect(mmap) fn pov_recipe_match(id:int,c:int,h:int,s:int,which:int)->int=
  let z=ar_fixed_cert(c,which) in
  ar_eq(id+8,c+64+(z&0),64)!=1?0:
  let q=ar_write_sha(h,c,448,s) in ar_eq(id+200,s+(q&0),64);
/// Match one of seven exact compiled-in reviewed certificates; duplicate match rejects.
effect(mmap) fn pov_recipe_step(found:int,i:int,id:int,c:int,h:int,s:int)->int=
  found<0?found:let hit=pov_recipe_match(id,c,h,s,i+1) in hit==0?found:found>0?0-1:i+1;
/// Only the reviewed finite recipe set may select a native artifact observation.
effect(mmap) fn pov_recipe(id:int,c:int,h:int,s:int)->int=iterate(pov_recipe_step,7,0,id,c,h,s);
/// Materialize exactly the reviewed static compiler tokens.
effect(mmap) fn pov_build_flags(p:int)->int=(buf_set_u64(p,0,8026308938844876077)+
  buf_set_u64(p,8,435610546285)+
  buf_set_u64(p,16,452790005037)+
  buf_set_u64(p,32,7957694959391485229)+
  buf_set_u64(p,40,115)+
  buf_set_u64(p,48,48)+
  buf_set_u64(p,64,8241987958600838445)+
  buf_set_u64(p,72,115)+
  buf_set_u64(p,80,482737401133))&0;
/// Append one exact compiled-in ordered dependency, never a catalog command.
effect(mmap) fn pov_dep_arg(n:int,i:int,av:int,recipe:int,flags:int)->int=
  let z=buf_set_u64(av,8*n,flags+80)+buf_set_u64(av,8*(n+1),ar_f7_recipe_slot(recipe,i+1)) in n+2+(z&0);
/// Build one reviewed compiler argv using only fixed source and ordered deps.
effect(mmap) fn pov_build_argv(av:int,seed:int,out:int,recipe:int,flags:int)->int=
  let nd=buf_u64(recipe,0) in nd<0||nd>4?0:
  let z=buf_set_u64(av,0,seed)+buf_set_u64(av,8,flags)+buf_set_u64(av,16,ar_f7_recipe_slot(recipe,0))+
    buf_set_u64(av,24,out)+buf_set_u64(av,32,flags+16)+buf_set_u64(av,40,flags+32)+
    buf_set_u64(av,48,flags+48)+buf_set_u64(av,56,flags+64)+buf_set_u64(av,64,flags+48) in
  let n=iterate(pov_dep_arg,nd+(z&0),9,av,recipe,flags) in
  n!=9+2*nd?0:1+(buf_set_u64(av,n*8,0)&0);
/// Require fresh absent output; no symlink or existing file acceptance.
effect(openat,close) fn pov_absent(path:int)->int=
  let fd=sys_openat(0-100,path,655360,0) in fd==0-2?1:fd>=0?0+(sys_close(fd)&0):0;
/// Run one reviewed independent fresh native compiler child and record actual evidence.
effect(openat,close,pipe2,fork,dup2,write,read,execve,wait4,exit_group,mmap,kill,nanosleep,fs_rw) fn pov_build_one(seed:int,out:int,recipe:int,av:int,flags:int,op:int,ep:int,ctx:int,t:int,off:int,so:int,se:int)->int=
  off<0||pov_absent(out)!=1||pov_build_argv(av,seed,out,recipe,flags)!=1?0-1:
  let q=pov_build_action(seed,av,op,ep,ctx,t,off,so,se) in q<0?0-1:
  let ch=sys_chmod(out,448) in ch!=0?0-1:q;

/// Fixed private literal slot, length stored separately at +120.
fn q7_lit(st:int,i:int)->int=st+8192+i*128;
/// Materialize one reviewed local literal GIT.
effect(mmap) fn q7_lit_0(st:int)->int=(buf_set_u64(q7_lit(st,0),0,7955998172649846063)+
  buf_set_u64(q7_lit(st,0),8,1953064751)+
  buf_set_u64(q7_lit(st,0),120,12))&0;
/// Materialize one reviewed local literal DIFF.
effect(mmap) fn q7_lit_1(st:int)->int=(buf_set_u64(q7_lit(st,1),0,1717987684)+
  buf_set_u64(q7_lit(st,1),120,4))&0;
/// Materialize one reviewed local literal CACHED.
effect(mmap) fn q7_lit_2(st:int)->int=(buf_set_u64(q7_lit(st,2),0,7234303152485510445)+
  buf_set_u64(q7_lit(st,2),8,0)+
  buf_set_u64(q7_lit(st,2),120,8))&0;
/// Materialize one reviewed local literal NAMES.
effect(mmap) fn q7_lit_3(st:int)->int=(buf_set_u64(q7_lit(st,3),0,8011170832622431533)+
  buf_set_u64(q7_lit(st,3),8,7957614)+
  buf_set_u64(q7_lit(st,3),120,11))&0;
/// Materialize one reviewed local literal NUL.
effect(mmap) fn q7_lit_4(st:int)->int=(buf_set_u64(q7_lit(st,4),0,31277)+
  buf_set_u64(q7_lit(st,4),120,2))&0;
/// Materialize one reviewed local literal NOEXT.
effect(mmap) fn q7_lit_5(st:int)->int=(buf_set_u64(q7_lit(st,5),0,8392569151422344493)+
  buf_set_u64(q7_lit(st,5),8,439804847149)+
  buf_set_u64(q7_lit(st,5),120,13))&0;
/// Materialize one reviewed local literal NOTEXT.
effect(mmap) fn q7_lit_6(st:int)->int=(buf_set_u64(q7_lit(st,6),0,8675467995690970413)+
  buf_set_u64(q7_lit(st,6),8,508658934644)+
  buf_set_u64(q7_lit(st,6),120,13))&0;
/// Materialize one reviewed local literal LS.
effect(mmap) fn q7_lit_7(st:int)->int=(buf_set_u64(q7_lit(st,7),0,8315171486951109484)+
  buf_set_u64(q7_lit(st,7),8,0)+
  buf_set_u64(q7_lit(st,7),120,8))&0;
/// Materialize one reviewed local literal STAGE.
effect(mmap) fn q7_lit_8(st:int)->int=(buf_set_u64(q7_lit(st,8),0,28542640910970157)+
  buf_set_u64(q7_lit(st,8),120,7))&0;
/// Materialize one reviewed local literal CAT.
effect(mmap) fn q7_lit_9(st:int)->int=(buf_set_u64(q7_lit(st,9),0,7308332182885654883)+
  buf_set_u64(q7_lit(st,9),8,0)+
  buf_set_u64(q7_lit(st,9),120,8))&0;
/// Materialize one reviewed local literal BLOB.
effect(mmap) fn q7_lit_10(st:int)->int=(buf_set_u64(q7_lit(st,10),0,1651469410)+
  buf_set_u64(q7_lit(st,10),120,4))&0;
/// Materialize one reviewed local literal HASHOBJ.
effect(mmap) fn q7_lit_11(st:int)->int=(buf_set_u64(q7_lit(st,11),0,7665811756554609000)+
  buf_set_u64(q7_lit(st,11),8,7627621)+
  buf_set_u64(q7_lit(st,11),120,11))&0;
/// Materialize one reviewed local literal NOFILTER.
effect(mmap) fn q7_lit_12(st:int)->int=(buf_set_u64(q7_lit(st,12),0,7811887373979888941)+
  buf_set_u64(q7_lit(st,12),8,1936876916)+
  buf_set_u64(q7_lit(st,12),120,12))&0;
/// Materialize one reviewed local literal SHA1.
effect(mmap) fn q7_lit_13(st:int)->int=(buf_set_u64(q7_lit(st,13),0,7955998172649846063)+
  buf_set_u64(q7_lit(st,13),8,7887336978334118703)+
  buf_set_u64(q7_lit(st,13),16,0)+
  buf_set_u64(q7_lit(st,13),120,16))&0;
/// Materialize one reviewed local literal INDEX.
effect(mmap) fn q7_lit_14(st:int)->int=(buf_set_u64(q7_lit(st,14),0,7236837303768409902)+
  buf_set_u64(q7_lit(st,14),8,30821)+
  buf_set_u64(q7_lit(st,14),120,10))&0;
/// Materialize one reviewed local literal INDEXCOPY.
effect(mmap) fn q7_lit_15(st:int)->int=(buf_set_u64(q7_lit(st,15),0,7236837294155575086)+
  buf_set_u64(q7_lit(st,15),8,34182095889660005)+
  buf_set_u64(q7_lit(st,15),120,15))&0;
/// Materialize one reviewed local literal INDEXPREFIX.
effect(mmap) fn q7_lit_16(st:int)->int=(buf_set_u64(q7_lit(st,16),0,7236837294155575086)+
  buf_set_u64(q7_lit(st,16),8,7594869363789690981)+
  buf_set_u64(q7_lit(st,16),16,120)+
  buf_set_u64(q7_lit(st,16),120,17))&0;
/// Materialize one reviewed local literal SUMTAIL.
effect(mmap) fn q7_lit_17(st:int)->int=(buf_set_u64(q7_lit(st,17),0,7578774707196796960)+
  buf_set_u64(q7_lit(st,17),8,7310028490066453614)+
  buf_set_u64(q7_lit(st,17),16,175663462)+
  buf_set_u64(q7_lit(st,17),120,20))&0;
/// Materialize one reviewed local literal PLANBIN.
effect(mmap) fn q7_lit_18(st:int)->int=(buf_set_u64(q7_lit(st,18),0,7020109258669764398)+
  buf_set_u64(q7_lit(st,18),8,7380385139515551342)+
  buf_set_u64(q7_lit(st,18),16,0)+
  buf_set_u64(q7_lit(st,18),120,16))&0;
/// Materialize one reviewed local literal BINDBIN.
effect(mmap) fn q7_lit_19(st:int)->int=(buf_set_u64(q7_lit(st,19),0,7955998163069906734)+
  buf_set_u64(q7_lit(st,19),8,28829629451232612)+
  buf_set_u64(q7_lit(st,19),120,15))&0;
/// Materialize one reviewed local literal PLANMODE.
effect(mmap) fn q7_lit_20(st:int)->int=(buf_set_u64(q7_lit(st,20),0,121364710173997)+
  buf_set_u64(q7_lit(st,20),120,6))&0;
/// Materialize one reviewed local literal REQMODE.
effect(mmap) fn q7_lit_21(st:int)->int=(buf_set_u64(q7_lit(st,21),0,8315181416903224621)+
  buf_set_u64(q7_lit(st,21),8,116)+
  buf_set_u64(q7_lit(st,21),120,9))&0;
/// Materialize one reviewed local literal BINDMODE.
effect(mmap) fn q7_lit_22(st:int)->int=(buf_set_u64(q7_lit(st,22),0,110425377221933)+
  buf_set_u64(q7_lit(st,22),120,6))&0;
/// Materialize one reviewed local literal FMT.
effect(mmap) fn q7_lit_23(st:int)->int=(buf_set_u64(q7_lit(st,23),0,828467315)+
  buf_set_u64(q7_lit(st,23),120,4))&0;
/// Materialize one reviewed local literal LEDGER.
effect(mmap) fn q7_lit_24(st:int)->int=(buf_set_u64(q7_lit(st,24),0,8028900182037966638)+
  buf_set_u64(q7_lit(st,24),8,130238242517858)+
  buf_set_u64(q7_lit(st,24),120,14))&0;
/// Materialize one reviewed local literal LEDGERHEAD.
effect(mmap) fn q7_lit_25(st:int)->int=(buf_set_u64(q7_lit(st,25),0,8029084054905253923)+
  buf_set_u64(q7_lit(st,25),8,8289266993149338980)+
  buf_set_u64(q7_lit(st,25),16,7526464287068873076)+
  buf_set_u64(q7_lit(st,25),24,8392847172285313633)+
  buf_set_u64(q7_lit(st,25),32,684901)+
  buf_set_u64(q7_lit(st,25),120,35))&0;
/// Materialize one reviewed local literal REQHEAD.
effect(mmap) fn q7_lit_26(st:int)->int=(buf_set_u64(q7_lit(st,26),0,6076305056395645767)+
  buf_set_u64(q7_lit(st,26),8,5856177459585959745)+
  buf_set_u64(q7_lit(st,26),16,8462091215357298005)+
  buf_set_u64(q7_lit(st,26),24,4027502)+
  buf_set_u64(q7_lit(st,26),120,27))&0;
/// Materialize one reviewed local literal PATH.
effect(mmap) fn q7_lit_27(st:int)->int=(buf_set_u64(q7_lit(st,27),0,39868186960)+
  buf_set_u64(q7_lit(st,27),120,5))&0;
/// Materialize one reviewed local literal MODE644.
effect(mmap) fn q7_lit_28(st:int)->int=(buf_set_u64(q7_lit(st,28),0,57398852071473)+
  buf_set_u64(q7_lit(st,28),120,6))&0;
/// Materialize one reviewed local literal MODE755.
effect(mmap) fn q7_lit_29(st:int)->int=(buf_set_u64(q7_lit(st,29),0,58502675443761)+
  buf_set_u64(q7_lit(st,29),120,6))&0;
/// Materialize one reviewed local literal ELFCHECK.
effect(mmap) fn q7_lit_30(st:int)->int=(buf_set_u64(q7_lit(st,30),0,3272818841408974125)+
  buf_set_u64(q7_lit(st,30),8,224250981477)+
  buf_set_u64(q7_lit(st,30),120,13))&0;
/// Materialize one reviewed local literal SEED.
effect(mmap) fn q7_lit_31(st:int)->int=(buf_set_u64(q7_lit(st,31),0,8391178552680263470)+
  buf_set_u64(q7_lit(st,31),8,8299416575328412018)+
  buf_set_u64(q7_lit(st,31),16,6860733171171091813)+
  buf_set_u64(q7_lit(st,31),24,112615740027958)+
  buf_set_u64(q7_lit(st,31),120,30))&0;
/// Materialize one reviewed local literal AGG.
effect(mmap) fn q7_lit_32(st:int)->int=(buf_set_u64(q7_lit(st,32),0,7810775766784880430)+
  buf_set_u64(q7_lit(st,32),8,7449285167869616997)+
  buf_set_u64(q7_lit(st,32),16,3343206260087812711)+
  buf_set_u64(q7_lit(st,32),24,7235938)+
  buf_set_u64(q7_lit(st,32),120,27))&0;
/// Materialize one reviewed local literal MARKER.
effect(mmap) fn q7_lit_33(st:int)->int=(buf_set_u64(q7_lit(st,33),0,5280012347281199943)+
  buf_set_u64(q7_lit(st,33),8,5495890588925708622)+
  buf_set_u64(q7_lit(st,33),16,4706328974032388933)+
  buf_set_u64(q7_lit(st,33),24,8313482649891001171)+
  buf_set_u64(q7_lit(st,33),32,6873730481832422501)+
  buf_set_u64(q7_lit(st,33),40,7234318610140979823)+
  buf_set_u64(q7_lit(st,33),48,7018134777288995133)+
  buf_set_u64(q7_lit(st,33),56,8747223464598791539)+
  buf_set_u64(q7_lit(st,33),64,667709)+
  buf_set_u64(q7_lit(st,33),120,67))&0;
/// Materialize one reviewed local literal ALLOW0.
effect(mmap) fn q7_lit_34(st:int)->int=(buf_set_u64(q7_lit(st,34),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,34),8,7306372609525362544)+
  buf_set_u64(q7_lit(st,34),16,3762299225194901092)+
  buf_set_u64(q7_lit(st,34),24,1718379822)+
  buf_set_u64(q7_lit(st,34),120,28))&0;
/// Materialize one reviewed local literal ALLOW1.
effect(mmap) fn q7_lit_35(st:int)->int=(buf_set_u64(q7_lit(st,35),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,35),8,7306372609525362544)+
  buf_set_u64(q7_lit(st,35),16,3762299225194901092)+
  buf_set_u64(q7_lit(st,35),24,7018986662380987694)+
  buf_set_u64(q7_lit(st,35),32,3552562)+
  buf_set_u64(q7_lit(st,35),120,35))&0;
/// Materialize one reviewed local literal ALLOW2.
effect(mmap) fn q7_lit_36(st:int)->int=(buf_set_u64(q7_lit(st,36),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,36),8,8315165955272683376)+
  buf_set_u64(q7_lit(st,36),16,5996038443850289967)+
  buf_set_u64(q7_lit(st,36),24,5459285)+
  buf_set_u64(q7_lit(st,36),120,27))&0;
/// Materialize one reviewed local literal ALLOW3.
effect(mmap) fn q7_lit_37(st:int)->int=(buf_set_u64(q7_lit(st,37),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,37),8,8315165955272683376)+
  buf_set_u64(q7_lit(st,37),16,7959375034532980527)+
  buf_set_u64(q7_lit(st,37),24,3328846629823670371)+
  buf_set_u64(q7_lit(st,37),32,6712421)+
  buf_set_u64(q7_lit(st,37),120,35))&0;
/// Materialize one reviewed local literal ALLOW4.
effect(mmap) fn q7_lit_38(st:int)->int=(buf_set_u64(q7_lit(st,38),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,38),8,8315165955272683376)+
  buf_set_u64(q7_lit(st,38),16,3271150899650719279)+
  buf_set_u64(q7_lit(st,38),24,7290593814440535410)+
  buf_set_u64(q7_lit(st,38),32,7308056219404297836)+
  buf_set_u64(q7_lit(st,38),40,3348555440025513330)+
  buf_set_u64(q7_lit(st,38),48,6712421)+
  buf_set_u64(q7_lit(st,38),120,51))&0;
/// Materialize one reviewed local literal ALLOW5.
effect(mmap) fn q7_lit_39(st:int)->int=(buf_set_u64(q7_lit(st,39),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,39),8,8315165955272683376)+
  buf_set_u64(q7_lit(st,39),16,3271150899650719279)+
  buf_set_u64(q7_lit(st,39),24,7290593814440535410)+
  buf_set_u64(q7_lit(st,39),32,7795012310119246189)+
  buf_set_u64(q7_lit(st,39),40,7380385139617263209)+
  buf_set_u64(q7_lit(st,39),48,0)+
  buf_set_u64(q7_lit(st,39),120,48))&0;
/// Materialize one reviewed local literal ALLOW6.
effect(mmap) fn q7_lit_40(st:int)->int=(buf_set_u64(q7_lit(st,40),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,40),8,8315165955272683376)+
  buf_set_u64(q7_lit(st,40),16,3271150899650719279)+
  buf_set_u64(q7_lit(st,40),24,7578824190592247154)+
  buf_set_u64(q7_lit(st,40),32,7598807827363427182)+
  buf_set_u64(q7_lit(st,40),40,8314045634205019759)+
  buf_set_u64(q7_lit(st,40),48,842232622)+
  buf_set_u64(q7_lit(st,40),120,52))&0;
/// Materialize one reviewed local literal ALLOW7.
effect(mmap) fn q7_lit_41(st:int)->int=(buf_set_u64(q7_lit(st,41),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,41),8,8315165955272683376)+
  buf_set_u64(q7_lit(st,41),16,3271150899650719279)+
  buf_set_u64(q7_lit(st,41),24,8083227348857742706)+
  buf_set_u64(q7_lit(st,41),32,8245937412990726002)+
  buf_set_u64(q7_lit(st,41),40,7290897292518321197)+
  buf_set_u64(q7_lit(st,41),48,26220)+
  buf_set_u64(q7_lit(st,41),120,50))&0;
/// Materialize one reviewed local literal ALLOW8.
effect(mmap) fn q7_lit_42(st:int)->int=(buf_set_u64(q7_lit(st,42),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,42),8,8315165955272683376)+
  buf_set_u64(q7_lit(st,42),16,3271150899650719279)+
  buf_set_u64(q7_lit(st,42),24,7578825225730879347)+
  buf_set_u64(q7_lit(st,42),32,8751179571793327726)+
  buf_set_u64(q7_lit(st,42),40,8243105109760107053)+
  buf_set_u64(q7_lit(st,42),48,7290897292518321197)+
  buf_set_u64(q7_lit(st,42),56,26220)+
  buf_set_u64(q7_lit(st,42),120,58))&0;
/// Materialize one reviewed local literal ALLOW9.
effect(mmap) fn q7_lit_43(st:int)->int=(buf_set_u64(q7_lit(st,43),0,7021802808247545698)+
  buf_set_u64(q7_lit(st,43),8,8315165955272683376)+
  buf_set_u64(q7_lit(st,43),16,3271150899650719279)+
  buf_set_u64(q7_lit(st,43),24,7578825225730879347)+
  buf_set_u64(q7_lit(st,43),32,8751179571793327726)+
  buf_set_u64(q7_lit(st,43),40,7311150271015776813)+
  buf_set_u64(q7_lit(st,43),48,3348555440025513330)+
  buf_set_u64(q7_lit(st,43),56,6712421)+
  buf_set_u64(q7_lit(st,43),120,59))&0;
/// Materialize one reviewed local literal ALLOW10.
effect(mmap) fn q7_lit_44(st:int)->int=(buf_set_u64(q7_lit(st,44),0,7738140083767699811)+
  buf_set_u64(q7_lit(st,44),8,508743134835)+
  buf_set_u64(q7_lit(st,44),120,13))&0;
/// Materialize one reviewed local literal ALLOW11.
effect(mmap) fn q7_lit_45(st:int)->int=(buf_set_u64(q7_lit(st,45),0,7162256579380603235)+
  buf_set_u64(q7_lit(st,45),8,3342916023612484980)+
  buf_set_u64(q7_lit(st,45),16,7762804)+
  buf_set_u64(q7_lit(st,45),120,19))&0;
/// Materialize one reviewed local literal ALLOW12.
effect(mmap) fn q7_lit_46(st:int)->int=(buf_set_u64(q7_lit(st,46),0,7162256579380603235)+
  buf_set_u64(q7_lit(st,46),8,8371738044791074164)+
  buf_set_u64(q7_lit(st,46),16,30323)+
  buf_set_u64(q7_lit(st,46),120,18))&0;
/// Materialize one reviewed local literal ALLOW13.
effect(mmap) fn q7_lit_47(st:int)->int=(buf_set_u64(q7_lit(st,47),0,8315171517136730213)+
  buf_set_u64(q7_lit(st,47),8,8315665150698156079)+
  buf_set_u64(q7_lit(st,47),16,7449364345741470767)+
  buf_set_u64(q7_lit(st,47),24,6876559443680321381)+
  buf_set_u64(q7_lit(st,47),32,32483071255476325)+
  buf_set_u64(q7_lit(st,47),120,39))&0;
/// Materialize one reviewed local literal ALLOW14.
effect(mmap) fn q7_lit_48(st:int)->int=(buf_set_u64(q7_lit(st,48),0,3419204568258601843)+
  buf_set_u64(q7_lit(st,48),8,3419189986777527664)+
  buf_set_u64(q7_lit(st,48),16,7738140083770848103)+
  buf_set_u64(q7_lit(st,48),24,6859093778715144287)+
  buf_set_u64(q7_lit(st,48),32,7598258066969227117)+
  buf_set_u64(q7_lit(st,48),40,495652334965)+
  buf_set_u64(q7_lit(st,48),120,45))&0;
/// Materialize one reviewed local literal ALLOW15.
effect(mmap) fn q7_lit_49(st:int)->int=(buf_set_u64(q7_lit(st,49),0,7306086967289345139)+
  buf_set_u64(q7_lit(st,49),8,7434991581064748899)+
  buf_set_u64(q7_lit(st,49),16,115)+
  buf_set_u64(q7_lit(st,49),120,17))&0;
/// Materialize one reviewed local literal ALLOW16.
effect(mmap) fn q7_lit_50(st:int)->int=(buf_set_u64(q7_lit(st,50),0,6878812350689080435)+
  buf_set_u64(q7_lit(st,50),8,8315666241400631139)+
  buf_set_u64(q7_lit(st,50),16,0)+
  buf_set_u64(q7_lit(st,50),120,16))&0;
/// Materialize one reviewed local literal ALLOW17.
effect(mmap) fn q7_lit_51(st:int)->int=(buf_set_u64(q7_lit(st,51),0,6877669979582657651)+
  buf_set_u64(q7_lit(st,51),8,7435006983136179315)+
  buf_set_u64(q7_lit(st,51),16,115)+
  buf_set_u64(q7_lit(st,51),120,17))&0;
/// Materialize one reviewed local literal ALLOW18.
effect(mmap) fn q7_lit_52(st:int)->int=(buf_set_u64(q7_lit(st,52),0,7597116742995047539)+
  buf_set_u64(q7_lit(st,52),8,8535293461668259174)+
  buf_set_u64(q7_lit(st,52),16,0)+
  buf_set_u64(q7_lit(st,52),120,16))&0;
/// Materialize one reviewed local literal ALLOW19.
effect(mmap) fn q7_lit_53(st:int)->int=(buf_set_u64(q7_lit(st,53),0,7526747998817383539)+
  buf_set_u64(q7_lit(st,53),8,7563054)+
  buf_set_u64(q7_lit(st,53),120,11))&0;
/// Materialize one reviewed local literal ALLOW20.
effect(mmap) fn q7_lit_54(st:int)->int=(buf_set_u64(q7_lit(st,54),0,8029762486781899891)+
  buf_set_u64(q7_lit(st,54),8,8100116882380709734)+
  buf_set_u64(q7_lit(st,54),16,1936141940)+
  buf_set_u64(q7_lit(st,54),120,20))&0;
/// Materialize one reviewed local literal ALLOW21.
effect(mmap) fn q7_lit_55(st:int)->int=(buf_set_u64(q7_lit(st,55),0,7163375924281635955)+
  buf_set_u64(q7_lit(st,55),8,1936141925)+
  buf_set_u64(q7_lit(st,55),120,12))&0;
/// Materialize one reviewed local literal ALLOW22.
effect(mmap) fn q7_lit_56(st:int)->int=(buf_set_u64(q7_lit(st,56),0,7163378131894826099)+
  buf_set_u64(q7_lit(st,56),8,8392569456096011375)+
  buf_set_u64(q7_lit(st,56),16,7563054)+
  buf_set_u64(q7_lit(st,56),120,19))&0;
/// Materialize one reviewed local literal ALLOW23.
effect(mmap) fn q7_lit_57(st:int)->int=(buf_set_u64(q7_lit(st,57),0,7311083218004043124)+
  buf_set_u64(q7_lit(st,57),8,8391102703609017443)+
  buf_set_u64(q7_lit(st,57),16,7310010107522408292)+
  buf_set_u64(q7_lit(st,57),24,7017579497917673315)+
  buf_set_u64(q7_lit(st,57),32,8392585648458378862)+
  buf_set_u64(q7_lit(st,57),40,0)+
  buf_set_u64(q7_lit(st,57),120,40))&0;
/// Materialize one reviewed local literal ALLOW24.
effect(mmap) fn q7_lit_58(st:int)->int=(buf_set_u64(q7_lit(st,58),0,7311083218004043124)+
  buf_set_u64(q7_lit(st,58),8,8391102703609017443)+
  buf_set_u64(q7_lit(st,58),16,8391155493068037988)+
  buf_set_u64(q7_lit(st,58),24,7017579498067551602)+
  buf_set_u64(q7_lit(st,58),32,8392585648458378862)+
  buf_set_u64(q7_lit(st,58),40,0)+
  buf_set_u64(q7_lit(st,58),120,40))&0;
/// Materialize one reviewed local literal ALLOW25.
effect(mmap) fn q7_lit_59(st:int)->int=(buf_set_u64(q7_lit(st,59),0,7311083218004043124)+
  buf_set_u64(q7_lit(st,59),8,8391102703609017443)+
  buf_set_u64(q7_lit(st,59),16,7376676727347830628)+
  buf_set_u64(q7_lit(st,59),24,7310010047393263209)+
  buf_set_u64(q7_lit(st,59),32,7435006978774623587)+
  buf_set_u64(q7_lit(st,59),40,500237086323)+
  buf_set_u64(q7_lit(st,59),120,45))&0;
/// Materialize one reviewed local literal ALLOW26.
effect(mmap) fn q7_lit_60(st:int)->int=(buf_set_u64(q7_lit(st,60),0,7311083218004043124)+
  buf_set_u64(q7_lit(st,60),8,8391102703609017443)+
  buf_set_u64(q7_lit(st,60),16,8313425449840893796)+
  buf_set_u64(q7_lit(st,60),24,7166176355466703476)+
  buf_set_u64(q7_lit(st,60),32,8315666310338014305)+
  buf_set_u64(q7_lit(st,60),40,1954051118)+
  buf_set_u64(q7_lit(st,60),120,44))&0;
/// Materialize one reviewed local literal ALLOW27.
effect(mmap) fn q7_lit_61(st:int)->int=(buf_set_u64(q7_lit(st,61),0,8315667409749897076)+
  buf_set_u64(q7_lit(st,61),8,7435282934684279597)+
  buf_set_u64(q7_lit(st,61),16,8747795266263211891)+
  buf_set_u64(q7_lit(st,61),24,7885080995189188959)+
  buf_set_u64(q7_lit(st,61),32,495652335215)+
  buf_set_u64(q7_lit(st,61),120,37))&0;
/// Materialize one reviewed local literal ALLOW28.
effect(mmap) fn q7_lit_62(st:int)->int=(buf_set_u64(q7_lit(st,62),0,8315667409749897076)+
  buf_set_u64(q7_lit(st,62),8,7435282934684279597)+
  buf_set_u64(q7_lit(st,62),16,8747795266263211891)+
  buf_set_u64(q7_lit(st,62),24,6860219678621986911)+
  buf_set_u64(q7_lit(st,62),32,7957695015159100781)+
  buf_set_u64(q7_lit(st,62),40,3346848998063698527)+
  buf_set_u64(q7_lit(st,62),48,29543)+
  buf_set_u64(q7_lit(st,62),120,50))&0;
/// Materialize one reviewed local literal PIN0.
effect(mmap) fn q7_lit_63(st:int)->int=(buf_set_u64(q7_lit(st,63),0,4050487803408442721)+
  buf_set_u64(q7_lit(st,63),8,3918469647597318448)+
  buf_set_u64(q7_lit(st,63),16,3762254346996507704)+
  buf_set_u64(q7_lit(st,63),24,3775813301887711074)+
  buf_set_u64(q7_lit(st,63),32,3833744584477979447)+
  buf_set_u64(q7_lit(st,63),40,7220174208317875042)+
  buf_set_u64(q7_lit(st,63),48,7017234088053714996)+
  buf_set_u64(q7_lit(st,63),56,3689351220007494457)+
  buf_set_u64(q7_lit(st,63),64,0)+
  buf_set_u64(q7_lit(st,63),120,64))&0;
/// Materialize one reviewed local literal PIN1.
effect(mmap) fn q7_lit_64(st:int)->int=(buf_set_u64(q7_lit(st,64),0,3630801122763236405)+
  buf_set_u64(q7_lit(st,64),8,3919084098537730659)+
  buf_set_u64(q7_lit(st,64),16,3834029160404367157)+
  buf_set_u64(q7_lit(st,64),24,3631651951486384230)+
  buf_set_u64(q7_lit(st,64),32,7293918483206714722)+
  buf_set_u64(q7_lit(st,64),40,3630855917936324705)+
  buf_set_u64(q7_lit(st,64),48,3472328335721445218)+
  buf_set_u64(q7_lit(st,64),56,7148117933626319153)+
  buf_set_u64(q7_lit(st,64),64,0)+
  buf_set_u64(q7_lit(st,64),120,64))&0;
/// Materialize one reviewed local literal PIN2.
effect(mmap) fn q7_lit_65(st:int)->int=(buf_set_u64(q7_lit(st,65),0,7149852777415467320)+
  buf_set_u64(q7_lit(st,65),8,7291717235225211184)+
  buf_set_u64(q7_lit(st,65),16,7076955147971672419)+
  buf_set_u64(q7_lit(st,65),24,7003714483767042612)+
  buf_set_u64(q7_lit(st,65),32,3486175567260496945)+
  buf_set_u64(q7_lit(st,65),40,7221352906240833382)+
  buf_set_u64(q7_lit(st,65),48,4063199467069321529)+
  buf_set_u64(q7_lit(st,65),56,3846973728008583009)+
  buf_set_u64(q7_lit(st,65),64,0)+
  buf_set_u64(q7_lit(st,65),120,64))&0;
/// Materialize one reviewed local literal PIN3.
effect(mmap) fn q7_lit_66(st:int)->int=(buf_set_u64(q7_lit(st,66),0,7363496675071045937)+
  buf_set_u64(q7_lit(st,66),8,3760613660916200037)+
  buf_set_u64(q7_lit(st,66),16,7293076244431647284)+
  buf_set_u64(q7_lit(st,66),24,7221300112418824801)+
  buf_set_u64(q7_lit(st,66),32,3775816613307298354)+
  buf_set_u64(q7_lit(st,66),40,4134698308091274289)+
  buf_set_u64(q7_lit(st,66),48,3991936820729426480)+
  buf_set_u64(q7_lit(st,66),56,3775534248503752502)+
  buf_set_u64(q7_lit(st,66),64,0)+
  buf_set_u64(q7_lit(st,66),120,64))&0;
/// Materialize one reviewed local literal PIN4.
effect(mmap) fn q7_lit_67(st:int)->int=(buf_set_u64(q7_lit(st,67),0,7003159427812975413)+
  buf_set_u64(q7_lit(st,67),8,7076393306072180272)+
  buf_set_u64(q7_lit(st,67),16,3544951272076752689)+
  buf_set_u64(q7_lit(st,67),24,7306585956704072036)+
  buf_set_u64(q7_lit(st,67),32,7077237710296526949)+
  buf_set_u64(q7_lit(st,67),40,3559593450354980404)+
  buf_set_u64(q7_lit(st,67),48,3487304958995620194)+
  buf_set_u64(q7_lit(st,67),56,7293405208794850356)+
  buf_set_u64(q7_lit(st,67),64,0)+
  buf_set_u64(q7_lit(st,67),120,64))&0;
/// Materialize one reviewed local literal PIN5.
effect(mmap) fn q7_lit_68(st:int)->int=(buf_set_u64(q7_lit(st,68),0,3919039195509700148)+
  buf_set_u64(q7_lit(st,68),8,3906139531836143457)+
  buf_set_u64(q7_lit(st,68),16,7161339353899349300)+
  buf_set_u64(q7_lit(st,68),24,7077741294524118832)+
  buf_set_u64(q7_lit(st,68),32,7075775578927936311)+
  buf_set_u64(q7_lit(st,68),40,3919317160612475494)+
  buf_set_u64(q7_lit(st,68),48,3832672345939850598)+
  buf_set_u64(q7_lit(st,68),56,7364059615642924085)+
  buf_set_u64(q7_lit(st,68),64,0)+
  buf_set_u64(q7_lit(st,68),120,64))&0;
/// Materialize one reviewed local literal PIN6.
effect(mmap) fn q7_lit_69(st:int)->int=(buf_set_u64(q7_lit(st,69),0,7377803708592186982)+
  buf_set_u64(q7_lit(st,69),8,7147830758352173361)+
  buf_set_u64(q7_lit(st,69),16,7089001599164561463)+
  buf_set_u64(q7_lit(st,69),24,7017232077271021923)+
  buf_set_u64(q7_lit(st,69),32,7075780844591330355)+
  buf_set_u64(q7_lit(st,69),40,4135489070962391091)+
  buf_set_u64(q7_lit(st,69),48,4121128345246511408)+
  buf_set_u64(q7_lit(st,69),56,3559361458535479604)+
  buf_set_u64(q7_lit(st,69),64,0)+
  buf_set_u64(q7_lit(st,69),120,64))&0;
/// Materialize one reviewed local literal PIN7.
effect(mmap) fn q7_lit_70(st:int)->int=(buf_set_u64(q7_lit(st,70),0,3774920515592283238)+
  buf_set_u64(q7_lit(st,70),8,7162523553793402210)+
  buf_set_u64(q7_lit(st,70),16,7089902989098902881)+
  buf_set_u64(q7_lit(st,70),24,3991704634039416933)+
  buf_set_u64(q7_lit(st,70),32,3761408625033176121)+
  buf_set_u64(q7_lit(st,70),40,7089056566978372709)+
  buf_set_u64(q7_lit(st,70),48,3906931385544683824)+
  buf_set_u64(q7_lit(st,70),56,3703476444747544373)+
  buf_set_u64(q7_lit(st,70),64,0)+
  buf_set_u64(q7_lit(st,70),120,64))&0;
/// Materialize one reviewed local literal PIN8.
effect(mmap) fn q7_lit_71(st:int)->int=(buf_set_u64(q7_lit(st,71),0,4135260350968062309)+
  buf_set_u64(q7_lit(st,71),8,3761689180890020195)+
  buf_set_u64(q7_lit(st,71),16,3617853282371319654)+
  buf_set_u64(q7_lit(st,71),24,7149013819962188852)+
  buf_set_u64(q7_lit(st,71),32,7220174234103920997)+
  buf_set_u64(q7_lit(st,71),40,3834589894959784292)+
  buf_set_u64(q7_lit(st,71),48,4063482037262563128)+
  buf_set_u64(q7_lit(st,71),56,7089621509813383479)+
  buf_set_u64(q7_lit(st,71),64,0)+
  buf_set_u64(q7_lit(st,71),120,64))&0;
/// Materialize one reviewed local literal PIN9.
effect(mmap) fn q7_lit_72(st:int)->int=(buf_set_u64(q7_lit(st,72),0,3545521900609614647)+
  buf_set_u64(q7_lit(st,72),8,7365184420316799792)+
  buf_set_u64(q7_lit(st,72),16,3979039557905966693)+
  buf_set_u64(q7_lit(st,72),24,3545003815800562277)+
  buf_set_u64(q7_lit(st,72),32,4122594901306259769)+
  buf_set_u64(q7_lit(st,72),40,7220458990301951288)+
  buf_set_u64(q7_lit(st,72),48,3774406153818159206)+
  buf_set_u64(q7_lit(st,72),56,4062869617909379378)+
  buf_set_u64(q7_lit(st,72),64,0)+
  buf_set_u64(q7_lit(st,72),120,64))&0;
/// Materialize one reviewed local literal PIN10.
effect(mmap) fn q7_lit_73(st:int)->int=(buf_set_u64(q7_lit(st,73),0,7148168304127063856)+
  buf_set_u64(q7_lit(st,73),8,3631139785243046960)+
  buf_set_u64(q7_lit(st,73),16,3919365758986510640)+
  buf_set_u64(q7_lit(st,73),24,3616726286459221299)+
  buf_set_u64(q7_lit(st,73),32,7292563893454923316)+
  buf_set_u64(q7_lit(st,73),40,3546645614414607462)+
  buf_set_u64(q7_lit(st,73),48,3991986117623166777)+
  buf_set_u64(q7_lit(st,73),56,3832900155317051749)+
  buf_set_u64(q7_lit(st,73),64,0)+
  buf_set_u64(q7_lit(st,73),120,64))&0;
/// Materialize one reviewed local literal PIN11.
effect(mmap) fn q7_lit_74(st:int)->int=(buf_set_u64(q7_lit(st,74),0,3474024868442498611)+
  buf_set_u64(q7_lit(st,74),8,3487247595308802914)+
  buf_set_u64(q7_lit(st,74),16,3617854170693985840)+
  buf_set_u64(q7_lit(st,74),24,7089621504726872678)+
  buf_set_u64(q7_lit(st,74),32,7147275527260234082)+
  buf_set_u64(q7_lit(st,74),40,7291389580692959330)+
  buf_set_u64(q7_lit(st,74),48,3919880128648471140)+
  buf_set_u64(q7_lit(st,74),56,3618133657164932707)+
  buf_set_u64(q7_lit(st,74),64,0)+
  buf_set_u64(q7_lit(st,74),120,64))&0;
/// Materialize a bounded reviewed literal block.
effect(mmap) fn q7_lits_0(st:int)->int=(q7_lit_0(st)+q7_lit_1(st)+q7_lit_2(st)+q7_lit_3(st)+q7_lit_4(st)+q7_lit_5(st)+q7_lit_6(st)+q7_lit_7(st)+q7_lit_8(st)+q7_lit_9(st)+q7_lit_10(st)+q7_lit_11(st)+q7_lit_12(st)+q7_lit_13(st)+q7_lit_14(st)+q7_lit_15(st))&0;
/// Materialize a bounded reviewed literal block.
effect(mmap) fn q7_lits_1(st:int)->int=(q7_lit_16(st)+q7_lit_17(st)+q7_lit_18(st)+q7_lit_19(st)+q7_lit_20(st)+q7_lit_21(st)+q7_lit_22(st)+q7_lit_23(st)+q7_lit_24(st)+q7_lit_25(st)+q7_lit_26(st)+q7_lit_27(st)+q7_lit_28(st)+q7_lit_29(st)+q7_lit_30(st)+q7_lit_31(st))&0;
/// Materialize a bounded reviewed literal block.
effect(mmap) fn q7_lits_2(st:int)->int=(q7_lit_32(st)+q7_lit_33(st)+q7_lit_34(st)+q7_lit_35(st)+q7_lit_36(st)+q7_lit_37(st)+q7_lit_38(st)+q7_lit_39(st)+q7_lit_40(st)+q7_lit_41(st)+q7_lit_42(st)+q7_lit_43(st)+q7_lit_44(st)+q7_lit_45(st)+q7_lit_46(st)+q7_lit_47(st))&0;
/// Materialize a bounded reviewed literal block.
effect(mmap) fn q7_lits_3(st:int)->int=(q7_lit_48(st)+q7_lit_49(st)+q7_lit_50(st)+q7_lit_51(st)+q7_lit_52(st)+q7_lit_53(st)+q7_lit_54(st)+q7_lit_55(st)+q7_lit_56(st)+q7_lit_57(st)+q7_lit_58(st)+q7_lit_59(st)+q7_lit_60(st)+q7_lit_61(st)+q7_lit_62(st)+q7_lit_63(st))&0;
/// Materialize a bounded reviewed literal block.
effect(mmap) fn q7_lits_4(st:int)->int=(q7_lit_64(st)+q7_lit_65(st)+q7_lit_66(st)+q7_lit_67(st)+q7_lit_68(st)+q7_lit_69(st)+q7_lit_70(st)+q7_lit_71(st)+q7_lit_72(st)+q7_lit_73(st)+q7_lit_74(st))&0;
/// Materialize the exact closed literal inventory.
effect(mmap) fn q7_lits(st:int)->int=(q7_lits_0(st)+q7_lits_1(st)+q7_lits_2(st)+q7_lits_3(st)+q7_lits_4(st))&0;

// Closed finite staged verifier. No receipt-file intake or catalog command execution.
// Run only in an isolated repository root with actual reviewed stage generation.
// All mutable outputs are new private files with fixed numeric role paths.
/// Read a private record word.
effect(mmap) fn q7_p(st:int,k:int)->int=buf_u64(st,k*8);
/// Store one private record word.
effect(mmap) fn q7_s(st:int,k:int,v:int)->int=buf_set_u64(st,k*8,v);
/// Determine the closed private workspace capacities.
fn q7_cap(i:int)->int=i==4?8192:i==6||i==10||i==11||i==12?8388608:
  i==7||i==8||i==9?16777216:i==13||i==20||i==21||i==22||i==30?4194304:
  i==16||i==17?1048576:i==23?524288:i==19||i==24?65536:i==28?16384:4096;
/// Allocate all disjoint bounded observation buffers.
effect(mmap) fn q7_allocate(ok:int,i:int,st:int)->int=ok==0?0:
  let p=sys_mmap_rw(q7_cap(i)+4096) in p<=0?0:1+(q7_s(st,i,p)&0);
/// Materialize only a numeric role path within the existing fresh private fixture root.
effect(mmap) fn q7_path(group:int,slot:int)->int=
  group<0||group>999||slot<0||slot>99?0:
  let p=pov_lit(3472328283464478510,28829629446893613,0,0) in p<=0?0:
  p+((buf_set_byte(p,5,48+group/100)+buf_set_byte(p,6,48+(group/10)%10)+
  buf_set_byte(p,7,48+group%10)+buf_set_byte(p,9,48+slot/10)+buf_set_byte(p,10,48+slot%10))&0);
/// Fixed stdout output path for an observed closed local child action.
effect(mmap) fn q7_out(group:int,slot:int)->int=q7_path(group,slot*3);
/// Require complete observed normal-zero exit and separately captured empty stderr.
/// Persist the actual independent six-word raw completion record, never a supplied status.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_watch(st:int,bin:int,group:int,slot:int,dest:int,cap:int)->int=
  let op=q7_out(group,slot) in let ep=q7_path(group,slot*3+1) in let rp=q7_path(group,slot*3+2) in
  let ctx=q7_p(st,0) in op<=0||ep<=0||rp<=0?0-1:
  pov_execv(bin,q7_p(st,18),op,ep,ctx)!=1?0-1:
  let no=pov_read(op,dest,cap,ctx+128) in let ne=pov_read(ep,q7_p(st,19),0,ctx+128) in
  no<0||ne!=0?0-1:
  let lk=buf_u64(ctx,8) in let ev=buf_u64(ctx,16) in let raw=buf_u64(ctx,0) in
  ar_wait_match_normal(lk,ev,raw,1,0)!=1?0-1:
  let z=buf_set_u64(ctx+512,0,lk)+buf_set_u64(ctx+512,8,ev)+buf_set_u64(ctx+512,16,raw)+
    buf_set_u64(ctx+512,24,1)+buf_set_u64(ctx+512,32,no)+buf_set_u64(ctx+512,40,ne) in
  pov_emit(rp,ctx+512+(z&0),48)!=1?0-1:no;
/// Verify exact closed approved compiler generation and the two compiled identity tools.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_pin_step(ok:int,i:int,st:int)->int=
  ok==0?0:let path=i<10?q7_lit(st,34+i):i==10?q7_lit(st,18):q7_lit(st,19) in
  let b=q7_p(st,30) in let n=pov_read(path,b,4194304,q7_p(st,0)+128) in
  n<=0?0:ar_hash_match(q7_p(st,1),b,n,q7_lit(st,63+i));
/// Match one of the exact known authored input paths, never an arbitrary path.
effect(mmap) fn q7_allow_step(found:int,i:int,st:int,p:int,n:int)->int=
  let a=q7_lit(st,34+i) in
  found>0?found:n==buf_u64(a,120)&&ar_eq(p,a,n)==1?i+1:0;
/// Reject anything outside the finite reviewed path union before object lookup.
effect(mmap) fn q7_allow(st:int,p:int,n:int)->int=iterate(q7_allow_step,29,0,st,p,n);
/// Independently observe actual staged NUL changed paths with fixed read-only Git arguments.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_diff(st:int,slot:int,dest:int)->int=
  let a=q7_p(st,18) in let bin=q7_lit(st,0) in
  let z=buf_set_u64(a,0,bin)+buf_set_u64(a,8,q7_lit(st,1))+buf_set_u64(a,16,q7_lit(st,2))+
    buf_set_u64(a,24,q7_lit(st,3))+buf_set_u64(a,32,q7_lit(st,4))+
    buf_set_u64(a,40,q7_lit(st,5))+buf_set_u64(a,48,q7_lit(st,6))+buf_set_u64(a,56,0) in
  q7_watch(st,bin+(z&0),0,slot,dest,1048576);
/// Independently observe actual raw stage-list bytes with fixed read-only Git arguments.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_stage(st:int,slot:int,dest:int)->int=
  let a=q7_p(st,18) in let bin=q7_lit(st,0) in
  let z=buf_set_u64(a,0,bin)+buf_set_u64(a,8,q7_lit(st,7))+buf_set_u64(a,16,q7_lit(st,8))+
    buf_set_u64(a,24,q7_lit(st,4))+buf_set_u64(a,32,0) in
  q7_watch(st,bin+(z&0),0,slot,dest,16777216);
/// Convert only the actual NUL-delimited known stage path list into planner argv.
effect(mmap) fn q7_change_step(start:int,i:int,st:int)->int=
  start<0?start:let p=q7_p(st,16) in buf_byte(p,i)!=0?start:
  let n=i-start in let k=q7_p(st,57) in let slot=q7_allow(st,p+start,n) in
  n<=0||slot<=0||k>=29||buf_u64(st+4096,slot*8)!=0?0-1:
  let z=buf_set_u64(st+4096,slot*8,1)+buf_set_u64(q7_p(st,18),(k+2)*8,p+start)+q7_s(st,57,k+1) in i+1+(z&0);
/// Clear one scratch seen word for deterministic repeated validation.
effect(mmap) fn q7_clear_seen(a:int,i:int,p:int)->int=a+(buf_set_u64(p,i*8,0)&0);
/// Observe the exact current affected plan through the pinned actual native planner.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_plan(st:int,slot:int,dest:int)->int=
  let n=q7_p(st,42) in n<=0||buf_byte(q7_p(st,16),n-1)!=0?0-1:
  let a=q7_p(st,18) in let bin=q7_lit(st,18) in
  let z=iterate(q7_clear_seen,32,0,st+4096)+q7_s(st,57,0)+buf_set_u64(a,0,bin)+buf_set_u64(a,8,q7_lit(st,20)) in
  let end=iterate(q7_change_step,n+(z&0),0,st) in let count=q7_p(st,57) in
  end!=n||count<=0||count>29?0-1:
  let t=buf_set_u64(a,(count+2)*8,0) in q7_watch(st,bin+(t&0),0,slot,dest,8388608);
/// Decode one lowercase hexadecimal digit, rejecting all others.
fn q7_nibble(c:int)->int=c>=48&&c<=57?c-48:c>=97&&c<=102?c-87:0-1;
/// Validate actual raw index trailer against independently observed SHA-1 digest.
effect(mmap) fn q7_trailer_step(ok:int,i:int,raw:int,hex:int)->int=
  ok==0?0:let a=q7_nibble(buf_byte(hex,i*2)) in let b=q7_nibble(buf_byte(hex,i*2+1)) in
  a>=0&&b>=0&&buf_byte(raw,i)==a*16+b?1:0;
/// Snapshot real live index bytes, independently verify its checksum with fixed local hash action.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_index(st:int)->int=
  let b=q7_p(st,8) in let n=pov_read(q7_lit(st,14),b,16777216,q7_p(st,0)+128) in n<=32?0:
  pov_emit(q7_lit(st,15),b,n)!=1||pov_emit(q7_lit(st,16),b,n-20)!=1?0:
  let a=q7_p(st,18) in let bin=q7_lit(st,13) in
  let z=buf_set_u64(a,0,bin)+buf_set_u64(a,8,q7_lit(st,16))+buf_set_u64(a,16,0) in
  let out=q7_p(st,29) in let m=q7_watch(st,bin+(z&0),0,2,out,256) in
  m!=40+buf_u64(q7_lit(st,17),120)||ar_eq(out+40,q7_lit(st,17),m-40)!=1||
    iterate(q7_trailer_step,20,1,b+n-20,out)!=1?0:
  let x=iterate(pov_cp_step,40,st+3072,out) in let y=buf_set_byte(st+3072,40,0) in 1+((q7_s(st,40,n)+x+y)&0);
/// Load complete actual fixed registry and seed bytes for the native context binder.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_metadata(st:int)->int=
  let ctx=q7_p(st,0) in let cat=pov_read(q7_lit(st,44),q7_p(st,10),8388608,ctx+128) in
  let bu=pov_read(q7_lit(st,45),q7_p(st,11),8388608,ctx+128) in
  let ex=pov_read(q7_lit(st,46),q7_p(st,12),8388608,ctx+128) in
  let seed=pov_read(q7_lit(st,31),q7_p(st,13),4194304,ctx+128) in
  cat<=0||bu<=0||ex<=0||seed<=0?0:
  let z=q7_s(st,44,cat)+q7_s(st,45,bu)+q7_s(st,46,ex)+q7_s(st,47,seed) in 1+(z&0);
/// Internal actual observation context, no external receipt or status bytes accepted.
effect(mmap) fn q7_x(st:int,boundlen:int)->int=
  let x=q7_p(st,2) in
  let z=buf_set_u64(x,0,q7_p(st,6))+buf_set_u64(x,8,q7_p(st,43))+
    buf_set_u64(x,16,q7_p(st,14))+buf_set_u64(x,24,boundlen)+
    buf_set_u64(x,32,q7_p(st,10))+buf_set_u64(x,40,q7_p(st,44))+
    buf_set_u64(x,48,q7_p(st,11))+buf_set_u64(x,56,q7_p(st,45))+
    buf_set_u64(x,64,q7_p(st,12))+buf_set_u64(x,72,q7_p(st,46))+
    buf_set_u64(x,80,q7_p(st,13))+buf_set_u64(x,88,q7_p(st,47)) in
  // These two success tags are written only after actual q7_watch independently validated
  // complete normal zero wait and separated stderr for the respective native child.
  x+((z+buf_set_u64(x,96,1)+buf_set_u64(x,104,0)+buf_set_u64(x,112,boundlen>0?1:0)+
    buf_set_u64(x,120,0)+buf_set_u64(x,128,0)+buf_set_u64(x,136,0))&0);
/// Match only exact compiled-in selected row/registry identities before any staged object read.
effect(mmap) fn q7_early_step(ok:int,i:int,st:int)->int=
  ok==0?0:let x=q7_p(st,2) in let t=q7_p(st,4) in let h=q7_p(st,1) in
  let z=ar_ctx_literals(t) in let d=ar_f7_literal_dispatch(t+(z&0),i+1) in
  let cert=t+6400+(d&0) in let c=ar_fixed_cert(cert,i+1) in
  ar_ctx_plan_globals(x,t+(c&0),h)!=1?0:
  let hit=ar_ctx_select(x,t,cert) in hit<=0?1:
  ar_ctx_row_sha(buf_u64(x,32),buf_u64(x,40),t,16,h,cert+128)!=1||
  ar_ctx_row_sha(buf_u64(x,48),buf_u64(x,56),t,17,h,cert+192)!=1||
  ar_ctx_row_sha(buf_u64(x,64),buf_u64(x,72),t,16,h,cert+256)!=1?0:
  let cnt=buf_u64(t+4160,0) in let ord=buf_u64(t+4160,32) in let prior=q7_p(st,55) in
  cnt<1||cnt>7||ord<0||ord>=cnt||(prior!=0&&prior!=cnt)||buf_u64(st+2048,ord*8)!=0?0:
  let v=q7_s(st,54,q7_p(st,54)+1)+q7_s(st,55,cnt)+buf_set_u64(st+2048,ord*8,1) in 1+(v&0);
/// Require the entire selected plan to be known before requesting any staged object.
effect(mmap) fn q7_early(st:int)->int=
  let z=q7_s(st,54,0)+q7_s(st,55,0)+iterate(q7_clear_seen,8,0,st+2048) in
  let q=iterate(q7_early_step,7,1+(z&0),st) in q==1&&q7_p(st,54)>0&&q7_p(st,54)==q7_p(st,55)?1:0;
/// Actual fixed native request/bind action with true raw index and exact observed stage and plan files.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_binder(st:int,mode:int,slot:int,dest:int,cap:int)->int=
  let a=q7_p(st,18) in let bin=q7_lit(st,19) in let stage=q7_out(0,1) in let plan=q7_out(0,3) in
  let z=buf_set_u64(a,0,bin)+buf_set_u64(a,8,mode==1?q7_lit(st,21):q7_lit(st,22))+
    buf_set_u64(a,16,q7_lit(st,23))+buf_set_u64(a,24,q7_lit(st,15))+buf_set_u64(a,32,stage)+
    buf_set_u64(a,40,plan)+buf_set_u64(a,48,st+3072)+buf_set_u64(a,56,mode==1?0:q7_lit(st,24))+
    buf_set_u64(a,64,0) in q7_watch(st,bin+(z&0),0,slot,dest,cap);
/// Validate a fixed-length exact lowercase object identifier.
effect(mmap) fn q7_oid_step(ok:int,i:int,p:int)->int=ok==1&&q7_nibble(buf_byte(p,i))>=0?1:0;
/// Actual bounded local read of one exact staged OID emitted by the pinned binder request.
/// Fixed Git subcommands only; hash-object is read-only and never --write.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_object(st:int,row:int,oid:int,want:int)->int=
  let tmp=st+3200 in let copy=iterate(pov_cp_step,40,tmp,oid) in let end=buf_set_byte(tmp,40,0) in
  let a=q7_p(st,18) in let bin=q7_lit(st,0) in let group=100+row in
  let z=buf_set_u64(a,0,bin)+buf_set_u64(a,8,q7_lit(st,9))+buf_set_u64(a,16,q7_lit(st,10))+
    buf_set_u64(a,24,tmp)+buf_set_u64(a,32,0) in
  let n=q7_watch(st,bin+((copy+end+z)&0),group,0,q7_p(st,9),16777216) in
  n<0||ar_hash_match(q7_p(st,1),q7_p(st,9),n,want)!=1?0-1:
  let p=q7_out(group,0) in let y=buf_set_u64(a,0,bin)+buf_set_u64(a,8,q7_lit(st,11))+
    buf_set_u64(a,16,q7_lit(st,12))+buf_set_u64(a,24,p)+buf_set_u64(a,32,0) in
  let got=q7_watch(st,bin+(y&0),group,1,q7_p(st,29),128) in
  got!=41||buf_byte(q7_p(st,29),40)!=10||ar_eq(q7_p(st,29),tmp,40)!=1?0-1:n;
/// Parse the actual native binder request header and verify raw index digest.
effect(mmap) fn q7_decimal_step(a:int,i:int,p:int)->int=
  a<0?0-1:let c=buf_byte(p,i) in c<48||c>57||a>29?0-1:a*10+c-48;
/// Exact first request line from the actual observed native binder.
effect(mmap) fn q7_request_header(st:int,p:int,n:int)->int=
  let pre=q7_lit(st,26) in let k=buf_u64(pre,120) in
  n<=k||ar_eq(p,pre,k)!=1?0:
  let d=iterate(ar_ctx_sep_step,n-k,0-1,p+k,32) in d<=0||d>2||n!=k+d+14+64?0:
  let tail=pov_lit(8313495814021212448,67303030022504,0,0) in let count=iterate(q7_decimal_step,d,0,p+k) in
  tail<=0||ar_eq(p+k+d,tail,14)!=1||count<1||count>29||ar_hash_match(q7_p(st,1),q7_p(st,8),q7_p(st,40),p+k+d+14)!=1?0:
  1+(q7_s(st,51,count)&0);
/// Exact approved PATH, mode, OID and observed SHA row before any object read.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_request_row(st:int,p:int,n:int)->int=
  n<119||ar_eq(p,q7_lit(st,27),5)!=1?0:
  let plen=iterate(ar_ctx_sep_step,n-5,0-1,p+5,9) in
  plen<=0||n!=plen+118?0:
  let a=q7_allow(st,p+5,plen) in let m=p+6+plen in let oid=m+7 in let want=oid+41 in
  let row=q7_p(st,53) in a<=0||row>=q7_p(st,51)||buf_u64(st+4096,a*8)!=0||
    (ar_eq(m,q7_lit(st,28),6)!=1&&ar_eq(m,q7_lit(st,29),6)!=1)||buf_byte(m,6)!=9||
    buf_byte(oid,40)!=9||iterate(q7_oid_step,40,1,oid)!=1||ar_hex(want)!=1?0:
  let size=q7_object(st,row,oid,want) in size<0?0:
  let fd=q7_p(st,52) in let w=sys_write(fd,p+5,n-5) in let sep=sys_write(fd,"\t",1) in
  let d=sys_write_i64(fd,size) in let ln=sys_write(fd,"\n",1) in
  w!=n-5||sep!=1||d<=0||ln!=1?0:
  1+((q7_s(st,53,row+1)+buf_set_u64(st+4096,a*8,1))&0);
/// Scan only complete LF request lines. No externally supplied request or receipt input.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_request_step(start:int,i:int,st:int)->int=
  start<0?0-1:let p=q7_p(st,17) in let c=buf_byte(p,i) in c==0||c==13?0-1:c!=10?start:
  let ok=start==0?q7_request_header(st,p,i):q7_request_row(st,p+start,i-start) in ok!=1?0-1:i+1;
/// Construct fresh stage blob ledger using actual observed Git object bytes and independent object hash.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_ledger(st:int)->int=
  let n=q7_p(st,50) in n<=0||buf_byte(q7_p(st,17),n-1)!=10?0:
  let fd=sys_openat(0-100,q7_lit(st,24),655553,384) in fd<=2?0:
  let h=q7_lit(st,25) in let hn=buf_u64(h,120) in let w=sys_write(fd,h,hn) in
  let z=q7_s(st,51,0)+q7_s(st,52,fd)+q7_s(st,53,0)+iterate(q7_clear_seen,32,0,st+4096) in
  let b=w==hn?iterate(q7_request_step,n+(z&0),0,st):0-1 in let cl=sys_close(fd) in
  cl==0&&b==n&&q7_p(st,51)>0&&q7_p(st,51)==q7_p(st,53)?1:0;

/// Independently verify every digest of the actually observed native bound output against captured bytes.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_bound_match(st:int)->int=
  let t=q7_p(st,4) in let h=q7_p(st,1) in let x=q7_p(st,2) in let z=ar_ctx_literals(t) in
  let p=q7_p(st,14)+(z&0) in let n=q7_p(st,48) in let head=n-413 in head<=100?0:
  let a=ar_ctx_digest_ptr(p,n,head,t,8) in let b=ar_ctx_digest_ptr(p,n,head+78,t,9) in
  let c=ar_ctx_digest_ptr(p,n,head+165,t,10) in let d=ar_ctx_digest_ptr(p,n,head+242,t,11) in
  a<=0||b<=0||c<=0||d<=0?0:
  let led=q7_p(st,17) in let ln=pov_read(q7_lit(st,24),led,1048576,q7_p(st,0)+128) in ln<=0?0:
  ar_hash_match(h,q7_p(st,8),q7_p(st,40),a)!=1||ar_hash_match(h,q7_p(st,7),q7_p(st,41),b)!=1||
  ar_hash_match(h,q7_p(st,6),q7_p(st,43),c)!=1||ar_hash_match(h,led,ln,d)!=1?0:
  ar_ctx_bound(x,t,h)>0?1:0;
/// Verify live raw index still equals the independently captured exact stage snapshot.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_same_index(st:int)->int=
  let p=q7_p(st,9) in let n=pov_read(q7_lit(st,14),p,16777216,q7_p(st,0)+128) in
  n==q7_p(st,40)&&ar_eq(p,q7_p(st,8),n)==1?1:0;
/// Check the actual selected context still matches current stage list before any recipe build.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_precheck(st:int)->int=
  q7_same_index(st)!=1?0:let n=q7_stage(st,6,q7_p(st,9)) in
  n!=q7_p(st,41)||ar_eq(q7_p(st,7),q7_p(st,9),n)!=1?0:
  iterate(q7_pin_step,12,1,st);
/// Execute both fresh native compiler children for one ordinal, independent of other ordinals.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_pair(st:int,group:int,recipe:int,pa:int,pb:int)->int=
  let seed=q7_lit(st,31) in let av=q7_p(st,18) in let flags=q7_p(st,31) in
  let ctx=q7_p(st,0) in let t=q7_p(st,23) in let so=q7_p(st,24) in let se=q7_p(st,19) in
  let f=pov_build_flags(flags) in
  let a=pov_build_one(seed,pa,recipe,av,flags+(f&0),q7_path(group,2),q7_path(group,3),ctx,t,0,so,se) in
  a<0?0-1:let na=pov_read(pa,q7_p(st,20),4194304,ctx+128) in na<=0?0-1:
  let b=pov_build_one(seed,pb,recipe,av,flags,q7_path(group,4),q7_path(group,5),ctx,t,a,so,se) in
  b<0?0-1:let np=pov_read(pa,q7_p(st,22),4194304,ctx+128) in
  np!=na||ar_eq(q7_p(st,20),q7_p(st,22),na)!=1?0-1:b;
/// Observe one closed selected ordinal using actual independent fresh A/B and exact output.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_gate(st:int,ord:int,id:int)->int=
  ord<0||ord>=7||buf_u64(id,0)!=ord?0:
  let ctx=q7_p(st,0) in let obs=q7_p(st,26) in let h=q7_p(st,1) in let recipe=q7_p(st,27) in
  let r=q7_p(st,25) in let t=q7_p(st,23) in let a=q7_p(st,20) in let b=q7_p(st,21) in
  let post=q7_p(st,22) in let so=q7_p(st,24) in let se=q7_p(st,19) in
  let group=ord+1 in let pa=q7_path(group,0) in let pb=q7_path(group,1) in
  let seed=q7_lit(st,31) in let flag=q7_lit(st,30) in
  pa<=0||pb<=0?0:
  let which=pov_recipe(id,obs,h,ctx+256) in which<=0?0:
  let cz=ar_fixed_cert(obs,which) in ar_f7_recipe(recipe+(cz&0),1024,which)!=1?0:
  ar_f7_recipe_cert(recipe,obs,h)!=1?0:
  let want=buf_u64(recipe,16) in let expected=ar_f7_recipe_slot(recipe,6) in
  let builds=q7_pair(st,group,recipe,pa,pb) in builds<0?0:
  let na=pov_read(pa,a,4194304,ctx+128) in let nb=pov_read(pb,b,4194304,ctx+128) in
  na<=0||nb!=na||ar_eq(a,b,na)!=1?0:
  let q1=pov_action(seed,flag,pa,q7_path(group,6),q7_path(group,7),ctx,t,builds,so,se) in
  let q2=pov_action(seed,flag,pb,q7_path(group,8),q7_path(group,9),ctx,t,q1,so,se) in
  let q3=pov_action(pa,buf_u64(recipe,8)==1?ar_f7_recipe_slot(recipe,5):0,0,q7_path(group,10),q7_path(group,11),ctx,t,q2,so,se) in
  q1<0||q2<0||q3<0?0:
  // Preserve complete actual child transcript even if exact runtime output subsequently rejects.
  pov_emit(q7_path(group,12),t,q3)!=1?0:
  let no=buf_u64(ctx,160) in let ne=buf_u64(ctx,168) in
  no!=want||ne!=0||ar_eq(expected,so,want)!=1?0:
  let np=pov_read(pa,post,4194304,ctx+128) in np!=na?0:
  let bpost=pov_read(pb,b,4194304,ctx+128) in bpost!=na||ar_eq(a,b,na)!=1?0:
  pov_bind(r,id,a,na,b,nb,post,np,t,q3,so,no,expected,obs,h)!=1?0:
  ar_check(r,640,obs,416,h)!=1?0:
  let c=iterate(pov_cp_step,640,q7_p(st,28)+256+ord*640,r) in
  pov_emit(q7_path(group,13),r+(c&0),640)!=1?0:1;
/// Sequentially observe each exact selected ordinal and stop on first incomplete or failed gate.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_gate_step(ok:int,i:int,st:int)->int=
  ok==0?0:let id=q7_p(st,3)+8+i*264 in q7_gate(st,i,id);
/// Re-observe actual staged identity, full plan, binder and toolchain after all gate observations.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_postcheck(st:int)->int=
  q7_same_index(st)!=1?0:
  let n=q7_diff(st,7,q7_p(st,9)) in n!=q7_p(st,42)||ar_eq(q7_p(st,16),q7_p(st,9),n)!=1?0:
  let m=q7_stage(st,8,q7_p(st,9)) in m!=q7_p(st,41)||ar_eq(q7_p(st,7),q7_p(st,9),m)!=1?0:
  let p=q7_plan(st,9,q7_p(st,9)) in p!=q7_p(st,43)||ar_eq(q7_p(st,6),q7_p(st,9),p)!=1?0:
  let b=q7_binder(st,2,10,q7_p(st,15),4096) in b!=q7_p(st,48)||ar_eq(q7_p(st,14),q7_p(st,15),b)!=1?0:
  q7_same_index(st)!=1||q7_bound_match(st)!=1?0:iterate(q7_pin_step,12,1,st);
/// Emit only a complete closed observed selected-set aggregate, never a generic release certificate.
/// GSF7OBS1: 256 byte header and ordered actual GSAR1 records; no external receipt intake.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn q7_emit_final(st:int,count:int)->int=
  count<1||count>7||count!=buf_u64(q7_p(st,3),0)?0:
  let p=q7_p(st,28) in let id=q7_p(st,3)+8 in let h=q7_p(st,1) in let n=256+640*count in
  let z=buf_set_u64(p,0,3554257438922658631)+buf_set_u64(p,8,1)+buf_set_u64(p,16,count)+
    buf_set_u64(p,24,n)+buf_set_u64(p,32,count)+buf_set_u64(p,40,0)+buf_set_u64(p,48,0)+buf_set_u64(p,56,0) in
  let b=iterate(pov_cp_step,64,p+64+(z&0),id+72) in
  let a=ar_write_sha(h,q7_p(st,6),q7_p(st,43),p+128+(b&0)) in
  let c=ar_write_sha(h,q7_p(st,3),8+count*264,p+192+(a&0)) in
  pov_emit(q7_lit(st,32),p+(c&0),n);
/// Actual finite selected-set verifier, only in the reviewed fresh local fixture.
/// No external receipt, argv recipe, catalog shell, network or generic release authority.
effect(mmap,openat,read,close,write,pipe2,fork,dup2,execve,wait4,exit_group,kill,nanosleep,fs_rw) fn main()->int=
  cli_argc()!=1?sys_exit(99):
  let st=sys_mmap_rw(32768) in st<=0?sys_exit(90):
  let l=q7_lits(st) in iterate(q7_allocate,32,1+(l&0),st)!=1?sys_exit(90):
  iterate(q7_pin_step,12,1,st)!=1?sys_exit(81):
  q7_index(st)!=1?sys_exit(82):
  let dn=q7_diff(st,0,q7_p(st,16)) in let sn=q7_stage(st,1,q7_p(st,7)) in
  dn<=0||sn<=0?sys_exit(83):
  let z=q7_s(st,42,dn)+q7_s(st,41,sn) in
  let pn=q7_plan(st+(z&0),3,q7_p(st,6)) in pn<=0||q7_metadata(st)!=1?sys_exit(84):
  let u=q7_s(st,43,pn) in let x=q7_x(st+(u&0),0) in
  q7_early(st+(x&0))!=1?sys_exit(85):
  let req=q7_binder(st,1,4,q7_p(st,17),1048576) in req<=0?sys_exit(86):
  let w=q7_s(st,50,req) in q7_ledger(st+(w&0))!=1?sys_exit(87):
  let bn=q7_binder(st,2,5,q7_p(st,14),4096) in bn<=0?sys_exit(88):
  let v=q7_s(st,48,bn) in let xb=q7_x(st+(v&0),bn) in
  q7_bound_match(st)!=1?sys_exit(88):
  ar_f7_context_bundle(q7_p(st,3),1856,xb,144,q7_p(st,4),q7_p(st,1),q7_p(st,5))!=1?sys_exit(89):
  let count=buf_u64(q7_p(st,3),0) in count<1||count>7||count!=q7_p(st,55)||q7_precheck(st)!=1?sys_exit(91):
  iterate(q7_gate_step,count,1,st)!=1?sys_exit(92):
  q7_postcheck(st)!=1?sys_exit(93):
  q7_emit_final(st,count)!=1?sys_exit(94):
  let msg=q7_lit(st,33) in let n=buf_u64(msg,120) in let p=sys_write(1,msg,n) in sys_exit(p==n?0:95);
