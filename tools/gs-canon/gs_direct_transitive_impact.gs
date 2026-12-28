import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_ci_tsv_core.gs"
import "tools/gs-canon/gs_direct_registry_core.gs"
import "tools/gs-canon/gs_dep_validator_core.gs"

// Observed source impact is passive graph evidence, not compiler-selected entry
// or executable recipe certification. No registry argv is ever invoked.
/// Private scalar slots outside shared catalog and registry arenas.
effect(mmap) fn ti_g(st:int,k:int)->int=buf_u64(st+14100000,k*8);
/// Store private state.
effect(mmap) fn ti_s(st:int,k:int,v:int)->int=buf_set_u64(st+14100000,k*8,v);
/// Fixed reviewed literals.
fn ti_lit(st:int,k:int)->int=st+14101000+k*128;
/// Materialize exact path, record and graph serialization literals.
effect(mmap) fn ti_literals(st:int)->int=(buf_set_u64(ti_lit(st,0),0,4995409320353154851)+
  buf_set_u64(ti_lit(st,0),8,6075990724699313746)+
  buf_set_u64(ti_lit(st,0),16,5928812249966790217)+
  buf_set_u64(ti_lit(st,0),24,54247035523137)+
  buf_set_u64(ti_lit(st,0),120,30)+
  buf_set_u64(ti_lit(st,1),0,20071912278606147)+
  buf_set_u64(ti_lit(st,1),120,7)+
  buf_set_u64(ti_lit(st,2),0,4995159683649590594)+
  buf_set_u64(ti_lit(st,2),8,98210136934727)+
  buf_set_u64(ti_lit(st,2),120,14)+
  buf_set_u64(ti_lit(st,3),0,5135601519189907525)+
  buf_set_u64(ti_lit(st,3),8,383633347401)+
  buf_set_u64(ti_lit(st,3),120,13)+
  buf_set_u64(ti_lit(st,4),0,5282231213518771283)+
  buf_set_u64(ti_lit(st,4),8,1414743366)+
  buf_set_u64(ti_lit(st,4),120,12)+
  buf_set_u64(ti_lit(st,5),0,1145390419)+
  buf_set_u64(ti_lit(st,5),120,4)+
  buf_set_u64(ti_lit(st,6),0,1414483794)+
  buf_set_u64(ti_lit(st,6),120,4)+
  buf_set_u64(ti_lit(st,7),0,92656526049620)+
  buf_set_u64(ti_lit(st,7),120,6)+
  buf_set_u64(ti_lit(st,8),0,4919428608377963844)+
  buf_set_u64(ti_lit(st,8),120,8)+
  buf_set_u64(ti_lit(st,9),0,76194150371149)+
  buf_set_u64(ti_lit(st,9),120,6)+
  buf_set_u64(ti_lit(st,10),0,4476485)+
  buf_set_u64(ti_lit(st,10),120,3)+
  buf_set_u64(ti_lit(st,11),0,4919433079322526287)+
  buf_set_u64(ti_lit(st,11),120,8)+
  buf_set_u64(ti_lit(st,12),0,4995689708266603847)+
  buf_set_u64(ti_lit(st,12),8,5715988571867144004)+
  buf_set_u64(ti_lit(st,12),16,1145394764)+
  buf_set_u64(ti_lit(st,12),120,20)+
  buf_set_u64(ti_lit(st,13),0,6007613140430245193)+
  buf_set_u64(ti_lit(st,13),8,5644522540636589657)+
  buf_set_u64(ti_lit(st,13),16,4995708387264058707)+
  buf_set_u64(ti_lit(st,13),24,68)+
  buf_set_u64(ti_lit(st,13),120,25)+
  buf_set_u64(ti_lit(st,14),0,45)+
  buf_set_u64(ti_lit(st,14),120,1)+
  buf_set_u64(ti_lit(st,15),0,7738140083767699811)+
  buf_set_u64(ti_lit(st,15),8,508743134835)+
  buf_set_u64(ti_lit(st,15),120,13)+
  buf_set_u64(ti_lit(st,16),0,7162256579380603235)+
  buf_set_u64(ti_lit(st,16),8,3342916023612484980)+
  buf_set_u64(ti_lit(st,16),16,7762804)+
  buf_set_u64(ti_lit(st,16),120,19)+
  buf_set_u64(ti_lit(st,17),0,7162256579380603235)+
  buf_set_u64(ti_lit(st,17),8,8371738044791074164)+
  buf_set_u64(ti_lit(st,17),16,30323)+
  buf_set_u64(ti_lit(st,17),120,18)+
  buf_set_u64(ti_lit(st,18),0,7597116742995047539)+
  buf_set_u64(ti_lit(st,18),8,8535293461668259174)+
  buf_set_u64(ti_lit(st,18),120,16)+
  buf_set_u64(ti_lit(st,19),0,7021802808247545698)+
  buf_set_u64(ti_lit(st,19),8,7306372609525362544)+
  buf_set_u64(ti_lit(st,19),16,3762299225194901092)+
  buf_set_u64(ti_lit(st,19),24,1718379822)+
  buf_set_u64(ti_lit(st,19),120,28)+
  buf_set_u64(ti_lit(st,20),0,47)+
  buf_set_u64(ti_lit(st,20),120,1)+
  buf_set_u64(ti_lit(st,21),0,4919414392356030272)+
  buf_set_u64(ti_lit(st,21),8,64)+
  buf_set_u64(ti_lit(st,21),120,9)+
  buf_set_u64(ti_lit(st,22),0,8026308938844876077)+
  buf_set_u64(ti_lit(st,22),8,435610546285)+
  buf_set_u64(ti_lit(st,22),120,13)+
  buf_set_u64(ti_lit(st,23),0,452790005037)+
  buf_set_u64(ti_lit(st,23),120,5)+
  buf_set_u64(ti_lit(st,24),0,7957694959391485229)+
  buf_set_u64(ti_lit(st,24),8,115)+
  buf_set_u64(ti_lit(st,24),120,9)+
  buf_set_u64(ti_lit(st,25),0,8241987958600838445)+
  buf_set_u64(ti_lit(st,25),8,115)+
  buf_set_u64(ti_lit(st,25),120,9)+
  buf_set_u64(ti_lit(st,26),0,482737401133)+
  buf_set_u64(ti_lit(st,26),120,5)+
  buf_set_u64(ti_lit(st,27),0,7020664749254716717)+
  buf_set_u64(ti_lit(st,27),8,108)+
  buf_set_u64(ti_lit(st,27),120,9)+
  buf_set_u64(ti_lit(st,28),0,478442630445)+
  buf_set_u64(ti_lit(st,28),120,5)+
  buf_set_u64(ti_lit(st,29),0,7867063349951999277)+
  buf_set_u64(ti_lit(st,29),8,7041889)+
  buf_set_u64(ti_lit(st,29),120,11)+
  buf_set_u64(ti_lit(st,30),0,8241987958600838445)+
  buf_set_u64(ti_lit(st,30),8,32770349001437741)+
  buf_set_u64(ti_lit(st,30),120,15)+
  buf_set_u64(ti_lit(st,31),0,7957694959391485229)+
  buf_set_u64(ti_lit(st,31),8,32770349001437741)+
  buf_set_u64(ti_lit(st,31),120,15)+
  buf_set_u64(ti_lit(st,32),0,8030878204395662637)+
  buf_set_u64(ti_lit(st,32),8,1702125932)+
  buf_set_u64(ti_lit(st,32),120,12)+
  buf_set_u64(ti_lit(st,33),0,12589)+
  buf_set_u64(ti_lit(st,33),120,2)+
  buf_set_u64(ti_lit(st,34),0,5712908852465193799)+
  buf_set_u64(ti_lit(st,34),8,5932735303629686098)+
  buf_set_u64(ti_lit(st,34),16,5210736590508213571)+
  buf_set_u64(ti_lit(st,34),24,171005535)+
  buf_set_u64(ti_lit(st,34),120,28)+
  buf_set_u64(ti_lit(st,35),0,5712908852465193799)+
  buf_set_u64(ti_lit(st,35),8,5211884408034051410)+
  buf_set_u64(ti_lit(st,35),16,3555133793126404687)+
  buf_set_u64(ti_lit(st,35),24,10)+
  buf_set_u64(ti_lit(st,35),120,25)+
  buf_set_u64(ti_lit(st,36),0,8386654066593836333)+
  buf_set_u64(ti_lit(st,36),120,8)+
  buf_set_u64(ti_lit(st,37),0,7521962881231054638)+
  buf_set_u64(ti_lit(st,37),8,12133)+
  buf_set_u64(ti_lit(st,37),120,10))&0;
/// Match one literal against an exact field.
effect(mmap) fn ti_is(st:int,k:int,p:int,n:int)->int=
  let q=ti_lit(st,k) in drc_eq(p,n,q,buf_u64(q,120));
/// Match an exact parsed record field.
effect(mmap) fn ti_f(st:int,i:int,k:int)->int=ti_is(st,k,drc_fp(st,i),drc_fl(st,i));
/// Canonical source path grammar, independent of directory prefix matching.
effect(mmap) fn ti_path(p:int,n:int)->int=
  n>0&&n<=511&&buf_byte(p,0)!=47&&iterate(drc_path_step,n+1,0,p,n)>=0?1:0;
/// Generated cache paths cannot be presented as authored source, even outside CAS.
effect(mmap) fn ti_cache(st:int,p:int,n:int)->int=
  let q=ti_lit(st,37) in let m=buf_u64(q,120) in n>=m&&drc_eq(p,m,q,m)==1?1:0;
/// Traverse one rooted path component, never following symlinks.
effect(mmap,openat,close) fn ti_walk(a:int,i:int,st:int,p:int,n:int,mode:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let nm=st+14110000 in let l=i-a in let cp=iterate(drc_copy,l,0,nm,p+a) in let z=buf_set_byte(nm,l,0) in
   let prev=ti_g(st,21) in let fd=sys_openat(prev+((cp+z)&0),nm,mode==1||i<n?720896:657408,0) in
   let cl=prev==ti_g(st,20)?0:sys_close(prev) in let w=ti_s(st,21,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):a;
/// Root authority is exact canonical absolute path supplied by caller.
effect(mmap,openat,close) fn ti_root(st:int,p:int,n:int)->int=
  n<=1||n>511||buf_byte(p,0)!=47||ti_path(p+1,n-1)!=1?0-1:
  let slash=sys_openat(0-100,ti_lit(st,20),720896,0) in slash<0?slash:
  let w=ti_s(st,20,slash)+ti_s(st,21,slash) in let v=iterate(ti_walk,n+(w&0),0,st,p+1,n-1,1) in
  let cl=sys_close(slash) in v<0?v:cl!=0?0-1:let fd=ti_g(st,21) in fd+(ti_s(st,20,fd)&0);
/// Open exact repository-relative ordinary file.
effect(mmap,openat,close) fn ti_open(st:int,p:int,n:int)->int=
  ti_path(p,n)!=1?0-1:let w=ti_s(st,21,ti_g(st,20)) in let v=iterate(ti_walk,n+1+(w&0),0,st,p,n,0) in v<0?v:ti_g(st,21);
/// Stable full bounded byte read into a non-overlapping caller arena.
effect(mmap,read,fstat,close) fn ti_read_fd(st:int,fd:int,p:int,cap:int)->int=
  fd<0?0-1:let a=st+14112000 in let sr=sys_fstat(fd,a) in let sz=buf_u64(a,48) in
  let good=sr==0&&(bslice_get_u32_le(a,24)&61440)==32768&&sz>=0&&sz<=cap?1:0 in
  let got=good==1?iterate(drc_read_step,144,0,fd,p,sz):0-1 in let eof=got==sz?sys_read(fd,a+128,1):0-1 in
  let sr2=eof==0?sys_fstat(fd,a+256):0-1 in let cl=sys_close(fd) in
  good==1&&got==sz&&eof==0&&sr2==0&&cl==0&&drc_stat_same(a,a+256)==1?sz:0-1;
/// Read a fixed current metadata file from authority root.
effect(mmap,openat,read,fstat,close) fn ti_file(st:int,k:int,p:int,cap:int)->int=
  let q=ti_lit(st,k) in ti_read_fd(st,ti_open(st,q,buf_u64(q,120)),p,cap);
/// Current metadata SHA table, catalog/build/exec/manifest/seed/root.
fn ti_digest(st:int,k:int)->int=st+14113000+k*64;
/// Temporary file buffer, 8 MiB.
fn ti_tmp(st:int)->int=st+70000000;
/// Stable source hash with 1MiB bound; exact path/size and lower-hex digest.
effect(mmap,openat,read,fstat,close) fn ti_observe(st:int,p:int,n:int,dst:int)->int=
  let sz=ti_read_fd(st,ti_open(st,p,n),ti_tmp(st),1048576) in sz<0?0-1:sz+(drc_sha(st,ti_tmp(st),sz,dst)&0);
/// Stable current metadata globals, exact bounded source bytes retained for parsers.
effect(mmap,openat,read,fstat,close) fn ti_globals(st:int)->int=
  let cn=ti_file(st,15,tv_buf(st),8388608) in cn<=0?203:
  let vr=tv_validate(st,cn) in vr!=0?vr:
  let bn=ti_file(st,16,drc_input(st,0),8388608) in let en=ti_file(st,17,drc_input(st,1),8388608) in
  bn<=0||en<=0?203:
  let br=drc_parse(st,0,bn) in let er=drc_parse(st,1,en) in br!=0?br:er!=0?er:
  let a=drc_sha(st,tv_buf(st),cn,ti_digest(st,0))+drc_sha(st,drc_input(st,0),bn,ti_digest(st,1))+drc_sha(st,drc_input(st,1),en,ti_digest(st,2)) in
  let m=ti_file(st+(a&0),18,ti_tmp(st),1048576) in m<0?203:
  let mh=drc_sha(st,ti_tmp(st),m,ti_digest(st,3)) in let seed=ti_file(st+(mh&0),19,ti_tmp(st),8388608) in seed<=0?203:
  (drc_sha(st,ti_tmp(st),seed,ti_digest(st,4))+ti_s(st,25,cn)+ti_s(st,26,bn)+ti_s(st,27,en))&0;
/// Three current arenas and two file hashes must still agree before evidence output.
effect(mmap,openat,read,fstat,close) fn ti_recheck_global(ok:int,i:int,st:int)->int=
  ok==0?0:let sz=ti_file(st,15+i,ti_tmp(st),i==3?1048576:8388608) in sz<0?0:
  let h=drc_sha(st,ti_tmp(st),sz,st+14113500) in drc_eq(st+14113500+(h&0),64,ti_digest(st,i),64);
/// Target order and per-target metadata; no iteration over unknown aliases.
fn ti_target(st:int,i:int)->int=st+42000000+i*8;
/// Graph/key and exec links for each build registry row.
fn ti_extra(st:int,i:int)->int=st+42100000+i*64;
/// Exact ordered declared source and explicit-dependency role.
fn ti_decl(st:int,i:int)->int=st+43000000+i*16;
/// Module evidence records, bounded65536.
fn ti_module(st:int,i:int)->int=st+48000000+i*40;
/// Registry exec-token link records (exec row, ordinal, next index).
fn ti_link(st:int,i:int)->int=st+51000000+i*24;
/// Bounded exact nonnegative decimal, no leading zero except zero itself.
effect(mmap) fn ti_int_step(a:int,i:int,p:int)->int=
  a<0?a:let c=buf_byte(p,i) in c<48||c>57||a>922337203685477580||(a==922337203685477580&&c>55)?0-1:a*10+c-48;
/// Parse decimal field, or -1 on malformed/overflow.
effect(mmap) fn ti_int(p:int,n:int)->int=
  n<=0||n>19||(n>1&&buf_byte(p,0)==48)?0-1:iterate(ti_int_step,n,0,p);
/// Field decimal parse.
effect(mmap) fn ti_v(st:int,i:int)->int=ti_int(drc_fp(st,i),drc_fl(st,i));
/// Exact typed declared role membership via current build registry.
effect(mmap) fn ti_decl_match(a:int,i:int,st:int,b:int,p:int,n:int)->int=
  a==1?1:let d=ti_decl(st,buf_u64(b,40)+i) in drc_eq(p,n,buf_u64(d,0),buf_u64(d,8));
/// Record one source/--dep role; generated paths must have exact producer identity.
effect(mmap) fn ti_add_decl(st:int,b:int,p:int,n:int)->int=
  let cnt=buf_u64(b,48) in let ix=ti_g(st,3) in
  ti_path(p,n)!=1||cnt>=64||ix>=262144||iterate(ti_decl_match,cnt,0,st,b,p,n)==1?10:
  let k=drc_find(st,0,p,n) in k<0&&ti_cache(st,p,n)==1?13:
  let r=ti_decl(st,ix) in (buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(b,48,cnt+1)+ti_s(st,3,ix+1)+(k>=0?buf_set_u64(b,56,1):0))&0;
/// Recognize exact reviewed compiler metadata flag, never invoke it.
effect(mmap) fn ti_flag(a:int,i:int,st:int,p:int,n:int)->int=a>=0?a:ti_is(st,23+i,p,n)==1?i:0-1;
/// Validate comma-separated canonical geometry tokens.
effect(mmap) fn ti_geo_step(a:int,i:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==44)?(ti_int(p+a,i-a)>=0?i+1:0-1):a;
/// Parse typed compiler options and explicit dependencies as data.
effect(mmap) fn ti_flags(a:int,i:int,st:int,b:int,nf:int)->int=
  a<0||a>=nf?a:let k=iterate(ti_flag,10,0-1,st,drc_fp(st,a),drc_fl(st,a)) in k<0?0-10:
  let bit=1<<k in let seen=ti_g(st,23) in k!=3&&(seen&bit)!=0?0-10:
  let q=ti_s(st,23,seen|bit) in k==0||k>=7?a+1+(q&0):a+1>=nf?0-10:
  let p=drc_fp(st,a+1) in let n=drc_fl(st,a+1) in
  k==3?(let rc=ti_add_decl(st+(q&0),b,p,n) in rc==0?a+2:0-rc):
  (k==4&&ti_is(st,33,p,n)==1||k==5&&iterate(ti_geo_step,n+1,0,p,n)==n+1||k!=5&&ti_int(p,n)>=0)?a+2+(q&0):0-10;
/// Enumerate only all successful exact typed compile rows, preserving registry order.
effect(mmap) fn ti_build(rc:int,i:int,st:int)->int=
  rc!=0?rc:let b=drc_row(st,0,i) in let nf=drc_split(st,buf_u64(b,16),buf_u64(b,24)-1) in
  let typed=nf>=5&&ti_v(st,2)==0&&ti_f(st,3,21)==1&&ti_f(st,4,22)==1?1:0 in typed==0?0:
  nf<7||drc_eq(drc_fp(st,6),drc_fl(st,6),buf_u64(b,0),buf_u64(b,8))!=1?10:
  let ix=ti_g(st,0) in let z=buf_set_u64(ti_target(st,ix),0,i)+ti_s(st,0,ix+1)+buf_set_u64(b,32,1)+buf_set_u64(b,40,ti_g(st,3))+ti_s(st,23,0) in
  let a=ti_add_decl(st+(z&0),b,drc_fp(st,5),drc_fl(st,5)) in a!=0?a:
  let q=iterate(ti_flags,nf,7,st,b,nf) in q<0?0-q:q==nf?0:10;
/// Exact catalog ID lookup, never infer an alias owner.
effect(mmap) fn ti_catalog(st:int,p:int,n:int)->int=
  let k=tv_probe(st,p-tv_buf(st),n) in k<0?0-1:buf_u64(tv_hash_cell(st,k),0)-1;
/// Link exact registered artifact token; preserve first vs later argv ordinal.
effect(mmap) fn ti_ref(ok:int,j:int,st:int,e:int)->int=
  ok==0?0:let i=drc_find(st,0,drc_fp(st,3+j),drc_fl(st,3+j)) in i<0?1:
  let b=drc_row(st,0,i) in buf_u64(b,32)!=1?1:
  let ix=ti_g(st,4)+1 in ix>262144?0:
  let x=ti_extra(st,i) in let q=ti_link(st,ix-1) in let tail=buf_u64(x,32) in
  let w=buf_set_u64(q,0,e)+buf_set_u64(q,8,j)+buf_set_u64(q,16,0)+
    (tail==0?buf_set_u64(x,24,ix):buf_set_u64(ti_link(st,tail-1),16,ix))+
    buf_set_u64(x,32,ix)+ti_s(st,4,ix)+(j==0?buf_set_u64(x,40,buf_u64(x,40)+1):0) in 1+(w&0);
/// Parse current exec row tokens strictly as static lexical evidence.
effect(mmap) fn ti_exec(ok:int,i:int,st:int)->int=
  ok==0?0:let e=drc_row(st,1,i) in let nf=drc_split(st,buf_u64(e,16),buf_u64(e,24)-1) in nf<4?0:iterate(ti_ref,nf-3,1,st,i);
/// Prepare one declared exact source as null-terminated validator input.
effect(mmap) fn ti_dep_arg(a:int,j:int,st:int,b:int)->int=
  let d=ti_decl(st,buf_u64(b,40)+j) in let p=st+14200000+j*512 in
  let n=buf_u64(d,8) in let cp=iterate(drc_copy,n,0,p,buf_u64(d,0)) in
  a+((buf_set_byte(p,n,0)+(j==0?0:buf_set_u64(st+14114000,(j-1)*8,p))+cp)&0);
/// Restore every 64-bit word in a fixed 4MiB reusable graph arena.
effect(mmap) fn ti_clear_graph(a:int,i:int,m:int)->int=a+(buf_set_u64(m,i*8,0)&0);
/// Recompute observed graph from fixed native validator, no compiler invocation.
effect(mmap,openat,read,fstat,close,write) fn ti_graph(st:int,b:int,state:int)->int=
  buf_u64(b,56)==1?state==2?1:0:
  state==2?0:let w=iterate(ti_dep_arg,buf_u64(b,48),0,st,b) in
  let m=st+79000000 in let clear=iterate(ti_clear_graph,524288+(w&0),0,m) in
  let r=dv_validate(m+(clear&0),ti_g(st,30),st+14200000,st+14114000,buf_u64(b,48)-1) in
  let q=ti_s(st,31,m) in state==3?r!=0&&buf_u64(m,104)==3?1+(q&0):0:r==0&&dv_count(m)>0?1+(q&0):0;
/// Exact current graph node path, rooted inside canonical authority.
effect(mmap) fn ti_node_path(st:int,j:int,p:int,n:int)->int=
  let r=dv_node(ti_g(st,31),j) in let rn=ti_g(st,29) in let len=buf_u64(r,512) in
  len==rn+1+n&&drc_eq(r,rn,ti_g(st,30),rn)==1&&buf_byte(r,rn)==47&&drc_eq(r+rn+1,n,p,n)==1?1:0;
/// Hash exact graph u64 word into dedicated context, not registry hashing scratch.
effect(mmap) fn ti_word(st:int,v:int)->int=
  let w=buf_set_u64(st+14116000,0,v) in s256_update(st+14115000+(w&0),st+14116000,8);
/// Hash exact source-path identity into dedicated graph context.
effect(mmap) fn ti_hash_path(st:int,p:int,n:int)->int=
  let w=drc_sha(st,p,n,st+14116100) in s256_update(st+14115000+(w&0),st+14116100,64);
/// Hash ordered explicit dep path as exact role.
effect(mmap) fn ti_dep_hash(a:int,j:int,st:int,b:int)->int=
  let d=ti_decl(st,buf_u64(b,40)+1+j) in a+(ti_hash_path(st,buf_u64(d,0),buf_u64(d,8))&0);
/// Hash exact graph edge child index.
effect(mmap) fn ti_edge_hash(a:int,j:int,st:int,start:int)->int=
  a+(ti_word(st,buf_u64(ti_g(st,31)+600000,(start+j)*8))&0);
/// Hash one complete graph module and its ordered import edges.
effect(mmap) fn ti_mod_hash(a:int,j:int,st:int,b:int)->int=
  let r=ti_module(st,buf_u64(b,128)+j) in let g=dv_node(ti_g(st,31),j) in let c=st+14115000 in
  let p=ti_hash_path(st,buf_u64(r,0),buf_u64(r,8)) in let h=s256_update(c+(p&0),buf_u64(r,16),64) in
  let n=ti_word(st+(h&0),buf_u64(r,24)) in let e=ti_word(st+(n&0),buf_u64(g,536)) in
  a+(iterate(ti_edge_hash,buf_u64(g,536)+(e&0),0,st,buf_u64(g,528))&0);
/// Hash one exact DFS postorder node identity.
effect(mmap) fn ti_post_hash(a:int,j:int,st:int)->int=a+(ti_word(st,buf_u64(ti_g(st,31)+720000,j*8))&0);
/// Verify portable graph and physical root keys against current native graph.
effect(mmap) fn ti_keys(st:int,b:int,x:int)->int=
  let c=st+14115000 in let q=ti_lit(st,34) in let a=s256_init(c) in let h=s256_update(c+(a&0),q,buf_u64(q,120)) in
  let m=s256_update(c+(h&0),ti_digest(st,3),64) in let d=ti_decl(st,buf_u64(b,40)) in
  let p=ti_hash_path(st+(m&0),buf_u64(d,0),buf_u64(d,8)) in let dc=buf_u64(b,48)-1 in let w=ti_word(st+(p&0),dc) in
  let ds=iterate(ti_dep_hash,dc+(w&0),0,st,b) in let n=buf_u64(b,136) in let wn=ti_word(st+(ds&0),n) in
  let g=ti_g(st,31) in let e=ti_word(st+(wn&0),dv_edges(g)) in let ei=ti_word(st+(e&0),dv_entry(g)) in
  let ms=iterate(ti_mod_hash,n+(ei&0),0,st,b) in let ps=iterate(ti_post_hash,n+(ms&0),0,st) in let fin=s256_final_hex(c+(ps&0)) in
  drc_eq(c+240+(fin&0),64,buf_u64(x,0),64)!=1?0:
  let q2=ti_lit(st,35) in let a2=s256_init(c) in let h2=s256_update(c+(a2&0),q2,buf_u64(q2,120)) in
  let r=s256_update(c+(h2&0),ti_digest(st,5),64) in let dev=ti_word(st+(r&0),ti_g(st,32)) in let ino=ti_word(st+(dev&0),ti_g(st,33)) in
  let key=s256_update(c+(ino&0),buf_u64(x,0),64) in let f2=s256_final_hex(c+(key&0)) in drc_eq(c+240+(f2&0),64,buf_u64(x,8),64);
/// Current target build row, exact registry order.
fn ti_current(st:int)->int=drc_row(st,0,buf_u64(ti_target(st,ti_g(st,1)-1),0));
/// Finish one parsed target after exact complete declared/module records.
effect(mmap,openat,read,fstat,close,write) fn ti_finish(st:int)->int=
  ti_g(st,1)==0?1:let b=ti_current(st) in
  ti_g(st,6)!=buf_u64(b,48)||ti_g(st,7)!=buf_u64(b,136)?0:
  let state=buf_u64(b,144) in let x=ti_extra(st,buf_u64(ti_target(st,ti_g(st,1)-1),0)) in
  state==1&&ti_keys(st,b,x)!=1?0:
  let g2=ti_graph(st,b,state) in g2!=1?0:state!=1?1:
  dv_count(ti_g(st,31))==buf_u64(b,136)&&ti_keys(st,b,x)==1?1:0;
/// List only the complete current target row, exact typed input count and state.
effect(mmap,openat,read,fstat,close,write) fn ti_begin(st:int,nf:int)->int=
  nf!=8||ti_g(st,1)>=ti_g(st,0)||ti_finish(st)!=1?13:
  let id=buf_u64(ti_target(st,ti_g(st,1)),0) in let b=drc_row(st,0,id) in let x=ti_extra(st,id) in
  drc_eq(drc_fp(st,1),drc_fl(st,1),buf_u64(b,0),buf_u64(b,8))!=1||
  drc_eq(drc_fp(st,2),drc_fl(st,2),b+64,64)!=1||ti_v(st,6)!=buf_u64(b,48)?13:
  let state=ti_f(st,3,11)==1?1:ti_f(st,3,12)==1?2:ti_f(st,3,13)==1?3:0 in
  let mn=ti_v(st,7) in
  state==0||mn<0||mn>1024||(state==1&&(mn<=0||drc_hex(drc_fp(st,4),drc_fl(st,4),64)!=1||drc_hex(drc_fp(st,5),drc_fl(st,5),64)!=1))||
  (state!=1&&(mn!=0||ti_f(st,4,14)!=1||ti_f(st,5,14)!=1))?10:
  let gr=ti_graph(st,b,state) in gr!=1||(state==1&&mn!=dv_count(ti_g(st,31)))?13:
  (buf_set_u64(b,128,ti_g(st,5))+buf_set_u64(b,136,mn)+buf_set_u64(b,144,state)+buf_set_u64(b,152,drc_fp(st,3))+
   buf_set_u64(x,0,drc_fp(st,4))+buf_set_u64(x,8,drc_fp(st,5))+
   ti_s(st,1,ti_g(st,1)+1)+ti_s(st,6,0)+ti_s(st,7,0)+ti_s(st,8+state,ti_g(st,8+state)+1))&0;
/// Match declared role record against exact current registry path order.
effect(mmap) fn ti_decl_line(st:int,nf:int)->int=
  ti_g(st,1)==0||nf!=4?10:let b=ti_current(st) in let j=ti_g(st,6) in
  j>=buf_u64(b,48)||ti_g(st,7)!=0||ti_v(st,2)!=j||drc_eq(drc_fp(st,1),drc_fl(st,1),buf_u64(b,0),buf_u64(b,8))!=1?13:
  let d=ti_decl(st,buf_u64(b,40)+j) in
  drc_eq(drc_fp(st,3),drc_fl(st,3),buf_u64(d,0),buf_u64(d,8))!=1?13:ti_s(st,6,j+1)&0;
/// Verify exact module ordinal/path in actual graph, source digest and stable file size.
effect(mmap,openat,read,fstat,close) fn ti_module_line(st:int,nf:int)->int=
  ti_g(st,1)==0||nf!=6?10:let b=ti_current(st) in let j=ti_g(st,7) in let ix=ti_g(st,5) in
  buf_u64(b,144)!=1||ti_g(st,6)!=buf_u64(b,48)||j>=buf_u64(b,136)||ix>=65536||ti_v(st,2)!=j||
  drc_eq(drc_fp(st,1),drc_fl(st,1),buf_u64(b,0),buf_u64(b,8))!=1?13:
  let p=drc_fp(st,3) in let n=drc_fl(st,3) in let sz=ti_v(st,5) in
  ti_path(p,n)!=1||ti_cache(st,p,n)==1||sz<0||sz>1048576||drc_hex(drc_fp(st,4),drc_fl(st,4),64)!=1||ti_node_path(st,j,p,n)!=1?13:
  let got=ti_observe(st,p,n,st+14113500) in got!=sz||drc_eq(st+14113500,64,drc_fp(st,4),64)!=1?13:
  let r=ti_module(st,ix) in
  (buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,16,drc_fp(st,4))+buf_set_u64(r,24,sz)+
   buf_set_u64(r,32,iterate(ti_decl_match,buf_u64(b,48),0,st,b,p,n))+ti_s(st,5,ix+1)+ti_s(st,7,j+1))&0;
/// Re-observe every recorded graph module after global parse, rejecting stale bytes.
effect(mmap,openat,read,fstat,close) fn ti_recheck_module(ok:int,i:int,st:int)->int=
  ok==0?0:let r=ti_module(st,i) in let n=ti_observe(st,buf_u64(r,0),buf_u64(r,8),st+14113500) in
  n==buf_u64(r,24)&&drc_eq(st+14113500,64,buf_u64(r,16),64)==1?1:0;
/// Exact fixed global identity lines and current root authority.
effect(mmap) fn ti_header(st:int,j:int,nf:int)->int=
  j==0?nf==1&&ti_f(st,0,0)==1?0:10:
  j<=5?nf==2&&ti_f(st,0,j)==1&&drc_eq(drc_fp(st,1),drc_fl(st,1),ti_digest(st,j-1),64)==1?0:13:
  nf==5&&ti_f(st,0,6)==1&&drc_eq(drc_fp(st,1),drc_fl(st,1),ti_g(st,30),ti_g(st,29))==1&&
  drc_eq(drc_fp(st,2),drc_fl(st,2),ti_digest(st,5),64)==1&&ti_v(st,3)==ti_g(st,32)&&ti_v(st,4)==ti_g(st,33)?0:13;
/// Read exact manifest line; require complete target inventory and end counts.
effect(mmap,openat,read,fstat,close,write) fn ti_line(st:int,p:int,n:int)->int=
  ti_g(st,28)!=0?10:let nf=drc_split(st,p,n) in nf<1?10:
  let j=ti_g(st,2) in let w=ti_s(st,2,j+1) in j<=6?ti_header(st+(w&0),j,nf):
  ti_f(st,0,7)==1?ti_begin(st,nf):ti_f(st,0,8)==1?ti_decl_line(st,nf):ti_f(st,0,9)==1?ti_module_line(st,nf):
  ti_f(st,0,10)==1&&nf==5&&ti_finish(st)==1&&ti_g(st,1)==ti_g(st,0)&&ti_v(st,1)==ti_g(st,0)&&
  ti_v(st,2)==ti_g(st,9)&&ti_v(st,3)==ti_g(st,10)&&ti_v(st,4)==ti_g(st,11)?ti_s(st,28,1)&0:10;
/// Exact ASCII/tab LF manifest scanner, fail closed before any evidence output.
effect(mmap,openat,read,fstat,close,write) fn ti_scan(a:int,i:int,st:int,p:int)->int=
  a<0?a:let c=buf_byte(p,i) in c==10?(let rc=ti_line(st,p+a,i-a) in rc==0?i+1:0-rc):c==9||(c>=32&&c<=126)?a:0-10;
/// Match exact or supported directory-prefix catalog declaration.
effect(mmap) fn ti_cov_token(p:int,n:int,q:int,m:int)->int=
  drc_eq(p,n,q,m)==1?1:m>0&&m<n&&buf_byte(q,m-1)==47&&drc_eq(p,m,q,m)==1?2:0;
/// Inspect comma-delimited input tokens without treating prefix as exact.
effect(mmap) fn ti_cov_step(a:int,i:int,st:int,q:int,m:int)->int=
  (i==m||buf_byte(q,i)==44)?
  (let start=a>>2 in let old=a&3 in let k=ti_cov_token(ti_g(st,36),ti_g(st,37),q+start,i-start) in let best=old==1||k==1?1:old==2||k==2?2:0 in ((i+1)<<2)|best):a;
/// Classify precise canonical gate declaration of one transitive source.
effect(mmap) fn ti_coverage(st:int,e:int,p:int,n:int)->int=
  let id=ti_catalog(st,buf_u64(e,0),buf_u64(e,8)) in id<0?4:
  let c=tv_row(st,id) in let v=tv_buf(st) in let src=ti_cov_token(p,n,v+buf_u64(c,16),buf_u64(c,24)) in
  src==1?1:let w=ti_s(st,36,p)+ti_s(st,37,n) in let m=buf_u64(c,40) in let k=iterate(ti_cov_step,m+1+(w&0),0,st,v+buf_u64(c,32),m)&3 in
  k==1?1:k==2||src==2?2:3;
/// Safe exact stdout bytes.
effect(write) fn ti_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Emit tab.
effect(write) fn ti_tab()->int=sys_write(1,"\t",1)==1?1:0;
/// Emit newline.
effect(write) fn ti_nl()->int=sys_write(1,"\n",1)==1?1:0;
/// Emit decimal identity.
effect(write) fn ti_num(v:int)->int=sys_write_i64(1,v)>=0?1:0;
/// Emit exact registry key only.
effect(mmap,write) fn ti_key(r:int)->int=ti_w(buf_u64(r,0),buf_u64(r,8));
/// Emit typed target state (no compiled entry claim).
effect(mmap,write) fn ti_state_out(state:int)->int=
  state==1?sys_write(1,"OBSERVED",8)>0?1:0:state==2?sys_write(1,"GENERATED_UNRESOLVED",20)>0?1:0:sys_write(1,"IMPORT_SYNTAX_UNSUPPORTED",25)>0?1:0;
/// Emit one precise coverage classification; alias/no-first remains unresolved.
effect(write) fn ti_cov_out(k:int)->int=
  (k==1?sys_write(1,"DECLARED_EXACT",14):k==2?sys_write(1,"PREFIX_ONLY",11):k==3?sys_write(1,"UNDECLARED",10):k==4?sys_write(1,"NONCATALOG_ALIAS_UNKNOWN",24):sys_write(1,"NO_FIRST_EXEC_GATE",18))>0?1:0;
/// Counter table in deterministic receipt order.
effect(mmap) fn ti_count(st:int,k:int)->int=ti_s(st,k,ti_g(st,k)+1);
/// Emit canonical or noncatalog unknown first link for unsupported target.
effect(mmap,write) fn ti_unknown_link(a:int,i:int,st:int,b:int)->int=
  a<=0?a:let l=ti_link(st,a-1) in let ord=buf_u64(l,8) in let next=buf_u64(l,16) in ord!=0?next:
  let e=drc_row(st,1,buf_u64(l,0)) in let h=sys_write(1,"UNKNOWN_GATE\t",13) in let k=ti_key(b) in let t=ti_tab() in let s=ti_state_out(buf_u64(b,144)) in
  let t2=ti_tab() in let id=ti_key(e) in let t3=ti_tab() in let c=ti_catalog(st,buf_u64(e,0),buf_u64(e,8))>=0?sys_write(1,"CANONICAL",9):sys_write(1,"NONCATALOG",10) in
  let z=ti_nl() in h>0&&k+t+s+t2+id+t3+z==7&&c>0?next+(ti_count(st,50)&0):0-1;
/// Emit one observed module/first-exec gate pair or later lexical-only relation.
effect(mmap,write) fn ti_module_link(a:int,i:int,st:int,b:int,m:int)->int=
  a<=0?a:let l=ti_link(st,a-1) in let ord=buf_u64(l,8) in let e=drc_row(st,1,buf_u64(l,0)) in
  let k=ord==0?ti_coverage(st,e,buf_u64(m,0),buf_u64(m,8)):0 in
  let h=ord==0?sys_write(1,"IMPACT\t",7):sys_write(1,"LEXICAL\t",8) in let p=ti_w(buf_u64(m,0),buf_u64(m,8)) in let t=ti_tab() in
  let b0=ti_key(b) in let t2=ti_tab() in let id=ti_key(e) in let t3=ti_tab() in let c=ord==0?ti_cov_out(k):ti_num(ord) in let z=ti_nl() in
  h>0&&p+t+b0+t2+id+t3+c+z==8?buf_u64(l,16)+(ti_count(st,ord==0?42+k:49)&0):0-1;
/// Emit only extra-transitive module rows, never explicit source roles.
effect(mmap,write) fn ti_impact_module(ok:int,j:int,st:int,b:int,x:int)->int=
  ok==0?0:let m=ti_module(st,buf_u64(b,128)+j) in buf_u64(m,32)==1?1:
  let w=ti_count(st,42) in let no=buf_u64(x,40)==0?
   (let h=sys_write(1,"IMPACT\t",7) in let p=ti_w(buf_u64(m,0),buf_u64(m,8)) in let t=ti_tab() in let k=ti_key(b) in
    let e=sys_write(1,"\t-\tNO_FIRST_EXEC_GATE\n",22) in h>0&&p+t+k==3&&e>0?1+(ti_count(st,47)&0):0):1 in
  no==0?0:let a=iterate(ti_module_link,ti_g(st,4)+(w&0),buf_u64(x,24),st,b,m) in a==0?1:0;
/// Emit complete impact for one typed target with unresolved states explicit.
effect(mmap,write) fn ti_target_out(ok:int,i:int,st:int)->int=
  ok==0?0:let id=buf_u64(ti_target(st,i),0) in let b=drc_row(st,0,id) in let x=ti_extra(st,id) in let state=buf_u64(b,144) in
  let h=sys_write(1,"TARGET_STATE\t",13) in let k=ti_key(b) in let t=ti_tab() in let s=ti_state_out(state) in let t2=ti_tab() in
  let g=ti_w(buf_u64(x,0),state==1?64:1) in let t3=ti_tab() in let a=ti_w(buf_u64(x,8),state==1?64:1) in let t4=ti_tab() in
  let n=ti_num(buf_u64(b,48)) in let t5=ti_tab() in let mn=ti_num(buf_u64(b,136)) in let z=ti_nl() in
  h<=0||k+t+s+t2+g+t3+a+t4+n+t5+mn+z!=12?0:
  state==1?iterate(ti_impact_module,buf_u64(b,136),1,st,b,x):
  iterate(ti_unknown_link,ti_g(st,4),buf_u64(x,24),st,b)==0?1:0;
/// Emit exact final counts after complete graph/static validation.
effect(mmap,write) fn ti_summary(st:int)->int=
  let a=sys_write(1,"GS_QA_DIRECT_TRANSITIVE_IMPACT_END observed=",44) in let b=ti_num(ti_g(st,9)) in
  let c=sys_write(1," generated_unresolved=",22) in let d=ti_num(ti_g(st,10)) in
  let e=sys_write(1," import_syntax_unsupported=",27) in let f=ti_num(ti_g(st,11)) in
  let g=sys_write(1," extra_occurrences=",19) in let h=ti_num(ti_g(st,42)) in
  let j=sys_write(1," declared_exact=",16) in let k=ti_num(ti_g(st,43)) in
  let l=sys_write(1," prefix_only=",13) in let m=ti_num(ti_g(st,44)) in
  let n=sys_write(1," undeclared=",12) in let o=ti_num(ti_g(st,45)) in
  let p=sys_write(1," noncatalog_alias_unknown=",26) in let q=ti_num(ti_g(st,46)) in
  let r=sys_write(1," no_first_exec_gate=",20) in let s=ti_num(ti_g(st,47)) in
  let t=sys_write(1," later_lexical_ref=",19) in let u=ti_num(ti_g(st,49)) in
  let v=sys_write(1," unknown_gate=",14) in let w=ti_num(ti_g(st,50)) in
  let z=sys_write(1," executed=0 release_ready=0\n",28) in
  a+c+e+g+j+l+n+p+r+t+v+z>0&&b+d+f+h+k+m+o+q+s+u+w==11?0:203;
/// Emit only after full current snapshot and graph identity validation.
effect(mmap,write) fn ti_emit(st:int,p:int,n:int)->int=
  let sha=drc_sha(st,p,n,st+14113500) in
  let a=sys_write(1,"GS_QA_DIRECT_TRANSITIVE_IMPACT mode=READ_ONLY manifest_sha256=",62) in let b=ti_w(st+14113500+(sha&0),64) in
  let c=sys_write(1," selected_entry=UNVERIFIED compiled=0 executed=0 release_ready=0\n",65) in
  a<=0||b!=1||c<=0?203:let ok=iterate(ti_target_out,ti_g(st,0),1,st) in ok!=1?203:ti_summary(st);
/// Reopen root name after all observations; reject replacement or changed authority.
effect(mmap,openat,close,fstat) fn ti_root_recheck(st:int)->int=
  let old=ti_g(st,20) in let fd=ti_root(st,ti_g(st,30),ti_g(st,29)) in fd<0?0+(ti_s(st,20,old)&0):
  let sr=sys_fstat(fd,st+14112000) in
  let ok=sr==0&&buf_u64(st+14112000,0)==ti_g(st,32)&&buf_u64(st+14112000,8)==ti_g(st,33)?1:0 in
  let cl=sys_close(fd) in let w=ti_s(st,20,old) in ok==1&&cl==0?1+(w&0):0;
/// Verify metadata, current graph and stale source observations before mapping.
effect(mmap,openat,read,fstat,close,write) fn ti_run(st:int,path:int)->int=
  let rc=ti_globals(st) in rc!=0?rc:let b=iterate(ti_build,drc_g(st,0),0,st) in b!=0?b:
  let e=iterate(ti_exec,drc_g(st,1),1,st) in e!=1?10:
  let p=st+60000000 in let n=ti_read_fd(st,sys_openat(0-100,path,657408,0),p,8388608) in n<=0?203:
  let a=iterate(ti_scan,n,0,st,p) in a<0?0-a:a!=n||ti_g(st,28)!=1?10:
  iterate(ti_recheck_global,5,1,st)!=1||iterate(ti_recheck_module,ti_g(st,5),1,st)!=1?13:
  ti_root_recheck(st)!=1?13:ti_emit(st,p,n);
/// CLI only consumes explicit read-only manifest, no command execution.
effect(mmap,openat,read,fstat,close,write,exit_group) fn main(x:int)->int=
  cli_argc()!=4?sys_exit(201):let st=sys_mmap_rw(83886080) in st<=0?sys_exit(202):
  let w=ti_literals(st) in let cmd=cli_argv_ptr(1) in ti_is(st+(w&0),36,cmd,bslice_cstr_len(cmd,64))!=1?sys_exit(201):
  let root=cli_argv_ptr(2) in let rn=bslice_cstr_len(root,512) in let fd=ti_root(st,root,rn) in fd<0?sys_exit(13):
  let sr=sys_fstat(fd,st+14112000) in sr!=0?sys_exit(13):
  let z=ti_s(st,29,rn)+ti_s(st,30,root)+ti_s(st,32,buf_u64(st+14112000,0))+ti_s(st,33,buf_u64(st+14112000,8))+drc_sha(st,root,rn,ti_digest(st,5)) in
  let rc=ti_run(st+(z&0),cli_argv_ptr(3)) in let cl=sys_close(fd) in sys_exit(rc==0&&cl!=0?203:rc);
