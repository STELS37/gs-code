import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_ci_tsv_core.gs"
import "tools/gs-canon/gs_direct_registry_core.gs"

// Exact typed-input catalog coverage and read-only replacement proposal.
// No catalog mutation, directory approximation, or command invocation.
/// Fixed reviewed base input and schema literal storage.
fn tc_lit(st:int,k:int)->int=st+20000+k*128;
/// Materialize fixed target gate ID, input base and exact typed tokens.
effect(mmap) fn tc_literals(st:int)->int=(buf_set_u64(tc_lit(st,0),0,30227109702217005)+
  buf_set_u64(tc_lit(st,0),120,7)+
  buf_set_u64(tc_lit(st,1),0,8317990660740230445)+
  buf_set_u64(tc_lit(st,1),8,101)+
  buf_set_u64(tc_lit(st,1),120,9)+
  buf_set_u64(tc_lit(st,2),0,7738140083767699811)+
  buf_set_u64(tc_lit(st,2),8,508743134835)+
  buf_set_u64(tc_lit(st,2),120,13)+
  buf_set_u64(tc_lit(st,3),0,7162256579380603235)+
  buf_set_u64(tc_lit(st,3),8,3342916023612484980)+
  buf_set_u64(tc_lit(st,3),16,7762804)+
  buf_set_u64(tc_lit(st,3),120,19)+
  buf_set_u64(tc_lit(st,4),0,46)+
  buf_set_u64(tc_lit(st,4),120,1)+
  buf_set_u64(tc_lit(st,5),0,7594244768187380583)+
  buf_set_u64(tc_lit(st,5),8,7599087893623301490)+
  buf_set_u64(tc_lit(st,5),16,7379557499028726892)+
  buf_set_u64(tc_lit(st,5),24,7308895158608880481)+
  buf_set_u64(tc_lit(st,5),32,6645601)+
  buf_set_u64(tc_lit(st,5),120,35)+
  buf_set_u64(tc_lit(st,6),0,4919414392356030272)+
  buf_set_u64(tc_lit(st,6),8,64)+
  buf_set_u64(tc_lit(st,6),120,9)+
  buf_set_u64(tc_lit(st,7),0,8026308938844876077)+
  buf_set_u64(tc_lit(st,7),8,435610546285)+
  buf_set_u64(tc_lit(st,7),120,13)+
  buf_set_u64(tc_lit(st,8),0,7308326720894020909)+
  buf_set_u64(tc_lit(st,8),120,8)+
  buf_set_u64(tc_lit(st,9),0,452790005037)+
  buf_set_u64(tc_lit(st,9),120,5)+
  buf_set_u64(tc_lit(st,10),0,7957694959391485229)+
  buf_set_u64(tc_lit(st,10),8,115)+
  buf_set_u64(tc_lit(st,10),120,9)+
  buf_set_u64(tc_lit(st,11),0,8241987958600838445)+
  buf_set_u64(tc_lit(st,11),8,115)+
  buf_set_u64(tc_lit(st,11),120,9)+
  buf_set_u64(tc_lit(st,12),0,482737401133)+
  buf_set_u64(tc_lit(st,12),120,5)+
  buf_set_u64(tc_lit(st,13),0,7020664749254716717)+
  buf_set_u64(tc_lit(st,13),8,108)+
  buf_set_u64(tc_lit(st,13),120,9)+
  buf_set_u64(tc_lit(st,14),0,478442630445)+
  buf_set_u64(tc_lit(st,14),120,5)+
  buf_set_u64(tc_lit(st,15),0,7867063349951999277)+
  buf_set_u64(tc_lit(st,15),8,7041889)+
  buf_set_u64(tc_lit(st,15),120,11)+
  buf_set_u64(tc_lit(st,16),0,8241987958600838445)+
  buf_set_u64(tc_lit(st,16),8,32770349001437741)+
  buf_set_u64(tc_lit(st,16),120,15)+
  buf_set_u64(tc_lit(st,17),0,7957694959391485229)+
  buf_set_u64(tc_lit(st,17),8,32770349001437741)+
  buf_set_u64(tc_lit(st,17),120,15)+
  buf_set_u64(tc_lit(st,18),0,8030878204395662637)+
  buf_set_u64(tc_lit(st,18),8,1702125932)+
  buf_set_u64(tc_lit(st,18),120,12)+
  buf_set_u64(tc_lit(st,19),0,12589)+
  buf_set_u64(tc_lit(st,19),120,2)+
  buf_set_u64(tc_lit(st,20),0,8315667409749897076)+
  buf_set_u64(tc_lit(st,20),8,7435282934684279597)+
  buf_set_u64(tc_lit(st,20),16,8386658473162858355)+
  buf_set_u64(tc_lit(st,20),24,7809070695672275551)+
  buf_set_u64(tc_lit(st,20),32,7434991529525341801)+
  buf_set_u64(tc_lit(st,20),40,115)+
  buf_set_u64(tc_lit(st,20),120,41)+
  buf_set_u64(tc_lit(st,21),0,8315667409749897076)+
  buf_set_u64(tc_lit(st,21),8,7435282934684279597)+
  buf_set_u64(tc_lit(st,21),16,8386658473162858355)+
  buf_set_u64(tc_lit(st,21),24,8247343714165682783)+
  buf_set_u64(tc_lit(st,21),32,7434991577004728185)+
  buf_set_u64(tc_lit(st,21),40,115)+
  buf_set_u64(tc_lit(st,21),120,41)+
  buf_set_u64(tc_lit(st,22),0,7311083218004043124)+
  buf_set_u64(tc_lit(st,22),8,7021445466934965347)+
  buf_set_u64(tc_lit(st,22),16,6878231818263946335)+
  buf_set_u64(tc_lit(st,22),24,8241973677984937314)+
  buf_set_u64(tc_lit(st,22),32,7809088249068415348)+
  buf_set_u64(tc_lit(st,22),40,8529647713953082985)+
  buf_set_u64(tc_lit(st,22),48,500237086257)+
  buf_set_u64(tc_lit(st,22),120,53)+
  buf_set_u64(tc_lit(st,23),0,8315667409749897076)+
  buf_set_u64(tc_lit(st,23),8,7435282934684279597)+
  buf_set_u64(tc_lit(st,23),16,8535293671936057203)+
  buf_set_u64(tc_lit(st,23),24,8315666250209387359)+
  buf_set_u64(tc_lit(st,23),120,32)+
  buf_set_u64(tc_lit(st,24),0,8391173024907027827)+
  buf_set_u64(tc_lit(st,24),8,8315665150698156077)+
  buf_set_u64(tc_lit(st,24),16,8461246846515442479)+
  buf_set_u64(tc_lit(st,24),24,7526411575153226867)+
  buf_set_u64(tc_lit(st,24),32,7018986872800375393)+
  buf_set_u64(tc_lit(st,24),40,7310034270669911346)+
  buf_set_u64(tc_lit(st,24),48,7563054)+
  buf_set_u64(tc_lit(st,24),120,51)+
  buf_set_u64(tc_lit(st,25),0,3630297618562970739)+
  buf_set_u64(tc_lit(st,25),8,495652320821)+
  buf_set_u64(tc_lit(st,25),120,13)+
  buf_set_u64(tc_lit(st,26),0,8319390282082972787)+
  buf_set_u64(tc_lit(st,26),8,7563054)+
  buf_set_u64(tc_lit(st,26),120,11)+
  buf_set_u64(tc_lit(st,27),0,7526747998817383539)+
  buf_set_u64(tc_lit(st,27),8,7563054)+
  buf_set_u64(tc_lit(st,27),120,11)+
  buf_set_u64(tc_lit(st,28),0,7163375924281635955)+
  buf_set_u64(tc_lit(st,28),8,1936141925)+
  buf_set_u64(tc_lit(st,28),120,12)+
  buf_set_u64(tc_lit(st,29),0,7597116742995047539)+
  buf_set_u64(tc_lit(st,29),8,8535293461668259174)+
  buf_set_u64(tc_lit(st,29),120,16)+
  buf_set_u64(tc_lit(st,30),0,7021802808247545698)+
  buf_set_u64(tc_lit(st,30),8,7306372609525362544)+
  buf_set_u64(tc_lit(st,30),16,3762299225194901092)+
  buf_set_u64(tc_lit(st,30),24,1718379822)+
  buf_set_u64(tc_lit(st,30),120,28)+
  buf_set_u64(tc_lit(st,31),0,7738140083767699811)+
  buf_set_u64(tc_lit(st,31),8,508743134835)+
  buf_set_u64(tc_lit(st,31),120,13)+
  buf_set_u64(tc_lit(st,32),0,7162256579380603235)+
  buf_set_u64(tc_lit(st,32),8,3342916023612484980)+
  buf_set_u64(tc_lit(st,32),16,7762804)+
  buf_set_u64(tc_lit(st,32),120,19)+
  buf_set_u64(tc_lit(st,33),0,7162256579380603235)+
  buf_set_u64(tc_lit(st,33),8,8371738044791074164)+
  buf_set_u64(tc_lit(st,33),16,30323)+
  buf_set_u64(tc_lit(st,33),120,18)+
  buf_set_u64(tc_lit(st,34),0,7162256579380603235)+
  buf_set_u64(tc_lit(st,34),8,3275068459446250868)+
  buf_set_u64(tc_lit(st,34),16,3343191966403684716)+
  buf_set_u64(tc_lit(st,34),24,7762804)+
  buf_set_u64(tc_lit(st,34),120,27)+
  buf_set_u64(tc_lit(st,35),0,8247621641701453921)+
  buf_set_u64(tc_lit(st,35),8,3347132401563676005)+
  buf_set_u64(tc_lit(st,35),16,8319383698888684144)+
  buf_set_u64(tc_lit(st,35),24,119221572037166)+
  buf_set_u64(tc_lit(st,35),120,30)+
  buf_set_u64(tc_lit(st,36),0,7741528778893518638)+
  buf_set_u64(tc_lit(st,36),8,8026308874639257459)+
  buf_set_u64(tc_lit(st,36),16,1953066349)+
  buf_set_u64(tc_lit(st,36),120,20)+
  buf_set_u64(tc_lit(st,37),0,3414420558990370606)+
  buf_set_u64(tc_lit(st,37),8,8606216600073432951)+
  buf_set_u64(tc_lit(st,37),16,7813034168801242995)+
  buf_set_u64(tc_lit(st,37),120,24)+
  buf_set_u64(tc_lit(st,38),0,8391173024907027827)+
  buf_set_u64(tc_lit(st,38),8,8315665150698156077)+
  buf_set_u64(tc_lit(st,38),16,8461246846515442479)+
  buf_set_u64(tc_lit(st,38),24,8242765390881846387)+
  buf_set_u64(tc_lit(st,38),32,8245918489582597737)+
  buf_set_u64(tc_lit(st,38),40,8315667366799420773)+
  buf_set_u64(tc_lit(st,38),48,6877671140197819487)+
  buf_set_u64(tc_lit(st,38),56,7596555932842225507)+
  buf_set_u64(tc_lit(st,38),64,7563054)+
  buf_set_u64(tc_lit(st,38),120,67))&0;
/// Match exact fixed literal.
effect(mmap) fn tc_lit_eq(st:int,k:int,p:int,n:int)->int=
  let q=tc_lit(st,k) in drc_eq(p,n,q,buf_u64(q,120));
/// Match one parsed registry field.
effect(mmap) fn tc_field_is(st:int,i:int,k:int)->int=tc_lit_eq(st,k,drc_fp(st,i),drc_fl(st,i));
/// Exact stdout slice write.
effect(write) fn tc_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Write tab separator.
effect(write) fn tc_tab()->int=sys_write(1,"\t",1)==1?1:0;
/// Write LF terminator.
effect(write) fn tc_nl()->int=sys_write(1,"\n",1)==1?1:0;
/// Write nonnegative count.
effect(write) fn tc_num(n:int)->int=sys_write_i64(1,n)>=0?1:0;
/// Emit exact registry key only (not argument payload).
effect(mmap,write) fn tc_key(r:int)->int=tc_w(buf_u64(r,0),buf_u64(r,8));

/// Canonical bounded repository relative path grammar.
effect(mmap) fn tc_path(p:int,n:int)->int=
  n>0&&n<=1024&&buf_byte(p,0)!=47&&iterate(drc_path_step,n+1,0,p,n)>=0?1:0;
/// Walk rooted path components without following symlinks; preserve errno.
effect(mmap,openat,close) fn tc_open_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let name=st+16384 in let l=i-a in let cp=iterate(drc_copy,l,0,name,p+a) in let z=buf_set_byte(name,l,0) in
   let prev=drc_g(st,21) in let fd=sys_openat(prev+((cp+z)&0),name,i==n?657408:720896,0) in
   let cl=prev==drc_g(st,20)?0:sys_close(prev) in let w=drc_s(st,21,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):a;
/// Observe only declared canonical input paths inside the repository root.
effect(mmap,openat,close) fn tc_open(st:int,p:int,n:int)->int=
  tc_path(p,n)!=1?0-22:let w=drc_s(st,21,drc_g(st,20)) in let a=iterate(tc_open_step,n+1+(w&0),0,st,p,n) in a<0?a:drc_g(st,21);
/// Canonical decimal syntax only, not a compiler execution guarantee.
effect(mmap) fn tc_digit(ok:int,i:int,p:int)->int=let c=buf_byte(p,i) in ok==1&&c>=48&&c<=57?1:0;
/// Bounded exact nonnegative decimal token.
effect(mmap) fn tc_decimal(p:int,n:int)->int=
  n>0&&n<=19&&(n==1||buf_byte(p,0)!=48)?iterate(tc_digit,n,1,p):0;
/// Parse one comma-separated geometry integer token.
effect(mmap) fn tc_geo_step(a:int,i:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==44)?(tc_decimal(p+a,i-a)==1?i+1:0-1):a;
/// Recognize canonical geometry list shape, without deriving runtime semantics.
effect(mmap) fn tc_geo(p:int,n:int)->int=n>0&&n<=1024&&iterate(tc_geo_step,n+1,0,p,n)==n+1?1:0;

/// Snapshot exact fixed metadata file, no path expansion.
effect(mmap,openat,read,fstat,close) fn tc_read(st:int,k:int,p:int)->int=
  let q=tc_lit(st,k) in let fd=tc_open(st,q,buf_u64(q,120)) in fd<0?0-1:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in let n=bslice_get_u64_le(stat,48) in
  let ok=sr==0&&(m&61440)==32768&&n>0&&n<=8388608?1:0 in
  let got=ok==1?iterate(drc_read_step,144,0,fd,p,n):0-1 in
  let eof=got==n?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok==1&&got==n&&eof==0&&sr2==0&&cl==0&&drc_stat_same(stat,stat+256)==1?n:0-1;
/// Expected path map rows carry base/typed membership and declared coverage.
effect(mmap) fn tc_add(st:int,p:int,n:int,flag:int)->int=
  tc_path(p,n)!=1?10:
  let slot=drc_probe(st,2,p,n) in slot<0?10:let v=buf_u64(drc_map(st,2,slot),0) in
  v>0?
    (let r=drc_row(st,2,v-1) in let old=buf_u64(r,32) in
     flag==2&&(old&2)==0?(drc_g(st,4)>=4096?10:(buf_set_u64(r,32,old|2)+drc_s(st,4,drc_g(st,4)+1))&0):0):
  let i=drc_g(st,2) in i>=8191||(flag==2&&drc_g(st,4)>=4096)?10:
  let r=drc_row(st,2,i) in
  (buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,32,flag)+buf_set_u64(r,40,0)+buf_set_u64(drc_map(st,2,slot),0,i+1)+
   drc_s(st,2,i+1)+(flag==2?drc_s(st,4,drc_g(st,4)+1):0))&0;
/// Insert fixed base inputs exactly in documented canonical order.
effect(mmap) fn tc_base_step(rc:int,i:int,st:int)->int=
  rc!=0?rc:let q=tc_lit(st,20+i) in tc_add(st,q,buf_u64(q,120),1);
/// Temporary per-row typed source/dependency token identity.
fn tc_seen(st:int,i:int)->int=st+36000+i*16;
/// Reject duplicate declared typed input tokens, even generated dependencies.
effect(mmap) fn tc_dup(a:int,i:int,st:int,p:int,n:int)->int=
  a!=0?1:let r=tc_seen(st,i) in drc_eq(p,n,buf_u64(r,0),buf_u64(r,8));
/// Extract one typed declared path, excluding exact registered producer keys.
effect(mmap,write) fn tc_typed_input(st:int,p:int,n:int)->int=
  tc_path(p,n)!=1||drc_g(st,8)>=64||iterate(tc_dup,drc_g(st,8),0,st,p,n)!=0?10:
  let r=tc_seen(st,drc_g(st,8)) in let w=buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+drc_s(st,8,drc_g(st,8)+1) in
  let id=drc_find(st+(w&0),0,p,n) in id>=0?0+(drc_s(st,9,drc_g(st,9)+1)&0):
  drc_cas(st,p,n)==1?13+(sys_write(2,"GS_QA_TYPED_COVERAGE_UNREGISTERED_CACHE\n",40)&0):
  tc_add(st,p,n,2);
/// Match exact supported compiler metadata flag.
effect(mmap) fn tc_flag(a:int,i:int,st:int,p:int,n:int)->int=
  a>=0?a:tc_lit_eq(st,9+i,p,n)==1?i:0-1;
/// Parse compiler options as static grammar only; unknown or duplicate flags reject.
effect(mmap,write) fn tc_flags(a:int,i:int,st:int,nf:int)->int=
  a<0||a>=nf?a:
  let k=iterate(tc_flag,10,0-1,st,drc_fp(st,a),drc_fl(st,a)) in k<0?0-10:
  let bit=1<<k in let seen=drc_g(st,7) in k!=3&&(seen&bit)!=0?0-10:
  let w=drc_s(st,7,seen|bit) in k==0||k>=7?a+1+(w&0):a+1>=nf?0-10:
  let p=drc_fp(st,a+1) in let n=drc_fl(st,a+1) in
  k==3?(let rc=tc_typed_input(st+(w&0),p,n) in rc==0?a+2:0-rc):
  (k==4?(tc_lit_eq(st,19,p,n)==1||tc_decimal(p,n)==1?1:0):k==5?tc_geo(p,n):tc_decimal(p,n))==1?a+2+(w&0):0-10;
/// Extract typed source/bundle/explicit-dep path set from exact registry rows.
effect(mmap,write) fn tc_typed(rc:int,i:int,st:int)->int=
  rc!=0?rc:let b=drc_row(st,0,i) in let nf=drc_split(st,buf_u64(b,16),buf_u64(b,24)-1) in
  let ez=drc_fl(st,2)==1&&buf_byte(drc_fp(st,2),0)==48?1:0 in
  let k=ez==0?0:tc_field_is(st,3,6)==1&&nf>=5&&tc_field_is(st,4,7)==1?1:tc_field_is(st,3,6)==1&&nf>=5&&tc_field_is(st,4,8)==1?2:0 in
  k==0?0:
  let w=drc_s(st,5,drc_g(st,5)+1)+drc_s(st,7,0)+drc_s(st,8,0) in
  k==1?
    (nf<7||drc_eq(drc_fp(st,6),drc_fl(st,6),buf_u64(b,0),buf_u64(b,8))!=1?10:
     let a=tc_typed_input(st+(w&0),drc_fp(st,5),drc_fl(st,5)) in a!=0?a:
     let q=iterate(tc_flags,nf,7,st,nf) in q<0?0-q:q==nf?0:10):
  nf!=8||drc_eq(drc_fp(st,7),drc_fl(st,7),buf_u64(b,0),buf_u64(b,8))!=1||tc_path(drc_fp(st,6),drc_fl(st,6))!=1?10:
  tc_typed_input(st+(w&0),drc_fp(st,5),drc_fl(st,5));
/// Sort index for typed paths not already present in fixed base.
fn tc_arr(st:int,i:int)->int=st+42000000+i*8;
/// Exact lexicographic byte comparison step.
effect(mmap) fn tc_cmp_byte(a:int,i:int,p:int,q:int)->int=
  a!=0?a:let x=buf_byte(p,i) in let y=buf_byte(q,i) in x<y?0-1:x>y?1:0;
/// Compare two expected path IDs lexicographically, no normalization.
effect(mmap) fn tc_cmp(st:int,a:int,b:int)->int=
  let p=drc_row(st,2,a) in let q=drc_row(st,2,b) in let n=buf_u64(p,8) in let m=buf_u64(q,8) in
  let c=iterate(tc_cmp_byte,n<m?n:m,0,buf_u64(p,0),buf_u64(q,0)) in c!=0?c:n<m?0-1:n>m?1:0;
/// Swap two sort index cells.
effect(mmap) fn tc_swap(st:int,a:int,b:int)->int=
  let x=buf_u64(tc_arr(st,a),0) in let y=buf_u64(tc_arr(st,b),0) in
  (buf_set_u64(tc_arr(st,a),0,y)+buf_set_u64(tc_arr(st,b),0,x))&0;
/// Bounded max-heap sift step for O(n log n) canonical ordering.
effect(mmap) fn tc_sift(root:int,i:int,st:int,n:int)->int=
  root<0?root:let c=root*2+1 in c>=n?0-1:
  let right=c+1 in let best=right<n&&tc_cmp(st,buf_u64(tc_arr(st,c),0),buf_u64(tc_arr(st,right),0))<0?right:c in
  tc_cmp(st,buf_u64(tc_arr(st,root),0),buf_u64(tc_arr(st,best),0))<0?best+(tc_swap(st,root,best)&0):0-1;
/// Initialize one typed-only sort index.
effect(mmap) fn tc_arr_init(a:int,i:int,st:int)->int=a+(buf_set_u64(tc_arr(st,i),0,drc_g(st,3)+i)&0);
/// Heapify one internal node.
effect(mmap) fn tc_heap_build(a:int,i:int,st:int,n:int)->int=a+(iterate(tc_sift,16,n/2-1-i,st,n)&0);
/// Extract one max element into final sorted position.
effect(mmap) fn tc_heap_extract(a:int,i:int,st:int,n:int)->int=
  let last=n-1-i in let w=tc_swap(st,0,last) in a+(iterate(tc_sift,16+(w&0),0,st,last)&0);
/// Exact canonical path order: fixed base then sorted typed-only paths.
effect(mmap) fn tc_order(st:int,i:int)->int=i<drc_g(st,3)?i:buf_u64(tc_arr(st,i-drc_g(st,3)),0);
/// Proposed comma-separated field scratch buffer (8 MiB).
fn tc_proposed(st:int)->int=st+43000000;
/// Materialize one proposed path and separator, never modify catalog bytes.
effect(mmap) fn tc_field_step(a:int,i:int,st:int)->int=
  a<0?a:let r=drc_row(st,2,tc_order(st,i)) in let n=buf_u64(r,8) in let off=i==0?a:a+1 in
  off+n>8388608?0-1:
  let w=i==0?0:buf_set_byte(tc_proposed(st),a,44) in
  off+n+((iterate(drc_copy,n+(w&0),0,tc_proposed(st)+off,buf_u64(r,0)))&0);
/// Construct exact sorted replacement field.
effect(mmap) fn tc_build_field(st:int)->int=
  let n=drc_g(st,2)-drc_g(st,3) in let w=iterate(tc_arr_init,n,0,st) in
  let h=iterate(tc_heap_build,n/2+(w&0),0,st,n) in let e=iterate(tc_heap_extract,n>0?n-1+(h&0):0,0,st,n) in
  iterate(tc_field_step,drc_g(st,2)+(e&0),0,st);
/// Independent current-declared token table (8192 rows) and exact hash map.
fn tc_decl_row(st:int,i:int)->int=st+52000000+i*32;
/// Current declared token map, separate from typed expected maps.
fn tc_decl_map(st:int,i:int)->int=st+53000000+i*8;
/// Exact current token hash with 16384 slots.
effect(mmap) fn tc_decl_hash(a:int,i:int,p:int)->int=((a*131)+buf_byte(p,i))&16383;
/// Probe one current token slot; compare full bytes on collision.
effect(mmap) fn tc_decl_one(a:int,i:int,st:int,p:int,n:int)->int=
  a>=0?a:let h=(drc_g(st,61)+i)&16383 in let v=buf_u64(tc_decl_map(st,h),0) in
  v==0?h:let r=tc_decl_row(st,v-1) in drc_eq(p,n,buf_u64(r,0),buf_u64(r,8))==1?h:0-1;
/// Probe bounded 64-cell blocks.
effect(mmap) fn tc_decl_block(a:int,i:int,st:int,p:int,n:int)->int=
  a>=0?a:let w=drc_s(st,61,(drc_g(st,60)+i*64)&16383) in iterate(tc_decl_one,64+(w&0),0-1,st,p,n);
/// Lookup exact current token.
effect(mmap) fn tc_decl_probe(st:int,p:int,n:int)->int=
  let h=iterate(tc_decl_hash,n,0,p) in let w=drc_s(st,60,h) in iterate(tc_decl_block,256+(w&0),0-1,st,p,n);
/// Reject unsafe control/non-ASCII declared tokens before diagnostics.
effect(mmap) fn tc_printable(a:int,i:int,p:int)->int=let c=buf_byte(p,i) in a==1&&c>=32&&c<=126?1:0;
/// Record one declared token, count duplicate/extra/invalid exactly.
effect(mmap) fn tc_decl(st:int,p:int,n:int)->int=
  n<=0||n>1024||iterate(tc_printable,n,1,p)!=1?10:
  let slot=tc_decl_probe(st,p,n) in slot<0?10:let v=buf_u64(tc_decl_map(st,slot),0) in
  v>0?(let r=tc_decl_row(st,v-1) in (buf_set_u64(r,24,buf_u64(r,24)+1)+drc_s(st,53,drc_g(st,53)+1))&0):
  let cnt=drc_g(st,50) in cnt>=8192?10:
  let id=tc_path(p,n)==1?drc_find(st,2,p,n):0-1 in let status=tc_path(p,n)!=1?2:id<0?1:0 in
  let r=tc_decl_row(st,cnt) in let w=buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,16,status)+buf_set_u64(r,24,1)+buf_set_u64(tc_decl_map(st,slot),0,cnt+1)+drc_s(st,50,cnt+1) in
  status==0?0+((w+buf_set_u64(drc_row(st,2,id),40,1))&0):
  0+((w+drc_s(st,status==1?51:52,drc_g(st,status==1?51:52)+1))&0);
/// Parse exact comma-separated currently declared field.
effect(mmap) fn tc_decl_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==44)?(let rc=tc_decl(st,p+a,i-a) in rc==0?i+1:0-rc):a;
/// Count missing expected path identities after exact declared comparison.
effect(mmap) fn tc_missing(a:int,i:int,st:int)->int=a+(buf_u64(drc_row(st,2,i),40)==0?1:0);
/// Derive raw catalog row length exactly from shared validated metadata.
effect(mmap) fn tc_row_len(r:int)->int=buf_u64(r,48)+buf_u64(r,56)+buf_u64(r,88)+2-buf_u64(r,0);
/// Find exact target gate and verify source identity before any proposal.
effect(mmap) fn tc_target(st:int)->int=
  let q=tc_lit(st,5) in let h=tv_probe(st,q-tv_buf(st),buf_u64(q,120)) in h<0?0-1:
  let id=buf_u64(tv_hash_cell(st,h),0)-1 in id<0?0-1:
  let r=tv_row(st,id) in tc_lit_eq(st,20,tv_buf(st)+buf_u64(r,16),buf_u64(r,24))==1?id:0-1;
/// Emit one digest field.
effect(write) fn tc_digest(st:int,k:int)->int=
  let h=k==0?sys_write(1,"CATALOG_SHA256\t",15):k==1?sys_write(1,"BUILD_REGISTRY_SHA256\t",22):k==2?sys_write(1,"TARGET_ROW_SHA256\t",18):k==3?sys_write(1,"CURRENT_INPUTS_SHA256\t",22):sys_write(1,"PROPOSED_INPUTS_SHA256\t",23) in
  let v=tc_w(st+31000+k*64,64) in let e=tc_nl() in h>0&&v+e==2?1:0;
/// Emit exact missing path in canonical proposal order.
effect(mmap,write) fn tc_emit_missing(ok:int,i:int,st:int)->int=
  ok==0?0:let r=drc_row(st,2,tc_order(st,i)) in buf_u64(r,40)!=0?1:
  let a=sys_write(1,"DIFF\tMISSING\t",13) in let b=tc_key(r) in let e=tc_nl() in a>0&&b+e==2?1:0;
/// Emit extra/invalid current token and duplicate count, never command text.
effect(mmap,write) fn tc_emit_decl(ok:int,i:int,st:int)->int=
  ok==0?0:let r=tc_decl_row(st,i) in let status=buf_u64(r,16) in
  let first=status==0?1:
    (let h=status==1?sys_write(1,"DIFF\tEXTRA\t",11):sys_write(1,"DIFF\tINVALID\t",13) in let a=tc_w(buf_u64(r,0),buf_u64(r,8)) in let e=tc_nl() in h>0&&a+e==2?1:0) in
  first==0?0:buf_u64(r,24)<=1?1:
  let h=sys_write(1,"DIFF\tDUPLICATE\t",15) in let a=tc_w(buf_u64(r,0),buf_u64(r,8)) in let t=tc_tab() in let n=tc_num(buf_u64(r,24)-1) in let e=tc_nl() in h>0&&a+t+n+e==4?1:0;
/// Emit exact read-only proposal and SHA preconditions, check mode fails drift.
effect(mmap,write) fn tc_emit(st:int,mode:int)->int=
  let h=sys_write(1,"GS_QA_TYPED_INPUT_COVERAGE mode=READ_ONLY executed=0 release_ready=0\n",69) in
  let d=tc_digest(st,0)+tc_digest(st,1)+tc_digest(st,2)+tc_digest(st,3)+tc_digest(st,4) in
  let m=iterate(tc_emit_missing,drc_g(st,2),1,st) in let x=iterate(tc_emit_decl,drc_g(st,50),1,st) in
  let p=sys_write(1,"PROPOSED_INPUTS\t",16) in let q=tc_w(tc_proposed(st),drc_g(st,55)) in let n=tc_nl() in
  let e=sys_write(1,"GS_QA_TYPED_INPUT_COVERAGE_END expected_paths=",46) in let v=tc_num(drc_g(st,2)) in
  let a1=sys_write(1," typed_paths=",13) in let v1=tc_num(drc_g(st,4)) in let a2=sys_write(1," base_paths=",12) in let v2=tc_num(drc_g(st,3)) in
  let a3=sys_write(1," typed_rows=",12) in let v3=tc_num(drc_g(st,5)) in let a4=sys_write(1," generated_tokens=",18) in let v4=tc_num(drc_g(st,9)) in
  let a5=sys_write(1," declared_unique=",17) in let v5=tc_num(drc_g(st,50)) in let a6=sys_write(1," missing=",9) in let v6=tc_num(drc_g(st,54)) in
  let a7=sys_write(1," extra=",7) in let v7=tc_num(drc_g(st,51)) in let a8=sys_write(1," invalid=",9) in let v8=tc_num(drc_g(st,52)) in
  let a9=sys_write(1," duplicate=",11) in let v9=tc_num(drc_g(st,53)) in let a10=sys_write(1," order_drift=",13) in let v10=tc_num(drc_g(st,56)) in
  let a11=sys_write(1," exact=",7) in let v11=tc_num(drc_g(st,57)) in let end=sys_write(1," executed=0 release_ready=0\n",28) in
  h<=0||d!=5||m!=1||x!=1||p<=0||q+n!=2||e<=0||a1+a2+a3+a4+a5+a6+a7+a8+a9+a10+a11+end<=0||v+v1+v2+v3+v4+v5+v6+v7+v8+v9+v10+v11!=12?203:
  mode==0&&drc_g(st,57)!=1?13:0;
/// Validate exact metadata, derive typed coverage, and bind replacement preconditions.
effect(mmap,openat,read,fstat,close,write) fn tc_run(st:int,mode:int)->int=
  let fd=sys_openat(0-100,tc_lit(st,4),720896,0) in fd<0?203:
  let w=drc_s(st,20,fd) in let c=tc_read(st+(w&0),2,tv_buf(st)) in let b=tc_read(st,3,drc_input(st,0)) in let cl=sys_close(fd) in
  c<=0||b<=0||cl!=0?203:
  let cv=tv_validate(st,c) in cv!=0?cv:let bv=drc_parse(st,0,b) in bv!=0?bv:
  let id=tc_target(st) in id<0?13:
  let r=tv_row(st,id) in let off=buf_u64(r,32) in let len=buf_u64(r,40) in let p=tv_buf(st)+off in
  let sh=drc_sha(st,tv_buf(st),c,st+31000)+drc_sha(st,drc_input(st,0),b,st+31064)+drc_sha(st,tv_buf(st)+buf_u64(r,0),tc_row_len(r),st+31128)+drc_sha(st,p,len,st+31192) in
  let base=iterate(tc_base_step,19+(sh&0),0,st) in base!=0?base:
  let set=drc_s(st,3,drc_g(st,2)) in let ty=iterate(tc_typed,drc_g(st,0)+(set&0),0,st) in ty!=0?ty:
  let prop=tc_build_field(st) in prop<=0?10:let ps=drc_s(st,55,prop)+drc_sha(st,tc_proposed(st),prop,st+31256) in
  let dec=len==1&&buf_byte(p,0)==45?0:iterate(tc_decl_step,len+1+(ps&0),0,st,p,len) in dec<0?0-dec:
  let miss=iterate(tc_missing,drc_g(st,2),0,st) in let exact=drc_eq(p,len,tc_proposed(st),prop) in
  let diff=miss+drc_g(st,51)+drc_g(st,52)+drc_g(st,53) in let order=diff==0&&exact==0?1:0 in
  let z=drc_s(st,54,miss)+drc_s(st,56,order)+drc_s(st,57,exact) in tc_emit(st+(z&0),mode);
/// Only read-only check and proposal modes exist.
effect(mmap,openat,read,fstat,close,write,exit_group) fn main(x:int)->int=
  cli_argc()!=2?sys_exit(201):let st=sys_mmap_rw(67108864) in st<=0?sys_exit(202):
  let w=tc_literals(st) in let p=cli_argv_ptr(1) in let n=bslice_cstr_len(p,64) in
  let mode=tc_lit_eq(st+(w&0),0,p,n)==1?0:tc_lit_eq(st,1,p,n)==1?1:0-1 in mode<0?sys_exit(201):
  let rc=tc_run(st,mode) in rc==0?sys_exit(0):let a=sys_write(2,"GS_QA_TYPED_INPUT_COVERAGE_FAIL rc=",35) in let b=sys_write_i64(2,rc) in let c=sys_write(2,"\n",1) in sys_exit(rc+((a+b+c)&0));
