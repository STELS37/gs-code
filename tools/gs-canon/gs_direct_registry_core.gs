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

// Typed compiler argv lexical role grammar, first bounded increment.
// Bundle/producer heads are only token roles, not operand or invocation validation.
// Pure-GS zero-libc zero-heap strict W^X implementation: zero recursion, iterate() nargs <= 6.
// Unknown tokens are classified explicitly (gdtac_role_unknown() == 0); command_execution=NONE.

/// Sequences an effect expression before returning v.
fn gdtac_sq(v:int, e:int) -> int = e >= 0 ? v : v;

/// Returns 0 confirming this shared grammar never permits command execution (command_execution=NONE).
fn gdtac_exec_permitted() -> int = 0;

/// Returns role code: explicit unknown token (0).
fn gdtac_role_unknown() -> int = 0;

/// Returns role code: @GS_SEED@ compiler tool head (1).
fn gdtac_role_tool_gs_seed() -> int = 1;

/// Returns role code: @cat bundle tool head (2).
fn gdtac_role_tool_cat() -> int = 2;

/// Returns role code: .gs-cache/cas/gs_strip_surface.elf tool head (3).
fn gdtac_role_tool_strip_surface() -> int = 3;

/// Returns role code: @capture tool head (4).
fn gdtac_role_tool_capture() -> int = 4;

/// Returns role code: --det-compile mode flag (10).
fn gdtac_role_mode_det_compile() -> int = 10;

/// Returns role code: --bundle mode flag (11).
fn gdtac_role_mode_bundle() -> int = 11;

/// Returns role code: --dep option flag (20).
fn gdtac_role_flag_dep() -> int = 20;

/// Returns role code: --cli boolean flag (21).
fn gdtac_role_flag_cli() -> int = 21;

/// Returns role code: --regions option flag (22).
fn gdtac_role_flag_regions() -> int = 22;

/// Returns role code: --scalars option flag (23).
fn gdtac_role_flag_scalars() -> int = 23;

/// Returns role code: --scalar-result boolean flag (24).
fn gdtac_role_flag_scalar_result() -> int = 24;

/// Returns role code: --region-result boolean flag (25).
fn gdtac_role_flag_region_result() -> int = 25;

/// Returns role code: --ordinal option flag (26).
fn gdtac_role_flag_ordinal() -> int = 26;

/// Returns role code: --no-isolate boolean flag (27).
fn gdtac_role_flag_no_isolate() -> int = 27;

/// Returns role code: --geo option flag (28).
fn gdtac_role_flag_geo() -> int = 28;

/// Returns role code: --bool-mask option flag (29).
fn gdtac_role_flag_bool_mask() -> int = 29;

/// Returns role code: positional source input path after --det-compile (40).
fn gdtac_role_src_input() -> int = 40;

/// Returns role code: positional output ELF path after --det-compile src (41).
fn gdtac_role_elf_output() -> int = 41;

/// Returns role code: dependency input value following --dep (42).
fn gdtac_role_dep_input() -> int = 42;

/// Returns role code: integer value following --regions (43).
fn gdtac_role_val_regions() -> int = 43;

/// Returns role code: integer value following --scalars (44).
fn gdtac_role_val_scalars() -> int = 44;

/// Returns role code: integer value following --ordinal (45).
fn gdtac_role_val_ordinal() -> int = 45;

/// Returns role code: bounded decimal geometry following --geo (46).
fn gdtac_role_val_geo() -> int = 46;

/// Returns role code: bounded unsigned decimal following --bool-mask (47).
fn gdtac_role_val_bool_mask() -> int = 47;

/// Returns parser state: idle / ready for next flag or token (0).
fn gdtac_st_idle() -> int = 0;

/// Returns parser state: expecting --det-compile source input path (1).
fn gdtac_st_want_src() -> int = 1;

/// Returns parser state: expecting --det-compile output ELF path (2).
fn gdtac_st_want_out() -> int = 2;

/// Returns parser state: expecting --dep value (3).
fn gdtac_st_want_dep() -> int = 3;

/// Returns parser state: expecting --regions integer value (4).
fn gdtac_st_want_regions() -> int = 4;

/// Returns parser state: expecting --scalars integer value (5).
fn gdtac_st_want_scalars() -> int = 5;

/// Returns parser state: expecting --ordinal integer value (6).
fn gdtac_st_want_ordinal() -> int = 6;

/// Returns parser state: expecting --geo geometry value (7).
fn gdtac_st_want_geo() -> int = 7;

/// Returns parser state: expecting --bool-mask integer value (8).
fn gdtac_st_want_bool_mask() -> int = 8;

/// Reads a single unsigned byte at offset off from buffer b.
effect(mmap) fn gdtac_rb(b:int, off:int) -> int = buf_byte(b, off);

/// Writes the low 8 bits of val at offset off in buffer b and returns 0.
effect(mmap) fn gdtac_wb(b:int, off:int, val:int) -> int = gdtac_sq(0, buf_set_byte(b, off, val & 255));

/// Returns 1 if token b[off..off+len) matches 4 ASCII bytes (c0..c3) exactly.
effect(mmap) fn gdtac_eq4(b:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (gdtac_rb(b, off + 0) == c0 && gdtac_rb(b, off + 1) == c1 &&
   gdtac_rb(b, off + 2) == c2 && gdtac_rb(b, off + 3) == c3) ? 1 : 0;

/// Returns 1 if token b[off..off+len) matches 5 ASCII bytes (c0..c4) exactly.
effect(mmap) fn gdtac_eq5(b:int, off:int, c0:int, c1:int, c2:int) -> int =
  gdtac_rb(b, off + 0) == c0 && gdtac_rb(b, off + 1) == c1 && gdtac_rb(b, off + 2) == c2 ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "@GS_SEED@" (9 bytes).
effect(mmap) fn gdtac_is_gs_seed(b:int, off:int, len:int) -> int =
  len != 9 ? 0 :
  (gdtac_eq4(b, off, 64, 71, 83, 95) == 1 &&
   gdtac_eq4(b, off + 4, 83, 69, 69, 68) == 1 &&
   gdtac_rb(b, off + 8) == 64) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "@cat" (4 bytes).
effect(mmap) fn gdtac_is_cat(b:int, off:int, len:int) -> int =
  len != 4 ? 0 : gdtac_eq4(b, off, 64, 99, 97, 116);

/// Returns 1 if token b[off..off+len) equals "@capture" (8 bytes).
effect(mmap) fn gdtac_is_capture(b:int, off:int, len:int) -> int =
  len != 8 ? 0 :
  (gdtac_eq4(b, off, 64, 99, 97, 112) == 1 &&
   gdtac_eq4(b, off + 4, 116, 117, 114, 101) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--cli" (5 bytes).
effect(mmap) fn gdtac_is_cli(b:int, off:int, len:int) -> int =
  len != 5 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 99, 108) == 1 && gdtac_rb(b, off + 4) == 105) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--dep" (5 bytes).
effect(mmap) fn gdtac_is_dep(b:int, off:int, len:int) -> int =
  len != 5 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 100, 101) == 1 && gdtac_rb(b, off + 4) == 112) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--geo" (5 bytes).
effect(mmap) fn gdtac_is_geo(b:int, off:int, len:int) -> int =
  len != 5 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 103, 101) == 1 && gdtac_rb(b, off + 4) == 111) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--bundle" (8 bytes).
effect(mmap) fn gdtac_is_bundle(b:int, off:int, len:int) -> int =
  len != 8 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 98, 117) == 1 &&
   gdtac_eq4(b, off + 4, 110, 100, 108, 101) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--regions" (9 bytes).
effect(mmap) fn gdtac_is_regions(b:int, off:int, len:int) -> int =
  len != 9 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 114, 101) == 1 &&
   gdtac_eq4(b, off + 4, 103, 105, 111, 110) == 1 &&
   gdtac_rb(b, off + 8) == 115) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--scalars" (9 bytes).
effect(mmap) fn gdtac_is_scalars(b:int, off:int, len:int) -> int =
  len != 9 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 115, 99) == 1 &&
   gdtac_eq4(b, off + 4, 97, 108, 97, 114) == 1 &&
   gdtac_rb(b, off + 8) == 115) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--ordinal" (9 bytes).
effect(mmap) fn gdtac_is_ordinal(b:int, off:int, len:int) -> int =
  len != 9 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 111, 114) == 1 &&
   gdtac_eq4(b, off + 4, 100, 105, 110, 97) == 1 &&
   gdtac_rb(b, off + 8) == 108) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--bool-mask" (11 bytes).
effect(mmap) fn gdtac_is_bool_mask(b:int, off:int, len:int) -> int =
  len != 11 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 98, 111) == 1 &&
   gdtac_eq4(b, off + 4, 111, 108, 45, 109) == 1 &&
   gdtac_eq5(b, off + 8, 97, 115, 107) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--no-isolate" (12 bytes).
effect(mmap) fn gdtac_is_no_isolate(b:int, off:int, len:int) -> int =
  len != 12 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 110, 111) == 1 &&
   gdtac_eq4(b, off + 4, 45, 105, 115, 111) == 1 &&
   gdtac_eq4(b, off + 8, 108, 97, 116, 101) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--det-compile" (13 bytes).
effect(mmap) fn gdtac_is_det_compile(b:int, off:int, len:int) -> int =
  len != 13 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 100, 101) == 1 &&
   gdtac_eq4(b, off + 4, 116, 45, 99, 111) == 1 &&
   gdtac_eq4(b, off + 8, 109, 112, 105, 108) == 1 &&
   gdtac_rb(b, off + 12) == 101) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--scalar-result" (15 bytes).
effect(mmap) fn gdtac_is_scalar_result(b:int, off:int, len:int) -> int =
  len != 15 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 115, 99) == 1 &&
   gdtac_eq4(b, off + 4, 97, 108, 97, 114) == 1 &&
   gdtac_eq4(b, off + 8, 45, 114, 101, 115) == 1 &&
   gdtac_eq5(b, off + 12, 117, 108, 116) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals "--region-result" (15 bytes).
effect(mmap) fn gdtac_is_region_result(b:int, off:int, len:int) -> int =
  len != 15 ? 0 :
  (gdtac_eq4(b, off, 45, 45, 114, 101) == 1 &&
   gdtac_eq4(b, off + 4, 103, 105, 111, 110) == 1 &&
   gdtac_eq4(b, off + 8, 45, 114, 101, 115) == 1 &&
   gdtac_eq5(b, off + 12, 117, 108, 116) == 1) ? 1 : 0;

/// Returns 1 if token b[off..off+len) equals ".gs-cache/cas/gs_strip_surface.elf" (34 bytes).
effect(mmap) fn gdtac_is_strip_surface(b:int, off:int, len:int) -> int =
  len != 34 ? 0 :
  (gdtac_eq4(b, off, 46, 103, 115, 45) == 1 &&
   gdtac_eq4(b, off + 4, 99, 97, 99, 104) == 1 &&
   gdtac_eq4(b, off + 8, 101, 47, 99, 97) == 1 &&
   gdtac_eq4(b, off + 12, 115, 47, 103, 115) == 1 &&
   gdtac_eq4(b, off + 16, 95, 115, 116, 114) == 1 &&
   gdtac_eq4(b, off + 20, 105, 112, 95, 115) == 1 &&
   gdtac_eq4(b, off + 24, 117, 114, 102, 97) == 1 &&
   gdtac_eq4(b, off + 28, 99, 101, 46, 101) == 1 &&
   gdtac_rb(b, off + 32) == 108 &&
   gdtac_rb(b, off + 33) == 102) ? 1 : 0;

/// Check token bounds without signed addition overflow.
fn gdtac_bounds(off:int, len:int, cap:int) -> int =
  off >= 0 && len > 0 && cap >= 0 && off <= cap && len <= cap-off ? 1 : 0;

/// Validate one byte/segment of a canonical relative path; accumulator is segment start.
effect(mmap) fn gdtac_path_step(start:int,i:int,b:int,off:int,len:int) -> int =
  start < 0 ? -1 :
  let c = i == len ? 47 : gdtac_rb(b,off+i) in
  c == 47 ?
    let n = i-start in
    (n <= 0 || (n==1 && gdtac_rb(b,off+start)==46) ||
     (n==2 && gdtac_rb(b,off+start)==46 && gdtac_rb(b,off+start+1)==46)) ? -1 : i+1
  : ((c>=48&&c<=57)||(c>=65&&c<=90)||(c>=97&&c<=122)||c==95||c==45||c==46) ? start : -1;

/// Accept relative lexical path candidates, excluding empty/dot segments.
effect(mmap) fn gdtac_path_ok(b:int,off:int,len:int) -> int =
  len>511 || gdtac_rb(b,off)==45 ? 0 :
  iterate(gdtac_path_step,len+1,0,b,off,len)==len+1 ? 1 : 0;

/// Check an unsigned decimal literal byte.
effect(mmap) fn gdtac_digit_step(ok:int,i:int,b:int,off:int) -> int =
  let c=gdtac_rb(b,off+i) in ok==1 && c>=48 && c<=57 ? 1 : 0;

/// Bounded unsigned decimal syntax, not compiler range semantics.
effect(mmap) fn gdtac_unsigned_ok(b:int,off:int,len:int) -> int =
  len>18 ? 0 : iterate(gdtac_digit_step,len,1,b,off);

/// Ordinal lexical values: nonnegative decimal or the observed sentinel -1.
effect(mmap) fn gdtac_ordinal_ok(b:int,off:int,len:int) -> int =
  len==2 && gdtac_rb(b,off)==45 && gdtac_rb(b,off+1)==49 ? 1 :
  gdtac_unsigned_ok(b,off,len);

/// Geometry state tracks completed parts and digits in current part; fail closed.
effect(mmap) fn gdtac_geo_step(a:int,i:int,b:int,off:int) -> int =
  a<0 ? -1 :
  let c=gdtac_rb(b,off+i) in
  let part=a/16 in let digits=a%16 in
  c>=48&&c<=57 ? (digits<12 ? a+1 : -1) :
  c==44 && digits>0 && part<7 ? (part+1)*16 : -1;

/// Geometry accepts 1..8 comma-separated decimal fields of 1..12 digits.
effect(mmap) fn gdtac_geo_ok(b:int,off:int,len:int) -> int =
  len>103 ? 0 :
  let a=iterate(gdtac_geo_step,len,0,b,off) in
  a>0 && a%16>0 ? 1 : 0;

/// Classifies a standalone tool-head or flag token at b[off..off+len); returns gdtac_role_unknown() (0) if unrecognized.
effect(mmap) fn gdtac_classify_tok(b:int, off:int, len:int, cap:int) -> int =
  gdtac_bounds(off, len, cap) != 1 ? 0 :
  gdtac_is_gs_seed(b, off, len) == 1 ? 1 :
  gdtac_is_cat(b, off, len) == 1 ? 2 :
  gdtac_is_strip_surface(b, off, len) == 1 ? 3 :
  gdtac_is_capture(b, off, len) == 1 ? 4 :
  gdtac_is_det_compile(b, off, len) == 1 ? 10 :
  gdtac_is_bundle(b, off, len) == 1 ? 11 :
  gdtac_is_dep(b, off, len) == 1 ? 20 :
  gdtac_is_cli(b, off, len) == 1 ? 21 :
  gdtac_is_regions(b, off, len) == 1 ? 22 :
  gdtac_is_scalars(b, off, len) == 1 ? 23 :
  gdtac_is_scalar_result(b, off, len) == 1 ? 24 :
  gdtac_is_region_result(b, off, len) == 1 ? 25 :
  gdtac_is_ordinal(b, off, len) == 1 ? 26 :
  gdtac_is_no_isolate(b, off, len) == 1 ? 27 :
  gdtac_is_geo(b, off, len) == 1 ? 28 :
  gdtac_is_bool_mask(b, off, len) == 1 ? 29 : 0;

/// Returns the role expected when parser state st is waiting for a positional/value argument.
fn gdtac_state_role(st:int) -> int =
  st == 1 ? 40 :
  st == 2 ? 41 :
  st == 3 ? 42 :
  st == 4 ? 43 :
  st == 5 ? 44 :
  st == 6 ? 45 :
  st == 7 ? 46 :
  st == 8 ? 47 : 0;

/// Returns the next parser state after observing role code r in state st.
fn gdtac_next_state(st:int, r:int) -> int =
  st<0 || st>8 || r<=0 ? -1 :
  st>0 ? (r!=gdtac_state_role(st) ? -1 : st==1 ? 2 : 0) :
  r == 10 ? 1 :
  r == 20 ? 3 :
  r == 22 ? 4 :
  r == 23 ? 5 :
  r == 26 ? 6 :
  r == 28 ? 7 :
  r == 29 ? 8 :
  (r>=1&&r<=4)||r==11||r==21||r==24||r==25||r==27 ? 0 : -1;

/// Classifies token at b[off..off+len) under parser state st; returns role code (explicit 0 if unknown).
effect(mmap) fn gdtac_step_role(b:int, off:int, len:int, cap:int, st:int) -> int =
  gdtac_bounds(off,len,cap)!=1 || st<0 || st>8 ? 0 :
  st==0 ? gdtac_classify_tok(b,off,len,cap) :
  let valid = st<=3 ? gdtac_path_ok(b,off,len) :
    st==4||st==5||st==8 ? gdtac_unsigned_ok(b,off,len) :
    st==6 ? gdtac_ordinal_ok(b,off,len) : gdtac_geo_ok(b,off,len) in
  valid==1 ? gdtac_state_role(st) : 0;

/// Checks caller-supplied consumer limit (max_toks >= count >= 0); returns 0 if within limit or -1 if exceeded.
fn gdtac_check_limit(count:int, max_toks:int) -> int =
  (count < 0 || max_toks < 0 || count > max_toks) ? -1 : 0;

/// Decode only an independently observed final Linux wait status; categories 0 invalid, 1 normal, 2 signaled, 6 non-final.
fn ar_wait_terminal_kind(raw:int)->int=
  raw<0||raw>65535?0:
  let low=raw%256 in let high=raw/256 in
  low==0?1:high==0&&((low>=1&&low<=64)||(low>=129&&low<=192))?2:
  ((low==127&&high>=1&&high<=64)||raw==65535)?6:0;
/// Classify a complete independent launch/wait/capture observation. No process action or authorization.
fn ar_wait_observed_kind(launch:int,event:int,raw:int,capture:int)->int=
  launch<0||launch>2||event<1||event>4||(capture!=0&&capture!=1)?0:
  let kind=event==1?ar_wait_terminal_kind(raw):raw==-1?6:0 in
  kind==0?0:launch==2?3:launch==0?6:event==2?5:event==3?4:event==4?6:
  kind==1&&capture==0?6:kind;
/// Require normal completion and exact expected RC, not signal, launch error, timeout, or shape.
fn ar_wait_match_normal(launch:int,event:int,raw:int,capture:int,want:int)->int=
  want<0||want>255||ar_wait_observed_kind(launch,event,raw,capture)!=1?0:
  raw/256==want?1:0;

/// Copy an exact observed byte to the caller-owned private receipt buffer.
effect(mmap) fn ar_copy_byte(a:int,i:int,d:int,p:int)->int=a+(buf_set_byte(d,i,buf_byte(p,i))&0);
/// Compute SHA256 of an exact bounded observation into a disjoint output.
effect(mmap) fn ar_write_sha(c:int,p:int,n:int,d:int)->int=
  let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in let f=s256_final_hex(c+(b&0)) in
  iterate(ar_copy_byte,64+(f&0),0,d,c+240);
/// Require complete canonical independently observed execution header before issuance.
effect(mmap) fn ar_observed_header_ok(o:int)->int=
  let p=buf_u64(o,0) in let i=buf_u64(o,8) in let w=buf_u64(o,16) in let g=buf_u64(o,24) in
  let mask=ar_profile_mask(p) in
  mask==0||i<0||i>=4096||w<0||w>255||g!=w||buf_u64(o,32)!=1||(p==2&&w!=0)||
  buf_u64(o,40)!=mask||buf_u64(o,112)!=1||buf_u64(o,152)!=0?0:1;
/// Check exact independently supplied lowercase identity spelling.
effect(mmap) fn ar_issue_id_step(ok:int,i:int,o:int)->int=ok==1&&ar_hex(o+160+i*64)==1?1:0;
/// Construct one receipt from independently supplied observations only; never a release decision.
/// Caller owns disjoint receipt/observation/hash buffers of exact declared extents.
effect(mmap) fn ar_issue(r:int,n:int,o:int,m:int,c:int)->int=
  n!=640||m!=416||r<=0||o<=0||c<=0||r==o||r==c||o==c?0:
  ar_observed_header_ok(o)!=1||ar_extent(o)!=1||iterate(ar_issue_id_step,4,1,o)!=1||ar_bytes(o)!=1?0:
  let a=buf_set_u64(r,0,211833410375)+buf_set_u64(r,8,1)+buf_set_u64(r,16,buf_u64(o,0))+
    buf_set_u64(r,24,buf_u64(o,8))+buf_set_u64(r,32,buf_u64(o,16))+buf_set_u64(r,40,buf_u64(o,24))+
    buf_set_u64(r,48,buf_u64(o,32))+buf_set_u64(r,56,buf_u64(o,40)) in
  let b=iterate(ar_copy_byte,256+(a&0),0,r+64,o+160) in
  let d=ar_write_sha(c+(b&0),buf_u64(o,80),buf_u64(o,48),r+320) in
  let e=ar_write_sha(c+(d&0),buf_u64(o,88),buf_u64(o,56),r+384) in
  let f=ar_write_sha(c+(e&0),buf_u64(o,96),buf_u64(o,64),r+448) in
  let h=ar_write_sha(c+(f&0),buf_u64(o,104),buf_u64(o,72),r+512) in
  let j=ar_write_sha(c+(h&0),buf_u64(o,144),buf_u64(o,128),r+576) in
  ar_check(r+(j&0),640,o,416,c);


// Narrow reviewed fixed proof recipe authority. No command execution here.
// Caller must supply COMPLETE actually observed successful native planner and
// staged binder stdout, exact observed current catalog/registry/seed bytes,
// and separately recheck staged snapshot before/after the real observer.
// Serialized fields alone cannot attest that the planner/binder executed.
// Private st workspace >= 8192, h SHA scratch >=1024, out264, x144 distinct.

/// Isolated bounded literal storage for the fixed native context binder.
fn ar_ctx_lit(st:int,k:int)->int=st+k*128;
/// Materialize exact read-only planner, binder, and fixed reviewed recipe tokens.
/// Materialize one bounded literal block for the reviewed context.
effect(mmap) fn ar_ctx_lit_block0(st:int)->int=(buf_set_u64(ar_ctx_lit(st,0),0,5062432190283862855)+
  buf_set_u64(ar_ctx_lit(st,0),8,5791422710378874182)+
  buf_set_u64(ar_ctx_lit(st,0),16,7306087009985904972)+
  buf_set_u64(ar_ctx_lit(st,0),24,5642833604875997757)+
  buf_set_u64(ar_ctx_lit(st,0),32,8458716092899023180)+
  buf_set_u64(ar_ctx_lit(st,0),40,7309940536736245108)+
  buf_set_u64(ar_ctx_lit(st,0),48,7310010034507834732)+
  buf_set_u64(ar_ctx_lit(st,0),56,11202306073697)+
  buf_set_u64(ar_ctx_lit(st,0),120,62)+
  buf_set_u64(ar_ctx_lit(st,1),0,668590258619957571)+
  buf_set_u64(ar_ctx_lit(st,1),120,8)+
  buf_set_u64(ar_ctx_lit(st,2),0,39800096083)+
  buf_set_u64(ar_ctx_lit(st,2),120,5)+
  buf_set_u64(ar_ctx_lit(st,3),0,4995159683649590594)+
  buf_set_u64(ar_ctx_lit(st,3),8,2631484927330631)+
  buf_set_u64(ar_ctx_lit(st,3),120,15)+
  buf_set_u64(ar_ctx_lit(st,4),0,5135601519189907525)+
  buf_set_u64(ar_ctx_lit(st,4),8,10279237997385)+
  buf_set_u64(ar_ctx_lit(st,4),120,14)+
  buf_set_u64(ar_ctx_lit(st,5),0,667734817315571779)+
  buf_set_u64(ar_ctx_lit(st,5),120,8)+
  buf_set_u64(ar_ctx_lit(st,6),0,6076305056395645767)+
  buf_set_u64(ar_ctx_lit(st,6),8,4991194960549463873)+
  buf_set_u64(ar_ctx_lit(st,6),16,4706329064477643854)+
  buf_set_u64(ar_ctx_lit(st,6),24,8318255638759101267))&0;
/// Materialize one bounded literal block for the reviewed context.
effect(mmap) fn ar_ctx_lit_block1(st:int)->int=(buf_set_u64(ar_ctx_lit(st,6),32,4991200363503972200)+
  buf_set_u64(ar_ctx_lit(st,6),40,6220110259249176408)+
  buf_set_u64(ar_ctx_lit(st,6),48,5207098233618121797)+
  buf_set_u64(ar_ctx_lit(st,6),56,7310021098310300192)+
  buf_set_u64(ar_ctx_lit(st,6),64,4427997707695578980)+
  buf_set_u64(ar_ctx_lit(st,6),120,72)+
  buf_set_u64(ar_ctx_lit(st,7),0,7310597164893758752)+
  buf_set_u64(ar_ctx_lit(st,7),8,7308327836156181860)+
  buf_set_u64(ar_ctx_lit(st,7),16,7233174018434888545)+
  buf_set_u64(ar_ctx_lit(st,7),24,170933625)+
  buf_set_u64(ar_ctx_lit(st,7),120,28)+
  buf_set_u64(ar_ctx_lit(st,8),0,5211614026521661001)+
  buf_set_u64(ar_ctx_lit(st,8),8,39564161601)+
  buf_set_u64(ar_ctx_lit(st,8),120,13)+
  buf_set_u64(ar_ctx_lit(st,9),0,4705521936824882259)+
  buf_set_u64(ar_ctx_lit(st,9),8,6007613144556783950)+
  buf_set_u64(ar_ctx_lit(st,9),16,10128425369928)+
  buf_set_u64(ar_ctx_lit(st,9),120,22)+
  buf_set_u64(ar_ctx_lit(st,10),0,4704101479588383824)+
  buf_set_u64(ar_ctx_lit(st,10),8,154547506)+
  buf_set_u64(ar_ctx_lit(st,10),120,12)+
  buf_set_u64(ar_ctx_lit(st,11),0,4782616393629652051)+
  buf_set_u64(ar_ctx_lit(st,11),8,4704101479672336204)+
  buf_set_u64(ar_ctx_lit(st,11),16,154547506)+
  buf_set_u64(ar_ctx_lit(st,11),120,20))&0;
/// Materialize one bounded literal block for the reviewed context.
effect(mmap) fn ar_ctx_lit_block2(st:int)->int=(buf_set_u64(ar_ctx_lit(st,12),0,4995159683683929922)+
  buf_set_u64(ar_ctx_lit(st,12),8,5211614009526666563)+
  buf_set_u64(ar_ctx_lit(st,12),16,39564161601)+
  buf_set_u64(ar_ctx_lit(st,12),120,21)+
  buf_set_u64(ar_ctx_lit(st,13),0,4992030542395298631)+
  buf_set_u64(ar_ctx_lit(st,13),8,5283934322217803588)+
  buf_set_u64(ar_ctx_lit(st,13),16,11207018764628)+
  buf_set_u64(ar_ctx_lit(st,13),120,22)+
  buf_set_u64(ar_ctx_lit(st,14),0,39817855303)+
  buf_set_u64(ar_ctx_lit(st,14),120,5)+
  buf_set_u64(ar_ctx_lit(st,15),0,8315179870176166215)+
  buf_set_u64(ar_ctx_lit(st,15),8,3775550724821233012)+
  buf_set_u64(ar_ctx_lit(st,15),16,8028075772679122221)+
  buf_set_u64(ar_ctx_lit(st,15),24,8243116113667435886)+
  buf_set_u64(ar_ctx_lit(st,15),32,9)+
  buf_set_u64(ar_ctx_lit(st,15),120,33)+
  buf_set_u64(ar_ctx_lit(st,16),0,7018983359786476916)+
  buf_set_u64(ar_ctx_lit(st,16),8,7022366830747739507)+
  buf_set_u64(ar_ctx_lit(st,16),16,7959393455899109748)+
  buf_set_u64(ar_ctx_lit(st,16),24,7497070)+
  buf_set_u64(ar_ctx_lit(st,16),120,27)+
  buf_set_u64(ar_ctx_lit(st,17),0,7521962881231054638)+
  buf_set_u64(ar_ctx_lit(st,17),8,8315667409564544869)+
  buf_set_u64(ar_ctx_lit(st,17),16,6879642508861994591)+
  buf_set_u64(ar_ctx_lit(st,17),24,7881075483253762160))&0;
/// Materialize one bounded literal block for the reviewed context.
effect(mmap) fn ar_ctx_lit_block3(st:int)->int=(buf_set_u64(ar_ctx_lit(st,17),32,6876556179756119157)+
  buf_set_u64(ar_ctx_lit(st,17),40,7290890626729407858)+
  buf_set_u64(ar_ctx_lit(st,17),48,26220)+
  buf_set_u64(ar_ctx_lit(st,17),120,50)+
  buf_set_u64(ar_ctx_lit(st,18),0,5928237201191552338)+
  buf_set_u64(ar_ctx_lit(st,18),8,5928218488221942853)+
  buf_set_u64(ar_ctx_lit(st,18),16,4830467139704342868)+
  buf_set_u64(ar_ctx_lit(st,18),24,668032776344194383)+
  buf_set_u64(ar_ctx_lit(st,18),120,32)+
  buf_set_u64(ar_ctx_lit(st,19),0,92647902562628)+
  buf_set_u64(ar_ctx_lit(st,19),120,6)+
  buf_set_u64(ar_ctx_lit(st,20),0,4995147653480664900)+
  buf_set_u64(ar_ctx_lit(st,20),8,19777)+
  buf_set_u64(ar_ctx_lit(st,20),120,10)+
  buf_set_u64(ar_ctx_lit(st,21),0,5284219095964013136)+
  buf_set_u64(ar_ctx_lit(st,21),8,1163151699)+
  buf_set_u64(ar_ctx_lit(st,21),120,12)+
  buf_set_u64(ar_ctx_lit(st,22),0,5062432190283862855)+
  buf_set_u64(ar_ctx_lit(st,22),8,5791422710378874182)+
  buf_set_u64(ar_ctx_lit(st,22),16,2325069367488692556)+
  buf_set_u64(ar_ctx_lit(st,22),24,7234316346692756851)+
  buf_set_u64(ar_ctx_lit(st,22),32,61)+
  buf_set_u64(ar_ctx_lit(st,22),120,33))&0;
/// Materialize all bounded context literal blocks.
effect(mmap) fn ar_ctx_literals(st:int)->int=(ar_ctx_lit_block0(st)+ar_ctx_lit_block1(st)+ar_ctx_lit_block2(st)+ar_ctx_lit_block3(st))&0;
/// Immutable 448-byte reviewed GSCERT1 descriptor for the exact proof recipe.
effect(mmap) fn ar_proof_cert_v1(p:int)->int=(buf_set_u64(p,0,13884986184913735)+
  buf_set_u64(p,8,1)+
  buf_set_u64(p,16,4)+
  buf_set_u64(p,24,0)+
  buf_set_u64(p,32,33)+
  buf_set_u64(p,40,0)+
  buf_set_u64(p,48,2)+
  buf_set_u64(p,56,2)+
  buf_set_u64(p,64,4134976492388181606)+
  buf_set_u64(p,72,7363497765083558448)+
  buf_set_u64(p,80,7306301183930557497)+
  buf_set_u64(p,88,7075491882611257904)+
  buf_set_u64(p,96,3631699226208187233)+
  buf_set_u64(p,104,3919310770573359202)+
  buf_set_u64(p,112,7161959694078654513)+
  buf_set_u64(p,120,3486121880105202486)+
  buf_set_u64(p,128,3690810267642717282)+
  buf_set_u64(p,136,7147606664205973301)+
  buf_set_u64(p,144,3545287511308854067)+
  buf_set_u64(p,152,7365976047985373797)+
  buf_set_u64(p,160,7377240565365224497)+
  buf_set_u64(p,168,3847872008257888817)+
  buf_set_u64(p,176,7018068590790325301)+
  buf_set_u64(p,184,7377519849827873080)+
  buf_set_u64(p,192,7075777580349416290)+
  buf_set_u64(p,200,7364572190629639478)+
  buf_set_u64(p,208,7076615587823564641)+
  buf_set_u64(p,216,3703706234071311718)+
  buf_set_u64(p,224,7305232651150309729)+
  buf_set_u64(p,232,3846975902033851193)+
  buf_set_u64(p,240,7149573677639819873)+
  buf_set_u64(p,248,7377290245926105700)+
  buf_set_u64(p,256,3486177963855143782)+
  buf_set_u64(p,264,4135206281742476387)+
  buf_set_u64(p,272,3544675286001201206)+
  buf_set_u64(p,280,3486404467458912611)+
  buf_set_u64(p,288,3919311681106425186)+
  buf_set_u64(p,296,7076110925676373561)+
  buf_set_u64(p,304,3762864374167254113)+
  buf_set_u64(p,312,3487532343117309540)+
  buf_set_u64(p,320,4049072753471469875)+
  buf_set_u64(p,328,7292512200036868964)+
  buf_set_u64(p,336,3703477557144138295)+
  buf_set_u64(p,344,4135484453791360609)+
  buf_set_u64(p,352,3545850663092707641)+
  buf_set_u64(p,360,3473455527628125236)+
  buf_set_u64(p,368,4048793666493768755)+
  buf_set_u64(p,376,7365694607351428452)+
  buf_set_u64(p,384,3617574001303499621)+
  buf_set_u64(p,392,3760896227603265593)+
  buf_set_u64(p,400,4063148903160504633)+
  buf_set_u64(p,408,3761131733592193337)+
  buf_set_u64(p,416,3775477963728959282)+
  buf_set_u64(p,424,7148394830097888310)+
  buf_set_u64(p,432,7075499407444620385)+
  buf_set_u64(p,440,3834032652176144439))&0;
/// Match an exact declared literal slice, not a substring.
effect(mmap) fn ar_ctx_eq(st:int,k:int,p:int,n:int)->int=
  let q=ar_ctx_lit(st,k) in n==buf_u64(q,120)?ar_eq(p,q,n):0;
/// Return lowercase digest pointer only at an exact field prefix and LF boundary.
effect(mmap) fn ar_ctx_digest_ptr(p:int,n:int,off:int,st:int,k:int)->int=
  let q=ar_ctx_lit(st,k) in let l=buf_u64(q,120) in
  p<=0||off<0||off+l+65>n||ar_eq(p+off,q,l)!=1||buf_byte(p,off+l+64)!=10?0:
  ar_hex(p+off+l)==1?p+off+l:0;
/// Cross-bind the real plan's native global digests to the observed exact input bytes.
effect(mmap) fn ar_ctx_plan_globals(x:int,st:int,h:int)->int=
  let p=buf_u64(x,0) in let n=buf_u64(x,8) in
  n<437||ar_ctx_eq(st,0,p,62)!=1?0:
  let ca=ar_ctx_digest_ptr(p,n,62,st,1) in let se=ar_ctx_digest_ptr(p,n,135,st,2) in
  let bu=ar_ctx_digest_ptr(p,n,205,st,3) in let ex=ar_ctx_digest_ptr(p,n,285,st,4) in
  let ch=ar_ctx_digest_ptr(p,n,364,st,5) in
  ca<=0||se<=0||bu<=0||ex<=0||ch<=0?0:
  ar_hash_match(h,buf_u64(x,32),buf_u64(x,40),ca)!=1?0:
  ar_hash_match(h,buf_u64(x,80),buf_u64(x,88),se)!=1?0:
  ar_hash_match(h,buf_u64(x,48),buf_u64(x,56),bu)!=1?0:
  ar_hash_match(h,buf_u64(x,64),buf_u64(x,72),ex);
/// Verify the bound receipt's exact PLAN hash and native bound digest composition.
effect(mmap) fn ar_ctx_bound(x:int,st:int,h:int)->int=
  let p=buf_u64(x,16) in let n=buf_u64(x,24) in let head=n-413 in
  head<=100||ar_ctx_eq(st,6,p,72)!=1||ar_ctx_eq(st,7,p+head-28,28)!=1?0:
  let a=ar_ctx_digest_ptr(p,n,head,st,8) in let b=ar_ctx_digest_ptr(p,n,head+78,st,9) in
  let c=ar_ctx_digest_ptr(p,n,head+165,st,10) in let d=ar_ctx_digest_ptr(p,n,head+242,st,11) in
  let e=ar_ctx_digest_ptr(p,n,head+327,st,12) in
  a<=0||b<=0||c<=0||d<=0||e<=0||ar_hash_match(h,buf_u64(x,0),buf_u64(x,8),c)!=1?0:
  let q=s256_init(h) in let w=s256_update(h+(q&0),ar_ctx_lit(st,13),22) in
  let i=s256_update(h+(w&0),a,64) in let j=s256_update(h+(i&0),b,64) in
  let k=s256_update(h+(j&0),c,64) in let l=s256_update(h+(k&0),d,64) in let f=s256_final_hex(h+(l&0)) in
  ar_eq(h+240+(f&0),e,64)==1?e:0;
/// Find the unique exact LF-terminated fixed-id row in already observed metadata.
effect(mmap) fn ar_ctx_row_step(a:int,i:int,p:int,key:int,kn:int,m:int)->int=
  a<0?a:let ch=buf_byte(p,i) in
  ch==0||ch==13?0-1:ch!=10?a:
  let n=i-a+1 in let hit=n>kn+1&&buf_byte(p,a+kn)==9&&ar_eq(p+a,key,kn)==1?1:0 in
  hit==0?i+1:buf_u64(m,0)!=0?0-1:
  i+1+((buf_set_u64(m,0,1)+buf_set_u64(m,8,p+a)+buf_set_u64(m,16,n))&0);
/// Require actual row bytes including LF to match the reviewed certificate digest.
effect(mmap) fn ar_ctx_row_sha(p:int,n:int,st:int,k:int,h:int,expect:int)->int=
  p<=0||n<=0||n>8388608||buf_byte(p,n-1)!=10?0:
  let m=st+4096 in let z=buf_set_u64(m,0,0)+buf_set_u64(m,8,0)+buf_set_u64(m,16,0) in
  let key=ar_ctx_lit(st,k) in let kn=buf_u64(key,120) in
  let a=iterate(ar_ctx_row_step,n+(z&0),0,p,key,kn,m) in
  a!=n||buf_u64(m,0)!=1?0:ar_hash_match(h,buf_u64(m,8),buf_u64(m,16),expect);
/// Locate the selected fixed-id gate and its true prerequisite-first ordinal.
effect(mmap) fn ar_ctx_gate_step(a:int,i:int,p:int,st:int,m:int)->int=
  a<0?a:let ch=buf_byte(p,i) in
  ch==0||ch==13?0-1:ch!=10?a:
  let n=i-a+1 in
  let gate=n>5&&ar_eq(p+a,ar_ctx_lit(st,14),5)==1?1:0 in
  let kn=buf_u64(ar_ctx_lit(st,15),120) in
  let target=n>kn&&ar_eq(p+a,ar_ctx_lit(st,15),kn)==1?1:0 in
  let summary=n>33&&ar_eq(p+a,ar_ctx_lit(st,22),33)==1?1:0 in
  (target==1&&buf_u64(m,8)!=0)||(summary==1&&buf_u64(m,56)!=0)?0-1:
  let ordinal=buf_u64(m,0) in
  let z=gate==1?buf_set_u64(m,0,ordinal+1):0 in
  let t=target==1?buf_set_u64(m,8,1)+buf_set_u64(m,16,p+a)+buf_set_u64(m,24,n)+buf_set_u64(m,32,ordinal):0 in
  let s=summary==1?buf_set_u64(m,40,p+a)+buf_set_u64(m,48,n)+buf_set_u64(m,56,1):0 in
  i+1+((z+t+s)&0);
/// Find the first exact delimiter in a bounded field.
effect(mmap) fn ar_ctx_sep_step(a:int,i:int,p:int,c:int)->int=a>=0?a:buf_byte(p,i)==c?i:0-1;
/// Canonical bounded selected count digits.
effect(mmap) fn ar_ctx_count_step(a:int,i:int,p:int)->int=
  a<0?a:let c=buf_byte(p,i) in c<48||c>57||a>409?0-1:a*10+c-48;
/// Validate selected count exactly against ordered actual GATE line count.
effect(mmap) fn ar_ctx_summary_ok(m:int)->int=
  let p=buf_u64(m,40) in let n=buf_u64(m,48) in let found=buf_u64(m,0) in
  p<=0||n<35||found<1||found>4096?0:
  let k=iterate(ar_ctx_sep_step,n-33,0-1,p+33,32) in
  k<=0||k>4||buf_byte(p,33)==48?0:
  iterate(ar_ctx_count_step,k,0,p+33)==found?1:0;
/// Return target selected composite identity only for the exact reviewed row.
effect(mmap) fn ar_ctx_select(x:int,st:int,cert:int)->int=
  let p=buf_u64(x,0) in let n=buf_u64(x,8) in let m=st+4160 in
  n<=0||buf_byte(p,n-1)!=10?0:
  let z=buf_set_u64(m,0,0)+buf_set_u64(m,8,0)+buf_set_u64(m,16,0)+buf_set_u64(m,24,0)+
    buf_set_u64(m,32,0)+buf_set_u64(m,40,0)+buf_set_u64(m,48,0)+buf_set_u64(m,56,0) in
  let op=iterate(ar_ctx_gate_step,n+(z&0),0,p,st,m) in
  op!=n||buf_u64(m,8)!=1||buf_u64(m,56)!=1||buf_u64(m,40)+buf_u64(m,48)!=p+n||ar_ctx_summary_ok(m)!=1||
  buf_u64(m,32)>=buf_u64(m,0)?0:
  let row=buf_u64(m,16) in let rn=buf_u64(m,24) in
  let kn=buf_u64(ar_ctx_lit(st,15),120) in
  let rk=iterate(ar_ctx_sep_step,rn-kn,0-1,row+kn,9) in
  rk<=0||rk>12?0:
  ar_ctx_eq(st,19,row+kn,rk)!=1&&ar_ctx_eq(st,20,row+kn,rk)!=1&&ar_ctx_eq(st,21,row+kn,rk)!=1?0:
  let off=kn+rk+1 in let dp=off+32 in
  rn!=dp+130||ar_ctx_eq(st,18,row+off,32)!=1||buf_byte(row,dp+64)!=9||
  ar_eq(row+dp,cert+128,64)!=1||ar_hex(row+dp+65)!=1?0:row+dp+65;
/// Bind exact actual staged-tree and selected gate plan evidence to one compiled-in reviewed recipe.
/// x144 layout: plan ptr/len, bound ptr/len, catalog ptr/len, build ptr/len, exec ptr/len,
/// seed ptr/len, independently observed planner kind/RC, binder kind/RC, both stderr lengths.
/// Caller must independently observe successful native planner/binder and recheck staged bytes;
/// a serialized x record is not trusted execution evidence. Output 264B ordinal + four identities.
effect(mmap) fn ar_fixed_context(out:int,n:int,x:int,m:int,st:int,h:int,which:int)->int=
  (which!=1&&which!=2)||n!=264||m!=144||out<=0||x<=0||st<=0||h<=0?0:
  buf_u64(x,0)<=0||buf_u64(x,8)<=0||buf_u64(x,8)>8388608||
  buf_u64(x,16)<=0||buf_u64(x,24)<=0||buf_u64(x,24)>4096||
  buf_u64(x,32)<=0||buf_u64(x,40)<=0||buf_u64(x,40)>8388608||
  buf_u64(x,48)<=0||buf_u64(x,56)<=0||buf_u64(x,56)>8388608||
  buf_u64(x,64)<=0||buf_u64(x,72)<=0||buf_u64(x,72)>8388608||
  buf_u64(x,80)<=0||buf_u64(x,88)<=0||buf_u64(x,88)>4194304||
  buf_u64(x,96)!=1||buf_u64(x,104)!=0||buf_u64(x,112)!=1||buf_u64(x,120)!=0||buf_u64(x,128)!=0||buf_u64(x,136)!=0?0:
  let a=ar_ctx_literals(st) in let b=which==2?ar_phase0_literals(st+(a&0)):0 in
  let cert=st+6400+(b&0) in let z=ar_fixed_cert(cert,which) in
  ar_ctx_plan_globals(x,st+(z&0),h)!=1?0:
  let bound=ar_ctx_bound(x,st,h) in bound<=0?0:
  ar_ctx_row_sha(buf_u64(x,32),buf_u64(x,40),st,16,h,cert+128)!=1?0:
  ar_ctx_row_sha(buf_u64(x,48),buf_u64(x,56),st,17,h,cert+192)!=1?0:
  ar_ctx_row_sha(buf_u64(x,64),buf_u64(x,72),st,16,h,cert+256)!=1?0:
  let composite=ar_ctx_select(x,st,cert) in composite<=0?0:
  let w=buf_set_u64(out,0,buf_u64(st+4160,32)) in
  let g=iterate(ar_copy_byte,64+(w&0),0,out+8,cert+64) in
  let b=iterate(ar_copy_byte,64+(g&0),0,out+72,bound) in
  let c=iterate(ar_copy_byte,64+(b&0),0,out+136,composite) in
  let d=ar_write_sha(h+(c&0),cert,448,out+200) in 1+(d&0);

/// Materialize a bounded reviewed fixed recipe block.
effect(mmap) fn ar_phase0_lit_block0(st:int)->int=(buf_set_u64(ar_ctx_lit(st,15),0,7018983204377084231)+
  buf_set_u64(ar_ctx_lit(st,15),8,7021797283724289395)+
  buf_set_u64(ar_ctx_lit(st,15),16,8299410039361400692)+
  buf_set_u64(ar_ctx_lit(st,15),24,681296323221548133)+
  buf_set_u64(ar_ctx_lit(st,15),120,32)+
  buf_set_u64(ar_ctx_lit(st,16),0,7866997336371718256)+
  buf_set_u64(ar_ctx_lit(st,16),8,8460419198011667055)+
  buf_set_u64(ar_ctx_lit(st,16),16,7310580710873705837)+
  buf_set_u64(ar_ctx_lit(st,16),24,29811)+
  buf_set_u64(ar_ctx_lit(st,16),120,26)+
  buf_set_u64(ar_ctx_lit(st,17),0,7521962881231054638)+
  buf_set_u64(ar_ctx_lit(st,17),8,8315667409564544869)+
  buf_set_u64(ar_ctx_lit(st,17),16,8097308729682715487)+
  buf_set_u64(ar_ctx_lit(st,17),24,8029178372136591720)+
  buf_set_u64(ar_ctx_lit(st,17),32,7887326262626378098)+
  buf_set_u64(ar_ctx_lit(st,17),40,1718379822)+
  buf_set_u64(ar_ctx_lit(st,17),120,44))&0;
/// Replace only the three fixed phase0 context keys.
effect(mmap) fn ar_phase0_literals(st:int)->int=(ar_phase0_lit_block0(st))&0;
/// Materialize a bounded reviewed fixed recipe block.
effect(mmap) fn ar_phase0_cert_block0(p:int)->int=(buf_set_u64(p,0,13884986184913735)+
  buf_set_u64(p,8,1)+
  buf_set_u64(p,16,4)+
  buf_set_u64(p,24,0)+
  buf_set_u64(p,32,42)+
  buf_set_u64(p,40,0)+
  buf_set_u64(p,48,2)+
  buf_set_u64(p,56,2)+
  buf_set_u64(p,64,7089009068227126836)+
  buf_set_u64(p,72,4063708351990805045)+
  buf_set_u64(p,80,7147834258784465253)+
  buf_set_u64(p,88,4120855443846345315)+
  buf_set_u64(p,96,3832617597957989172)+
  buf_set_u64(p,104,4063430360953926452)+
  buf_set_u64(p,112,3486974925118648368)+
  buf_set_u64(p,120,3544954346521311284)+
  buf_set_u64(p,128,4049408077956670005)+
  buf_set_u64(p,136,3486125195917549926)+
  buf_set_u64(p,144,3904963246795875430)+
  buf_set_u64(p,152,3617569385082926645))&0;
/// Materialize a bounded reviewed fixed recipe block.
effect(mmap) fn ar_phase0_cert_block1(p:int)->int=(buf_set_u64(p,160,7149799094639288934)+
  buf_set_u64(p,168,3618187314174832993)+
  buf_set_u64(p,176,7233169370555901027)+
  buf_set_u64(p,184,4050761602590584881)+
  buf_set_u64(p,192,7306301178830336563)+
  buf_set_u64(p,200,3833237529195589688)+
  buf_set_u64(p,208,4049642296230491489)+
  buf_set_u64(p,216,3546694891359724131)+
  buf_set_u64(p,224,3618699687347960161)+
  buf_set_u64(p,232,3847819218093682998)+
  buf_set_u64(p,240,7220734963526086708)+
  buf_set_u64(p,248,7016998783203815477)+
  buf_set_u64(p,256,7366025538155589685)+
  buf_set_u64(p,264,7292794765096084537)+
  buf_set_u64(p,272,4063425970812761954)+
  buf_set_u64(p,280,7363723182231204706)+
  buf_set_u64(p,288,3978426914442797621)+
  buf_set_u64(p,296,3559313079268697137)+
  buf_set_u64(p,304,7077750284578218597)+
  buf_set_u64(p,312,3689964563584201826))&0;
/// Materialize a bounded reviewed fixed recipe block.
effect(mmap) fn ar_phase0_cert_block2(p:int)->int=(buf_set_u64(p,320,3976731468287403312)+
  buf_set_u64(p,328,3847593822504903221)+
  buf_set_u64(p,336,7004331314038191411)+
  buf_set_u64(p,344,7161909098575311158)+
  buf_set_u64(p,352,3774640130748474467)+
  buf_set_u64(p,360,7292227417932380210)+
  buf_set_u64(p,368,3618420436426176560)+
  buf_set_u64(p,376,3833237512096540261)+
  buf_set_u64(p,384,3617574001303499621)+
  buf_set_u64(p,392,3760896227603265593)+
  buf_set_u64(p,400,4063148903160504633)+
  buf_set_u64(p,408,3761131733592193337)+
  buf_set_u64(p,416,3775477963728959282)+
  buf_set_u64(p,424,7148394830097888310)+
  buf_set_u64(p,432,7075499407444620385)+
  buf_set_u64(p,440,3834032652176144439))&0;
/// Immutable alternate reviewed phase0 recipe descriptor.
effect(mmap) fn ar_phase0_cert_v1(p:int)->int=(ar_phase0_cert_block0(p)+ar_phase0_cert_block1(p)+ar_phase0_cert_block2(p))&0;
/// Materialize only one of the two compiled-in recipe certificates.
effect(mmap) fn ar_fixed_cert(p:int,which:int)->int=which==1?ar_proof_cert_v1(p):which==2?ar_phase0_cert_v1(p):0;
/// Bind the published fixed proof recipe using observed staged context.
effect(mmap) fn ar_proof_context(out:int,n:int,x:int,m:int,st:int,h:int)->int=
  ar_fixed_context(out,n,x,m,st,h,1);
/// Bind the fixed phase0 prerequisite using the same actual staged context.
effect(mmap) fn ar_phase0_context(out:int,n:int,x:int,m:int,st:int,h:int)->int=
  ar_fixed_context(out,n,x,m,st,h,2);
