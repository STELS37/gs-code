import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "tools/gs-canon/gs_ci_tsv_core.gs"

// Shared direct registry metadata parser. Caller owns zeroed 64MiB arena,
// exact input bytes at drc_input(st,kind); successful rows remain valid until
// next parse of same kind. No recipe invocation or semantic inference.
// kind=0 build, 1 exec, 2 alias ledger. Error 10 schema/bounds, 11 duplicate.
// Every parse resets its map/count, including failure; independent kinds persist.
/// Isolated fixed schema literals, distinct from consumer control literals.
fn drc_lit(st:int,k:int)->int=st+33000+k*128;
/// Materialize exact registry schema tokens.
effect(mmap) fn drc_schema(st:int)->int=(buf_set_u64(drc_lit(st,0),0,6878234025876616227)+
  buf_set_u64(drc_lit(st,0),8,7381244139803143269)+
  buf_set_u64(drc_lit(st,0),16,7309474570566986857)+
  buf_set_u64(drc_lit(st,0),24,676510123067536483)+
  buf_set_u64(drc_lit(st,0),32,44936163937)+
  buf_set_u64(drc_lit(st,0),120,37)+
  buf_set_u64(drc_lit(st,1),0,7381244139803011363)+
  buf_set_u64(drc_lit(st,1),8,7309474570566986857)+
  buf_set_u64(drc_lit(st,1),16,676510123067536483)+
  buf_set_u64(drc_lit(st,1),24,44936163937)+
  buf_set_u64(drc_lit(st,1),120,29)+
  buf_set_u64(drc_lit(st,2),0,8247338215030417699)+
  buf_set_u64(drc_lit(st,2),8,7160552319165490287)+
  buf_set_u64(drc_lit(st,2),16,7955900612316327279)+
  buf_set_u64(drc_lit(st,2),24,7234297732287918708)+
  buf_set_u64(drc_lit(st,2),32,7018986873119797855)+
  buf_set_u64(drc_lit(st,2),40,8246782935885559090)+
  buf_set_u64(drc_lit(st,2),48,6879089492850142821)+
  buf_set_u64(drc_lit(st,2),56,2874351873517683)+
  buf_set_u64(drc_lit(st,2),120,63)+
  buf_set_u64(drc_lit(st,3),0,32770348699510116)+
  buf_set_u64(drc_lit(st,3),120,7)+
  buf_set_u64(drc_lit(st,4),0,8391162080374580590)+
  buf_set_u64(drc_lit(st,4),120,8)+
  buf_set_u64(drc_lit(st,5),0,7521962881231054638)+
  buf_set_u64(drc_lit(st,5),8,52172601634661)+
  buf_set_u64(drc_lit(st,5),120,14))&0;
/// Isolated scalar state beyond the shared catalog arena.
effect(mmap) fn drc_g(st:int,k:int)->int=buf_u64(st+14000000,k*8);
/// Store isolated scalar state.
effect(mmap) fn drc_s(st:int,k:int,v:int)->int=buf_set_u64(st+14000000,k*8,v);
/// Fixed registry input arenas: 8 MiB build/exec, 2 MiB alias ledger.
fn drc_input(st:int,k:int)->int=k==0?st+16777216:k==1?st+25165824:st+33554432;
/// Stable shared 160-byte row ABI: key/raw identity and SHA64; consumer-owned metadata slots.
fn drc_row(st:int,k:int,i:int)->int=st+36000000+k*655360+i*160;
/// Independent exact key maps, 8192 slots each.
fn drc_map(st:int,k:int,i:int)->int=st+40000000+k*65536+i*8;
/// Temporary TSV field pointer and byte count.
fn drc_field(st:int,i:int)->int=st+512+i*16;
/// Exact byte slice equivalence.
effect(mmap) fn drc_eq(p:int,n:int,q:int,k:int)->int=n==k&&n>=0?iterate(tv_eq_step,n,1,p,q):0;
/// Return parsed field pointer.
effect(mmap) fn drc_fp(st:int,i:int)->int=buf_u64(drc_field(st,i),0);
/// Return parsed field byte count.
effect(mmap) fn drc_fl(st:int,i:int)->int=buf_u64(drc_field(st,i),8);
/// Read bounded regular file chunks.
effect(mmap,read) fn drc_read_step(a:int,i:int,fd:int,p:int,n:int)->int=
  a<0||a>=n?a:let m=n-a in let want=m>65536?65536:m in
  let got=sys_read(fd,p+a,want) in got<=0||got>want?0-1:a+got;
/// Compare stable metadata excluding read atime.
effect(mmap) fn drc_stat_same(a:int,b:int)->int=
  buf_u64(a,0)==buf_u64(b,0)&&buf_u64(a,8)==buf_u64(b,8)&&bslice_get_u32_le(a,24)==bslice_get_u32_le(b,24)&&
  buf_u64(a,48)==buf_u64(b,48)&&buf_u64(a,88)==buf_u64(b,88)&&buf_u64(a,96)==buf_u64(b,96)&&
  buf_u64(a,104)==buf_u64(b,104)&&buf_u64(a,112)==buf_u64(b,112)?1:0;
/// Copy exact digest bytes.
effect(mmap) fn drc_copy(a:int,i:int,p:int,q:int)->int=a+(buf_set_byte(p,i,buf_byte(q,i))&0);
/// Compute SHA256 of exact bytes, row includes LF.
effect(mmap) fn drc_sha(st:int,p:int,n:int,dst:int)->int=
  let c=st+8192 in let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in
  let f=s256_final_hex(c+(b&0)) in iterate(drc_copy,64+(f&0),0,dst,c+240);
/// Lowercase hexadecimal digit check.
effect(mmap) fn drc_hex_step(ok:int,i:int,p:int)->int=let c=buf_byte(p,i) in ok==1&&((c>=48&&c<=57)||(c>=97&&c<=102))?1:0;
/// Exact width hexadecimal field.
effect(mmap) fn drc_hex(p:int,n:int,k:int)->int=n==k?iterate(drc_hex_step,n,1,p):0;
/// Canonical catalog/exec ID.
effect(mmap) fn drc_id_valid(p:int,n:int)->int=n>0&&n<=128&&tv_alnum(buf_byte(p,0))==1?iterate(tv_id_char_step,n,1,p):0;
/// Validate CAS path component grammar without dereferencing path.
effect(mmap) fn drc_path_step(a:int,i:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let l=i-a in l<=0||(l==1&&buf_byte(p,a)==46)||(l==2&&buf_byte(p,a)==46&&buf_byte(p,a+1)==46)?0-1:i+1):
  let c=buf_byte(p,i) in tv_alnum(c)==1||c==45||c==95||c==46?a:0-1;
/// Bounded canonical exit-code decimal digit.
effect(mmap) fn drc_rc_step(a:int,i:int,p:int)->int=a<0?a:let c=buf_byte(p,i) in c<48||c>57||a>25?0-1:a*10+c-48;
/// Exit code in [0,255], no alternate spelling.
effect(mmap) fn drc_rc_valid(p:int,n:int)->int=
  n<=0||n>3||(n>1&&buf_byte(p,0)==48)?0:let v=iterate(drc_rc_step,n,0,p) in v>=0&&v<=255?1:0;
/// Split exact nonempty bounded TSV cells.
effect(mmap) fn drc_split_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==9)?
  (let k=drc_g(st,6) in i<=a||i-a>4096||k>=64?0-1:
   let f=drc_field(st,k) in i+1+((buf_set_u64(f,0,p+a)+buf_set_u64(f,8,i-a)+drc_s(st,6,k+1))&0)):a;
/// Store row slices without interpreting argv.
effect(mmap) fn drc_split(st:int,p:int,n:int)->int=
  n<=0||n>16384?0-1:let z=drc_s(st,6,0) in let a=iterate(drc_split_step,n+1+(z&0),0,st,p,n) in a<0?0-1:drc_g(st,6);
/// Exact map probe slot.
effect(mmap) fn drc_probe_one(a:int,i:int,st:int,k:int,p:int,n:int)->int=
  a>=0?a:let slot=(drc_g(st,19)+i)&8191 in let v=buf_u64(drc_map(st,k,slot),0) in
  v==0?slot:let r=drc_row(st,k,v-1) in drc_eq(p,n,buf_u64(r,0),buf_u64(r,8))==1?slot:0-1;
/// Probe 64-slot blocks to preserve average constant lookup cost.
effect(mmap) fn drc_probe_block(a:int,i:int,st:int,k:int,p:int,n:int)->int=
  a>=0?a:let w=drc_s(st,19,(drc_g(st,18)+i*64)&8191) in iterate(drc_probe_one,64+(w&0),0-1,st,k,p,n);
/// Resolve exact matching or empty hash slot.
effect(mmap) fn drc_probe(st:int,k:int,p:int,n:int)->int=
  let h=iterate(tv_hash_step,n,0,p) in let w=drc_s(st,18,h) in iterate(drc_probe_block,128+(w&0),0-1,st,k,p,n);
/// Find exact registry row or negative absence.
effect(mmap) fn drc_find(st:int,k:int,p:int,n:int)->int=
  let h=drc_probe(st,k,p,n) in h<0?0-1:buf_u64(drc_map(st,k,h),0)-1;

/// Match one parsed field to fixed registry schema token.
effect(mmap) fn drc_schema_field(st:int,i:int,k:int)->int=
  let q=drc_lit(st,k) in drc_eq(drc_fp(st,i),drc_fl(st,i),q,buf_u64(q,120));
/// Exact canonical CAS key, not a dereferenced path or command.
effect(mmap) fn drc_cas(st:int,p:int,n:int)->int=
  let q=drc_lit(st,5) in let k=buf_u64(q,120) in n>k&&n<=1024&&drc_eq(p,k,q,k)==1&&iterate(drc_path_step,n+1,0,p,n)>=0?1:0;
/// Clear one exact map cell on reentry or failed parse.
effect(mmap) fn drc_clear_map(a:int,i:int,st:int,k:int)->int=a+(buf_set_u64(drc_map(st,k,i),0,0)&0);
/// Reset only the selected registry kind, preserving other maps and consumer state.
effect(mmap) fn drc_reset(st:int,k:int)->int=
  let w=drc_s(st,k,0) in iterate(drc_clear_map,8192+(w&0),0,st,k);
/// Zero consumer metadata slots of each newly stored row; no stale reentry state.
effect(mmap) fn drc_clear_row(r:int)->int=
  (buf_set_u64(r,32,0)+buf_set_u64(r,40,0)+buf_set_u64(r,48,0)+buf_set_u64(r,56,0)+
   buf_set_u64(r,128,0)+buf_set_u64(r,136,0)+buf_set_u64(r,144,0)+buf_set_u64(r,152,0))&0;
/// Store schema-valid exact registry row; aliases have fixed four-field identity records.
effect(mmap) fn drc_store(st:int,p:int,n:int,k:int)->int=
  let nf=drc_split(st,p,n-1) in let key=drc_fp(st,0) in let len=drc_fl(st,0) in
  nf<4||(k==2&&nf!=4)||drc_g(st,k)>=4096?10:
  (k==0?drc_cas(st,key,len):drc_id_valid(key,len))!=1?10:
  k==2&&(drc_hex(drc_fp(st,1),drc_fl(st,1),40)!=1||drc_hex(drc_fp(st,2),drc_fl(st,2),64)!=1||drc_hex(drc_fp(st,3),drc_fl(st,3),64)!=1)?10:
  k!=2&&((drc_schema_field(st,1,3)!=1&&drc_schema_field(st,1,4)!=1)||drc_rc_valid(drc_fp(st,2),drc_fl(st,2))!=1)?10:
  let slot=drc_probe(st,k,key,len) in slot<0?10:buf_u64(drc_map(st,k,slot),0)!=0?11:
  let i=drc_g(st,k) in let r=drc_row(st,k,i) in let zero=drc_clear_row(r) in
  (buf_set_u64(r+(zero&0),0,key)+buf_set_u64(r,8,len)+buf_set_u64(r,16,p)+buf_set_u64(r,24,n)+drc_sha(st,p,n,r+64)+
   buf_set_u64(drc_map(st,k,slot),0,i+1)+drc_s(st,k,i+1))&0;
/// Scan only printable ASCII/tab data and exact LF records.
effect(mmap) fn drc_line_step(a:int,i:int,st:int,p:int,k:int)->int=
  a<0?a:let c=buf_byte(p,i) in c==10?(let rc=drc_store(st,p+a,i-a+1,k) in rc==0?i+1:0-rc):
  c==9||(c>=32&&c<=126)?a:0-10;
/// Parse exact selected registry buffer; failure leaves no accepted rows for this kind.
effect(mmap) fn drc_parse(st:int,k:int,n:int)->int=
  k<0||k>2?10:
  let init=drc_schema(st) in let reset=drc_reset(st+(init&0),k) in
  let p=drc_input(st,k) in let q=drc_lit(st,k) in let h=buf_u64(q,120) in
  n<h||n>(k==2?2097152:8388608)||drc_eq(p+(reset&0),h,q,h)!=1||buf_byte(p,n-1)!=10?10:
  let a=iterate(drc_line_step,n-h,0,st,p+h,k) in
  let rc=a<0?0-a:a==n-h?0:10 in rc==0?0:rc+(drc_reset(st,k)&0);

// GSAR1 v1, 640 bytes: eight LE u64 header fields, nine lowercase SHA-256 fields.
// The trusted caller supplies a DISJOINT 416-byte observation record assembled
// from the exact staged plan/typed recipe and independently observed child
// results and bytes. This module cannot execute, certify recipes, or authorize
// a release. A successful comparison is one bound gate observation only.
// 1=DET2_ELF_NORMAL_RC, 2=DET2_COMPILE_ONLY, 3=DET2_ELF_STATIC_ARGV_NORMAL_RC,
// 4=DET2_ELF_STATIC_ARGV_EXACT_OUTPUT. Flags 1=pair,2=ELF,4=run,8=argv,16=output.

/// Require the full evidence profile, not a subset of its observed operations.
fn ar_profile_mask(p:int)->int=p==1?7:p==2?3:p==3?15:p==4?31:0;
/// Compare one exact observed byte; no string termination semantics.
effect(mmap) fn ar_eq_step(ok:int,i:int,a:int,b:int)->int=ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Compare one full word without reading beyond the declared complete word count.
effect(mmap) fn ar_eq_word_step(ok:int,i:int,a:int,b:int)->int=ok==1&&buf_u64(a,i*8)==buf_u64(b,i*8)?1:0;
/// Compare exact bounded words and remaining bytes, including output/zero size.
effect(mmap) fn ar_eq(a:int,b:int,n:int)->int=
  let w=n/8 in let ok=iterate(ar_eq_word_step,w,1,a,b) in
  ok!=1?0:iterate(ar_eq_step,n-w*8,1,a+w*8,b+w*8);
/// Validate lowercase ASCII hex; trusted identity spelling cannot be arbitrary.
effect(mmap) fn ar_hex_step(ok:int,i:int,p:int)->int=
  let c=buf_byte(p,i) in ok==1&&((c>=48&&c<=57)||(c>=97&&c<=102))?1:0;
/// Validate one fixed-size digest field.
effect(mmap) fn ar_hex(p:int)->int=iterate(ar_hex_step,64,1,p);
/// Verify one identity against the independently supplied binding.
effect(mmap) fn ar_id_step(ok:int,i:int,r:int,o:int)->int=
  ok==1&&ar_hex(o+160+i*64)==1&&ar_eq(r+64+i*64,o+160+i*64,64)==1?1:0;
/// Recompute one digest from actual observed bytes, using independent SHA state.
effect(mmap) fn ar_hash_match(c:int,p:int,n:int,d:int)->int=
  let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in let f=s256_final_hex(c+(b&0)) in
  ar_eq(c+240+(f&0),d,64);
/// Require exact normal status, bound ordinal, version and full typed profile.
effect(mmap) fn ar_header(r:int,o:int)->int=
  let p=buf_u64(o,0) in let i=buf_u64(o,8) in let want=buf_u64(o,16) in
  let got=buf_u64(o,24) in let w=buf_u64(o,32) in let mask=ar_profile_mask(p) in
  mask==0||i<0||i>=4096||want<0||want>255||got!=want||w!=1||
  (p==2&&want!=0)||buf_u64(o,40)!=mask||buf_u64(o,112)!=1||buf_u64(o,152)!=0?0:
  buf_u64(r,0)==211833410375&&buf_u64(r,8)==1&&buf_u64(r,16)==p&&buf_u64(r,24)==i&&
  buf_u64(r,32)==want&&buf_u64(r,40)==got&&buf_u64(r,48)==w&&buf_u64(r,56)==mask?1:0;
/// Check bounded observation lengths before accessing bytes.
effect(mmap) fn ar_extent(o:int)->int=
  let a=buf_u64(o,48) in let b=buf_u64(o,56) in let d=buf_u64(o,64) in
  let t=buf_u64(o,72) in let want=buf_u64(o,120) in let got=buf_u64(o,128) in
  a<=0||a>4194304||b!=a||d!=a||t<0||t>4194304||got<0||got>1048576||
  buf_u64(o,80)<=0||buf_u64(o,88)<=0||buf_u64(o,96)<=0||(t>0&&buf_u64(o,104)<=0)||
  (got>0&&buf_u64(o,144)<=0)?0:
  buf_u64(o,0)==4 ? (want==got&&want>=0&&(want==0||buf_u64(o,136)>0)?1:0) : want==0?1:0;
/// Exact build-pair and unchanged-artifact equality, plus exact-output profile.
effect(mmap) fn ar_bytes(o:int)->int=
  let a=buf_u64(o,80) in let b=buf_u64(o,88) in let c=buf_u64(o,96) in let n=buf_u64(o,48) in
  ar_eq(a,b,n)!=1||ar_eq(a,c,n)!=1?0:
  buf_u64(o,0)==4?ar_eq(buf_u64(o,136),buf_u64(o,144),buf_u64(o,120)):1;
/// Compare five independently hashed artifact/transcript/output observations.
effect(mmap) fn ar_hashes(r:int,o:int,c:int)->int=
  ar_hash_match(c,buf_u64(o,80),buf_u64(o,48),r+320)!=1?0:
  ar_hash_match(c,buf_u64(o,88),buf_u64(o,56),r+384)!=1?0:
  ar_hash_match(c,buf_u64(o,96),buf_u64(o,64),r+448)!=1?0:
  ar_hash_match(c,buf_u64(o,104),buf_u64(o,72),r+512)!=1?0:
  ar_hash_match(c,buf_u64(o,144),buf_u64(o,128),r+576);
/// Return 1 for one bound observation, never for plan shape or release readiness.
/// r and o are distinct caller-owned bounded buffers, c is 1024 writable bytes.
effect(mmap) fn ar_check(r:int,n:int,o:int,m:int,c:int)->int=
  n!=640||m!=416||r<=0||o<=0||c<=0||r==o?0:
  ar_header(r,o)!=1||ar_extent(o)!=1?0:
  iterate(ar_id_step,4,1,r,o)!=1||ar_bytes(o)!=1?0:
  ar_hashes(r,o,c);
