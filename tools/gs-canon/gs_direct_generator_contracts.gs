import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_direct_registry_core.gs"

// Static producer contract classification. No source transformation, command
// invocation or generated artifact bytes. Source authority pins are explicit.
/// Contract literal storage.
fn oc_lit(st:int,k:int)->int=st+20000+k*128;
/// Materialize reviewed contract source paths, exact SHA pins and shapes.
effect(mmap) fn oc_literals(st:int)->int=(buf_set_u64(oc_lit(st,0),0,32766977485385005)+
  buf_set_u64(oc_lit(st,0),120,7)+
  buf_set_u64(oc_lit(st,1),0,7162256579380603235)+
  buf_set_u64(oc_lit(st,1),8,3342916023612484980)+
  buf_set_u64(oc_lit(st,1),16,7762804)+
  buf_set_u64(oc_lit(st,1),120,19)+
  buf_set_u64(oc_lit(st,2),0,7021802808247545698)+
  buf_set_u64(oc_lit(st,2),8,7306372609525362544)+
  buf_set_u64(oc_lit(st,2),16,3762299225194901092)+
  buf_set_u64(oc_lit(st,2),24,1718379822)+
  buf_set_u64(oc_lit(st,2),120,28)+
  buf_set_u64(oc_lit(st,3),0,46)+
  buf_set_u64(oc_lit(st,3),120,1)+
  buf_set_u64(oc_lit(st,4),0,4919414392356030272)+
  buf_set_u64(oc_lit(st,4),8,64)+
  buf_set_u64(oc_lit(st,4),120,9)+
  buf_set_u64(oc_lit(st,5),0,8026308938844876077)+
  buf_set_u64(oc_lit(st,5),8,435610546285)+
  buf_set_u64(oc_lit(st,5),120,13)+
  buf_set_u64(oc_lit(st,6),0,7308326720894020909)+
  buf_set_u64(oc_lit(st,6),120,8)+
  buf_set_u64(oc_lit(st,7),0,1952539456)+
  buf_set_u64(oc_lit(st,7),120,4)+
  buf_set_u64(oc_lit(st,8),0,7310034288137823040)+
  buf_set_u64(oc_lit(st,8),120,8)+
  buf_set_u64(oc_lit(st,9),0,7521962881231054638)+
  buf_set_u64(oc_lit(st,9),8,8315667409564544869)+
  buf_set_u64(oc_lit(st,9),16,8313487035343336287)+
  buf_set_u64(oc_lit(st,9),24,7290876324269683317)+
  buf_set_u64(oc_lit(st,9),32,26220)+
  buf_set_u64(oc_lit(st,9),120,34)+
  buf_set_u64(oc_lit(st,10),0,8315667409749897076)+
  buf_set_u64(oc_lit(st,10),8,7435282934684279597)+
  buf_set_u64(oc_lit(st,10),16,6877112571295653747)+
  buf_set_u64(oc_lit(st,10),24,3343187568374216051)+
  buf_set_u64(oc_lit(st,10),32,29543)+
  buf_set_u64(oc_lit(st,10),120,34)+
  buf_set_u64(oc_lit(st,11),0,8315667409749897076)+
  buf_set_u64(oc_lit(st,11),8,3418906592101626413)+
  buf_set_u64(oc_lit(st,11),16,7308900695977980775)+
  buf_set_u64(oc_lit(st,11),24,7885630733873536882)+
  buf_set_u64(oc_lit(st,11),32,126886997815149)+
  buf_set_u64(oc_lit(st,11),120,38)+
  buf_set_u64(oc_lit(st,12),0,8315667409749897076)+
  buf_set_u64(oc_lit(st,12),8,3418906592101626413)+
  buf_set_u64(oc_lit(st,12),16,7308900695977980775)+
  buf_set_u64(oc_lit(st,12),24,1936141938)+
  buf_set_u64(oc_lit(st,12),120,28)+
  buf_set_u64(oc_lit(st,13),0,8315667409749897076)+
  buf_set_u64(oc_lit(st,13),8,3418906592101626413)+
  buf_set_u64(oc_lit(st,13),16,7308900695977980775)+
  buf_set_u64(oc_lit(st,13),24,8315666314415726450)+
  buf_set_u64(oc_lit(st,13),120,32)+
  buf_set_u64(oc_lit(st,14),0,4048798974321255780)+
  buf_set_u64(oc_lit(st,14),8,7077796472693209139)+
  buf_set_u64(oc_lit(st,14),16,3545801173023274802)+
  buf_set_u64(oc_lit(st,14),24,3618701899239416420)+
  buf_set_u64(oc_lit(st,14),32,4062870704539054390)+
  buf_set_u64(oc_lit(st,14),40,3703703150334916915)+
  buf_set_u64(oc_lit(st,14),48,3774350954979145781)+
  buf_set_u64(oc_lit(st,14),56,3832953825983161905)+
  buf_set_u64(oc_lit(st,14),120,64)+
  buf_set_u64(oc_lit(st,15),0,3474867279935715635)+
  buf_set_u64(oc_lit(st,15),8,7149238348020988216)+
  buf_set_u64(oc_lit(st,15),16,3990859101010737249)+
  buf_set_u64(oc_lit(st,15),24,7364010159097591863)+
  buf_set_u64(oc_lit(st,15),32,7365971679281951076)+
  buf_set_u64(oc_lit(st,15),40,3486738719013287473)+
  buf_set_u64(oc_lit(st,15),48,3978709695796949858)+
  buf_set_u64(oc_lit(st,15),56,3618141160422597478)+
  buf_set_u64(oc_lit(st,15),120,64)+
  buf_set_u64(oc_lit(st,16),0,3760842579196851765)+
  buf_set_u64(oc_lit(st,16),8,7292565186206184249)+
  buf_set_u64(oc_lit(st,16),16,4123434901598266674)+
  buf_set_u64(oc_lit(st,16),24,3906084559711002930)+
  buf_set_u64(oc_lit(st,16),32,3761409712401231927)+
  buf_set_u64(oc_lit(st,16),40,7090133881359447857)+
  buf_set_u64(oc_lit(st,16),48,4051380597589161523)+
  buf_set_u64(oc_lit(st,16),56,4134693020151068257)+
  buf_set_u64(oc_lit(st,16),120,64)+
  buf_set_u64(oc_lit(st,17),0,3689966955078693478)+
  buf_set_u64(oc_lit(st,17),8,3546925793063100721)+
  buf_set_u64(oc_lit(st,17),16,3762249948963889713)+
  buf_set_u64(oc_lit(st,17),24,3834308437180048441)+
  buf_set_u64(oc_lit(st,17),32,3544672885168038710)+
  buf_set_u64(oc_lit(st,17),40,3904679358151014709)+
  buf_set_u64(oc_lit(st,17),48,7365410920500180278)+
  buf_set_u64(oc_lit(st,17),56,7306356347752703287)+
  buf_set_u64(oc_lit(st,17),120,64)+
  buf_set_u64(oc_lit(st,18),0,4847371048567395143)+
  buf_set_u64(oc_lit(st,18),8,4706900763027660628)+
  buf_set_u64(oc_lit(st,18),16,5638872116524896084)+
  buf_set_u64(oc_lit(st,18),24,171005535)+
  buf_set_u64(oc_lit(st,18),120,28)+
  buf_set_u64(oc_lit(st,19),0,4847371048567395143)+
  buf_set_u64(oc_lit(st,19),8,6864695609866215252)+
  buf_set_u64(oc_lit(st,19),16,734463181572885584)+
  buf_set_u64(oc_lit(st,19),120,24)+
  buf_set_u64(oc_lit(st,20),0,70)+
  buf_set_u64(oc_lit(st,20),120,1)+
  buf_set_u64(oc_lit(st,21),0,80)+
  buf_set_u64(oc_lit(st,21),120,1)+
  buf_set_u64(oc_lit(st,22),0,73)+
  buf_set_u64(oc_lit(st,22),120,1)+
  buf_set_u64(oc_lit(st,23),0,452790005037)+
  buf_set_u64(oc_lit(st,23),120,5)+
  buf_set_u64(oc_lit(st,24),0,7957694959391485229)+
  buf_set_u64(oc_lit(st,24),8,115)+
  buf_set_u64(oc_lit(st,24),120,9)+
  buf_set_u64(oc_lit(st,25),0,8241987958600838445)+
  buf_set_u64(oc_lit(st,25),8,115)+
  buf_set_u64(oc_lit(st,25),120,9)+
  buf_set_u64(oc_lit(st,26),0,482737401133)+
  buf_set_u64(oc_lit(st,26),120,5)+
  buf_set_u64(oc_lit(st,27),0,7020664749254716717)+
  buf_set_u64(oc_lit(st,27),8,108)+
  buf_set_u64(oc_lit(st,27),120,9)+
  buf_set_u64(oc_lit(st,28),0,478442630445)+
  buf_set_u64(oc_lit(st,28),120,5)+
  buf_set_u64(oc_lit(st,29),0,7867063349951999277)+
  buf_set_u64(oc_lit(st,29),8,7041889)+
  buf_set_u64(oc_lit(st,29),120,11)+
  buf_set_u64(oc_lit(st,30),0,8241987958600838445)+
  buf_set_u64(oc_lit(st,30),8,32770349001437741)+
  buf_set_u64(oc_lit(st,30),120,15)+
  buf_set_u64(oc_lit(st,31),0,7957694959391485229)+
  buf_set_u64(oc_lit(st,31),8,32770349001437741)+
  buf_set_u64(oc_lit(st,31),120,15)+
  buf_set_u64(oc_lit(st,32),0,8030878204395662637)+
  buf_set_u64(oc_lit(st,32),8,1702125932)+
  buf_set_u64(oc_lit(st,32),120,12)+
  buf_set_u64(oc_lit(st,33),0,12589)+
  buf_set_u64(oc_lit(st,33),120,2)+
  buf_set_u64(oc_lit(st,34),0,8244249722772139309)+
  buf_set_u64(oc_lit(st,34),8,8533317935374151013)+
  buf_set_u64(oc_lit(st,34),16,25701)+
  buf_set_u64(oc_lit(st,34),120,18))&0;
/// Exact fixed contract literal match.
effect(mmap) fn oc_lit_eq(st:int,k:int,p:int,n:int)->int=
  let q=oc_lit(st,k) in drc_eq(p,n,q,buf_u64(q,120));
/// Exact parsed field match.
effect(mmap) fn oc_field_is(st:int,i:int,k:int)->int=oc_lit_eq(st,k,drc_fp(st,i),drc_fl(st,i));
/// Exact stdout slice write.
effect(write) fn oc_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Write tab separator.
effect(write) fn oc_tab()->int=sys_write(1,"\t",1)==1?1:0;
/// Write LF terminator.
effect(write) fn oc_nl()->int=sys_write(1,"\n",1)==1?1:0;
/// Write nonnegative count.
effect(write) fn oc_num(n:int)->int=sys_write_i64(1,n)>=0?1:0;
/// Emit exact registry key only (not argument payload).
effect(mmap,write) fn oc_key(r:int)->int=oc_w(buf_u64(r,0),buf_u64(r,8));

/// Ordered declared input record: path, role, producer/path identity, cache flag.
fn oc_in(st:int,i:int)->int=st+42000000+i*48;
/// Typed plan identity, never generated artifact bytes.
fn oc_plan_key(st:int,i:int)->int=st+46000000+i*64;
/// Reverse typed producer edge: consumer and next link.
fn oc_edge(st:int,i:int)->int=st+51000000+i*16;
/// Bounded Kahn queue.
fn oc_queue(st:int,i:int)->int=st+54000000+i*8;
/// Canonical bounded repository relative path grammar.
effect(mmap) fn oc_path(p:int,n:int)->int=
  n>0&&n<=1024&&buf_byte(p,0)!=47&&iterate(drc_path_step,n+1,0,p,n)>=0?1:0;
/// Walk rooted path components without following symlinks; preserve errno.
effect(mmap,openat,close) fn oc_open_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let name=st+16384 in let l=i-a in let cp=iterate(drc_copy,l,0,name,p+a) in let z=buf_set_byte(name,l,0) in
   let prev=drc_g(st,21) in let fd=sys_openat(prev+((cp+z)&0),name,i==n?657408:720896,0) in
   let cl=prev==drc_g(st,20)?0:sys_close(prev) in let w=drc_s(st,21,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):a;
/// Observe only declared canonical input paths inside the repository root.
effect(mmap,openat,close) fn oc_open(st:int,p:int,n:int)->int=
  oc_path(p,n)!=1?0-22:let w=drc_s(st,21,drc_g(st,20)) in let a=iterate(oc_open_step,n+1+(w&0),0,st,p,n) in a<0?a:drc_g(st,21);
/// Stream a file into SHA context without retaining file data.
effect(mmap,read) fn oc_hash_step(a:int,i:int,st:int,fd:int,n:int)->int=
  a<0||a>=n?a:let rem=n-a in let want=rem>65536?65536:rem in let p=st+131072 in
  let got=sys_read(fd,p,want) in got<=0||got>want?0-1:a+got+(s256_update(st+8192,p,got)&0);
/// Exact observed file SHA and size; 1 observed, 2 ENOENT, 3 unavailable.
effect(mmap,openat,read,fstat,close) fn oc_file(st:int,p:int,n:int,dst:int)->int=
  let fd=oc_open(st,p,n) in fd==0-2?2:fd<0?3:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in
  let sz=bslice_get_u64_le(stat,48) in let ok=sr==0&&(m&61440)==32768&&sz>=0&&sz<=16777216?1:0 in
  let c=st+8192 in let init=s256_init(c) in let got=ok==1?iterate(oc_hash_step,512+(init&0),0,st,fd,sz):0-1 in
  let eof=ok==1&&got==sz?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok!=1||got!=sz||eof!=0||sr2!=0||cl!=0||drc_stat_same(stat,stat+256)!=1?3:
  let f=s256_final_hex(c) in let z=iterate(drc_copy,64+(f&0),0,dst,c+240) in 1+((z+drc_s(st,22,sz))&0);
/// Memoize exact file observations; registered artifact inputs never enter this table.
effect(mmap,openat,read,fstat,close) fn oc_observe(st:int,p:int,n:int)->int=
  let slot=drc_probe(st,2,p,n) in slot<0?0-1:let v=buf_u64(drc_map(st,2,slot),0) in v>0?v-1:
  let i=drc_g(st,2) in i>=4096?0-1:
  let r=drc_row(st,2,i) in let status=oc_file(st,p,n,r+64) in
  i+((buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,32,status)+buf_set_u64(r,40,status==1?drc_g(st,22):0)+buf_set_u64(drc_map(st,2,slot),0,i+1)+drc_s(st,2,i+1))&0);
/// Reject duplicate declared input paths in one typed recipe.
effect(mmap) fn oc_dup_input(a:int,i:int,st:int,b:int,p:int,n:int)->int=
  a!=0?1:let r=oc_in(st,buf_u64(b,40)+i) in drc_eq(p,n,buf_u64(r,0),buf_u64(r,8));
/// Canonical decimal syntax only, not a compiler execution guarantee.
effect(mmap) fn oc_digit(ok:int,i:int,p:int)->int=let c=buf_byte(p,i) in ok==1&&c>=48&&c<=57?1:0;
/// Bounded exact nonnegative decimal token.
effect(mmap) fn oc_decimal(p:int,n:int)->int=
  n>0&&n<=19&&(n==1||buf_byte(p,0)!=48)?iterate(oc_digit,n,1,p):0;
/// Parse one comma-separated geometry integer token.
effect(mmap) fn oc_geo_step(a:int,i:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==44)?(oc_decimal(p+a,i-a)==1?i+1:0-1):a;
/// Recognize canonical geometry list shape, without deriving runtime semantics.
effect(mmap) fn oc_geo(p:int,n:int)->int=n>0&&n<=1024&&iterate(oc_geo_step,n+1,0,p,n)==n+1?1:0;
/// Enqueue exact producer-free or newly unblocked row.
effect(mmap) fn oc_enqueue(st:int,id:int)->int=
  let i=drc_g(st,30) in i>=drc_g(st,0)?0-1:(buf_set_u64(oc_queue(st,i),0,id)+drc_s(st,30,i+1))&0;
/// Start Kahn with zero typed producer indegree.
effect(mmap) fn oc_seed_q(a:int,i:int,st:int)->int=
  a<0?a:buf_u64(drc_row(st,0,i),56)==0?oc_enqueue(st,i):a;
/// Consume exact reverse typed producer edge.
effect(mmap) fn oc_edge_step(head:int,i:int,st:int)->int=
  head<=0?0-1:let e=oc_edge(st,head-1) in let id=buf_u64(e,0) in let b=drc_row(st,0,id) in let old=buf_u64(b,56) in
  old<=0?0-1:let w=buf_set_u64(b,56,old-1) in let q=old==1?oc_enqueue(st+(w&0),id):0 in q<0?0-1:buf_u64(e,8);

/// Read exact build registry snapshot at fixed rooted path.
effect(mmap,openat,read,fstat,close) fn oc_read_build(st:int)->int=
  let p=oc_lit(st,1) in let fd=oc_open(st,p,buf_u64(p,120)) in fd<0?0-1:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in let n=bslice_get_u64_le(stat,48) in
  let ok=sr==0&&(m&61440)==32768&&n>0&&n<=8388608?1:0 in
  let got=ok==1?iterate(drc_read_step,144,0,fd,drc_input(st,0),n):0-1 in
  let eof=got==n?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok==1&&got==n&&eof==0&&sr2==0&&cl==0&&drc_stat_same(stat,stat+256)==1?n:0-1;
/// Source pin status: 1 match, 2 observed drift, 3 missing, 4 unavailable.
effect(mmap,openat,read,fstat,close) fn oc_pin_step(a:int,i:int,st:int)->int=
  let p=oc_lit(st,10+i) in let d=st+31200+i*64 in let got=oc_file(st,p,buf_u64(p,120),d) in
  let mode=got==2?3:got!=1?4:drc_eq(d,64,oc_lit(st,14+i),64)==1?1:2 in
  a+(drc_s(st,40+i,mode)&0);
/// Determine reviewed builtin cat source authority as a whole.
effect(mmap) fn oc_cat_grounded(st:int)->int=drc_g(st,41)==1&&drc_g(st,42)==1&&drc_g(st,43)==1?1:0;
/// Exact registered strip-tool build shape (not arbitrary executable matching).
effect(mmap) fn oc_tool_shape(st:int,id:int)->int=
  id<0?0:let b=drc_row(st,0,id) in let nf=drc_split(st,buf_u64(b,16),buf_u64(b,24)-1) in
  nf==8&&drc_fl(st,2)==1&&buf_byte(drc_fp(st,2),0)==48&&oc_field_is(st,3,4)==1&&oc_field_is(st,4,5)==1&&
  oc_field_is(st,5,10)==1&&oc_field_is(st,6,9)==1&&oc_field_is(st,7,23)==1?1:0;
/// Bind reviewed strip tool's static compile plan key, no binary invocation.
effect(mmap) fn oc_tool_key(st:int,id:int)->int=
  let c=st+8192 in let q=oc_lit(st,19) in let b=drc_row(st,0,id) in
  let a=s256_init(c) in let x=s256_update(c+(a&0),q,buf_u64(q,120)) in
  let y=s256_update(c+(x&0),st+31000,64) in let z=s256_update(c+(y&0),b+64,64) in
  let t=s256_update(c+(z&0),oc_lit(st,20),1) in let v=s256_update(c+(t&0),st+31200,64) in
  let f=s256_final_hex(c+(v&0)) in let w=iterate(drc_copy,64+(f&0),0,oc_plan_key(st,id),c+240) in
  (buf_set_u64(b,128,1)+drc_s(st,37,id+1)+w)&0;
/// Resolve exact known tool contract only if source pin and registry shape match.
effect(mmap) fn oc_tool(st:int)->int=
  let p=oc_lit(st,9) in let id=drc_find(st,0,p,buf_u64(p,120)) in
  drc_g(st,40)!=1||oc_tool_shape(st,id)!=1?0:oc_tool_key(st,id);
/// Baseline compile/bundle shape versus reviewed or unresolved opaque producer kind.
effect(mmap) fn oc_classify(a:int,i:int,st:int)->int=
  let b=drc_row(st,0,i) in let nf=drc_split(st,buf_u64(b,16),buf_u64(b,24)-1) in
  let ez=drc_fl(st,2)==1&&buf_byte(drc_fp(st,2),0)==48?1:0 in
  let k=ez==0?3:oc_field_is(st,3,4)==1&&nf>=7&&oc_field_is(st,4,5)==1&&drc_eq(drc_fp(st,6),drc_fl(st,6),buf_u64(b,0),buf_u64(b,8))==1?1:
    oc_field_is(st,3,4)==1&&nf==8&&oc_field_is(st,4,6)==1&&drc_eq(drc_fp(st,7),drc_fl(st,7),buf_u64(b,0),buf_u64(b,8))==1?2:
    oc_field_is(st,3,7)==1?4:oc_field_is(st,3,9)==1?5:oc_field_is(st,3,8)==1?6:3 in
  let status=k==4&&oc_cat_grounded(st)!=1||k==5&&drc_g(st,37)==0?3:k==3||k==6?2:buf_u64(b,128) in
  a+((buf_set_u64(b,32,k)+buf_set_u64(b,128,status)+(k>=3?drc_s(st,10,drc_g(st,10)+1):0))&0);
/// Add one ordered declared path; only reviewed generator graph edges are semantic.
effect(mmap,openat,read,fstat,close) fn oc_add(st:int,b:int,p:int,n:int,role:int,graph:int)->int=
  oc_path(p,n)!=1||(role!=4&&iterate(oc_dup_input,buf_u64(b,48),0,st,b,p,n)!=0)||drc_g(st,3)>=65536?10:
  let i=drc_g(st,3) in let r=oc_in(st,i) in let prod=drc_find(st,0,p,n) in
  let obs=prod<0?oc_observe(st,p,n):0-1 in prod<0&&obs<0?10:
  let w=buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,16,role)+buf_set_u64(r,24,prod+1)+buf_set_u64(r,32,obs+1)+buf_set_u64(r,40,drc_cas(st,p,n))+
    buf_set_u64(b,48,buf_u64(b,48)+1)+drc_s(st,3,i+1) in
  prod<0||graph==0?0+(w&0):
  let j=drc_g(st,4) in j>=65536?10:let pr=drc_row(st,0,prod) in let e=oc_edge(st,j) in
  (buf_set_u64(e,0,(b-drc_row(st,0,0))/160)+buf_set_u64(e,8,buf_u64(pr,144))+buf_set_u64(pr,144,j+1)+buf_set_u64(pr,152,buf_u64(pr,152)+1)+buf_set_u64(b,56,buf_u64(b,56)+1)+drc_s(st,4,j+1)+w)&0;
/// Add ordered builtin cat inputs; repeated input tokens remain semantically ordered.
effect(mmap,openat,read,fstat,close) fn oc_cat_arg(rc:int,i:int,st:int,b:int)->int=
  rc!=0?rc:oc_add(st,b,drc_fp(st,5+i),drc_fl(st,5+i),4,1);
/// Validate only reviewed source-pinned generator shapes and declared inputs.
effect(mmap,openat,read,fstat,close) fn oc_gen_inputs(rc:int,i:int,st:int)->int=
  rc!=0?rc:let b=drc_row(st,0,i) in let k=buf_u64(b,32) in
  (k!=4&&k!=5)||buf_u64(b,128)==3?0:
  let nf=drc_split(st,buf_u64(b,16),buf_u64(b,24)-1) in let w=buf_set_u64(b,40,drc_g(st,3)) in
  k==4?
    (nf<6||drc_eq(drc_fp(st,4),drc_fl(st,4),buf_u64(b,0),buf_u64(b,8))!=1?10:iterate(oc_cat_arg,nf-5+(w&0),0,st,b)):
  nf!=6||drc_eq(drc_fp(st,5),drc_fl(st,5),buf_u64(b,0),buf_u64(b,8))!=1?10:
  let a=oc_add(st+(w&0),b,drc_fp(st,3),drc_fl(st,3),5,1) in a!=0?a:oc_add(st,b,drc_fp(st,4),drc_fl(st,4),1,1);
/// Resolve static declared input state, without reading registered output caches.
effect(mmap) fn oc_input_state(st:int,r:int)->int=
  buf_u64(r,24)>0?
    (let id=buf_u64(r,24)-1 in let b=drc_row(st,0,id) in let k=buf_u64(b,32) in
     buf_u64(b,128)==1&&(k==4||k==5||id+1==drc_g(st,37))?1:7):
  let f=drc_row(st,2,buf_u64(r,32)-1) in let q=buf_u64(f,32) in q==2?4:q!=1?5:buf_u64(r,40)!=0?6:1;
/// Accumulate exact unresolved input categories and hard declared input errors.
effect(mmap) fn oc_state_step(a:int,i:int,st:int,b:int)->int=
  let r=oc_in(st,buf_u64(b,40)+i) in let q=oc_input_state(st,r) in
  let w=q==4?drc_s(st,13,drc_g(st,13)+1):q==5?drc_s(st,14,drc_g(st,14)+1):q==6?drc_s(st,15,drc_g(st,15)+1):0 in
  (a==1?q:q==1?a:q<a?q:a)+(w&0);
/// Add ordered exact file or producer plan identity to current SHA context.
effect(mmap) fn oc_key_step(a:int,i:int,st:int,b:int)->int=
  let r=oc_in(st,buf_u64(b,40)+i) in let prod=buf_u64(r,24) in let c=st+8192 in
  let tag=oc_lit(st,prod>0?21:20) in let z=s256_update(c,tag,1) in
  let key=prod>0?oc_plan_key(st,prod-1):drc_row(st,2,buf_u64(r,32)-1)+64 in
  a+(s256_update(c+(z&0),key,64)&0);
/// Bind reviewed implementation source authority digest with distinct tag.
effect(mmap) fn oc_impl_step(a:int,i:int,st:int,start:int)->int=
  let c=st+8192 in let x=s256_update(c,oc_lit(st,22),1) in a+(s256_update(c+(x&0),st+31200+(start+i)*64,64)&0);
/// Compute generator or downstream candidate key, explicitly not output artifact SHA.
effect(mmap) fn oc_make_key(st:int,id:int,gen:int)->int=
  let b=drc_row(st,0,id) in let c=st+8192 in let q=oc_lit(st,gen==1?18:19) in
  let a=s256_init(c) in let x=s256_update(c+(a&0),q,buf_u64(q,120)) in
  let y=s256_update(c+(x&0),st+31000,64) in let z=s256_update(c+(y&0),b+64,64) in
  let impl=gen==0?0:buf_u64(b,32)==4?iterate(oc_impl_step,3+(z&0),0,st,1):iterate(oc_impl_step,1+(z&0),0,st,0) in
  let w=iterate(oc_key_step,buf_u64(b,48)+((z+impl)&0),0,st,b) in
  let f=s256_final_hex(c+(w&0)) in iterate(drc_copy,64+(f&0),0,oc_plan_key(st,id),c+240)&0;
/// Process one reviewed generator plan, preserve source drift/opaque unresolved.
effect(mmap) fn oc_make_gen(st:int,id:int)->int=
  let b=drc_row(st,0,id) in let k=buf_u64(b,32) in
  (k!=4&&k!=5)||buf_u64(b,128)==3?0:
  let q=iterate(oc_state_step,buf_u64(b,48),1,st,b) in let w=buf_set_u64(b,128,q) in
  q!=1?0+(w&0):oc_make_key(st+(w&0),id,1)+(drc_s(st,11,drc_g(st,11)+1)&0);
/// Kahn traversal of reviewed generator edges; baseline and unknown rows remain opaque inputs.
effect(mmap) fn oc_topo(a:int,i:int,st:int)->int=
  a<0?a:i>=drc_g(st,30)?0-13:
  let id=buf_u64(oc_queue(st,i),0) in let b=drc_row(st,0,id) in let w=oc_make_gen(st,id) in
  let end=iterate(oc_edge_step,buf_u64(b,152)+(w&0),buf_u64(b,144),st) in end!=0?0-13:i+1;
/// Identify whether a declared token selects an originally opaque producer.
effect(mmap) fn oc_opaque_token(st:int,p:int,n:int)->int=
  let id=drc_find(st,0,p,n) in id>=0&&buf_u64(drc_row(st,0,id),32)>=3?1:0;
/// Scan exact explicit dependency tokens for originally opaque inputs.
effect(mmap) fn oc_has_dep(a:int,i:int,st:int,nf:int)->int=
  a>0?a:let col=i+7 in col+1<nf&&oc_field_is(st,col,26)==1?oc_opaque_token(st,drc_fp(st,col+1),drc_fl(st,col+1)):0;
/// Recognize supported typed compiler flag syntax for downstream candidates.
effect(mmap) fn oc_flag(a:int,i:int,st:int,p:int,n:int)->int=
  a>=0?a:oc_lit_eq(st,23+i,p,n)==1?i:0-1;
/// Parse ordered explicit deps of a downstream candidate, no command execution.
effect(mmap,openat,read,fstat,close) fn oc_candidate_flags(a:int,i:int,st:int,b:int,nf:int)->int=
  a<0||a>=nf?a:
  let k=iterate(oc_flag,10,0-1,st,drc_fp(st,a),drc_fl(st,a)) in k<0?0-1:
  let bit=1<<k in let seen=drc_g(st,7) in k!=3&&(seen&bit)!=0?0-1:
  let w=drc_s(st,7,seen|bit) in k==0||k>=7?a+1+(w&0):a+1>=nf?0-1:
  let p=drc_fp(st,a+1) in let n=drc_fl(st,a+1) in
  k==3?(oc_add(st+(w&0),b,p,n,2,0)==0?a+2:0-1):
  (k==4?(oc_lit_eq(st,33,p,n)==1||oc_decimal(p,n)==1?1:0):k==5?oc_geo(p,n):oc_decimal(p,n))==1?a+2+(w&0):0-1;
/// Bind static candidate key for formerly blocked compile row only.
effect(mmap,openat,read,fstat,close) fn oc_candidate(rc:int,i:int,st:int)->int=
  rc!=0?rc:let b=drc_row(st,0,i) in buf_u64(b,32)!=1?0:
  let nf=drc_split(st,buf_u64(b,16),buf_u64(b,24)-1) in
  let hit=oc_opaque_token(st,drc_fp(st,5),drc_fl(st,5))==1||iterate(oc_has_dep,nf-7,0,st,nf)==1?1:0 in hit==0?0:
  let w=buf_set_u64(b,40,drc_g(st,3))+buf_set_u64(b,136,1)+drc_s(st,12,drc_g(st,12)+1) in
  let src=oc_add(st+(w&0),b,drc_fp(st,5),drc_fl(st,5),1,0) in src!=0?src:
  let z=drc_s(st,7,0) in let flags=iterate(oc_candidate_flags,nf+(z&0),7,st,b,nf) in flags!=nf?10:
  let q=iterate(oc_state_step,buf_u64(b,48),1,st,b) in let set=buf_set_u64(b,128,q) in
  q!=1?0+(set&0):oc_make_key(st+(set&0),i,0)+(drc_s(st,16,drc_g(st,16)+1)&0);
/// Output exact identity or explicit dash for unresolved plan.
effect(mmap,write) fn oc_plan_digest(st:int,id:int)->int=
  buf_u64(drc_row(st,0,id),128)==1?oc_w(oc_plan_key(st,id),64):(sys_write(1,"-",1)==1?1:0);
/// Emit exact source pin state and expected/observed hashes.
effect(mmap,write) fn oc_emit_pin(ok:int,i:int,st:int)->int=
  ok==0?0:let p=oc_lit(st,10+i) in let h=sys_write(1,"CONTRACT_SOURCE\t",16) in let a=oc_w(p,buf_u64(p,120)) in
  let t=oc_tab() in let x=oc_w(oc_lit(st,14+i),64) in let t2=oc_tab() in let q=drc_g(st,40+i) in
  let y=q<=2?oc_w(st+31200+i*64,64):(sys_write(1,"-",1)==1?1:0) in let t3=oc_tab() in
  let s=q==1?sys_write(1,"MATCH",5):q==2?sys_write(1,"DRIFT",5):q==3?sys_write(1,"MISSING",7):sys_write(1,"UNAVAILABLE",11) in
  let e=oc_nl() in h>0&&s>0&&a+t+x+t2+y+t3+e==7?1:0;
/// Publish exact known strip tool row and plan identity, not binary evidence.
effect(mmap,write) fn oc_emit_tool(st:int)->int=
  let p=oc_lit(st,9) in let id=drc_find(st,0,p,buf_u64(p,120)) in let ok=drc_g(st,37)>0?1:0 in
  let h=sys_write(1,"TOOL_CONTRACT\t",14) in let a=oc_w(p,buf_u64(p,120)) in let t=oc_tab() in
  let sh=id>=0?oc_w(drc_row(st,0,id)+64,64):(sys_write(1,"-",1)==1?1:0) in let t2=oc_tab() in
  let key=ok==1?oc_plan_digest(st,id):(sys_write(1,"-",1)==1?1:0) in let t3=oc_tab() in
  let status=ok==1?sys_write(1,"MATCH",5):sys_write(1,"UNRESOLVED",10) in let e=oc_nl() in
  h>0&&status>0&&a+t+sh+t2+key+t3+e==7?1:0;
/// Emit exact static unresolved status category.
effect(write) fn oc_status(q:int)->int=
  q==1?sys_write(1,"STATIC_PLAN_KEY",15):q==2?sys_write(1,"OPAQUE",6):q==3?sys_write(1,"CONTRACT_DRIFT",14):
  q==4?sys_write(1,"MISSING_DECLARED",16):q==5?sys_write(1,"UNAVAILABLE_DECLARED",20):q==6?sys_write(1,"UNREGISTERED_CACHE",18):sys_write(1,"BLOCKED_PRODUCER",16);
/// Emit declared input identity only, generated output cache never read.
effect(mmap,write) fn oc_emit_input(ok:int,i:int,st:int,b:int)->int=
  ok==0?0:let r=oc_in(st,buf_u64(b,40)+i) in let prod=buf_u64(r,24) in let h=sys_write(1,"INPUT\t",6) in let a=oc_key(b) in
  let t=oc_tab() in let role=buf_u64(r,16) in let k=role==4?sys_write(1,"CAT_INPUT",9):role==5?sys_write(1,"TOOL_PRODUCER",13):role==2?sys_write(1,"DEP",3):sys_write(1,"SOURCE",6) in
  let t2=oc_tab() in let p=oc_w(buf_u64(r,0),buf_u64(r,8)) in let t3=oc_tab() in let q=oc_input_state(st,r) in
  let status=prod>0?(q==1?sys_write(1,"GENERATED_STATIC",16):sys_write(1,"GENERATED_UNRESOLVED",20)):q==1?sys_write(1,"OBSERVED_FILE",13):oc_status(q) in
  let t4=oc_tab() in let ref=prod>0?oc_w(drc_row(st,0,prod-1)+64,64):
    (let f=drc_row(st,2,buf_u64(r,32)-1) in buf_u64(f,32)==1?oc_w(f+64,64):(sys_write(1,"-",1)==1?1:0)) in
  let t5=oc_tab() in let key=prod>0&&q==1?oc_plan_digest(st,prod-1):(sys_write(1,"-",1)==1?1:0) in let e=oc_nl() in
  h>0&&k>0&&status>0&&a+t+t2+p+t3+t4+ref+t5+key+e==10?1:0;
/// Emit only originally opaque outputs and selected downstream candidate rows.
effect(mmap,write) fn oc_emit_row(ok:int,i:int,st:int)->int=
  ok==0?0:let b=drc_row(st,0,i) in let k=buf_u64(b,32) in let candidate=buf_u64(b,136) in
  k<3&&candidate==0?1:
  let h=candidate==1?sys_write(1,"CANDIDATE\t",10):sys_write(1,"GENERATOR\t",10) in let a=oc_key(b) in let t=oc_tab() in
  let kind=candidate==1?sys_write(1,"COMPILE_CANDIDATE",17):k==4?sys_write(1,"CAT",3):k==5?sys_write(1,"STRIP_SURFACE",13):k==6?sys_write(1,"CAPTURE_OPAQUE",14):sys_write(1,"OPAQUE_RECIPE",13) in
  let t2=oc_tab() in let sh=oc_w(b+64,64) in let t3=oc_tab() in let status=candidate==1&&buf_u64(b,128)==1?sys_write(1,"STATIC_CANDIDATE_KEY",20):oc_status(buf_u64(b,128)) in let t4=oc_tab() in
  let p=oc_plan_digest(st,i) in let t5=oc_tab() in let n=oc_num(buf_u64(b,48)) in let e=oc_nl() in
  h<=0||kind<=0||status<=0||a+t+t2+sh+t3+t4+p+t5+n+e!=10?0:iterate(oc_emit_input,buf_u64(b,48),1,st,b);
/// Count exact unresolved originally opaque producer rows.
effect(mmap) fn oc_unresolved(a:int,i:int,st:int)->int=
  let b=drc_row(st,0,i) in a+(buf_u64(b,32)>=3&&buf_u64(b,128)!=1?1:0);
/// Emit source authority and static candidate classification; no proof or execution.
effect(mmap,write) fn oc_emit(st:int,strict:int)->int=
  let h=sys_write(1,"GS_QA_OPAQUE_PRODUCER_CONTRACTS mode=READ_ONLY executed=0 release_ready=0\n",74) in
  let a=sys_write(1,"SEED\t",5) in let b=oc_w(st+31000,64) in let n=oc_nl() in
  let c=sys_write(1,"BUILD_REGISTRY\t",15) in let d=oc_w(st+31064,64) in let n2=oc_nl() in
  let pins=iterate(oc_emit_pin,4,1,st) in let tool=oc_emit_tool(st) in let rows=iterate(oc_emit_row,drc_g(st,0),1,st) in
  let unresolved=iterate(oc_unresolved,drc_g(st,0),0,st) in
  let e=sys_write(1,"GS_QA_OPAQUE_PRODUCER_CONTRACTS_END opaque_baseline=",52) in let v=oc_num(drc_g(st,10)) in
  let t=sys_write(1," static_generators=",19) in let v2=oc_num(drc_g(st,11)) in let t2=sys_write(1," unresolved_generators=",23) in let v3=oc_num(unresolved) in
  let t3=sys_write(1," blocked_candidates=",20) in let v4=oc_num(drc_g(st,12)) in let t4=sys_write(1," candidate_keys=",16) in let v5=oc_num(drc_g(st,16)) in
  let t5=sys_write(1," missing_declared=",18) in let v6=oc_num(drc_g(st,13)) in let t6=sys_write(1," unavailable_declared=",22) in let v7=oc_num(drc_g(st,14)) in
  let t7=sys_write(1," unregistered_cache=",20) in let v8=oc_num(drc_g(st,15)) in let end=sys_write(1," executed=0 release_ready=0\n",28) in
  h<=0||a+c+e<=0||b+n+d+n2!=4||pins!=1||tool!=1||rows!=1||t+t2+t3+t4+t5+t6+t7+end<=0||v+v2+v3+v4+v5+v6+v7+v8!=8?203:
  drc_g(st,13)>0||drc_g(st,14)>0||drc_g(st,15)>0||(strict==1&&(unresolved>0||drc_g(st,12)!=drc_g(st,16)))?13:0;
/// Load pinned metadata and reviewed source authority; classify without execution.
effect(mmap,openat,read,fstat,close,write) fn oc_run(st:int,strict:int)->int=
  let fd=sys_openat(0-100,oc_lit(st,3),720896,0) in fd<0?203:
  let w=drc_s(st,20,fd) in let seed=oc_lit(st,2) in let sr=oc_file(st+(w&0),seed,buf_u64(seed,120),st+31000) in
  let n=oc_read_build(st) in sr!=1||n<=0?203:
  let rc=drc_parse(st,0,n) in rc!=0?rc:
  let sh=drc_sha(st,drc_input(st,0),n,st+31064) in let pins=iterate(oc_pin_step,4+(sh&0),0,st) in
  let tool=oc_tool(st+(pins&0)) in let kinds=iterate(oc_classify,drc_g(st,0)+(tool&0),0,st) in
  let ins=iterate(oc_gen_inputs,drc_g(st,0)+(kinds&0),0,st) in ins!=0?ins:
  let q=iterate(oc_seed_q,drc_g(st,0),0,st) in q<0?13:
  let top=iterate(oc_topo,drc_g(st,0),0,st) in top!=drc_g(st,0)?13+(sys_write(2,"GS_QA_GENERATOR_TYPED_CYCLE\n",28)&0):
  let cand=iterate(oc_candidate,drc_g(st,0),0,st) in cand!=0?cand:
  let out=oc_emit(st,strict) in let cl=sys_close(fd) in cl!=0?203:out;
/// Native read-only contract classification CLI, no capture or generator execution mode.
effect(mmap,openat,read,fstat,close,write,exit_group) fn main(x:int)->int=
  cli_argc()!=2?sys_exit(201):let st=sys_mmap_rw(67108864) in st<=0?sys_exit(202):
  let w=oc_literals(st) in let p=cli_argv_ptr(1) in let n=bslice_cstr_len(p,64) in
  let mode=oc_lit_eq(st+(w&0),0,p,n)==1?0:oc_lit_eq(st,34,p,n)==1?1:0-1 in mode<0?sys_exit(201):
  let rc=oc_run(st,mode) in rc==0?sys_exit(0):let a=sys_write(2,"GS_QA_OPAQUE_CONTRACT_FAIL rc=",30) in let b=sys_write_i64(2,rc) in let c=sys_write(2,"\n",1) in sys_exit(rc+((a+b+c)&0));
