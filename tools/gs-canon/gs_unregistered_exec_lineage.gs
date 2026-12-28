import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_direct_registry_core.gs"

// Read-only unregistered exec token lineage. First executable observations
// are distinct from later declared output/scratch positions. Historical proof
// requires fixed read-only Git verifier; no recipe invocation or deletion.
/// Fixed literal storage for reviewed source-role contracts.
fn ue_lit(st:int,k:int)->int=st+20000+k*128;
/// Materialize exact paths, source authority pin, and role tokens.
effect(mmap) fn ue_literals(st:int)->int=(buf_set_u64(ue_lit(st,0),0,32766977485385005)+
  buf_set_u64(ue_lit(st,0),120,7)+
  buf_set_u64(ue_lit(st,1),0,7162256579380603235)+
  buf_set_u64(ue_lit(st,1),8,3342916023612484980)+
  buf_set_u64(ue_lit(st,1),16,7762804)+
  buf_set_u64(ue_lit(st,1),120,19)+
  buf_set_u64(ue_lit(st,2),0,7162256579380603235)+
  buf_set_u64(ue_lit(st,2),8,8371738044791074164)+
  buf_set_u64(ue_lit(st,2),16,30323)+
  buf_set_u64(ue_lit(st,2),120,18)+
  buf_set_u64(ue_lit(st,3),0,46)+
  buf_set_u64(ue_lit(st,3),120,1)+
  buf_set_u64(ue_lit(st,4),0,7521962881231054638)+
  buf_set_u64(ue_lit(st,4),8,7593965569278422885)+
  buf_set_u64(ue_lit(st,4),16,7451606245505658975)+
  buf_set_u64(ue_lit(st,4),24,8391166496539112552)+
  buf_set_u64(ue_lit(st,4),32,7290876397284188019)+
  buf_set_u64(ue_lit(st,4),40,26220)+
  buf_set_u64(ue_lit(st,4),120,42)+
  buf_set_u64(ue_lit(st,5),0,8315667409749897076)+
  buf_set_u64(ue_lit(st,5),8,8097306529753555757)+
  buf_set_u64(ue_lit(st,5),16,8388068008465425778)+
  buf_set_u64(ue_lit(st,5),24,6877969094964438367)+
  buf_set_u64(ue_lit(st,5),32,32483071290007911)+
  buf_set_u64(ue_lit(st,5),120,39)+
  buf_set_u64(ue_lit(st,6),0,4919414392356030272)+
  buf_set_u64(ue_lit(st,6),8,64)+
  buf_set_u64(ue_lit(st,6),120,9)+
  buf_set_u64(ue_lit(st,7),0,8026308938844876077)+
  buf_set_u64(ue_lit(st,7),8,435610546285)+
  buf_set_u64(ue_lit(st,7),120,13)+
  buf_set_u64(ue_lit(st,8),0,7521962881231054638)+
  buf_set_u64(ue_lit(st,8),8,8315667409564544869)+
  buf_set_u64(ue_lit(st,8),16,3346848998063698527)+
  buf_set_u64(ue_lit(st,8),24,6712421)+
  buf_set_u64(ue_lit(st,8),120,27)+
  buf_set_u64(ue_lit(st,9),0,8315667409749897076)+
  buf_set_u64(ue_lit(st,9),8,3418906592101626413)+
  buf_set_u64(ue_lit(st,9),16,7308900695977980775)+
  buf_set_u64(ue_lit(st,9),24,1936141938)+
  buf_set_u64(ue_lit(st,9),120,28)+
  buf_set_u64(ue_lit(st,10),0,3760842579196851765)+
  buf_set_u64(ue_lit(st,10),8,7292565186206184249)+
  buf_set_u64(ue_lit(st,10),16,4123434901598266674)+
  buf_set_u64(ue_lit(st,10),24,3906084559711002930)+
  buf_set_u64(ue_lit(st,10),32,3761409712401231927)+
  buf_set_u64(ue_lit(st,10),40,7090133881359447857)+
  buf_set_u64(ue_lit(st,10),48,4051380597589161523)+
  buf_set_u64(ue_lit(st,10),56,4134693020151068257)+
  buf_set_u64(ue_lit(st,10),120,64)+
  buf_set_u64(ue_lit(st,11),0,7074428664249593133)+
  buf_set_u64(ue_lit(st,11),8,3631358588093753714)+
  buf_set_u64(ue_lit(st,11),16,101)+
  buf_set_u64(ue_lit(st,11),120,17)+
  buf_set_u64(ue_lit(st,12),0,7957694959391485229)+
  buf_set_u64(ue_lit(st,12),8,3275362080708194861)+
  buf_set_u64(ue_lit(st,12),16,8299417658565486181)+
  buf_set_u64(ue_lit(st,12),24,32777976880196709)+
  buf_set_u64(ue_lit(st,12),120,31)+
  buf_set_u64(ue_lit(st,13),0,3275068472465370413)+
  buf_set_u64(ue_lit(st,13),8,8026027481048051305)+
  buf_set_u64(ue_lit(st,13),16,7810775767790677621)+
  buf_set_u64(ue_lit(st,13),24,500152235110)+
  buf_set_u64(ue_lit(st,13),120,29)+
  buf_set_u64(ue_lit(st,14),0,8244249722772139309)+
  buf_set_u64(ue_lit(st,14),8,8533317935374151013)+
  buf_set_u64(ue_lit(st,14),16,25701)+
  buf_set_u64(ue_lit(st,14),120,18)+
  buf_set_u64(ue_lit(st,15),0,7021802808247545698)+
  buf_set_u64(ue_lit(st,15),8,7306372609525362544)+
  buf_set_u64(ue_lit(st,15),16,3762299225194901092)+
  buf_set_u64(ue_lit(st,15),24,1718379822)+
  buf_set_u64(ue_lit(st,15),120,28))&0;
/// Exact fixed literal match.
effect(mmap) fn ue_lit_eq(st:int,k:int,p:int,n:int)->int=
  let q=ue_lit(st,k) in drc_eq(p,n,q,buf_u64(q,120));
/// Exact parsed field match.
effect(mmap) fn ue_field_is(st:int,i:int,k:int)->int=ue_lit_eq(st,k,drc_fp(st,i),drc_fl(st,i));
/// Exact stdout slice write.
effect(write) fn ue_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Write tab separator.
effect(write) fn ue_tab()->int=sys_write(1,"\t",1)==1?1:0;
/// Write LF terminator.
effect(write) fn ue_nl()->int=sys_write(1,"\n",1)==1?1:0;
/// Write nonnegative count.
effect(write) fn ue_num(n:int)->int=sys_write_i64(1,n)>=0?1:0;
/// Emit exact registry key only (not argument payload).
effect(mmap,write) fn ue_key(r:int)->int=ue_w(buf_u64(r,0),buf_u64(r,8));

/// Canonical bounded repository relative path grammar.
effect(mmap) fn ue_path(p:int,n:int)->int=
  n>0&&n<=1024&&buf_byte(p,0)!=47&&iterate(drc_path_step,n+1,0,p,n)>=0?1:0;
/// Walk rooted path components without following symlinks; preserve errno.
effect(mmap,openat,close) fn ue_open_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let name=st+16384 in let l=i-a in let cp=iterate(drc_copy,l,0,name,p+a) in let z=buf_set_byte(name,l,0) in
   let prev=drc_g(st,21) in let fd=sys_openat(prev+((cp+z)&0),name,i==n?657408:720896,0) in
   let cl=prev==drc_g(st,20)?0:sys_close(prev) in let w=drc_s(st,21,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):a;
/// Observe only declared canonical input paths inside the repository root.
effect(mmap,openat,close) fn ue_open(st:int,p:int,n:int)->int=
  ue_path(p,n)!=1?0-22:let w=drc_s(st,21,drc_g(st,20)) in let a=iterate(ue_open_step,n+1+(w&0),0,st,p,n) in a<0?a:drc_g(st,21);
/// Stream a file into SHA context without retaining file data.
effect(mmap,read) fn ue_hash_step(a:int,i:int,st:int,fd:int,n:int)->int=
  a<0||a>=n?a:let rem=n-a in let want=rem>65536?65536:rem in let p=st+131072 in
  let got=sys_read(fd,p,want) in got<=0||got>want?0-1:a+got+(s256_update(st+8192,p,got)&0);
/// Exact observed file SHA and size; 1 observed, 2 ENOENT, 3 unavailable.
effect(mmap,openat,read,fstat,close) fn ue_file(st:int,p:int,n:int,dst:int)->int=
  let fd=ue_open(st,p,n) in fd==0-2?2:fd<0?3:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in
  let sz=bslice_get_u64_le(stat,48) in let ok=sr==0&&(m&61440)==32768&&sz>=0&&sz<=16777216?1:0 in
  let c=st+8192 in let init=s256_init(c) in let got=ok==1?iterate(ue_hash_step,512+(init&0),0,st,fd,sz):0-1 in
  let eof=ok==1&&got==sz?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok!=1||got!=sz||eof!=0||sr2!=0||cl!=0||drc_stat_same(stat,stat+256)!=1?3:
  let f=s256_final_hex(c) in let z=iterate(drc_copy,64+(f&0),0,dst,c+240) in 1+((z+drc_s(st,22,sz))&0);
/// Memoize exact file observations; registered artifact inputs never enter this table.
effect(mmap,openat,read,fstat,close) fn ue_observe(st:int,p:int,n:int)->int=
  let slot=drc_probe(st,2,p,n) in slot<0?0-1:let v=buf_u64(drc_map(st,2,slot),0) in v>0?v-1:
  let i=drc_g(st,2) in i>=4096?0-1:
  let r=drc_row(st,2,i) in let status=ue_file(st,p,n,r+64) in
  i+((buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,32,status)+buf_set_u64(r,40,status==1?drc_g(st,22):0)+buf_set_u64(drc_map(st,2,slot),0,i+1)+drc_s(st,2,i+1))&0);

/// Read exact bounded registry snapshot through rooted file descriptor.
effect(mmap,openat,read,fstat,close) fn ue_read(st:int,k:int)->int=
  let p=ue_lit(st,k+1) in let fd=ue_open(st,p,buf_u64(p,120)) in fd<0?0-1:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in let n=bslice_get_u64_le(stat,48) in
  let ok=sr==0&&(m&61440)==32768&&n>0&&n<=8388608?1:0 in
  let got=ok==1?iterate(drc_read_step,144,0,fd,drc_input(st,k),n):0-1 in
  let eof=got==n?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok==1&&got==n&&eof==0&&sr2==0&&cl==0&&drc_stat_same(stat,stat+256)==1?n:0-1;
/// Verify current runner source pin and registered compile source identity only.
effect(mmap,openat,read,fstat,close) fn ue_runner(st:int)->int=
  let p=ue_lit(st,9) in let got=ue_file(st,p,buf_u64(p,120),st+31200) in
  let pin=got==2?3:got!=1?4:drc_eq(st+31200,64,ue_lit(st,10),64)==1?1:2 in
  let w=drc_s(st,35,pin) in let key=ue_lit(st,8) in let id=drc_find(st+(w&0),0,key,buf_u64(key,120)) in
  let z=drc_s(st,36,id+1) in id<0||pin!=1?0+(z&0):
  let b=drc_row(st,0,id) in let nf=drc_split(st,buf_u64(b,16),buf_u64(b,24)-1) in
  nf>=7&&drc_fl(st,2)==1&&buf_byte(drc_fp(st,2),0)==48&&ue_field_is(st,3,6)==1&&ue_field_is(st,4,7)==1&&
  ue_field_is(st,5,9)==1&&ue_field_is(st,6,8)==1?0+(drc_s(st,37,1)&0):0;
/// Classify exact first/later role from current declarative shape, not execution.
effect(mmap) fn ue_role(st:int,i:int,nf:int,p:int,n:int)->int=
  i==0?(ue_lit_eq(st,4,p,n)==1?1:2):
  i==3&&nf>=7&&ue_field_is(st,3,6)==1&&ue_field_is(st,4,7)==1&&ue_path(drc_fp(st,5),drc_fl(st,5))==1?
    (drc_fl(st,2)==1&&buf_byte(drc_fp(st,2),0)==48?3:4):
  drc_g(st,37)==1&&ue_field_is(st,3,8)==1&&
    ((i==6&&nf==10&&ue_field_is(st,4,11)==1)||(i==3&&nf==7&&ue_field_is(st,4,12)==1)||(i==2&&nf==6&&ue_field_is(st,4,13)==1))?5:6;
/// Write exact role label; unknown roles remain explicit.
effect(write) fn ue_role_name(k:int)->int=
  k==1?sys_write(1,"REMOVED_PRODUCER_FIRST",22):k==2?sys_write(1,"UNKNOWN_FIRST",13):
  k==3?sys_write(1,"DECLARED_OUTPUT",15):k==4?sys_write(1,"DECLARED_FAILURE_OUTPUT",23):
  k==5?sys_write(1,"REVIEWED_SCRATCH_PATH",21):sys_write(1,"OPAQUE_LATER",12);
/// Output observed/missing/unavailable or explicit not-observed state.
effect(write) fn ue_observation(k:int)->int=
  k==1?sys_write(1,"OBSERVED",8):k==2?sys_write(1,"MISSING",7):k==3?sys_write(1,"UNAVAILABLE",11):sys_write(1,"NOT_OBSERVED",12);
/// Write observed file SHA or explicit dash for unavailable/unobserved.
effect(mmap,write) fn ue_observed_sha(st:int,id:int)->int=
  id<0||buf_u64(drc_row(st,2,id),32)!=1?(sys_write(1,"-",1)==1?1:0):ue_w(drc_row(st,2,id)+64,64);
/// Emit runner source authority and registered build row identity; no runtime proof.
effect(mmap,write) fn ue_emit_runner(st:int)->int=
  let h=sys_write(1,"RUNNER_CONTRACT\t",16) in let a=ue_w(ue_lit(st,10),64) in let t=ue_tab() in let p=drc_g(st,35) in
  let b=p<=2?ue_w(st+31200,64):(sys_write(1,"-",1)==1?1:0) in let t2=ue_tab() in
  let s=p==1?sys_write(1,"MATCH",5):p==2?sys_write(1,"DRIFT",5):p==3?sys_write(1,"MISSING",7):sys_write(1,"UNAVAILABLE",11) in
  let t3=ue_tab() in let id=drc_g(st,36)-1 in let r=id>=0?ue_w(drc_row(st,0,id)+64,64):(sys_write(1,"-",1)==1?1:0) in let t4=ue_tab() in
  let k=drc_g(st,37)==1?sys_write(1,"REVIEWED_SHAPE",14):sys_write(1,"UNRESOLVED",10) in let e=ue_nl() in
  h>0&&s>0&&k>0&&a+t+b+t2+t3+r+t4+e==8?1:0;
/// Emit one exact unregistered CAS token; only first executable is observed.
effect(mmap,openat,read,fstat,close,write) fn ue_occurrence(ok:int,i:int,st:int,row:int,nf:int)->int=
  ok==0?0:let p=drc_fp(st,i+3) in let n=drc_fl(st,i+3) in
  drc_cas(st,p,n)!=1||drc_find(st,0,p,n)>=0?1:
  let role=ue_role(st,i,nf,p,n) in
  let sp=role==1?ue_lit(st,5):role==3||role==4?drc_fp(st,5):role==5?ue_lit(st,9):0 in
  let sn=role==1||role==5?buf_u64(sp,120):role==3||role==4?drc_fl(st,5):0 in
  let source=sn>0?ue_observe(st,sp,sn):0-1 in let first=i==0?ue_observe(st,p,n):0-1 in
  (sn>0&&source<0)||(i==0&&first<0)?0:
  let ss=source>=0?buf_u64(drc_row(st,2,source),32):0 in let fs=first>=0?buf_u64(drc_row(st,2,first),32):0 in
  let w=drc_s(st,10,drc_g(st,10)+1)+drc_s(st,role+50,drc_g(st,role+50)+1)+
    (i==0?drc_s(st,11,drc_g(st,11)+1)+drc_s(st,12+fs,drc_g(st,12+fs)+1):0)+
    (sn>0&&ss!=1?drc_s(st,16,drc_g(st,16)+1):0) in
  let sh=drc_sha(st+(w&0),p,n,st+31300) in
  let h=sys_write(1,"OCCURRENCE\t",11) in let a=ue_key(row) in let t=ue_tab() in let o=ue_num(i) in let t2=ue_tab() in
  let token=ue_w(p+(sh&0),n) in let t3=ue_tab() in let toksha=ue_w(st+31300,64) in let t4=ue_tab() in
  let rowsha=ue_w(row+64,64) in let t5=ue_tab() in let k=ue_role_name(role) in let t6=ue_tab() in
  let path=sn>0?ue_w(sp,sn):(sys_write(1,"-",1)==1?1:0) in let t7=ue_tab() in let srcsha=ue_observed_sha(st,source) in
  let t8=ue_tab() in let ssn=ue_observation(ss) in let t9=ue_tab() in let fsn=ue_observation(fs) in let t10=ue_tab() in
  let fsha=ue_observed_sha(st,first) in let end=ue_nl() in
  h>0&&k>0&&ssn>0&&fsn>0&&a+t+o+t2+token+t3+toksha+t4+rowsha+t5+t6+path+t7+srcsha+t8+t9+t10+fsha+end==19?1:0;
/// Scan exact argument cell identities for one exec row, never evaluate payload.
effect(mmap,openat,read,fstat,close,write) fn ue_exec(ok:int,i:int,st:int)->int=
  ok==0?0:let row=drc_row(st,1,i) in let nf=drc_split(st,buf_u64(row,16),buf_u64(row,24)-1) in nf<4?0:iterate(ue_occurrence,nf-3,1,st,row,nf);
/// Emit static audit and explicit requirement for independent Git history check.
effect(mmap,openat,read,fstat,close,write) fn ue_emit(st:int,strict:int)->int=
  let h=sys_write(1,"GS_QA_UNREGISTERED_EXEC_LINEAGE mode=READ_ONLY executed=0 release_ready=0\n",74) in
  let seedh=sys_write(1,"SEED\t",5) in let seed=ue_w(st+31128,64) in let seedn=ue_nl() in
  let a=sys_write(1,"BUILD_REGISTRY\t",15) in let b=ue_w(st+31000,64) in let n=ue_nl() in
  let c=sys_write(1,"EXEC_REGISTRY\t",14) in let d=ue_w(st+31064,64) in let n2=ue_nl() in
  let runner=ue_emit_runner(st) in let rows=iterate(ue_exec,drc_g(st,1),1,st) in
  let e=sys_write(1,"GS_QA_UNREGISTERED_EXEC_LINEAGE_END occurrences=",48) in let v=ue_num(drc_g(st,10)) in
  let a1=sys_write(1," first=",7) in let v1=ue_num(drc_g(st,11)) in let a2=sys_write(1," first_missing=",15) in let v2=ue_num(drc_g(st,14)) in
  let a3=sys_write(1," first_observed=",16) in let v3=ue_num(drc_g(st,13)) in let a4=sys_write(1," first_unavailable=",19) in let v4=ue_num(drc_g(st,15)) in
  let a5=sys_write(1," later=",7) in let v5=ue_num(drc_g(st,10)-drc_g(st,11)) in let a6=sys_write(1," removed_first=",15) in let v6=ue_num(drc_g(st,51)) in
  let a7=sys_write(1," unknown_first=",15) in let v7=ue_num(drc_g(st,52)) in let a8=sys_write(1," declared_outputs=",18) in let v8=ue_num(drc_g(st,53)) in
  let a9=sys_write(1," failure_outputs=",17) in let v9=ue_num(drc_g(st,54)) in let a10=sys_write(1," scratch_paths=",15) in let v10=ue_num(drc_g(st,55)) in
  let a11=sys_write(1," opaque_later=",14) in let v11=ue_num(drc_g(st,56)) in let a12=sys_write(1," source_unresolved=",19) in let v12=ue_num(drc_g(st,16)) in
  let end=sys_write(1," history=REQUIRES_FIXED_GIT_CHECK executed=0 release_ready=0\n",61) in
  h<=0||seedh<=0||seed+seedn!=2||a+c+e<=0||b+n+d+n2!=4||runner!=1||rows!=1||a1+a2+a3+a4+a5+a6+a7+a8+a9+a10+a11+a12+end<=0||v+v1+v2+v3+v4+v5+v6+v7+v8+v9+v10+v11+v12!=13?203:
  strict==1&&(drc_g(st,11)>0||drc_g(st,56)>0||drc_g(st,16)>0)?13:0;
/// Read metadata and source authority only; exact role classification has no execution mode.
effect(mmap,openat,read,fstat,close,write) fn ue_run(st:int,strict:int)->int=
  let fd=sys_openat(0-100,ue_lit(st,3),720896,0) in fd<0?203:
  let w=drc_s(st,20,fd) in let seedp=ue_lit(st,15) in let sr=ue_file(st+(w&0),seedp,buf_u64(seedp,120),st+31128) in
  let b=ue_read(st,0) in let e=ue_read(st,1) in sr!=1||b<=0||e<=0?203:
  let rb=drc_parse(st,0,b) in rb!=0?rb:let re=drc_parse(st,1,e) in re!=0?re:
  let sh=drc_sha(st,drc_input(st,0),b,st+31000)+drc_sha(st,drc_input(st,1),e,st+31064) in
  let r=ue_runner(st+(sh&0)) in let rc=ue_emit(st+(r&0),strict) in let cl=sys_close(fd) in cl!=0?203:rc;
/// Native static audit CLI, strict mode fails unresolved first/opaque/source cases.
effect(mmap,openat,read,fstat,close,write,exit_group) fn main(x:int)->int=
  cli_argc()!=2?sys_exit(201):let st=sys_mmap_rw(67108864) in st<=0?sys_exit(202):
  let w=ue_literals(st) in let p=cli_argv_ptr(1) in let n=bslice_cstr_len(p,64) in
  let mode=ue_lit_eq(st+(w&0),0,p,n)==1?0:ue_lit_eq(st,14,p,n)==1?1:0-1 in mode<0?sys_exit(201):
  let rc=ue_run(st,mode) in rc==0?sys_exit(0):let a=sys_write(2,"GS_QA_UNREGISTERED_EXEC_LINEAGE_FAIL rc=",40) in let b=sys_write_i64(2,rc) in let c=sys_write(2,"\n",1) in sys_exit(rc+((a+b+c)&0));
