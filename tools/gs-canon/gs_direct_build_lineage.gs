import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_ci_tsv_core.gs"

// Static typed build dependency and observed source identity, no execution.
/// Materialize exact fixed paths and supported typed recipe tokens.
effect(mmap) fn ba_literals(st:int)->int=(buf_set_u64(ba_lit(st,0),0,32766977485385005)+
  buf_set_u64(ba_lit(st,0),120,7)+
  buf_set_u64(ba_lit(st,1),0,7162256579380603235)+
  buf_set_u64(ba_lit(st,1),8,3342916023612484980)+
  buf_set_u64(ba_lit(st,1),16,7762804)+
  buf_set_u64(ba_lit(st,1),120,19)+
  buf_set_u64(ba_lit(st,2),0,7162256579380603235)+
  buf_set_u64(ba_lit(st,2),8,8371738044791074164)+
  buf_set_u64(ba_lit(st,2),16,30323)+
  buf_set_u64(ba_lit(st,2),120,18)+
  buf_set_u64(ba_lit(st,3),0,7021802808247545698)+
  buf_set_u64(ba_lit(st,3),8,7306372609525362544)+
  buf_set_u64(ba_lit(st,3),16,3762299225194901092)+
  buf_set_u64(ba_lit(st,3),24,1718379822)+
  buf_set_u64(ba_lit(st,3),120,28)+
  buf_set_u64(ba_lit(st,4),0,46)+
  buf_set_u64(ba_lit(st,4),120,1)+
  buf_set_u64(ba_lit(st,5),0,6878234025876616227)+
  buf_set_u64(ba_lit(st,5),8,7381244139803143269)+
  buf_set_u64(ba_lit(st,5),16,7309474570566986857)+
  buf_set_u64(ba_lit(st,5),24,676510123067536483)+
  buf_set_u64(ba_lit(st,5),32,44936163937)+
  buf_set_u64(ba_lit(st,5),120,37)+
  buf_set_u64(ba_lit(st,6),0,7381244139803011363)+
  buf_set_u64(ba_lit(st,6),8,7309474570566986857)+
  buf_set_u64(ba_lit(st,6),16,676510123067536483)+
  buf_set_u64(ba_lit(st,6),24,44936163937)+
  buf_set_u64(ba_lit(st,6),120,29)+
  buf_set_u64(ba_lit(st,7),0,4847371048567395143)+
  buf_set_u64(ba_lit(st,7),8,6864695609866215252)+
  buf_set_u64(ba_lit(st,7),16,734463181572885584)+
  buf_set_u64(ba_lit(st,7),120,24)+
  buf_set_u64(ba_lit(st,8),0,32770348699510116)+
  buf_set_u64(ba_lit(st,8),120,7)+
  buf_set_u64(ba_lit(st,9),0,8391162080374580590)+
  buf_set_u64(ba_lit(st,9),120,8)+
  buf_set_u64(ba_lit(st,10),0,7521962881231054638)+
  buf_set_u64(ba_lit(st,10),8,52172601634661)+
  buf_set_u64(ba_lit(st,10),120,14)+
  buf_set_u64(ba_lit(st,11),0,4919414392356030272)+
  buf_set_u64(ba_lit(st,11),8,64)+
  buf_set_u64(ba_lit(st,11),120,9)+
  buf_set_u64(ba_lit(st,12),0,8026308938844876077)+
  buf_set_u64(ba_lit(st,12),8,435610546285)+
  buf_set_u64(ba_lit(st,12),120,13)+
  buf_set_u64(ba_lit(st,13),0,7308326720894020909)+
  buf_set_u64(ba_lit(st,13),120,8)+
  buf_set_u64(ba_lit(st,14),0,452790005037)+
  buf_set_u64(ba_lit(st,14),120,5)+
  buf_set_u64(ba_lit(st,15),0,7957694959391485229)+
  buf_set_u64(ba_lit(st,15),8,115)+
  buf_set_u64(ba_lit(st,15),120,9)+
  buf_set_u64(ba_lit(st,16),0,8241987958600838445)+
  buf_set_u64(ba_lit(st,16),8,115)+
  buf_set_u64(ba_lit(st,16),120,9)+
  buf_set_u64(ba_lit(st,17),0,482737401133)+
  buf_set_u64(ba_lit(st,17),120,5)+
  buf_set_u64(ba_lit(st,18),0,7020664749254716717)+
  buf_set_u64(ba_lit(st,18),8,108)+
  buf_set_u64(ba_lit(st,18),120,9)+
  buf_set_u64(ba_lit(st,19),0,478442630445)+
  buf_set_u64(ba_lit(st,19),120,5)+
  buf_set_u64(ba_lit(st,20),0,7867063349951999277)+
  buf_set_u64(ba_lit(st,20),8,7041889)+
  buf_set_u64(ba_lit(st,20),120,11)+
  buf_set_u64(ba_lit(st,21),0,8241987958600838445)+
  buf_set_u64(ba_lit(st,21),8,32770349001437741)+
  buf_set_u64(ba_lit(st,21),120,15)+
  buf_set_u64(ba_lit(st,22),0,7957694959391485229)+
  buf_set_u64(ba_lit(st,22),8,32770349001437741)+
  buf_set_u64(ba_lit(st,22),120,15)+
  buf_set_u64(ba_lit(st,23),0,8030878204395662637)+
  buf_set_u64(ba_lit(st,23),8,1702125932)+
  buf_set_u64(ba_lit(st,23),120,12)+
  buf_set_u64(ba_lit(st,24),0,12589)+
  buf_set_u64(ba_lit(st,24),120,2)+
  buf_set_u64(ba_lit(st,25),0,70)+
  buf_set_u64(ba_lit(st,25),120,1)+
  buf_set_u64(ba_lit(st,26),0,80)+
  buf_set_u64(ba_lit(st,26),120,1)+
  buf_set_u64(ba_lit(st,27),0,8244249722772139309)+
  buf_set_u64(ba_lit(st,27),8,8533317935374151013)+
  buf_set_u64(ba_lit(st,27),16,25701)+
  buf_set_u64(ba_lit(st,27),120,18))&0;
/// Isolated scalar state beyond the shared catalog arena.
effect(mmap) fn ba_g(st:int,k:int)->int=buf_u64(st+14000000,k*8);
/// Store isolated scalar state.
effect(mmap) fn ba_s(st:int,k:int,v:int)->int=buf_set_u64(st+14000000,k*8,v);
/// Control literal storage with explicit byte count.
fn ba_lit(st:int,k:int)->int=st+20000+k*128;
/// Fixed input arenas: 8 MiB build/exec metadata; third arena reserved.
fn ba_input(st:int,k:int)->int=k==0?st+16777216:k==1?st+25165824:st+33554432;
/// Registry rows: key, raw location, relation metadata, exact SHA256.
fn ba_row(st:int,k:int,i:int)->int=st+36000000+k*655360+i*160;
/// Independent exact key maps, 8192 slots each.
fn ba_map(st:int,k:int,i:int)->int=st+40000000+k*65536+i*8;
/// Temporary TSV field pointer and byte count.
fn ba_field(st:int,i:int)->int=st+512+i*16;
/// Exact byte slice equivalence.
effect(mmap) fn ba_eq(p:int,n:int,q:int,k:int)->int=n==k&&n>=0?iterate(tv_eq_step,n,1,p,q):0;
/// Match against exact fixed literal.
effect(mmap) fn ba_lit_eq(st:int,k:int,p:int,n:int)->int=let q=ba_lit(st,k) in ba_eq(p,n,q,buf_u64(q,120));
/// Return parsed field pointer.
effect(mmap) fn ba_fp(st:int,i:int)->int=buf_u64(ba_field(st,i),0);
/// Return parsed field byte count.
effect(mmap) fn ba_fl(st:int,i:int)->int=buf_u64(ba_field(st,i),8);
/// Match parsed field to literal.
effect(mmap) fn ba_field_is(st:int,i:int,k:int)->int=ba_lit_eq(st,k,ba_fp(st,i),ba_fl(st,i));
/// Read bounded regular file chunks.
effect(mmap,read) fn ba_read_step(a:int,i:int,fd:int,p:int,n:int)->int=
  a<0||a>=n?a:let m=n-a in let want=m>65536?65536:m in
  let got=sys_read(fd,p+a,want) in got<=0||got>want?0-1:a+got;
/// Compare stable metadata excluding read atime.
effect(mmap) fn ba_stat_same(a:int,b:int)->int=
  buf_u64(a,0)==buf_u64(b,0)&&buf_u64(a,8)==buf_u64(b,8)&&bslice_get_u32_le(a,24)==bslice_get_u32_le(b,24)&&
  buf_u64(a,48)==buf_u64(b,48)&&buf_u64(a,88)==buf_u64(b,88)&&buf_u64(a,96)==buf_u64(b,96)&&
  buf_u64(a,104)==buf_u64(b,104)&&buf_u64(a,112)==buf_u64(b,112)?1:0;
/// Copy exact digest bytes.
effect(mmap) fn ba_copy(a:int,i:int,p:int,q:int)->int=a+(buf_set_byte(p,i,buf_byte(q,i))&0);
/// Compute SHA256 of exact bytes, row includes LF.
effect(mmap) fn ba_sha(st:int,p:int,n:int,dst:int)->int=
  let c=st+8192 in let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in
  let f=s256_final_hex(c+(b&0)) in iterate(ba_copy,64+(f&0),0,dst,c+240);
/// Canonical catalog/exec ID.
effect(mmap) fn ba_id_valid(p:int,n:int)->int=n>0&&n<=128&&tv_alnum(buf_byte(p,0))==1?iterate(tv_id_char_step,n,1,p):0;
/// Validate CAS path component grammar without dereferencing path.
effect(mmap) fn ba_path_step(a:int,i:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let l=i-a in l<=0||(l==1&&buf_byte(p,a)==46)||(l==2&&buf_byte(p,a)==46&&buf_byte(p,a+1)==46)?0-1:i+1):
  let c=buf_byte(p,i) in tv_alnum(c)==1||c==45||c==95||c==46?a:0-1;
/// Exact lexical CAS token; no command interpretation.
effect(mmap) fn ba_cas(st:int,p:int,n:int)->int=
  let q=ba_lit(st,10) in let k=buf_u64(q,120) in n>k&&n<=1024&&ba_eq(p,k,q,k)==1&&iterate(ba_path_step,n+1,0,p,n)>=0?1:0;
/// Bounded canonical exit-code decimal digit.
effect(mmap) fn ba_rc_step(a:int,i:int,p:int)->int=a<0?a:let c=buf_byte(p,i) in c<48||c>57||a>25?0-1:a*10+c-48;
/// Exit code in [0,255], no alternate spelling.
effect(mmap) fn ba_rc_valid(p:int,n:int)->int=
  n<=0||n>3||(n>1&&buf_byte(p,0)==48)?0:let v=iterate(ba_rc_step,n,0,p) in v>=0&&v<=255?1:0;
/// Split exact nonempty bounded TSV cells.
effect(mmap) fn ba_split_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==9)?
  (let k=ba_g(st,6) in i<=a||i-a>4096||k>=64?0-1:
   let f=ba_field(st,k) in i+1+((buf_set_u64(f,0,p+a)+buf_set_u64(f,8,i-a)+ba_s(st,6,k+1))&0)):a;
/// Store row slices without interpreting argv.
effect(mmap) fn ba_split(st:int,p:int,n:int)->int=
  n<=0||n>16384?0-1:let z=ba_s(st,6,0) in let a=iterate(ba_split_step,n+1+(z&0),0,st,p,n) in a<0?0-1:ba_g(st,6);
/// Exact map probe slot.
effect(mmap) fn ba_probe_one(a:int,i:int,st:int,k:int,p:int,n:int)->int=
  a>=0?a:let slot=(ba_g(st,19)+i)&8191 in let v=buf_u64(ba_map(st,k,slot),0) in
  v==0?slot:let r=ba_row(st,k,v-1) in ba_eq(p,n,buf_u64(r,0),buf_u64(r,8))==1?slot:0-1;
/// Probe 64-slot blocks to preserve average constant lookup cost.
effect(mmap) fn ba_probe_block(a:int,i:int,st:int,k:int,p:int,n:int)->int=
  a>=0?a:let w=ba_s(st,19,(ba_g(st,18)+i*64)&8191) in iterate(ba_probe_one,64+(w&0),0-1,st,k,p,n);
/// Resolve exact matching or empty hash slot.
effect(mmap) fn ba_probe(st:int,k:int,p:int,n:int)->int=
  let h=iterate(tv_hash_step,n,0,p) in let w=ba_s(st,18,h) in iterate(ba_probe_block,128+(w&0),0-1,st,k,p,n);
/// Find exact registry row or negative absence.
effect(mmap) fn ba_find(st:int,k:int,p:int,n:int)->int=
  let h=ba_probe(st,k,p,n) in h<0?0-1:buf_u64(ba_map(st,k,h),0)-1;
/// Exact stdout slice write.
effect(write) fn ba_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Write tab separator.
effect(write) fn ba_tab()->int=sys_write(1,"\t",1)==1?1:0;
/// Write LF terminator.
effect(write) fn ba_nl()->int=sys_write(1,"\n",1)==1?1:0;
/// Write nonnegative count.
effect(write) fn ba_num(n:int)->int=sys_write_i64(1,n)>=0?1:0;
/// Emit exact registry key only (not argument payload).
effect(mmap,write) fn ba_key(r:int)->int=ba_w(buf_u64(r,0),buf_u64(r,8));

/// Ordered declared input record: path, role, producer/path identity, cache flag.
fn ba_in(st:int,i:int)->int=st+42000000+i*48;
/// Typed plan identity, never generated artifact bytes.
fn ba_plan_key(st:int,i:int)->int=st+46000000+i*64;
/// Reverse typed producer edge: consumer and next link.
fn ba_edge(st:int,i:int)->int=st+51000000+i*16;
/// Bounded Kahn queue.
fn ba_queue(st:int,i:int)->int=st+54000000+i*8;
/// Canonical bounded repository relative path grammar.
effect(mmap) fn ba_path(p:int,n:int)->int=
  n>0&&n<=1024&&buf_byte(p,0)!=47&&iterate(ba_path_step,n+1,0,p,n)>=0?1:0;
/// Walk rooted path components without following symlinks; preserve errno.
effect(mmap,openat,close) fn ba_open_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let name=st+16384 in let l=i-a in let cp=iterate(ba_copy,l,0,name,p+a) in let z=buf_set_byte(name,l,0) in
   let prev=ba_g(st,21) in let fd=sys_openat(prev+((cp+z)&0),name,i==n?657408:720896,0) in
   let cl=prev==ba_g(st,20)?0:sys_close(prev) in let w=ba_s(st,21,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):a;
/// Observe only declared canonical input paths inside the repository root.
effect(mmap,openat,close) fn ba_open(st:int,p:int,n:int)->int=
  ba_path(p,n)!=1?0-22:let w=ba_s(st,21,ba_g(st,20)) in let a=iterate(ba_open_step,n+1+(w&0),0,st,p,n) in a<0?a:ba_g(st,21);
/// Stream a file into SHA context without retaining file data.
effect(mmap,read) fn ba_hash_step(a:int,i:int,st:int,fd:int,n:int)->int=
  a<0||a>=n?a:let rem=n-a in let want=rem>65536?65536:rem in let p=st+131072 in
  let got=sys_read(fd,p,want) in got<=0||got>want?0-1:a+got+(s256_update(st+8192,p,got)&0);
/// Exact observed file SHA and size; 1 observed, 2 ENOENT, 3 unavailable.
effect(mmap,openat,read,fstat,close) fn ba_file(st:int,p:int,n:int,dst:int)->int=
  let fd=ba_open(st,p,n) in fd==0-2?2:fd<0?3:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in
  let sz=bslice_get_u64_le(stat,48) in let ok=sr==0&&(m&61440)==32768&&sz>=0&&sz<=16777216?1:0 in
  let c=st+8192 in let init=s256_init(c) in let got=ok==1?iterate(ba_hash_step,512+(init&0),0,st,fd,sz):0-1 in
  let eof=ok==1&&got==sz?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok!=1||got!=sz||eof!=0||sr2!=0||cl!=0||ba_stat_same(stat,stat+256)!=1?3:
  let f=s256_final_hex(c) in let z=iterate(ba_copy,64+(f&0),0,dst,c+240) in 1+((z+ba_s(st,22,sz))&0);
/// Snapshot bounded metadata through the same rooted descriptor.
effect(mmap,openat,read,fstat,close) fn ba_registry_read(st:int,k:int)->int=
  let path=ba_lit(st,k+1) in let fd=ba_open(st,path,buf_u64(path,120)) in fd<0?0-1:
  let stat=st+12288 in let sr=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in let n=bslice_get_u64_le(stat,48) in
  let ok=sr==0&&(m&61440)==32768&&n>0&&n<=8388608?1:0 in
  let got=ok==1?iterate(ba_read_step,144,0,fd,ba_input(st,k),n):0-1 in
  let eof=got==n?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok==1&&got==n&&eof==0&&sr2==0&&cl==0&&ba_stat_same(stat,stat+256)==1?n:0-1;
/// Memoize exact file observations; registered artifact inputs never enter this table.
effect(mmap,openat,read,fstat,close) fn ba_observe(st:int,p:int,n:int)->int=
  let slot=ba_probe(st,2,p,n) in slot<0?0-1:let v=buf_u64(ba_map(st,2,slot),0) in v>0?v-1:
  let i=ba_g(st,2) in i>=4096?0-1:
  let r=ba_row(st,2,i) in let status=ba_file(st,p,n,r+64) in
  i+((buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,32,status)+buf_set_u64(r,40,status==1?ba_g(st,22):0)+buf_set_u64(ba_map(st,2,slot),0,i+1)+ba_s(st,2,i+1))&0);
/// Store schema-valid build or exec row before resolving any producer.
effect(mmap) fn ba_store(st:int,p:int,n:int,k:int)->int=
  let nf=ba_split(st,p,n-1) in let key=ba_fp(st,0) in let len=ba_fl(st,0) in
  nf<4||ba_g(st,k)>=4096||(k==0?ba_cas(st,key,len):ba_id_valid(key,len))!=1?10:
  (ba_field_is(st,1,8)!=1&&ba_field_is(st,1,9)!=1)||ba_rc_valid(ba_fp(st,2),ba_fl(st,2))!=1?10:
  let slot=ba_probe(st,k,key,len) in slot<0?10:buf_u64(ba_map(st,k,slot),0)!=0?11:
  let i=ba_g(st,k) in let r=ba_row(st,k,i) in
  (buf_set_u64(r,0,key)+buf_set_u64(r,8,len)+buf_set_u64(r,16,p)+buf_set_u64(r,24,n)+ba_sha(st,p,n,r+64)+buf_set_u64(ba_map(st,k,slot),0,i+1)+ba_s(st,k,i+1))&0;
/// Scan exact ASCII TSV records.
effect(mmap) fn ba_line_step(a:int,i:int,st:int,p:int,k:int)->int=
  a<0?a:let c=buf_byte(p,i) in c==10?(let rc=ba_store(st,p+a,i-a+1,k) in rc==0?i+1:0-rc):c==9||(c>=32&&c<=126)?a:0-10;
/// Validate exact header and full bounded registry.
effect(mmap) fn ba_parse(st:int,k:int,n:int)->int=
  let p=ba_input(st,k) in let q=ba_lit(st,5+k) in let h=buf_u64(q,120) in
  n<h||ba_eq(p,h,q,h)!=1||buf_byte(p,n-1)!=10?10:
  let a=iterate(ba_line_step,n-h,0,st,p+h,k) in a<0?0-a:a==n-h?0:10;
/// Reject duplicate declared input paths in one typed recipe.
effect(mmap) fn ba_dup_input(a:int,i:int,st:int,b:int,p:int,n:int)->int=
  a!=0?1:let r=ba_in(st,buf_u64(b,40)+i) in ba_eq(p,n,buf_u64(r,0),buf_u64(r,8));
/// Add one exact typed input and producer edge; no artifact is built or read.
effect(mmap,openat,read,fstat,close) fn ba_add_input(st:int,b:int,p:int,n:int,role:int)->int=
  ba_path(p,n)!=1||iterate(ba_dup_input,buf_u64(b,48),0,st,b,p,n)!=0||ba_g(st,3)>=65536?10:
  let i=ba_g(st,3) in let r=ba_in(st,i) in let prod=ba_find(st,0,p,n) in
  let obs=prod<0?ba_observe(st,p,n):0-1 in prod<0&&obs<0?10:
  let w=buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,16,role)+buf_set_u64(r,24,prod+1)+buf_set_u64(r,32,obs+1)+buf_set_u64(r,40,ba_cas(st,p,n))+
        buf_set_u64(b,48,buf_u64(b,48)+1)+ba_s(st,3,i+1) in
  prod<0?0+(w&0):
  let j=ba_g(st,4) in j>=65536?10:let pr=ba_row(st,0,prod) in let e=ba_edge(st,j) in
  (buf_set_u64(e,0,(b-ba_row(st,0,0))/160)+buf_set_u64(e,8,buf_u64(pr,144))+buf_set_u64(pr,144,j+1)+buf_set_u64(pr,152,buf_u64(pr,152)+1)+buf_set_u64(b,56,buf_u64(b,56)+1)+ba_s(st,4,j+1)+w)&0;
/// Canonical decimal syntax only, not a compiler execution guarantee.
effect(mmap) fn ba_digit(ok:int,i:int,p:int)->int=let c=buf_byte(p,i) in ok==1&&c>=48&&c<=57?1:0;
/// Bounded exact nonnegative decimal token.
effect(mmap) fn ba_decimal(p:int,n:int)->int=
  n>0&&n<=19&&(n==1||buf_byte(p,0)!=48)?iterate(ba_digit,n,1,p):0;
/// Parse one comma-separated geometry integer token.
effect(mmap) fn ba_geo_step(a:int,i:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==44)?(ba_decimal(p+a,i-a)==1?i+1:0-1):a;
/// Recognize canonical geometry list shape, without deriving runtime semantics.
effect(mmap) fn ba_geo(p:int,n:int)->int=n>0&&n<=1024&&iterate(ba_geo_step,n+1,0,p,n)==n+1?1:0;
/// Match one exact supported typed flag.
effect(mmap) fn ba_flag_find(a:int,i:int,st:int,p:int,n:int)->int=
  a>=0?a:ba_lit_eq(st,14+i,p,n)==1?i:0-1;
/// Parse sequential supported compiler flags; unknown/malformed fails closed.
effect(mmap,openat,read,fstat,close) fn ba_flags(a:int,i:int,st:int,b:int,nf:int)->int=
  a<0||a>=nf?a:
  let k=iterate(ba_flag_find,10,0-1,st,ba_fp(st,a),ba_fl(st,a)) in k<0?0-1:
  let bit=1<<k in let seen=ba_g(st,7) in k!=3&&(seen&bit)!=0?0-1:
  let w=ba_s(st,7,seen|bit) in
  k==0||k>=7?a+1+(w&0):
  a+1>=nf?0-1:
  let p=ba_fp(st,a+1) in let n=ba_fl(st,a+1) in
  k==3?(ba_add_input(st+(w&0),b,p,n,2)==0?a+2:0-1):
  (k==4?(ba_lit_eq(st,24,p,n)==1||ba_decimal(p,n)==1?1:0):k==5?ba_geo(p,n):ba_decimal(p,n))==1?a+2+(w&0):0-1;
/// Resolve typed compile/bundle plan inputs, leave unknown recipes explicitly opaque.
effect(mmap,openat,read,fstat,close) fn ba_typed(rc:int,i:int,st:int)->int=
  rc!=0?rc:let b=ba_row(st,0,i) in let nf=ba_split(st,buf_u64(b,16),buf_u64(b,24)-1) in
  let expected_zero=ba_fl(st,2)==1&&buf_byte(ba_fp(st,2),0)==48?1:0 in
  let k=expected_zero==0?3:ba_field_is(st,3,11)==1&&nf>=5&&ba_field_is(st,4,12)==1?1:
        ba_field_is(st,3,11)==1&&nf>=5&&ba_field_is(st,4,13)==1?2:3 in
  let w=buf_set_u64(b,136,expected_zero==0?1:0)+buf_set_u64(b,32,k)+buf_set_u64(b,40,ba_g(st,3))+ba_s(st,9+k,ba_g(st,9+k)+1) in
  k==3?0+(w&0):
  k==1?
    (nf<7||ba_eq(ba_fp(st,6),ba_fl(st,6),buf_u64(b,0),buf_u64(b,8))!=1?10:
     let a=ba_add_input(st+(w&0),b,ba_fp(st,5),ba_fl(st,5),1) in a!=0?a:
     let z=ba_s(st,7,0) in iterate(ba_flags,nf+(z&0),7,st,b,nf)==nf?0:10):
  nf!=8||ba_eq(ba_fp(st,7),ba_fl(st,7),buf_u64(b,0),buf_u64(b,8))!=1||ba_path(ba_fp(st,6),ba_fl(st,6))!=1?10:
  ba_add_input(st+(w&0),b,ba_fp(st,5),ba_fl(st,5),3);
/// Resolve input plan state: complete, missing, unavailable, cache unknown, producer blocked.
effect(mmap) fn ba_input_state(st:int,r:int)->int=
  buf_u64(r,24)>0?(buf_u64(ba_row(st,0,buf_u64(r,24)-1),128)==1?1:6):
  let p=ba_row(st,2,buf_u64(r,32)-1) in let v=buf_u64(p,32) in
  v==2?3:v!=1?4:buf_u64(r,40)!=0?5:1;
/// Accumulate explicit typed input blockers, prioritizing exact missing/unavailable.
effect(mmap) fn ba_state_step(a:int,i:int,st:int,b:int)->int=
  let r=ba_in(st,buf_u64(b,40)+i) in let q=ba_input_state(st,r) in
  let w=q==3?ba_s(st,13,ba_g(st,13)+1):q==4?ba_s(st,14,ba_g(st,14)+1):q==5?ba_s(st,15,ba_g(st,15)+1):0 in
  (a==1?q:q==1?a:q<a?q:a)+(w&0);
/// Add exact tagged ordered input identity to typed plan key.
effect(mmap) fn ba_key_step(a:int,i:int,st:int,b:int)->int=
  let r=ba_in(st,buf_u64(b,40)+i) in let prod=buf_u64(r,24) in let c=st+8192 in
  let tag=ba_lit(st,prod>0?26:25) in let z=s256_update(c,tag,1) in
  let key=prod>0?ba_plan_key(st,prod-1):ba_row(st,2,buf_u64(r,32)-1)+64 in
  a+(s256_update(c+(z&0),key,64)&0);
/// Bind seed, raw row, and ordered input identities; not generated artifact SHA.
effect(mmap) fn ba_make_plan(st:int,id:int)->int=
  let b=ba_row(st,0,id) in let k=buf_u64(b,32) in let status=k==3?2:iterate(ba_state_step,buf_u64(b,48),1,st,b) in
  let w=buf_set_u64(b,128,status)+(status==1?ba_s(st,16,ba_g(st,16)+1):ba_s(st,17,ba_g(st,17)+1)) in
  status!=1?0+(w&0):
  let c=st+8192 in let q=ba_lit(st,7) in let a=s256_init(c+(w&0)) in
  let d=s256_update(c+(a&0),q,buf_u64(q,120)) in let e=s256_update(c+(d&0),st+31000,64) in
  let f=s256_update(c+(e&0),b+64,64) in let g=iterate(ba_key_step,buf_u64(b,48)+(f&0),0,st,b) in
  let h=s256_final_hex(c+(g&0)) in iterate(ba_copy,64+(h&0),0,ba_plan_key(st,id),c+240)&0;
/// Enqueue exact producer-free or newly unblocked row.
effect(mmap) fn ba_enqueue(st:int,id:int)->int=
  let i=ba_g(st,30) in i>=ba_g(st,0)?0-1:(buf_set_u64(ba_queue(st,i),0,id)+ba_s(st,30,i+1))&0;
/// Start Kahn with zero typed producer indegree.
effect(mmap) fn ba_seed_q(a:int,i:int,st:int)->int=
  a<0?a:buf_u64(ba_row(st,0,i),56)==0?ba_enqueue(st,i):a;
/// Consume exact reverse typed producer edge.
effect(mmap) fn ba_edge_step(head:int,i:int,st:int)->int=
  head<=0?0-1:let e=ba_edge(st,head-1) in let id=buf_u64(e,0) in let b=ba_row(st,0,id) in let old=buf_u64(b,56) in
  old<=0?0-1:let w=buf_set_u64(b,56,old-1) in let q=old==1?ba_enqueue(st+(w&0),id):0 in q<0?0-1:buf_u64(e,8);
/// Process one typed DAG row; queue exhaustion signals real typed cycle.
effect(mmap) fn ba_topo(a:int,i:int,st:int)->int=
  a<0?a:i>=ba_g(st,30)?0-13:
  let id=buf_u64(ba_queue(st,i),0) in let b=ba_row(st,0,id) in let w=ba_make_plan(st,id) in
  let end=iterate(ba_edge_step,buf_u64(b,152)+(w&0),buf_u64(b,144),st) in end!=0?0-13:i+1;
/// Emit exact identity or explicit dash.
effect(mmap,write) fn ba_plan_digest(st:int,id:int)->int=
  buf_u64(ba_row(st,0,id),128)==1?ba_w(ba_plan_key(st,id),64):(sys_write(1,"-",1)==1?1:0);
/// Emit explicit plan status, never proof of generated content.
effect(write) fn ba_status(q:int)->int=
  q==1?sys_write(1,"TYPED_PLAN_IDENTITY",19):q==2?sys_write(1,"OPAQUE_RECIPE",13):q==3?sys_write(1,"MISSING_DECLARED_INPUT",22):q==4?sys_write(1,"UNAVAILABLE_DECLARED_INPUT",26):q==5?sys_write(1,"UNREGISTERED_CACHE_INPUT",24):sys_write(1,"BLOCKED_PRODUCER",16);
/// Emit typed input identity and producer plan key or observed source digest.
effect(mmap,write) fn ba_emit_input(ok:int,i:int,st:int,b:int)->int=
  ok==0?0:let r=ba_in(st,buf_u64(b,40)+i) in let prod=buf_u64(r,24) in
  let h=sys_write(1,"INPUT\t",6) in let a=ba_key(b) in let t=ba_tab() in let role=buf_u64(r,16) in
  let k=role==1?sys_write(1,"SOURCE",6):role==2?sys_write(1,"DEP",3):sys_write(1,"BUNDLE",6) in
  let t2=ba_tab() in let p=ba_w(buf_u64(r,0),buf_u64(r,8)) in let t3=ba_tab() in let q=ba_input_state(st,r) in
  let status=prod>0?(q==1?sys_write(1,"GENERATED_PLAN",14):sys_write(1,"GENERATED_UNRESOLVED",20)):
      q==1?sys_write(1,"OBSERVED_FILE",13):ba_status(q) in
  let t4=ba_tab() in
  let ref=prod>0?ba_w(ba_row(st,0,prod-1)+64,64):
    (let f=ba_row(st,2,buf_u64(r,32)-1) in buf_u64(f,32)==1?ba_w(f+64,64):(sys_write(1,"-",1)==1?1:0)) in
  let t5=ba_tab() in let key=prod>0?ba_plan_digest(st,prod-1):(sys_write(1,"-",1)==1?1:0) in
  let t6=ba_tab() in let bytes=prod>0?(sys_write(1,"-",1)==1?1:0):
    (let f=ba_row(st,2,buf_u64(r,32)-1) in buf_u64(f,32)==1?ba_num(buf_u64(f,40)):(sys_write(1,"-",1)==1?1:0)) in let e=ba_nl() in
  h>0&&k>0&&status>0&&a+t+t2+p+t3+t4+ref+t5+key+t6+bytes+e==12?1:0;
/// Emit opaque recipe exact lexical producer links only, not semantic dependencies.
effect(mmap,write) fn ba_opaque_ref(ok:int,i:int,st:int,b:int)->int=
  ok==0?0:let p=ba_fp(st,i+3) in let n=ba_fl(st,i+3) in let id=ba_find(st,0,p,n) in
  id<0||ba_row(st,0,id)==b?1:
  let h=sys_write(1,"OPAQUE_TOKEN_REF\t",17) in let a=ba_key(b) in let t=ba_tab() in let o=ba_num(i) in let t2=ba_tab() in
  let pr=ba_row(st,0,id) in let k=ba_key(pr) in let t3=ba_tab() in let sh=ba_w(pr+64,64) in let e=ba_nl() in
  h>0&&a+t+o+t2+k+t3+sh+e==8?1:0;
/// Emit one build row and its exact typed input lineage.
effect(mmap,write) fn ba_emit_build(ok:int,i:int,st:int)->int=
  ok==0?0:let b=ba_row(st,0,i) in let h=sys_write(1,"BUILD\t",6) in let a=ba_key(b) in let t=ba_tab() in
  let kind=buf_u64(b,32) in let k=kind==1?sys_write(1,"COMPILE",7):kind==2?sys_write(1,"BUNDLE",6):sys_write(1,"OPAQUE",6) in
  let t2=ba_tab() in let sh=ba_w(b+64,64) in let t3=ba_tab() in let status=buf_u64(b,136)!=0?sys_write(1,"OPAQUE_EXPECTED_FAILURE",23):ba_status(buf_u64(b,128)) in let t4=ba_tab() in
  let p=ba_plan_digest(st,i) in let t5=ba_tab() in let n=ba_num(buf_u64(b,48)) in let end=ba_nl() in
  h<=0||k<=0||status<=0||a+t+t2+sh+t3+t4+p+t5+n+end!=10?0:
  kind!=3?iterate(ba_emit_input,buf_u64(b,48),1,st,b):
  let nf=ba_split(st,buf_u64(b,16),buf_u64(b,24)-1) in iterate(ba_opaque_ref,nf-3,1,st,b);
/// Emit later exec token links/unknown CAS identity without dereferencing opaque arguments.
effect(mmap,write) fn ba_exec_token(ok:int,i:int,st:int,e:int)->int=
  ok==0?0:let col=i+4 in let p=ba_fp(st,col) in let n=ba_fl(st,col) in let id=ba_find(st,0,p,n) in
  id<0&&ba_cas(st,p,n)==0?1:
  let h=sys_write(1,"EXEC_TOKEN\t",11) in let a=ba_key(e) in let t=ba_tab() in let o=ba_num(i+1) in let t2=ba_tab() in
  let k=id>=0?sys_write(1,"REGISTERED_LEXICAL",18):sys_write(1,"UNREGISTERED_OPAQUE",19) in let t3=ba_tab() in
  let d=id>=0?ba_w(ba_row(st,0,id)+64,64):
    (let z=ba_sha(st,p,n,st+31300) in let w=ba_s(st,29,ba_g(st,29)+1) in ba_w(st+31300+((z+w)&0),64)) in
  let end=ba_nl() in h>0&&k>0&&a+t+o+t2+t3+d+end==7?1:0;
/// Resolve first exec artifact identity only; unknown non-CAS path remains opaque.
effect(mmap,openat,read,fstat,close,write) fn ba_emit_exec(ok:int,i:int,st:int)->int=
  ok==0?0:let e=ba_row(st,1,i) in let nf=ba_split(st,buf_u64(e,16),buf_u64(e,24)-1) in
  let p=ba_fp(st,3) in let n=ba_fl(st,3) in let id=ba_find(st,0,p,n) in let cas=ba_cas(st,p,n) in
  let obs=id<0&&cas==1?ba_observe(st,p,n):0-1 in id<0&&cas==1&&obs<0?0:
  let status=id>=0?1:cas==0?2:buf_u64(ba_row(st,2,obs),32)==2?3:buf_u64(ba_row(st,2,obs),32)==1?4:5 in
  let w=ba_s(st,23+status,ba_g(st,23+status)+1) in
  let h=sys_write(1,"EXEC\t",5) in let a=ba_key(e+(w&0)) in let t=ba_tab() in let sh=ba_w(e+64,64) in let t2=ba_tab() in
  let k=status==1?sys_write(1,"REGISTERED_PRODUCER",19):status==2?sys_write(1,"OPAQUE_FIRST_ARG",16):status==3?sys_write(1,"UNREGISTERED_EXEC_MISSING",25):status==4?sys_write(1,"UNREGISTERED_EXEC_OBSERVED",26):sys_write(1,"UNREGISTERED_EXEC_UNAVAILABLE",29) in
  let t3=ba_tab() in let d=id>=0?ba_w(ba_row(st,0,id)+64,64):status==4?ba_w(ba_row(st,2,obs)+64,64):(sys_write(1,"-",1)==1?1:0) in
  let t4=ba_tab() in let pd=id>=0?ba_plan_digest(st,id):(sys_write(1,"-",1)==1?1:0) in
  let t5=ba_tab() in let hs=ba_sha(st,p,n,st+31300) in let tok=ba_w(st+31300+(hs&0),64) in let end=ba_nl() in
  h<=0||k<=0||a+t+sh+t2+t3+d+t4+pd+t5+tok+end!=11?0:iterate(ba_exec_token,nf-4,1,st,e);
/// Emit full static audit; exact missing declared inputs remain nonzero result.
effect(mmap,openat,read,fstat,close,write) fn ba_emit(st:int,strict:int)->int=
  let h=sys_write(1,"GS_QA_DIRECT_BUILD_LINEAGE mode=READ_ONLY executed=0 release_ready=0\n",69) in
  let a=sys_write(1,"SEED\t",5) in let b=ba_w(st+31000,64) in let n=ba_nl() in
  let c=sys_write(1,"BUILD_REGISTRY\t",15) in let d=ba_w(st+31064,64) in let n2=ba_nl() in
  let e=sys_write(1,"EXEC_REGISTRY\t",14) in let f=ba_w(st+31128,64) in let n3=ba_nl() in
  let bs=iterate(ba_emit_build,ba_g(st,0),1,st) in let es=iterate(ba_emit_exec,ba_g(st,1),1,st) in
  let z=sys_write(1,"GS_QA_DIRECT_BUILD_LINEAGE_END builds=",38) in let z1=ba_num(ba_g(st,0)) in
  let a1=sys_write(1," compile=",9) in let v1=ba_num(ba_g(st,10)) in let a2=sys_write(1," bundle=",8) in let v2=ba_num(ba_g(st,11)) in
  let a3=sys_write(1," opaque=",8) in let v3=ba_num(ba_g(st,12)) in let a4=sys_write(1," typed_inputs=",14) in let v4=ba_num(ba_g(st,3)) in
  let a5=sys_write(1," generated_edges=",17) in let v5=ba_num(ba_g(st,4)) in let a6=sys_write(1," observed_path_records=",23) in let v6=ba_num(ba_g(st,2)) in
  let a7=sys_write(1," complete_plans=",16) in let v7=ba_num(ba_g(st,16)) in let a8=sys_write(1," unresolved_plans=",18) in let v8=ba_num(ba_g(st,17)) in
  let a9=sys_write(1," missing_declared=",18) in let v9=ba_num(ba_g(st,13)) in let a10=sys_write(1," unavailable_declared=",22) in let v10=ba_num(ba_g(st,14)) in
  let a11=sys_write(1," unregistered_cache=",20) in let v11=ba_num(ba_g(st,15)) in let a12=sys_write(1," exec_registered=",17) in let v12=ba_num(ba_g(st,24)) in
  let a13=sys_write(1," exec_opaque=",13) in let v13=ba_num(ba_g(st,25)) in let a14=sys_write(1," exec_unregistered_missing=",27) in let v14=ba_num(ba_g(st,26)) in
  let a15=sys_write(1," exec_later_unregistered=",25) in let v15=ba_num(ba_g(st,29)) in
  let a16=sys_write(1," exec_unregistered_observed=",28) in let v16=ba_num(ba_g(st,27)) in
  let a17=sys_write(1," exec_unregistered_unavailable=",31) in let v17=ba_num(ba_g(st,28)) in let a18=sys_write(1," exec_total=",12) in let v18=ba_num(ba_g(st,1)) in let end=sys_write(1," executed=0 release_ready=0\n",28) in
  h<=0||a+c+e+z<=0||b+n+d+n2+f+n3!=6||bs!=1||es!=1||a1+a2+a3+a4+a5+a6+a7+a8+a9+a10+a11+a12+a13+a14+a15+a16+a17+a18+end<=0||z1+v1+v2+v3+v4+v5+v6+v7+v8+v9+v10+v11+v12+v13+v14+v15+v16+v17+v18!=19?203:
  ba_g(st,13)>0||ba_g(st,14)>0||ba_g(st,15)>0||(strict==1&&(ba_g(st,17)>0||ba_g(st,25)>0||ba_g(st,26)>0||ba_g(st,27)>0||ba_g(st,28)>0||ba_g(st,29)>0))?13:0;
/// Load, validate, resolve typed graph, and emit explicit plan-only receipt.
effect(mmap,openat,read,fstat,close,write) fn ba_run(st:int,strict:int)->int=
  let root=sys_openat(0-100,ba_lit(st,4),720896,0) in root<0?203:
  let w=ba_s(st,20,root) in let seed=ba_lit(st,3) in let sr=ba_file(st+(w&0),seed,buf_u64(seed,120),st+31000) in
  let b=ba_registry_read(st,0) in let e=ba_registry_read(st,1) in
  sr!=1||b<=0||e<=0?203:
  let rb=ba_parse(st,0,b) in rb!=0?rb:let re=ba_parse(st,1,e) in re!=0?re:
  let dig=ba_sha(st,ba_input(st,0),b,st+31064)+ba_sha(st,ba_input(st,1),e,st+31128) in
  let typed=iterate(ba_typed,ba_g(st,0)+(dig&0),0,st) in typed!=0?typed:
  let q=iterate(ba_seed_q,ba_g(st,0),0,st) in q<0?13:
  let top=iterate(ba_topo,ba_g(st,0),0,st) in top!=ba_g(st,0)?13+(sys_write(2,"GS_QA_DIRECT_BUILD_TYPED_DEPENDENCY_CYCLE\n",42)&0):
  let rc=ba_emit(st,strict) in let cl=sys_close(root) in cl!=0?203:rc;
/// Only readonly audit and strict identity modes exist.
effect(mmap,openat,read,fstat,close,write,exit_group) fn main(x:int)->int=
  cli_argc()!=2?sys_exit(201):let st=sys_mmap_rw(67108864) in st<=0?sys_exit(202):
  let w=ba_literals(st) in let p=cli_argv_ptr(1) in let n=bslice_cstr_len(p,64) in
  let mode=ba_lit_eq(st+(w&0),0,p,n)==1?0:ba_lit_eq(st,27,p,n)==1?1:0-1 in mode<0?sys_exit(201):
  let rc=ba_run(st,mode) in rc==0?sys_exit(0):let a=sys_write(2,"GS_QA_DIRECT_BUILD_LINEAGE_FAIL rc=",35) in let b=sys_write_i64(2,rc) in let c=sys_write(2,"\n",1) in sys_exit(rc+((a+b+c)&0));
